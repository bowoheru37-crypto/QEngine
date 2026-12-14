import type {
  QEngineAssetFormat,
  QEngineAssetKind,
  QEngineAssetManifestV1,
  QEngineAssetRecord,
  QEngineAssetReference,
} from '../types/assets';

export const QENGINE_ASSET_SCHEMA = 'qengine.assets/v1' as const;
export const MAX_ASSET_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_PROJECT_ASSET_BYTES = 200 * 1024 * 1024;
export const MAX_PROJECT_ASSET_COUNT = 200;
export const MAX_ASSET_REFERENCES = 1_000;
export const MAX_ASSET_MANIFEST_BYTES = 128 * 1024;

const PROJECT_ID = /^[a-zA-Z0-9_-]{1,80}$/;
const ASSET_ID = /^asset_[a-z0-9-]{8,80}$/i;
const SHA256 = /^[a-f0-9]{64}$/;
const OWNER_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const ROLE = /^[a-zA-Z0-9_.:-]{1,120}$/;

const MIME_BY_FORMAT: Record<QEngineAssetFormat, string> = {
  png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
  mp4: 'video/mp4', webm: 'video/webm',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', fbx: 'application/octet-stream',
  json: 'application/json',
};

const KIND_BY_FORMAT: Record<QEngineAssetFormat, QEngineAssetKind[]> = {
  png: ['image'], jpeg: ['image'], webp: ['image'], gif: ['image'], svg: ['image'],
  mp3: ['audio'], wav: ['audio'], ogg: ['audio'],
  mp4: ['video'], webm: ['video'],
  glb: ['model-3d'], gltf: ['model-3d'], fbx: ['model-3d'],
  json: ['scene', 'map', 'level', 'project'],
};

const PREVIEW_BY_KIND: Record<QEngineAssetKind, QEngineAssetRecord['preview']['mode']> = {
  image: 'image', audio: 'audio', video: 'video', 'model-3d': '3d',
  scene: 'json', map: 'json', level: 'json', project: 'json',
};

function fail(code: string): never {
  throw new Error(code);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function onlyKeys(value: Record<string, unknown>, allowed: readonly string[], code: string): void {
  if (Object.keys(value).some((key) => !allowed.includes(key))) fail(code);
}

function validTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value));
}

function isSafeRelativeDependency(uri: string): boolean {
  if (!uri || uri.length > 512 || /[\u0000-\u001f\u007f\\]/.test(uri) || uri.startsWith('/')) return false;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(uri)) return false;
  try {
    const decoded = decodeURIComponent(uri);
    if (/%(?:2e|2f|5c|25)/i.test(uri) || decoded.startsWith('/')) return false;
    return !decoded.split(/[\\/]/).some((part) => part === '.' || part === '..');
  } catch {
    return false;
  }
}

function validateAsset(value: unknown): QEngineAssetRecord {
  if (!isRecord(value)) return fail('ASSET_RECORD_INVALID');
  onlyKeys(value, [
    'id', 'name', 'path', 'kind', 'format', 'mimeType', 'sizeBytes', 'sha256',
    'importedAt', 'source', 'validation', 'preview', 'dependencies', 'width', 'height', 'durationMs',
  ], 'ASSET_RECORD_UNKNOWN_FIELD');

  const id = value.id;
  const name = value.name;
  const path = value.path;
  const kind = value.kind as QEngineAssetKind;
  const format = value.format as QEngineAssetFormat;

  if (typeof id !== 'string' || !ASSET_ID.test(id)) fail('ASSET_ID_INVALID');
  if (typeof name !== 'string' || !name.trim() || name.length > 120 || /[\/\\\u0000-\u001f\u007f]/.test(name)) {
    fail('ASSET_NAME_INVALID');
  }
  if (typeof format !== 'string' || !Object.hasOwn(MIME_BY_FORMAT, format)) fail('ASSET_FORMAT_INVALID');
  if (typeof kind !== 'string' || !Object.hasOwn(PREVIEW_BY_KIND, kind) || !KIND_BY_FORMAT[format].includes(kind)) {
    fail('ASSET_KIND_FORMAT_MISMATCH');
  }
  if (typeof path !== 'string' || path !== 'assets/' + kind + '/' + id + '.' + format) fail('ASSET_PATH_INVALID');
  if (value.mimeType !== MIME_BY_FORMAT[format]) fail('ASSET_MIME_MISMATCH');
  if (!Number.isSafeInteger(value.sizeBytes) || Number(value.sizeBytes) <= 0 || Number(value.sizeBytes) > MAX_ASSET_FILE_BYTES) {
    fail('ASSET_SIZE_INVALID');
  }
  if (typeof value.sha256 !== 'string' || !SHA256.test(value.sha256)) fail('ASSET_CHECKSUM_INVALID');
  if (!validTimestamp(value.importedAt)) fail('ASSET_TIMESTAMP_INVALID');
  if (!['user-import', 'project-import', 'generated'].includes(String(value.source))) fail('ASSET_SOURCE_INVALID');
  if (!['validated', 'partial'].includes(String(value.validation))) fail('ASSET_VALIDATION_INVALID');

  if (!isRecord(value.preview)) fail('ASSET_PREVIEW_INVALID');
  onlyKeys(value.preview, ['available', 'mode', 'reason'], 'ASSET_PREVIEW_UNKNOWN_FIELD');
  const expectedPreview = PREVIEW_BY_KIND[kind];
  if (typeof value.preview.available !== 'boolean' || value.preview.mode !== expectedPreview
    || (value.preview.reason !== undefined && (typeof value.preview.reason !== 'string' || value.preview.reason.length > 240))) {
    fail('ASSET_PREVIEW_INVALID');
  }

  if (!Array.isArray(value.dependencies) || value.dependencies.length > 256
    || value.dependencies.some((item) => typeof item !== 'string' || !isSafeRelativeDependency(item))) {
    fail('ASSET_DEPENDENCY_INVALID');
  }
  if (new Set(value.dependencies).size !== value.dependencies.length) fail('ASSET_DEPENDENCY_DUPLICATE');

  const width = value.width;
  const height = value.height;
  if ((width === undefined) !== (height === undefined)
    || (width !== undefined && (!Number.isSafeInteger(width) || Number(width) < 1 || Number(width) > 32_768))
    || (height !== undefined && (!Number.isSafeInteger(height) || Number(height) < 1 || Number(height) > 32_768))) {
    fail('ASSET_DIMENSIONS_INVALID');
  }
  if (value.durationMs !== undefined
    && (typeof value.durationMs !== 'number' || !Number.isFinite(value.durationMs) || value.durationMs <= 0 || value.durationMs > 7 * 24 * 60 * 60 * 1000)) {
    fail('ASSET_DURATION_INVALID');
  }

  const asset: QEngineAssetRecord = {
    id, name, path, kind, format, mimeType: value.mimeType as string,
    sizeBytes: Number(value.sizeBytes), sha256: value.sha256 as string,
    importedAt: value.importedAt as string, source: value.source as QEngineAssetRecord['source'],
    validation: value.validation as QEngineAssetRecord['validation'],
    preview: {
      available: value.preview.available,
      mode: value.preview.mode as QEngineAssetRecord['preview']['mode'],
      ...(value.preview.reason === undefined ? {} : { reason: value.preview.reason as string }),
    },
    dependencies: [...value.dependencies] as string[],
    ...(width === undefined ? {} : { width: Number(width), height: Number(height) }),
    ...(value.durationMs === undefined ? {} : { durationMs: Number(value.durationMs) }),
  };
  return asset;
}

function validateReference(value: unknown, assetIds: Set<string>): QEngineAssetReference {
  if (!isRecord(value)) return fail('ASSET_REFERENCE_INVALID');
  onlyKeys(value, ['assetId', 'ownerType', 'ownerId', 'role'], 'ASSET_REFERENCE_UNKNOWN_FIELD');
  if (typeof value.assetId !== 'string' || !assetIds.has(value.assetId)
    || !['game', 'scene', 'map', 'level'].includes(String(value.ownerType))
    || typeof value.ownerId !== 'string' || !OWNER_ID.test(value.ownerId)
    || typeof value.role !== 'string' || !ROLE.test(value.role)) {
    fail('ASSET_REFERENCE_INVALID');
  }
  return {
    assetId: value.assetId,
    ownerType: value.ownerType as QEngineAssetReference['ownerType'],
    ownerId: value.ownerId,
    role: value.role,
  };
}

/**
 * Runtime validation for data crossing project, cloud and archive boundaries.
 * File bytes must still be independently decoded/signature-checked by the importer.
 */
export function validateAssetManifest(value: unknown): QEngineAssetManifestV1 {
  if (!isRecord(value)) return fail('ASSET_MANIFEST_INVALID');
  onlyKeys(value, ['schemaVersion', 'projectId', 'updatedAt', 'assets', 'references', 'legacyEntries'], 'ASSET_MANIFEST_UNKNOWN_FIELD');
  if (value.schemaVersion !== QENGINE_ASSET_SCHEMA
    || typeof value.projectId !== 'string' || !PROJECT_ID.test(value.projectId)
    || !validTimestamp(value.updatedAt)
    || !Array.isArray(value.assets) || value.assets.length > MAX_PROJECT_ASSET_COUNT
    || !Array.isArray(value.references) || value.references.length > MAX_ASSET_REFERENCES) {
    fail('ASSET_MANIFEST_INVALID');
  }

  const assets = value.assets.map(validateAsset);
  const ids = new Set<string>();
  const paths = new Set<string>();
  let totalBytes = 0;
  for (const asset of assets) {
    if (ids.has(asset.id) || paths.has(asset.path)) fail('ASSET_DUPLICATE');
    ids.add(asset.id);
    paths.add(asset.path);
    totalBytes += asset.sizeBytes;
    if (!Number.isSafeInteger(totalBytes) || totalBytes > MAX_PROJECT_ASSET_BYTES) fail('ASSET_PROJECT_SIZE_LIMIT');
  }

  const references = value.references.map((reference) => validateReference(reference, ids));
  const referenceKeys = new Set<string>();
  for (const reference of references) {
    const key = [reference.assetId, reference.ownerType, reference.ownerId, reference.role].join('\u0000');
    if (referenceKeys.has(key)) fail('ASSET_REFERENCE_DUPLICATE');
    referenceKeys.add(key);
  }

  let legacyEntries: string[] | undefined;
  if (value.legacyEntries !== undefined) {
    if (!Array.isArray(value.legacyEntries) || value.legacyEntries.length > MAX_PROJECT_ASSET_COUNT
      || value.legacyEntries.some((entry) => typeof entry !== 'string' || entry.length > 240 || /[\u0000-\u001f\u007f]/.test(entry))) {
      fail('ASSET_LEGACY_ENTRIES_INVALID');
    }
    legacyEntries = [...value.legacyEntries] as string[];
  }

  const normalized: QEngineAssetManifestV1 = {
    schemaVersion: QENGINE_ASSET_SCHEMA,
    projectId: value.projectId,
    updatedAt: value.updatedAt,
    assets,
    references,
    ...(legacyEntries === undefined ? {} : { legacyEntries }),
  };
  const serialized = JSON.stringify(normalized);
  if (new TextEncoder().encode(serialized).byteLength > MAX_ASSET_MANIFEST_BYTES) fail('ASSET_MANIFEST_SIZE_LIMIT');
  return normalized;
}

export function migrateLegacyAssetManifest(
  projectId: string,
  legacyEntries: readonly string[] = [],
  updatedAt = new Date().toISOString(),
): QEngineAssetManifestV1 {
  const candidate: QEngineAssetManifestV1 = {
    schemaVersion: QENGINE_ASSET_SCHEMA,
    projectId,
    updatedAt,
    assets: [],
    references: [],
    legacyEntries: [...legacyEntries],
  };
  return validateAssetManifest(candidate);
}

/** Stable JSON representation for reproducible diffs, checksums and bundle manifests. */
export function serializeAssetManifest(value: unknown): string {
  const manifest = validateAssetManifest(value);
  // Compare UTF-16 code units directly; localeCompare can vary by runtime locale.
  const compareCodeUnits = (left: string, right: string): number =>
    left < right ? -1 : left > right ? 1 : 0;
  const assets = [...manifest.assets].sort((a, b) => compareCodeUnits(a.id, b.id));
  const references = [...manifest.references].sort((a, b) =>
    compareCodeUnits(
      [a.assetId, a.ownerType, a.ownerId, a.role].join('\u0000'),
      [b.assetId, b.ownerType, b.ownerId, b.role].join('\u0000'),
    ),
  );
  const stable: QEngineAssetManifestV1 = {
    schemaVersion: manifest.schemaVersion,
    projectId: manifest.projectId,
    updatedAt: manifest.updatedAt,
    assets,
    references,
    ...(manifest.legacyEntries === undefined ? {} : { legacyEntries: manifest.legacyEntries }),
  };
  return JSON.stringify(stable);
}
