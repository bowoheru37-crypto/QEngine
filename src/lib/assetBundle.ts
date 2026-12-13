import JSZip from 'jszip';
import type { QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets';
import { createAssetManifest, validateImportedAsset, MAX_ASSET_FILE_BYTES, MAX_PROJECT_ASSET_BYTES, MAX_PROJECT_ASSET_COUNT } from './assetPipeline';
import { deleteStoredAsset, getStoredAsset, listStoredAssets, saveStoredAsset } from './assetStore';

const MANIFEST_PATH = 'qengine.assets.json';

function isSafeAssetPath(path: string, asset: QEngineAssetRecord): boolean {
  const expected = 'assets/' + asset.kind + '/' + asset.id + '.' + asset.format;
  return path === expected
    && !path.startsWith('/')
    && !path.includes('\\')
    && !path.split('/').includes('..')
    && path.split('/').every((part) => part.length > 0 && part !== '.');
}

function validateManifestShape(value: unknown): QEngineAssetManifestV1 {
  if (!value || typeof value !== 'object') throw new Error('ASSET_BUNDLE_MANIFEST_INVALID');
  const manifest = value as Partial<QEngineAssetManifestV1>;
  if (manifest.schemaVersion !== 'qengine.assets/v1'
    || typeof manifest.projectId !== 'string'
    || !Array.isArray(manifest.assets)
    || !Array.isArray(manifest.references)) {
    throw new Error('ASSET_BUNDLE_MANIFEST_INVALID');
  }
  if (manifest.assets.length > MAX_PROJECT_ASSET_COUNT) throw new Error('ASSET_PROJECT_COUNT_LIMIT');
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const asset of manifest.assets) {
    if (!asset || typeof asset.id !== 'string' || !/^asset_[a-z0-9-]{8,80}$/i.test(asset.id)) {
      throw new Error('ASSET_BUNDLE_ASSET_ID_INVALID');
    }
    if (ids.has(asset.id) || paths.has(asset.path)) throw new Error('ASSET_BUNDLE_DUPLICATE');
    if (typeof asset.name !== 'string' || typeof asset.path !== 'string' || !isSafeAssetPath(asset.path, asset)) {
      throw new Error('ASSET_BUNDLE_PATH_INVALID');
    }
    ids.add(asset.id);
    paths.add(asset.path);
  }
  for (const reference of manifest.references) {
    if (!reference || !ids.has(reference.assetId) || typeof reference.ownerId !== 'string' || typeof reference.role !== 'string') {
      throw new Error('ASSET_BUNDLE_REFERENCE_INVALID');
    }
  }
  return manifest as QEngineAssetManifestV1;
}

export async function exportAssetBundle(projectId: string): Promise<Blob> {
  const records = await listStoredAssets(projectId);
  if (records.length > MAX_PROJECT_ASSET_COUNT) throw new Error('ASSET_PROJECT_COUNT_LIMIT');
  const zip = new JSZip();
  const manifest = createAssetManifest(projectId);
  manifest.assets = records;
  zip.file(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  let totalBytes = 0;
  for (const asset of records) {
    if (!isSafeAssetPath(asset.path, asset)) throw new Error('ASSET_BUNDLE_PATH_INVALID');
    const stored = await getStoredAsset(projectId, asset.id);
    if (!stored) throw new Error('ASSET_BUNDLE_BLOB_MISSING');
    if (stored.blob.size > MAX_ASSET_FILE_BYTES) throw new Error('ASSET_FILE_TOO_LARGE');
    totalBytes += stored.blob.size;
    if (totalBytes > MAX_PROJECT_ASSET_BYTES) throw new Error('ASSET_PROJECT_SIZE_LIMIT');
    zip.file(asset.path, stored.blob);
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
    mimeType: 'application/zip',
  });
}

export async function importAssetBundle(
  archiveBlob: Blob,
  targetProjectId: string,
): Promise<QEngineAssetRecord[]> {
  if (!archiveBlob || archiveBlob.size <= 0 || archiveBlob.size > MAX_PROJECT_ASSET_BYTES) {
    throw new Error('ASSET_BUNDLE_SIZE_INVALID');
  }

  const zip = await JSZip.loadAsync(archiveBlob, { checkCRC32: false });
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  if (entries.length > MAX_PROJECT_ASSET_COUNT + 1) throw new Error('ASSET_PROJECT_COUNT_LIMIT');

  const manifestEntry = zip.file(MANIFEST_PATH);
  if (!manifestEntry) throw new Error('ASSET_BUNDLE_MANIFEST_MISSING');
  const manifest = validateManifestShape(JSON.parse(await manifestEntry.async('string')));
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
      if (result.asset.format !== record.format || result.asset.sha256 !== record.sha256) {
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
    return imported;
  } catch (error) {
    await Promise.all(savedIds.map((id) => deleteStoredAsset(targetProjectId, id).catch(() => undefined)));
    throw error;
  }
}
