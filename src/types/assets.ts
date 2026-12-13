export type QEngineAssetKind = 'image' | 'audio' | 'video' | 'model-3d' | 'scene' | 'map' | 'level' | 'project';

export type QEngineAssetFormat =
  | 'png' | 'jpeg' | 'webp' | 'gif' | 'svg'
  | 'mp3' | 'wav' | 'ogg'
  | 'mp4' | 'webm'
  | 'glb' | 'gltf' | 'fbx'
  | 'json';

export type QEngineAssetSource = 'user-import' | 'project-import' | 'generated';
export type QEngineAssetValidation = 'validated' | 'partial';
export type QEngineAssetPreviewMode = 'image' | 'audio' | 'video' | 'json' | '3d' | 'none';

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
