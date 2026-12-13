import { validateWorldDocument } from './worldDocuments';
import type {
  QEngineAssetFormat,
  QEngineAssetKind,
  QEngineAssetManifestV1,
  QEngineAssetPreview,
  QEngineAssetRecord,
} from '../types/assets';

export const QENGINE_ASSET_SCHEMA = 'qengine.assets/v1' as const;
export const MAX_ASSET_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_PROJECT_ASSET_BYTES = 200 * 1024 * 1024;
export const MAX_PROJECT_ASSET_COUNT = 200;

export function limitAssetImportBatch<T>(
  files: readonly T[],
  remainingSlots: number,
): { accepted: T[]; rejected: number } {
  if (!Number.isSafeInteger(remainingSlots) || remainingSlots < 0) {
    throw new Error('ASSET_IMPORT_CAPACITY_INVALID');
  }
  const acceptedCount = Math.min(files.length, remainingSlots);
  return {
    accepted: files.slice(0, acceptedCount),
    rejected: files.length - acceptedCount,
  };
}



export function hasProjectAssetCapacity(currentCount: number): boolean {
  if (!Number.isSafeInteger(currentCount) || currentCount < 0) throw new Error('ASSET_IMPORT_CAPACITY_INVALID');
  return currentCount < MAX_PROJECT_ASSET_COUNT;
}

export function findDuplicateAssetByChecksum(
  records: readonly QEngineAssetRecord[],
  checksum: string,
): QEngineAssetRecord | null {
  if (!/^[a-f0-9]{64}$/.test(checksum)) throw new Error('ASSET_CHECKSUM_INVALID');
  return records.find((record) => record.sha256 === checksum) || null;
}

export interface AssetFileLike {
  name: string;
  type?: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface ValidatedAssetImport {
  ok: true;
  asset: QEngineAssetRecord;
  blob: Blob;
}

export interface RejectedAssetImport {
  ok: false;
  code: string;
  message: string;
}

export type AssetImportResult = ValidatedAssetImport | RejectedAssetImport;

const MIME_BY_FORMAT: Record<QEngineAssetFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  fbx: 'application/octet-stream',
  json: 'application/json',
};

const EXTENSION_FORMAT: Record<string, QEngineAssetFormat> = {
  png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', svg: 'svg',
  mp3: 'mp3', wav: 'wav', ogg: 'ogg', mp4: 'mp4', webm: 'webm',
  glb: 'glb', gltf: 'gltf', fbx: 'fbx', json: 'json',
};

const ASSET_SIGNATURE_SCAN_BYTES = 4096;
const MAX_GLTF_DEPENDENCIES = 256;
const MAX_GLTF_DEPENDENCY_URI_LENGTH = 512;

function bytesToAscii(
  bytes: Uint8Array,
  start = 0,
  end = Math.min(bytes.length, start + ASSET_SIGNATURE_SCAN_BYTES),
): string {
  // Only signatures and the short ASCII FBX header are inspected. Avoid
  // allocating one string/array entry per byte for large (up to 50 MB) assets.
  return String.fromCharCode(...bytes.subarray(start, Math.min(end, bytes.length)));
}

function hasPrefix(bytes: Uint8Array, values: number[]): boolean {
  return values.every((value, index) => bytes[index] === value);
}

function extensionOf(name: string): string {
  const clean = name.split(/[\\/]/).pop() || '';
  const index = clean.lastIndexOf('.');
  return index > 0 ? clean.slice(index + 1).toLowerCase() : '';
}

function safeName(name: string): string {
  const base = (name.split(/[\\/]/).pop() || 'asset')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 120);
  return base || 'asset';
}

function classify(format: QEngineAssetFormat, structuredKind?: QEngineAssetKind): QEngineAssetKind {
  if (structuredKind) return structuredKind;
  if (['png', 'jpeg', 'webp', 'gif', 'svg'].includes(format)) return 'image';
  if (['mp3', 'wav', 'ogg'].includes(format)) return 'audio';
  if (['mp4', 'webm'].includes(format)) return 'video';
  if (['glb', 'gltf', 'fbx'].includes(format)) return 'model-3d';
  return 'project';
}

function detectFormat(bytes: Uint8Array, extension: string): QEngineAssetFormat | null {
  const ascii = bytesToAscii(bytes);
  if (hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (hasPrefix(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (bytes.length >= 12 && ascii.slice(0, 4) === 'RIFF' && ascii.slice(8, 12) === 'WEBP') return 'webp';
  if (ascii.startsWith('GIF87a') || ascii.startsWith('GIF89a')) return 'gif';
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE') return 'wav';
  if (ascii.startsWith('OggS')) return 'ogg';
  if (ascii.startsWith('ID3') || (bytes.length > 1 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return 'mp3';
  if (bytes.length >= 8 && ascii.slice(4, 8) === 'ftyp') return 'mp4';
  if (hasPrefix(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return 'webm';
  if (ascii.startsWith('glTF')) return 'glb';
  if (ascii.startsWith('Kaydara FBX Binary  \0\x1a\0') || /^\s*;\s*FBX|^\s*FBXHeaderExtension/m.test(ascii)) return 'fbx';

  if (extension === 'svg') {
    const text = new TextDecoder().decode(bytes).trimStart();
    if (/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text)) return 'svg';
  }
  if (extension === 'gltf' || extension === 'json') {
    try {
      const value = JSON.parse(new TextDecoder().decode(bytes));
      if (extension === 'gltf' && value?.asset?.version === '2.0') return 'gltf';
      if (extension === 'json' && value && typeof value === 'object' && !Array.isArray(value)) return 'json';
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeSvg(markup: string): string {
  const trimmed = markup.trimStart();
  if (!/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(markup)) {
    throw new Error('SVG_ROOT_INVALID');
  }
  if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed|audio|video)\b/i.test(markup)) {
    throw new Error('SVG_ACTIVE_CONTENT');
  }
  if (/\bon[a-z][a-z0-9_-]*\s*=/i.test(markup)) throw new Error('SVG_EVENT_HANDLER');
  if (/\b(?:href|xlink:href)\s*=\s*(['"])\s*(?:https?:|\/\/|javascript:|file:|data:)/i.test(markup)) {
    throw new Error('SVG_EXTERNAL_REFERENCE');
  }
  if (/\burl\(\s*(['"]?)\s*(?:https?:|\/\/|javascript:|data:)/i.test(markup) || /@import\b/i.test(markup)) {
    throw new Error('SVG_EXTERNAL_STYLE');
  }
  return markup;
}

function validateGltf(value: any): string[] {
  if (!value || value.asset?.version !== '2.0' || !Array.isArray(value.scenes) || !Array.isArray(value.nodes)) {
    throw new Error('GLTF_SCHEMA_INVALID');
  }
  const buffers = Array.isArray(value.buffers) ? value.buffers : [];
  const images = Array.isArray(value.images) ? value.images : [];
  if (buffers.length + images.length > MAX_GLTF_DEPENDENCIES) {
    throw new Error('GLTF_DEPENDENCY_LIMIT');
  }
  const dependencies: string[] = [];
  for (const item of [...buffers, ...images]) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('GLTF_SCHEMA_INVALID');
    if (item.uri === undefined) continue;
    if (typeof item.uri !== 'string' || item.uri.length === 0) throw new Error('GLTF_SCHEMA_INVALID');
    if (item.uri.startsWith('data:')) continue;
    if (item.uri.length > MAX_GLTF_DEPENDENCY_URI_LENGTH) throw new Error('GLTF_UNSAFE_URI');
    dependencies.push(item.uri);
  }
  for (const uri of dependencies) {
    // URL parsers and downstream loaders may normalize encoded dot segments
    // and separators. Reject ambiguous encodings before any resource is loaded.
    let decodedUri: string;
    try {
      decodedUri = decodeURIComponent(uri);
    } catch {
      throw new Error('GLTF_UNSAFE_URI');
    }
    const hasControlCharacters = /[\u0000-\u001f\u007f]/.test(uri);
    const hasEncodedPathSyntax = /%(?:2e|2f|5c|25)/i.test(uri);
    const decodedSegments = decodedUri.split(/[\\/]/);
    if (/^(?:https?:|\/\/|file:|javascript:|vbscript:)/i.test(uri)
      || /^(?:https?:|\/\/|file:|javascript:|vbscript:)/i.test(decodedUri)
      || uri.startsWith('/')
      || uri.includes('\\')
      || hasControlCharacters
      || hasEncodedPathSyntax
      || decodedSegments.includes('..')
      || decodedUri.startsWith('/')) {
      throw new Error('GLTF_UNSAFE_URI');
    }
  }
  return [...new Set(dependencies)];
}

function parseGlbDependencies(buffer: ArrayBuffer): string[] {
  if (buffer.byteLength < 20) throw new Error('GLB_HEADER_INVALID');
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (bytesToAscii(bytes, 0, 4) !== 'glTF') throw new Error('GLB_HEADER_INVALID');
  if (view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) {
    throw new Error('GLB_HEADER_INVALID');
  }

  const jsonLength = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== 0x4e4f534a || jsonLength <= 0 || jsonLength % 4 !== 0 || 20 + jsonLength > buffer.byteLength) {
    throw new Error('GLB_JSON_CHUNK_INVALID');
  }

  let document: unknown;
  try {
    const jsonText = new TextDecoder().decode(bytes.slice(20, 20 + jsonLength)).trim();
    document = JSON.parse(jsonText);
  } catch {
    throw new Error('GLB_JSON_CHUNK_INVALID');
  }
  const dependencies = validateGltf(document);
  let offset = 20 + jsonLength;
  while (offset < buffer.byteLength) {
    if (offset + 8 > buffer.byteLength) throw new Error('GLB_CHUNK_INVALID');
    const chunkLength = view.getUint32(offset, true);
    if (chunkLength % 4 !== 0 || offset + 8 + chunkLength > buffer.byteLength) {
      throw new Error('GLB_CHUNK_INVALID');
    }
    offset += 8 + chunkLength;
  }
  if (offset !== buffer.byteLength) throw new Error('GLB_CHUNK_INVALID');
  return dependencies;
}

function validateStructuredJson(value: any): { kind: QEngineAssetKind; id: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('PROJECT_JSON_INVALID');
  const schema = value.schemaVersion;
  if (schema === 'qengine.scene/v1' || schema === 'qengine.map/v1' || schema === 'qengine.level/v1') {
    const validated = validateWorldDocument(value);
    const kind: QEngineAssetKind = schema === 'qengine.scene/v1' ? 'scene'
      : schema === 'qengine.map/v1' ? 'map' : 'level';
    return { kind, id: validated.id };
  }
  const id = typeof value.id === 'string' ? value.id : '';
  if (!id || id.length > 128) throw new Error('PROJECT_ID_INVALID');
  if (schema === 'qengine.project/v1' && Array.isArray(value.assets)) return { kind: 'project', id };
  throw new Error('PROJECT_SCHEMA_UNSUPPORTED');
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('CRYPTO_UNAVAILABLE');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function previewFor(kind: QEngineAssetKind, format: QEngineAssetFormat, dependencies: string[]): QEngineAssetPreview {
  if (kind === 'image') return { available: true, mode: 'image' };
  if (kind === 'audio') return { available: true, mode: 'audio' };
  if (kind === 'video') return { available: true, mode: 'video' };
  if (kind === 'scene' || kind === 'map' || kind === 'level' || kind === 'project') {
    return { available: true, mode: 'json', reason: 'Pratinjau struktur JSON; bukan simulasi runtime.' };
  }
  if (kind === 'model-3d') {
    const reason = format === 'fbx'
      ? 'FBX tervalidasi secara signature; parser dan konversi belum diaktifkan.'
      : dependencies.length
        ? 'GLTF memiliki resource eksternal; impor sebagai satu paket project untuk menyelesaikan referensi.'
        : 'Renderer pratinjau 3D belum diaktifkan pada tahap ini.';
    return { available: false, mode: '3d', reason };
  }
  return { available: false, mode: 'none', reason: 'Format ini belum memiliki pratinjau.' };
}

export async function validateImportedAsset(
  file: AssetFileLike,
  options: { source?: QEngineAssetRecord['source'] } = {},
): Promise<AssetImportResult> {
  try {
    if (!file || typeof file.name !== 'string' || typeof file.arrayBuffer !== 'function') {
      throw new Error('ASSET_FILE_INVALID');
    }
    if (!Number.isSafeInteger(file.size) || file.size <= 0) throw new Error('ASSET_FILE_EMPTY');
    if (file.size > MAX_ASSET_FILE_BYTES) throw new Error('ASSET_FILE_TOO_LARGE');

    const name = safeName(file.name);
    const extension = extensionOf(name);
    const expected = EXTENSION_FORMAT[extension];
    if (!expected) throw new Error('ASSET_FORMAT_UNSUPPORTED');

    const buffer = await file.arrayBuffer();
    if (buffer.byteLength !== file.size) throw new Error('ASSET_SIZE_MISMATCH');
    const bytes = new Uint8Array(buffer);
    const detected = detectFormat(bytes, extension);
    if (!detected || detected !== expected) throw new Error('ASSET_SIGNATURE_MISMATCH');

    let kind = classify(detected);
    let dependencies: string[] = [];
    let outputBlob: Blob = new Blob([buffer], { type: MIME_BY_FORMAT[detected] });

    if (detected === 'glb') {
      dependencies = parseGlbDependencies(buffer);
    } else if (detected === 'svg') {
      const clean = sanitizeSvg(new TextDecoder().decode(bytes));
      outputBlob = new Blob([clean], { type: MIME_BY_FORMAT.svg });
    } else if (detected === 'gltf') {
      const value = JSON.parse(new TextDecoder().decode(bytes));
      dependencies = validateGltf(value);
    } else if (detected === 'json') {
      const value = JSON.parse(new TextDecoder().decode(bytes));
      const structured = validateStructuredJson(value);
      kind = structured.kind;
    }

    const preview = previewFor(kind, detected, dependencies);
    const id = 'asset_' + globalThis.crypto.randomUUID();
    const asset: QEngineAssetRecord = {
      id,
      name,
      path: 'assets/' + kind + '/' + id + '.' + detected,
      kind,
      format: detected,
      mimeType: MIME_BY_FORMAT[detected],
      sizeBytes: outputBlob.size,
      sha256: await sha256Hex(await outputBlob.arrayBuffer()),
      importedAt: new Date().toISOString(),
      source: options.source || 'user-import',
      validation: preview.available ? 'validated' : 'partial',
      preview,
      dependencies,
    };
    return { ok: true, asset, blob: outputBlob };
  } catch (error) {
    const code = error instanceof Error ? error.message : 'ASSET_IMPORT_FAILED';
    const messages: Record<string, string> = {
      ASSET_FILE_INVALID: 'File tidak valid.',
      ASSET_FILE_EMPTY: 'File kosong tidak dapat diimpor.',
      ASSET_FILE_TOO_LARGE: 'Ukuran file melebihi batas 50 MB.',
      ASSET_FORMAT_UNSUPPORTED: 'Format file belum didukung.',
      ASSET_SIZE_MISMATCH: 'Ukuran file berubah saat dibaca.',
      ASSET_SIGNATURE_MISMATCH: 'Isi file tidak cocok dengan ekstensi atau format yang dinyatakan.',
      GLB_HEADER_INVALID: 'Header GLB harus menggunakan versi 2 dengan panjang file yang konsisten.',
      GLB_JSON_CHUNK_INVALID: 'Chunk JSON GLB tidak valid atau tidak sesuai spesifikasi.',
      GLB_CHUNK_INVALID: 'Panjang chunk GLB tidak valid.',
      SVG_ROOT_INVALID: 'Dokumen SVG tidak memiliki elemen root yang valid.',
      SVG_ACTIVE_CONTENT: 'SVG berisi elemen aktif atau deklarasi XML yang tidak diizinkan.',
      SVG_EVENT_HANDLER: 'SVG berisi event handler yang tidak diizinkan.',
      SVG_EXTERNAL_REFERENCE: 'SVG berisi referensi eksternal yang tidak diizinkan.',
      SVG_EXTERNAL_STYLE: 'SVG berisi CSS eksternal yang tidak diizinkan.',
      GLTF_SCHEMA_INVALID: 'Struktur GLTF 2.0 tidak valid.',
      GLTF_DEPENDENCY_LIMIT: 'GLTF memiliki lebih dari 256 referensi buffer/gambar.',
      GLTF_UNSAFE_URI: 'GLTF berisi URI eksternal atau jalur yang tidak aman.',
      PROJECT_JSON_INVALID: 'File JSON project tidak valid.',
      PROJECT_ID_INVALID: 'ID scene/map/level/project tidak valid.',
      PROJECT_SCHEMA_UNSUPPORTED: 'Schema scene/map/level/project belum didukung.',
      CRYPTO_UNAVAILABLE: 'SHA-256 tidak tersedia di lingkungan ini.',
    };
    return { ok: false, code, message: messages[code] || 'File gagal divalidasi.' };
  }
}

export function assertAssetManifestCloudSafe(manifest: QEngineAssetManifestV1 | string[]): void {
  if (Array.isArray(manifest)) {
    if (manifest.length > MAX_PROJECT_ASSET_COUNT || manifest.some((entry) => typeof entry !== 'string' || entry.length > 240)) {
      throw new Error('ASSET_MANIFEST_LIMIT');
    }
  } else {
    if (manifest.schemaVersion !== QENGINE_ASSET_SCHEMA
      || !/^[a-zA-Z0-9_-]{1,80}$/.test(manifest.projectId)
      || manifest.assets.length > MAX_PROJECT_ASSET_COUNT
      || manifest.references.length > 1000
      || (manifest.legacyEntries?.length || 0) > MAX_PROJECT_ASSET_COUNT) {
      throw new Error('ASSET_MANIFEST_LIMIT');
    }
  }
  const serialized = JSON.stringify(manifest);
  if (new TextEncoder().encode(serialized).byteLength > 128 * 1024) {
    throw new Error('ASSET_MANIFEST_CLOUD_SIZE_LIMIT');
  }
}

export function createAssetManifest(projectId: string, legacyEntries: string[] = []): QEngineAssetManifestV1 {
  const safeProjectId = projectId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeProjectId) throw new Error('PROJECT_ID_INVALID');
  return {
    schemaVersion: QENGINE_ASSET_SCHEMA,
    projectId: safeProjectId,
    updatedAt: new Date().toISOString(),
    assets: [],
    references: [],
    legacyEntries: legacyEntries.slice(0, 200).map((entry) => entry.slice(0, 240)),
  };
}
