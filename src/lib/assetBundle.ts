import JSZip from 'jszip';
import type { QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets';
import { createAssetManifest, validateImportedAsset, MAX_ASSET_FILE_BYTES, MAX_PROJECT_ASSET_BYTES, MAX_PROJECT_ASSET_COUNT } from './assetPipeline';
import { deleteStoredAsset, getStoredAsset, listStoredAssets, saveStoredAsset } from './assetStore';

const MANIFEST_PATH = 'qengine.assets.json';
// ZIP framing and the bounded manifest need room beyond the raw asset payload.
export const MAX_ASSET_BUNDLE_ARCHIVE_BYTES = MAX_PROJECT_ASSET_BYTES + 2 * 1024 * 1024;

export function assertAssetBundleArchiveSize(size: number): void {
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_ASSET_BUNDLE_ARCHIVE_BYTES) {
    throw new Error('ASSET_BUNDLE_SIZE_INVALID');
  }
}

function isSafeAssetPath(path: string, asset: QEngineAssetRecord): boolean {
  const expected = 'assets/' + asset.kind + '/' + asset.id + '.' + asset.format;
  return path === expected
    && !path.startsWith('/')
    && !path.includes('\\')
    && !path.split('/').includes('..')
    && path.split('/').every((part) => part.length > 0 && part !== '.');
}

const ASSET_KINDS = new Set(['image', 'audio', 'video', 'model-3d', 'scene', 'map', 'level', 'project']);
const ASSET_FORMATS = new Set(['png', 'jpeg', 'webp', 'gif', 'svg', 'mp3', 'wav', 'ogg', 'mp4', 'webm', 'glb', 'gltf', 'fbx', 'json']);
const PREVIEW_MODES = new Set(['image', 'audio', 'video', 'json', '3d', 'none']);
const ASSET_SOURCES = new Set(['user-import', 'project-import', 'generated']);
const ASSET_ID_PATTERN = /^asset_[a-z0-9-]{8,80}$/i;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;

function isSafeDependencyUri(uri: string): boolean {
  if (!uri || uri.length > 512 || /[\u0000-\u001f\u007f\\]/.test(uri) || uri.startsWith('/')) return false;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(uri)) return false;
  try {
    const decoded = decodeURIComponent(uri);
    if (decoded !== uri && /%(?:2e|2f|5c|25)/i.test(uri)) return false;
    return !decoded.split('/').some((part) => part === '..' || part === '.') && !decoded.includes('\\');
  } catch {
    return false;
  }
}

export function validateAssetBundleManifest(value: unknown): QEngineAssetManifestV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('ASSET_BUNDLE_MANIFEST_INVALID');
  const manifest = value as Partial<QEngineAssetManifestV1>;
  if (manifest.schemaVersion !== 'qengine.assets/v1'
    || typeof manifest.projectId !== 'string'
    || !/^[a-zA-Z0-9_-]{1,80}$/.test(manifest.projectId)
    || typeof manifest.updatedAt !== 'string'
    || manifest.updatedAt.length > 40
    || !Number.isFinite(Date.parse(manifest.updatedAt))
    || !Array.isArray(manifest.assets)
    || !Array.isArray(manifest.references)
    || manifest.references.length > 1000) {
    throw new Error('ASSET_BUNDLE_MANIFEST_INVALID');
  }
  if (manifest.assets.length > MAX_PROJECT_ASSET_COUNT) throw new Error('ASSET_PROJECT_COUNT_LIMIT');
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const asset of manifest.assets) {
    if (!asset || typeof asset !== 'object' || !ASSET_ID_PATTERN.test(String(asset.id || ''))) {
      throw new Error('ASSET_BUNDLE_ASSET_ID_INVALID');
    }
    if (ids.has(asset.id) || (typeof asset.path === 'string' && paths.has(asset.path))) {
      throw new Error('ASSET_BUNDLE_DUPLICATE');
    }
    if (typeof asset.path !== 'string' || !isSafeAssetPath(asset.path, asset)) {
      throw new Error('ASSET_BUNDLE_PATH_INVALID');
    }
    if (typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 120
      || typeof asset.path !== 'string'
      || typeof asset.kind !== 'string' || !ASSET_KINDS.has(asset.kind)
      || typeof asset.format !== 'string' || !ASSET_FORMATS.has(asset.format)
      || !Number.isSafeInteger(asset.sizeBytes) || asset.sizeBytes <= 0 || asset.sizeBytes > MAX_ASSET_FILE_BYTES
      || typeof asset.sha256 !== 'string' || !SHA256_PATTERN.test(asset.sha256)
      || typeof asset.importedAt !== 'string' || asset.importedAt.length > 40 || !Number.isFinite(Date.parse(asset.importedAt))
      || typeof asset.source !== 'string' || !ASSET_SOURCES.has(asset.source)
      || !['validated', 'partial'].includes(asset.validation)
      || !asset.preview || typeof asset.preview !== 'object'
      || typeof asset.preview.available !== 'boolean'
      || typeof asset.preview.mode !== 'string' || !PREVIEW_MODES.has(asset.preview.mode)
      || (asset.preview.reason !== undefined && (typeof asset.preview.reason !== 'string' || asset.preview.reason.length > 240))
      || !Array.isArray(asset.dependencies) || asset.dependencies.length > 256
      || asset.dependencies.some((dependency) => typeof dependency !== 'string' || !isSafeDependencyUri(dependency))) {
      throw new Error('ASSET_BUNDLE_ASSET_INVALID');
    }
    const expectedKind = asset.format === 'json'
      ? ['scene', 'map', 'level', 'project'].includes(asset.kind)
      : asset.format === 'glb' || asset.format === 'gltf' || asset.format === 'fbx'
        ? asset.kind === 'model-3d'
        : ['png', 'jpeg', 'webp', 'gif', 'svg'].includes(asset.format)
          ? asset.kind === 'image'
          : ['mp3', 'wav', 'ogg'].includes(asset.format)
            ? asset.kind === 'audio'
            : asset.kind === 'video';
    if (!expectedKind) throw new Error('ASSET_BUNDLE_ASSET_INVALID');
    ids.add(asset.id);
    paths.add(asset.path);
  }
  if (manifest.legacyEntries !== undefined
    && (!Array.isArray(manifest.legacyEntries)
      || manifest.legacyEntries.length > 200
      || manifest.legacyEntries.some((entry) => typeof entry !== 'string' || entry.length > 240))) {
    throw new Error('ASSET_BUNDLE_MANIFEST_INVALID');
  }
  for (const reference of manifest.references) {
    if (!reference || typeof reference !== 'object' || !ids.has(reference.assetId)
      || !['game', 'scene', 'map', 'level'].includes(reference.ownerType)
      || typeof reference.ownerId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(reference.ownerId)
      || typeof reference.role !== 'string' || !/^[a-zA-Z0-9_.:-]{1,120}$/.test(reference.role)) {
      throw new Error('ASSET_BUNDLE_REFERENCE_INVALID');
    }
  }
  if (new TextEncoder().encode(JSON.stringify(manifest)).byteLength > 1024 * 1024) {
    throw new Error('ASSET_BUNDLE_MANIFEST_SIZE_INVALID');
  }
  return manifest as QEngineAssetManifestV1;
}

export async function exportAssetBundle(projectId: string, baseManifest?: QEngineAssetManifestV1): Promise<Blob> {
  const records = await listStoredAssets(projectId);
  if (records.length > MAX_PROJECT_ASSET_COUNT) throw new Error('ASSET_PROJECT_COUNT_LIMIT');
  const zip = new JSZip();
  const fixedDate = new Date('1980-01-01T00:00:00.000Z');
  const manifest = {
    ...(baseManifest || createAssetManifest(projectId)),
    projectId,
    schemaVersion: 'qengine.assets/v1' as const,
    updatedAt: baseManifest?.updatedAt || records[records.length - 1]?.importedAt || '1970-01-01T00:00:00.000Z',
    assets: records,
  };
  zip.file(MANIFEST_PATH, JSON.stringify(manifest, null, 2), { date: fixedDate });

  let totalBytes = 0;
  for (const asset of records) {
    if (!isSafeAssetPath(asset.path, asset)) throw new Error('ASSET_BUNDLE_PATH_INVALID');
    const stored = await getStoredAsset(projectId, asset.id);
    if (!stored) throw new Error('ASSET_BUNDLE_BLOB_MISSING');
    if (stored.blob.size > MAX_ASSET_FILE_BYTES) throw new Error('ASSET_FILE_TOO_LARGE');
    totalBytes += stored.blob.size;
    if (totalBytes > MAX_PROJECT_ASSET_BYTES) throw new Error('ASSET_PROJECT_SIZE_LIMIT');
    zip.file(asset.path, stored.blob, { date: fixedDate });
  }

  const archive = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    mimeType: 'application/zip',
  });
  assertAssetBundleArchiveSize(archive.size);
  return archive;
}

export async function importAssetBundle(
  archiveBlob: Blob,
  targetProjectId: string,
): Promise<QEngineAssetManifestV1> {
  if (!archiveBlob) throw new Error('ASSET_BUNDLE_SIZE_INVALID');
  assertAssetBundleArchiveSize(archiveBlob.size);

  const zip = await JSZip.loadAsync(archiveBlob, { checkCRC32: false });
  const allEntries = Object.values(zip.files);
  if (allEntries.length > MAX_PROJECT_ASSET_COUNT * 2 + 10) throw new Error('ASSET_PROJECT_COUNT_LIMIT');
  const entries = allEntries.filter((entry) => !entry.dir);
  if (entries.length > MAX_PROJECT_ASSET_COUNT + 1) throw new Error('ASSET_PROJECT_COUNT_LIMIT');

  const manifestEntry = zip.file(MANIFEST_PATH);
  if (!manifestEntry) throw new Error('ASSET_BUNDLE_MANIFEST_MISSING');
  const manifestSize = (manifestEntry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (!Number.isSafeInteger(manifestSize) || manifestSize! <= 0 || manifestSize! > 1024 * 1024) {
    throw new Error('ASSET_BUNDLE_MANIFEST_SIZE_INVALID');
  }
  const manifest = validateAssetBundleManifest(JSON.parse(await manifestEntry.async('string')));
  const expectedPaths = new Set([MANIFEST_PATH, ...manifest.assets.map((asset) => asset.path)]);
  if (entries.some((entry) => !expectedPaths.has(entry.name)) || expectedPaths.size !== entries.length) {
    throw new Error('ASSET_BUNDLE_UNEXPECTED_ENTRY');
  }

  const savedIds: string[] = [];
  const imported: QEngineAssetRecord[] = [];
  let totalBytes = 0;

  try {
    for (const record of manifest.assets) {
      const entry = zip.file(record.path);
      if (!entry) throw new Error('ASSET_BUNDLE_BLOB_MISSING');
      const internal = (entry as unknown as { _data?: { uncompressedSize?: number } })._data;
      if (!internal || !Number.isSafeInteger(internal.uncompressedSize)) {
        throw new Error('ASSET_BUNDLE_SIZE_UNKNOWN');
      }
      if (internal.uncompressedSize! <= 0 || internal.uncompressedSize! > MAX_ASSET_FILE_BYTES) {
        throw new Error('ASSET_FILE_TOO_LARGE');
      }
      totalBytes += internal.uncompressedSize!;
      if (totalBytes > MAX_PROJECT_ASSET_BYTES) throw new Error('ASSET_PROJECT_SIZE_LIMIT');

      const blob = await entry.async('blob');
      const result = await validateImportedAsset({
        name: record.name,
        size: blob.size,
        arrayBuffer: () => blob.arrayBuffer(),
      }, { source: 'project-import' });
      if (!result.ok) throw new Error('ASSET_BUNDLE_FILE_INVALID:' + record.name + ':' + result.code);
      if (result.asset.format !== record.format || result.asset.kind !== record.kind || result.asset.sha256 !== record.sha256 || result.blob.size !== record.sizeBytes) {
        throw new Error('ASSET_BUNDLE_CHECKSUM_MISMATCH:' + record.name);
      }

      const asset: QEngineAssetRecord = {
        ...result.asset,
        id: record.id,
        path: record.path,
        name: result.asset.name,
        source: 'project-import',
        importedAt: new Date().toISOString(),
      };
      await saveStoredAsset(targetProjectId, asset, result.blob);
      savedIds.push(asset.id);
      imported.push(asset);
    }
    return {
      ...manifest,
      projectId: targetProjectId,
      updatedAt: new Date().toISOString(),
      assets: imported,
    };
  } catch (error) {
    await Promise.all(savedIds.map((id) => deleteStoredAsset(targetProjectId, id).catch(() => undefined)));
    throw error;
  }
}
