import JSZip, { type JSZipObject } from 'jszip';
import type { QEngineAssetManifestV1, QEngineAssetRecord, QEngineAssetFormat } from '../types/assets';
import {
  MAX_ASSET_FILE_BYTES,
  MAX_ASSET_MANIFEST_BYTES,
  MAX_PROJECT_ASSET_BYTES,
  MAX_PROJECT_ASSET_COUNT,
  serializeAssetManifest,
  validateAssetManifest,
} from './assetManifest';
import { inspectProjectAssetFile, MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES } from './projectAssetImport';

export const PROJECT_ASSET_BUNDLE_MANIFEST_PATH = 'qengine-assets.json';
export const PROJECT_GRAPH_BUNDLE_PATH = 'qengine-project.json';
export const MAX_PROJECT_ASSET_BUNDLE_BYTES = 20 * 1024 * 1024;
export const MAX_PROJECT_ASSET_BUNDLE_UNCOMPRESSED_BYTES = 18 * 1024 * 1024;
export const MAX_PROJECT_ASSET_BUNDLE_ENTRIES = MAX_PROJECT_ASSET_COUNT + 2;
export const MAX_PROJECT_ASSET_BUNDLE_RATIO = 100;

const SUPPORTED_BUNDLE_FORMATS = new Set<QEngineAssetFormat>(['png', 'jpeg', 'webp', 'gif', 'svg', 'mp3', 'ogg', 'wav', 'aac', 'midi', 'json']);
const FIXED_ZIP_DATE = new Date('2000-01-01T00:00:00.000Z');

export interface ProjectAssetBundleEntry {
  name: string;
  method: 0 | 8;
  flags: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  dataOffset: number;
}

export interface ProjectAssetBundleFile {
  asset: QEngineAssetRecord;
  blob: Blob;
}

export interface ParsedProjectAssetBundle {
  manifest: QEngineAssetManifestV1;
  files: ProjectAssetBundleFile[];
}

function zipFail(code: string): never {
  throw new Error(code);
}

function inRange(bytes: Uint8Array, offset: number, length: number): boolean {
  return Number.isSafeInteger(offset) && Number.isSafeInteger(length)
    && offset >= 0 && length >= 0 && offset + length <= bytes.byteLength;
}

function read16(view: DataView, offset: number): number {
  if (offset < 0 || offset + 2 > view.byteLength) return -1;
  return view.getUint16(offset, true);
}

function read32(view: DataView, offset: number): number {
  if (offset < 0 || offset + 4 > view.byteLength) return -1;
  return view.getUint32(offset, true);
}

function readZipName(raw: Uint8Array, utf8: boolean): string {
  try {
    if (utf8) return new TextDecoder('utf-8', { fatal: true }).decode(raw);
    if (raw.some((byte) => byte > 0x7f)) return zipFail('ASSET_BUNDLE_FILENAME_ENCODING');
    return String.fromCharCode(...raw);
  } catch {
    return zipFail('ASSET_BUNDLE_FILENAME_ENCODING');
  }
}

function validateBundlePath(name: string): void {
  if (name === PROJECT_ASSET_BUNDLE_MANIFEST_PATH || name === PROJECT_GRAPH_BUNDLE_PATH) return;
  if (
    !name || name.length > 512 || name.startsWith('/') || name.endsWith('/')
    || name.includes('\\') || name.includes(':') || /[\u0000-\u001f\u007f]/.test(name)
    || /%(?:2e|2f|5c|25)/i.test(name) || name.startsWith('//')
  ) zipFail('ASSET_BUNDLE_PATH_INVALID');

  const segments = name.split('/');
  if (
    segments.length !== 3 || segments.some((segment) => !segment || segment === '.' || segment === '..')
    || segments[0] !== 'assets' || !['image', 'audio', 'midi', 'project'].includes(segments[1])
    || !segments[2] || segments[2].length > 240
  ) zipFail('ASSET_BUNDLE_PATH_INVALID');
}

function validateExtraFields(bytes: Uint8Array, view: DataView, offset: number, length: number): void {
  if (!inRange(bytes, offset, length)) zipFail('ASSET_BUNDLE_EXTRA_INVALID');
  const end = offset + length;
  let cursor = offset;
  const seen = new Set<number>();
  while (cursor < end) {
    if (cursor + 4 > end) zipFail('ASSET_BUNDLE_EXTRA_INVALID');
    const id = read16(view, cursor);
    const size = read16(view, cursor + 2);
    cursor += 4;
    if (id < 0 || size < 0 || cursor + size > end || seen.has(id)) {
      zipFail('ASSET_BUNDLE_EXTRA_INVALID');
    }
    seen.add(id);
    if (id === 0x0001) zipFail('ASSET_BUNDLE_ZIP64_UNSUPPORTED');
    if (id === 0x9901) zipFail('ASSET_BUNDLE_ENCRYPTED');
    if (id === 0x7075) zipFail('ASSET_BUNDLE_FILENAME_OVERRIDE');
    cursor += size;
  }
}

function validateFlags(flags: number, method: number): void {
  const allowed = 0x0808 | (method === 8 ? 0x0006 : 0);
  if ((flags & ~allowed) !== 0 || (flags & 0x0001) !== 0) {
    zipFail('ASSET_BUNDLE_FLAGS_UNSUPPORTED');
  }
  if (method !== 0 && method !== 8) zipFail('ASSET_BUNDLE_COMPRESSION_UNSUPPORTED');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < table.length; index += 1) {
    let crc = index;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    table[index] = crc >>> 0;
  }
  return table;
})();

export function calculateProjectAssetZipCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Inspects the complete ZIP central directory and every local header before
 * JSZip sees the archive. ZIP64, encryption, symlinks, directories, path
 * traversal, ambiguous names, overlapping records and unbounded expansion
 * are rejected. Only STORE and DEFLATE entries are accepted.
 */
export function preflightProjectAssetZip(input: Uint8Array | ArrayBuffer): ProjectAssetBundleEntry[] {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength < 22 || bytes.byteLength > MAX_PROJECT_ASSET_BUNDLE_BYTES) {
    zipFail('ASSET_BUNDLE_ARCHIVE_LIMIT');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimumEocd = Math.max(0, bytes.byteLength - 22 - 65_535);
  let eocdOffset = -1;
  for (let cursor = bytes.byteLength - 22; cursor >= minimumEocd; cursor -= 1) {
    if (read32(view, cursor) !== 0x06054b50) continue;
    const commentLength = read16(view, cursor + 20);
    if (commentLength >= 0 && cursor + 22 + commentLength === bytes.byteLength) {
      eocdOffset = cursor;
      break;
    }
  }
  if (eocdOffset < 0) zipFail('ASSET_BUNDLE_DIRECTORY_INVALID');

  const diskNumber = read16(view, eocdOffset + 4);
  const centralDisk = read16(view, eocdOffset + 6);
  const diskEntries = read16(view, eocdOffset + 8);
  const entryCount = read16(view, eocdOffset + 10);
  const centralSize = read32(view, eocdOffset + 12);
  const centralOffset = read32(view, eocdOffset + 16);
  const commentLength = read16(view, eocdOffset + 20);

  if (commentLength > 4_096 || diskNumber !== 0 || centralDisk !== 0 || diskEntries !== entryCount) {
    zipFail('ASSET_BUNDLE_MULTIDISK_UNSUPPORTED');
  }
  if (
    entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff
  ) zipFail('ASSET_BUNDLE_ZIP64_UNSUPPORTED');
  if (entryCount < 1 || entryCount > MAX_PROJECT_ASSET_BUNDLE_ENTRIES
    || centralSize > 512 * 1024 || centralOffset + centralSize !== eocdOffset) {
    zipFail('ASSET_BUNDLE_DIRECTORY_INVALID');
  }

  const entries: ProjectAssetBundleEntry[] = [];
  const foldedNames = new Set<string>();
  let cursor = centralOffset;
  let totalUncompressed = 0;
  let manifestCount = 0;
  let graphCount = 0;

  for (let index = 0; index < entryCount; index += 1) {
    if (!inRange(bytes, cursor, 46) || read32(view, cursor) !== 0x02014b50) {
      zipFail('ASSET_BUNDLE_DIRECTORY_INVALID');
    }
    const madeBy = read16(view, cursor + 4);
    const flags = read16(view, cursor + 8);
    const method = read16(view, cursor + 10);
    const crc32 = read32(view, cursor + 16);
    const compressedSize = read32(view, cursor + 20);
    const uncompressedSize = read32(view, cursor + 24);
    const nameLength = read16(view, cursor + 28);
    const extraLength = read16(view, cursor + 30);
    const entryCommentLength = read16(view, cursor + 32);
    const startDisk = read16(view, cursor + 34);
    const externalAttributes = read32(view, cursor + 38);
    const localHeaderOffset = read32(view, cursor + 42);
    const variableLength = nameLength + extraLength + entryCommentLength;

    if (
      compressedSize === 0xffffffff || uncompressedSize === 0xffffffff
      || localHeaderOffset === 0xffffffff || startDisk === 0xffff
    ) zipFail('ASSET_BUNDLE_ZIP64_UNSUPPORTED');
    if (
      nameLength <= 0 || nameLength > 512 || extraLength > 4_096 || entryCommentLength > 1_024
      || !inRange(bytes, cursor + 46, variableLength)
      || startDisk !== 0
    ) zipFail('ASSET_BUNDLE_DIRECTORY_INVALID');

    validateFlags(flags, method);
    validateExtraFields(bytes, view, cursor + 46 + nameLength, extraLength);

    const rawName = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = readZipName(rawName, (flags & 0x0800) !== 0);
    validateBundlePath(name);

    const folded = name.toLowerCase();
    if (foldedNames.has(folded)) zipFail('ASSET_BUNDLE_DUPLICATE_PATH');
    foldedNames.add(folded);
    if (name === PROJECT_ASSET_BUNDLE_MANIFEST_PATH) manifestCount += 1;
    if (name === PROJECT_GRAPH_BUNDLE_PATH) graphCount += 1;

    const operatingSystem = (madeBy >>> 8) & 0xff;
    const unixMode = externalAttributes >>> 16;
    const unixType = unixMode & 0xf000;
    const dosAttributes = externalAttributes & 0xff;
    if (
      (operatingSystem === 3 && unixType !== 0 && unixType !== 0x8000)
      || (dosAttributes & (0x10 | 0x0400)) !== 0
    ) zipFail('ASSET_BUNDLE_FILE_TYPE_UNSUPPORTED');

    const maxEntrySize = name === PROJECT_ASSET_BUNDLE_MANIFEST_PATH
      ? MAX_ASSET_MANIFEST_BYTES
      : name === PROJECT_GRAPH_BUNDLE_PATH
        ? 5 * 1024 * 1024
        : MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES;
    if (
      compressedSize <= 0 || uncompressedSize <= 0 || uncompressedSize > maxEntrySize
      || (compressedSize === 0 && uncompressedSize > 0)
      || uncompressedSize > compressedSize * MAX_PROJECT_ASSET_BUNDLE_RATIO
      || (method === 0 && compressedSize !== uncompressedSize)
    ) zipFail('ASSET_BUNDLE_EXPANSION_LIMIT');

    totalUncompressed += uncompressedSize;
    if (!Number.isSafeInteger(totalUncompressed)
      || totalUncompressed > MAX_PROJECT_ASSET_BUNDLE_UNCOMPRESSED_BYTES) {
      zipFail('ASSET_BUNDLE_EXPANSION_LIMIT');
    }

    entries.push({
      name, method: method as 0 | 8, flags, crc32,
      compressedSize, uncompressedSize, localHeaderOffset, dataOffset: -1,
    });
    cursor += 46 + variableLength;
  }

  if (cursor !== centralOffset + centralSize || manifestCount !== 1 || graphCount > 1) {
    zipFail('ASSET_BUNDLE_DIRECTORY_INVALID');
  }

  const intervals: Array<{ start: number; end: number }> = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const start = entry.localHeaderOffset;
    if (!inRange(bytes, start, 30) || read32(view, start) !== 0x04034b50) {
      zipFail('ASSET_BUNDLE_LOCAL_HEADER_INVALID');
    }

    const localFlags = read16(view, start + 6);
    const localMethod = read16(view, start + 8);
    const localCrc = read32(view, start + 14);
    const localCompressed = read32(view, start + 18);
    const localUncompressed = read32(view, start + 22);
    const localNameLength = read16(view, start + 26);
    const localExtraLength = read16(view, start + 28);
    const dataOffset = start + 30 + localNameLength + localExtraLength;

    if (localCompressed === 0xffffffff || localUncompressed === 0xffffffff) {
      zipFail('ASSET_BUNDLE_ZIP64_UNSUPPORTED');
    }
    if (
      localFlags !== entry.flags || localMethod !== entry.method
      || localNameLength <= 0 || localNameLength > 512 || localExtraLength > 4_096
      || !inRange(bytes, start + 30, localNameLength + localExtraLength)
    ) zipFail('ASSET_BUNDLE_LOCAL_HEADER_INVALID');

    const centralNameBytes = entries[index].name;
    const decodedLocalName = readZipName(
      bytes.subarray(start + 30, start + 30 + localNameLength),
      (localFlags & 0x0800) !== 0,
    );
    if (decodedLocalName !== centralNameBytes) zipFail('ASSET_BUNDLE_LOCAL_HEADER_MISMATCH');
    validateExtraFields(bytes, view, start + 30 + localNameLength, localExtraLength);

    const hasDescriptor = (entry.flags & 0x0008) !== 0;
    if (!hasDescriptor && (localCrc !== entry.crc32
      || localCompressed !== entry.compressedSize || localUncompressed !== entry.uncompressedSize)) {
      zipFail('ASSET_BUNDLE_LOCAL_HEADER_MISMATCH');
    }
    if (hasDescriptor && ![0, entry.crc32].includes(localCrc)) zipFail('ASSET_BUNDLE_LOCAL_HEADER_MISMATCH');
    if (hasDescriptor && ![0, entry.compressedSize].includes(localCompressed)) zipFail('ASSET_BUNDLE_LOCAL_HEADER_MISMATCH');
    if (hasDescriptor && ![0, entry.uncompressedSize].includes(localUncompressed)) zipFail('ASSET_BUNDLE_LOCAL_HEADER_MISMATCH');

    const dataEnd = dataOffset + entry.compressedSize;
    if (!inRange(bytes, dataOffset, entry.compressedSize) || dataEnd > centralOffset) {
      zipFail('ASSET_BUNDLE_LOCAL_DATA_INVALID');
    }

    let recordEnd = dataEnd;
    if (hasDescriptor) {
      if (!inRange(bytes, dataEnd, 12) || dataEnd + 12 > centralOffset) {
        zipFail('ASSET_BUNDLE_DESCRIPTOR_INVALID');
      }
      const signedDescriptor = inRange(bytes, dataEnd, 16)
        && read32(view, dataEnd) === 0x08074b50
        && read32(view, dataEnd + 4) === entry.crc32
        && read32(view, dataEnd + 8) === entry.compressedSize
        && read32(view, dataEnd + 12) === entry.uncompressedSize;
      const unsignedDescriptor = inRange(bytes, dataEnd, 12)
        && read32(view, dataEnd) === entry.crc32
        && read32(view, dataEnd + 4) === entry.compressedSize
        && read32(view, dataEnd + 8) === entry.uncompressedSize;
      if (!signedDescriptor && !unsignedDescriptor) zipFail('ASSET_BUNDLE_DESCRIPTOR_INVALID');
      recordEnd += signedDescriptor ? 16 : 12;
    }

    entries[index] = { ...entry, dataOffset };
    intervals.push({ start, end: recordEnd });
  }

  intervals.sort((a, b) => a.start - b.start);
  if (intervals[0]?.start !== 0) zipFail('ASSET_BUNDLE_RECORD_OVERLAP');
  for (let index = 1; index < intervals.length; index += 1) {
    if (intervals[index].start !== intervals[index - 1].end) {
      zipFail('ASSET_BUNDLE_RECORD_OVERLAP');
    }
  }
  if (intervals.at(-1)?.end !== centralOffset) zipFail('ASSET_BUNDLE_RECORD_OVERLAP');

  return entries;
}

export function toOwnedArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) return Promise.reject(new Error('ASSET_STORAGE_CRYPTO_UNAVAILABLE'));
  return globalThis.crypto.subtle.digest('SHA-256', toOwnedArrayBuffer(bytes)).then((digest) =>
    Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join(''),
  );
}

export function extractZipEntryBounded(
  file: JSZipObject,
  maximumBytes: number,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    type Stream = {
      on(event: 'data', callback: (chunk: Uint8Array) => void): Stream;
      on(event: 'error', callback: (error: Error) => void): Stream;
      on(event: 'end', callback: () => void): Stream;
      pause(): void;
      resume(): void;
    };
    const stream = ((file as unknown as { internalStream(type: 'uint8array'): unknown }).internalStream('uint8array') as Stream);
    const chunks: Uint8Array[] = [];
    let total = 0;
    let settled = false;

    const cleanup = () => signal?.removeEventListener('abort', abort);
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      stream.pause();
      reject(error);
    };
    const abort = () => fail(new Error('ASSET_BUNDLE_ABORTED'));

    stream.on('data', (chunk) => {
      if (settled) return;
      total += chunk.byteLength;
      if (!Number.isSafeInteger(total) || total > maximumBytes) {
        fail(new Error('ASSET_BUNDLE_ENTRY_LIMIT'));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', fail);
    stream.on('end', () => {
      if (settled) return;
      settled = true;
      cleanup();
      const output = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        output.set(chunk, offset);
        offset += chunk.byteLength;
      }
      resolve(output);
    });

    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) {
      abort();
      return;
    }
    stream.resume();
  });
}

function validateSupportedManifest(manifest: QEngineAssetManifestV1): void {
  if (manifest.references.length > 0 || (manifest.legacyEntries?.length || 0) > 0) {
    zipFail('ASSET_BUNDLE_REFERENCES_UNSUPPORTED');
  }
  if (manifest.assets.length > MAX_PROJECT_ASSET_COUNT) zipFail('ASSET_BUNDLE_ENTRY_LIMIT');
  for (const asset of manifest.assets) {
    if (!SUPPORTED_BUNDLE_FORMATS.has(asset.format)
      || !(['image', 'audio', 'midi'].includes(asset.kind) || (asset.kind === 'project' && asset.format === 'json'))) {
      zipFail('ASSET_BUNDLE_FORMAT_UNSUPPORTED');
    }
    if (asset.dependencies.length > 0) zipFail('ASSET_BUNDLE_DEPENDENCIES_UNSUPPORTED');
  }
}

function validatePersistedPbrSetManifest(bytes: Uint8Array): QEngineAssetManifestV1 {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
  }
  let manifest: QEngineAssetManifestV1;
  try {
    manifest = validateAssetManifest(value);
  } catch {
    zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
  }
  const roles = ['albedo', 'normal', 'orm', 'curvature', 'weathering', 'height'];
  const references = manifest.references;
  const roleSuffixes = references.map((reference) => reference.role.slice(reference.role.lastIndexOf('.') + 1));
  const rolePrefixes = new Set(references.map((reference) => reference.role.slice(0, reference.role.lastIndexOf('.'))));
  if (manifest.legacyEntries?.length
    || manifest.assets.length < 1 || manifest.assets.length > roles.length
    || references.length !== roles.length
    || references.some((reference) => reference.ownerType !== 'game' || !reference.role.startsWith('pbr.'))
    || roleSuffixes.some((role) => !roles.includes(role))
    || new Set(roleSuffixes).size !== roles.length
    || rolePrefixes.size !== 1
    || new Set(references.map((reference) => reference.ownerId)).size !== 1
    || manifest.assets.some((asset) => asset.kind !== 'image' || !['png', 'webp'].includes(asset.format))
    || new Set(references.map((reference) => reference.assetId)).size !== manifest.assets.length) {
    zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
  }
  return manifest;
}

/** Validates normal media bytes and the one internally-defined JSON asset type (PBR set metadata). */
export function assertImportedFileMatchesAsset(
  asset: QEngineAssetRecord,
  bytes: Uint8Array,
  availableAssetIds?: ReadonlySet<string>,
): void {
  if (asset.kind === 'project' && asset.format === 'json') {
    if (asset.mimeType !== 'application/json'
      || !/^qengine-pbrset-[a-z0-9_-]+-[a-z0-9_-]+-[0-9]+[.]json$/i.test(asset.name)
      || asset.path !== `assets/project/${asset.id}.json`
      || asset.dependencies.length !== 0) {
      zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
    }
    const embedded = validatePersistedPbrSetManifest(bytes);
    if (availableAssetIds && embedded.assets.some((item) => !availableAssetIds.has(item.id))) {
      zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
    }
    return;
  }
  const parsed = inspectProjectAssetFile(asset.name, bytes);
  if (
    parsed.format !== asset.format || parsed.kind !== asset.kind || parsed.mimeType !== asset.mimeType
    || (asset.width !== undefined && (asset.width !== parsed.width || asset.height !== parsed.height))
    || (asset.durationMs !== undefined && asset.durationMs !== parsed.durationMs)
  ) zipFail('ASSET_BUNDLE_ASSET_METADATA_MISMATCH');
  if (parsed.normalizedBytes && !parsed.normalizedBytes.every((value, index) => value === bytes[index])
    || parsed.normalizedBytes && parsed.normalizedBytes.byteLength !== bytes.byteLength) {
    zipFail('ASSET_BUNDLE_SVG_NOT_SANITIZED');
  }
}

export async function parseProjectAssetBundle(
  input: Blob,
  options: { signal?: AbortSignal } = {},
): Promise<ParsedProjectAssetBundle> {
  if (!(input instanceof Blob) || input.size <= 0 || input.size > MAX_PROJECT_ASSET_BUNDLE_BYTES) {
    zipFail('ASSET_BUNDLE_ARCHIVE_LIMIT');
  }
  if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
  const bytes = new Uint8Array(await input.arrayBuffer());
  if (bytes.byteLength !== input.size) zipFail('ASSET_BUNDLE_ARCHIVE_INVALID');
  const metadata = preflightProjectAssetZip(bytes);
  if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');

  const zip = await JSZip.loadAsync(bytes, { checkCRC32: false, createFolders: false });
  const zipNames = Object.keys(zip.files);
  if (zipNames.length !== metadata.length || metadata.some((entry) => !zip.files[entry.name] || zip.files[entry.name].dir)) {
    zipFail('ASSET_BUNDLE_DIRECTORY_MISMATCH');
  }

  const entryByName = new Map(metadata.map((entry) => [entry.name, entry]));
  const manifestEntry = entryByName.get(PROJECT_ASSET_BUNDLE_MANIFEST_PATH);
  const manifestFile = zip.file(PROJECT_ASSET_BUNDLE_MANIFEST_PATH);
  if (!manifestEntry || !manifestFile) zipFail('ASSET_BUNDLE_MANIFEST_MISSING');

  const manifestBytes = await extractZipEntryBounded(manifestFile, MAX_ASSET_MANIFEST_BYTES, options.signal);
  if (manifestBytes.byteLength !== manifestEntry.uncompressedSize
    || calculateProjectAssetZipCrc32(manifestBytes) !== manifestEntry.crc32) {
    zipFail('ASSET_BUNDLE_CRC_MISMATCH');
  }

  let manifestValue: unknown;
  try {
    manifestValue = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes));
  } catch {
    zipFail('ASSET_BUNDLE_MANIFEST_INVALID');
  }
  const manifest = validateAssetManifest(manifestValue);
  validateSupportedManifest(manifest);

  if (manifest.assets.length !== metadata.length - 1) zipFail('ASSET_BUNDLE_DIRECTORY_MISMATCH');
  const result: ProjectAssetBundleFile[] = [];
  const availableAssetIds = new Set(manifest.assets.map((asset) => asset.id));
  for (const asset of manifest.assets) {
    if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
    const entry = entryByName.get(asset.path);
    const file = zip.file(asset.path);
    if (!entry || !file || entry.uncompressedSize !== asset.sizeBytes) {
      zipFail('ASSET_BUNDLE_DIRECTORY_MISMATCH');
    }

    const assetBytes = await extractZipEntryBounded(file, MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, options.signal);
    if (assetBytes.byteLength !== entry.uncompressedSize
      || calculateProjectAssetZipCrc32(assetBytes) !== entry.crc32) {
      zipFail('ASSET_BUNDLE_CRC_MISMATCH');
    }
    if (await sha256Hex(assetBytes) !== asset.sha256) zipFail('ASSET_CHECKSUM_MISMATCH');
    assertImportedFileMatchesAsset(asset, assetBytes, availableAssetIds);
    result.push({
      asset: { ...asset, source: 'project-import', importedAt: new Date().toISOString() },
      blob: new Blob([toOwnedArrayBuffer(assetBytes)], { type: asset.mimeType }),
    });
  }

  return { manifest, files: result };
}

export async function createProjectAssetBundle(
  manifestValue: unknown,
  blobsByAssetId: ReadonlyMap<string, Blob>,
  options: { signal?: AbortSignal } = {},
): Promise<Blob> {
  if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
  const manifest = validateAssetManifest(manifestValue);
  validateSupportedManifest(manifest);
  if (manifest.assets.length > MAX_PROJECT_ASSET_COUNT) zipFail('ASSET_BUNDLE_ENTRY_LIMIT');

  const availableAssetIds = new Set(manifest.assets.map((asset) => asset.id));
  const zip = new JSZip();
  const serializedManifest = serializeAssetManifest(manifest);
  if (new TextEncoder().encode(serializedManifest).byteLength > MAX_ASSET_MANIFEST_BYTES) {
    zipFail('ASSET_BUNDLE_MANIFEST_LIMIT');
  }
  zip.file(PROJECT_ASSET_BUNDLE_MANIFEST_PATH, serializedManifest, {
    createFolders: false,
    date: FIXED_ZIP_DATE,
  });

  let totalBytes = new TextEncoder().encode(serializedManifest).byteLength;
  for (const asset of manifest.assets) {
    if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
    const blob = blobsByAssetId.get(asset.id);
    if (!blob || blob.size !== asset.sizeBytes || blob.size > MAX_ASSET_FILE_BYTES
      || blob.size > MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES) {
      zipFail('ASSET_BUNDLE_FILE_INVALID');
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (await sha256Hex(bytes) !== asset.sha256) zipFail('ASSET_CHECKSUM_MISMATCH');
    if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
    assertImportedFileMatchesAsset(asset, bytes, availableAssetIds);
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_PROJECT_ASSET_BUNDLE_UNCOMPRESSED_BYTES
      || totalBytes > MAX_PROJECT_ASSET_BYTES) {
      zipFail('ASSET_BUNDLE_EXPANSION_LIMIT');
    }
    zip.file(asset.path, blob, { createFolders: false, date: FIXED_ZIP_DATE });
  }

  if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
  const archive = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
    mimeType: 'application/zip',
  });
  if (options.signal?.aborted) zipFail('ASSET_BUNDLE_ABORTED');
  if (archive.size > MAX_PROJECT_ASSET_BUNDLE_BYTES) zipFail('ASSET_BUNDLE_ARCHIVE_LIMIT');
  return archive;
}
