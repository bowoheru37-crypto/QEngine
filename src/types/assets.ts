/**
 * QEngine Asset Contracts — backward-compatible V1 foundation.
 *
 * Keep this module aligned with src/lib/assetManifest.ts. Runtime byte
 * inspection remains the responsibility of the existing import pipeline.
 */

export type QEngineAssetKind =
  | 'image' | 'audio' | 'video' | 'model-3d'
  | 'scene' | 'map' | 'level' | 'project' | 'midi';

export type QEngineAssetFormat =
  | 'png' | 'jpeg' | 'webp' | 'gif' | 'svg'
  | 'mp3' | 'wav' | 'ogg' | 'aac' | 'midi'
  | 'mp4' | 'webm'
  | 'glb' | 'gltf' | 'fbx'
  | 'json';

export type QEngineAssetSource = 'user-import' | 'project-import' | 'generated';
export type QEngineAssetValidation = 'validated' | 'partial';
export type QEngineAssetPreviewMode = 'image' | 'audio' | 'midi' | 'video' | 'json' | '3d' | 'none';

export const ASSET_FORMAT_TO_MIME = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  midi: 'audio/midi',
  mp4: 'video/mp4',
  webm: 'video/webm',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  fbx: 'application/octet-stream',
  json: 'application/json',
} as const satisfies Record<QEngineAssetFormat, string>;

/** Canonical V1 kind-to-format capability contract. */
export const ASSET_KIND_TO_FORMATS = {
  image: ['png', 'jpeg', 'webp', 'gif', 'svg'],
  audio: ['mp3', 'wav', 'ogg', 'aac'],
  midi: ['midi'],
  video: ['mp4', 'webm'],
  'model-3d': ['glb', 'gltf', 'fbx'],
  scene: ['json'],
  map: ['json'],
  level: ['json'],
  project: ['json'],
} as const satisfies Record<QEngineAssetKind, readonly QEngineAssetFormat[]>;

export type QEngineAssetFormatFor<K extends QEngineAssetKind> =
  (typeof ASSET_KIND_TO_FORMATS)[K][number];

/**
 * Strict compile-time view for new code. The legacy QEngineAssetRecord below
 * remains unchanged so existing consumers and V1 serialized records compile.
 */
export type QEngineAssetRecordFor<K extends QEngineAssetKind> =
  Omit<QEngineAssetRecord, 'kind' | 'format'> & {
    kind: K;
    format: QEngineAssetFormatFor<K>;
  };

export type QEngineTypedAssetRecord = {
  [K in QEngineAssetKind]: QEngineAssetRecordFor<K>
}[QEngineAssetKind];

const ASSET_KINDS: ReadonlySet<string> = new Set(Object.keys(ASSET_KIND_TO_FORMATS));
const ASSET_FORMATS: ReadonlySet<string> = new Set(Object.keys(ASSET_FORMAT_TO_MIME));

export function isQEngineAssetKind(value: unknown): value is QEngineAssetKind {
  return typeof value === 'string' && ASSET_KINDS.has(value);
}

export function isQEngineAssetFormat(value: unknown): value is QEngineAssetFormat {
  return typeof value === 'string' && ASSET_FORMATS.has(value);
}

/** Safe for untrusted API/IndexedDB input; never indexes a map before guards. */
export function isValidAssetKindFormatCombination(
  kind: unknown,
  format: unknown,
): kind is QEngineAssetKind {
  if (!isQEngineAssetKind(kind) || !isQEngineAssetFormat(format)) return false;
  return (ASSET_KIND_TO_FORMATS[kind] as readonly string[]).includes(format);
}

export function getAssetMimeType(format: unknown): string | null {
  return isQEngineAssetFormat(format) ? ASSET_FORMAT_TO_MIME[format] : null;
}

export interface QEngineAssetPreview {
  available: boolean;
  mode: QEngineAssetPreviewMode;
  reason?: string;
}

export interface QEngineAssetRecord {
  id: string;
  name: string;
  path: string;
  kind: QEngineAssetKind;
  format: QEngineAssetFormat;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  importedAt: string;
  source: QEngineAssetSource;
  validation: QEngineAssetValidation;
  preview: QEngineAssetPreview;
  dependencies: string[];
  width?: number;
  height?: number;
  durationMs?: number;
}

export interface QEngineAssetReference {
  assetId: string;
  ownerType: 'game' | 'scene' | 'map' | 'level';
  ownerId: string;
  role: string;
}

export interface QEngineAssetManifestV1 {
  schemaVersion: 'qengine.assets/v1';
  projectId: string;
  updatedAt: string;
  assets: QEngineAssetRecord[];
  references: QEngineAssetReference[];
  /** Existing GeneratedGame.assetManifest string[] values retained during migration. */
  legacyEntries?: string[];
}
