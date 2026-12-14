import {
  detectFormatAndRole,
  inspectAudioDurationHeader,
  isGameAssetBytesMatchingFormat,
  parseImageDimensionsFromBytes,
  sanitizeAssetFileName,
} from './gameAssets';
import type { GameAssetFormat } from '../types/game';
import type { QEngineAssetFormat, QEngineAssetKind } from '../types/assets';

export const MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES = 10 * 1024 * 1024;

const MIME_BY_FORMAT: Partial<Record<GameAssetFormat, string>> = {
  png: 'image/png',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
};

const SUPPORTED_FORMATS = new Set<GameAssetFormat>(['png', 'webp', 'mp3', 'ogg', 'wav']);

export interface ProjectAssetImportInfo {
  name: string;
  format: QEngineAssetFormat;
  mimeType: string;
  kind: QEngineAssetKind;
  width?: number;
  height?: number;
  durationMs?: number;
}

/**
 * Validates project-library files without invoking the Generator's 350 KB
 * Base64/data-URI attachment parser. Validation remains partial: safe preview
 * decoding and unsupported active formats remain separate acceptance gates.
 */
export function inspectProjectAssetFile(fileName: string, bytes: Uint8Array): ProjectAssetImportInfo {
  const safeName = sanitizeAssetFileName(fileName);
  if (!safeName || safeName.startsWith('.') || !safeName.includes('.')) {
    throw new Error('ASSET_NAME_INVALID');
  }

  const detected = detectFormatAndRole(safeName);
  if (!detected || !SUPPORTED_FORMATS.has(detected.format)) {
    throw new Error('ASSET_FORMAT_UNSUPPORTED');
  }

  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES) {
    throw new Error('ASSET_FILE_LIMIT');
  }

  if (!isGameAssetBytesMatchingFormat(detected.format, bytes)) {
    throw new Error('ASSET_SIGNATURE_MISMATCH');
  }

  const mimeType = MIME_BY_FORMAT[detected.format];
  if (!mimeType) throw new Error('ASSET_FORMAT_UNSUPPORTED');
  const kind: QEngineAssetKind = detected.format === 'png' || detected.format === 'webp'
    ? 'image'
    : 'audio';

  if (kind === 'image') {
    const dimensions = parseImageDimensionsFromBytes(bytes, detected.format as 'png' | 'webp');
    if (!dimensions
      || dimensions.width > 16_384
      || dimensions.height > 16_384
      || dimensions.width * dimensions.height > 64_000_000) {
      throw new Error('ASSET_IMAGE_DIMENSIONS_INVALID');
    }
    return {
      name: safeName,
      format: detected.format as QEngineAssetFormat,
      mimeType,
      kind,
      width: dimensions.width,
      height: dimensions.height,
    };
  }

  const durationSec = inspectAudioDurationHeader(bytes, detected.format);
  return {
    name: safeName,
    format: detected.format as QEngineAssetFormat,
    mimeType,
    kind,
    ...(durationSec && durationSec > 0 ? { durationMs: Math.round(durationSec * 1000) } : {}),
  };
}
