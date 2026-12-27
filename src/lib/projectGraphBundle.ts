import JSZip from 'jszip';
import type { QEngineAssetFormat, QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets';
import {
  MAX_ASSET_FILE_BYTES,
  MAX_ASSET_MANIFEST_BYTES,
  MAX_PROJECT_ASSET_BYTES,
  MAX_PROJECT_ASSET_COUNT,
  validateAssetManifest,
} from './assetManifest';
import { MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES } from './projectAssetImport';
import {
  assertImportedFileMatchesAsset,
  calculateProjectAssetZipCrc32,
  extractZipEntryBounded,
  preflightProjectAssetZip,
  PROJECT_ASSET_BUNDLE_MANIFEST_PATH,
  PROJECT_GRAPH_BUNDLE_PATH,
  MAX_PROJECT_ASSET_BUNDLE_BYTES,
  MAX_PROJECT_ASSET_BUNDLE_UNCOMPRESSED_BYTES,
  sha256Hex,
  toOwnedArrayBuffer,
} from './projectAssetBundle';
import {
  MAX_PROJECT_GRAPH_BYTES,
  parseProjectGraph,
  serializeProjectGraph,
  validateProjectGraph,
  type QEngineProjectGraphV1,
} from './projectGraph';

const SUPPORTED_GRAPH_BUNDLE_FORMATS = new Set<QEngineAssetFormat>(['png', 'webp', 'gif', 'svg', 'mp3', 'ogg', 'wav', 'json']);
const FIXED_ZIP_DATE = new Date('2000-01-01T00:00:00.000Z');

export interface ProjectGraphBundleFile {
  asset: QEngineAssetRecord;
  blob: Blob;
}

export interface ParsedProjectGraphBundle {
  graph: QEngineProjectGraphV1;
  files: ProjectGraphBundleFile[];
}

function graphBundleFail(code: string): never {
  throw new Error(code);
}

function validateGraphBundleManifest(manifestInput: unknown): QEngineAssetManifestV1 {
  const manifest = validateAssetManifest(manifestInput);
  if (manifest.assets.length > MAX_PROJECT_ASSET_COUNT) graphBundleFail('PROJECT_GRAPH_BUNDLE_ENTRY_LIMIT');
  for (const asset of manifest.assets) {
    if (!SUPPORTED_GRAPH_BUNDLE_FORMATS.has(asset.format)
      || !(['image', 'audio'].includes(asset.kind) || (asset.kind === 'project' && asset.format === 'json'))) {
      graphBundleFail('PROJECT_GRAPH_BUNDLE_FORMAT_UNSUPPORTED');
    }
    if (asset.dependencies.length > 0) graphBundleFail('PROJECT_GRAPH_BUNDLE_DEPENDENCIES_UNSUPPORTED');
  }
  return manifest;
}

/**
 * Export a complete versioned graph plus every referenced local binary asset.
 * ZIP layout retains the hardened asset-bundle paths and adds qengine-project.json.
 */
export async function createProjectGraphBundle(
  graphInput: unknown,
  blobsByAssetId: ReadonlyMap<string, Blob>,
  options: { signal?: AbortSignal } = {},
): Promise<Blob> {
  if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
  const graph = validateProjectGraph(graphInput);
  const manifest = validateGraphBundleManifest(graph.assetManifest);
  const serializedGraph = serializeProjectGraph(graph);
  const serializedManifest = JSON.stringify(manifest);
  const graphBytes = new TextEncoder().encode(serializedGraph);
  const manifestBytes = new TextEncoder().encode(serializedManifest);
  if (graphBytes.byteLength > MAX_PROJECT_GRAPH_BYTES) graphBundleFail('PROJECT_GRAPH_BUNDLE_GRAPH_LIMIT');
  if (manifestBytes.byteLength > MAX_ASSET_MANIFEST_BYTES) graphBundleFail('PROJECT_GRAPH_BUNDLE_MANIFEST_LIMIT');

  const zip = new JSZip();
  zip.file(PROJECT_ASSET_BUNDLE_MANIFEST_PATH, serializedManifest, {
    createFolders: false,
    date: FIXED_ZIP_DATE,
  });
  zip.file(PROJECT_GRAPH_BUNDLE_PATH, serializedGraph, {
    createFolders: false,
    date: FIXED_ZIP_DATE,
  });

  const availableAssetIds = new Set(manifest.assets.map((asset) => asset.id));
  let totalBytes = graphBytes.byteLength + manifestBytes.byteLength;
  for (const asset of manifest.assets) {
    if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
    const blob = blobsByAssetId.get(asset.id);
    if (!blob || blob.size !== asset.sizeBytes || blob.size > MAX_ASSET_FILE_BYTES
      || blob.size > MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES) {
      graphBundleFail('PROJECT_GRAPH_BUNDLE_FILE_INVALID');
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (await sha256Hex(bytes) !== asset.sha256) graphBundleFail('ASSET_CHECKSUM_MISMATCH');
    if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
    assertImportedFileMatchesAsset(asset, bytes, availableAssetIds);
    totalBytes += bytes.byteLength;
    if (!Number.isSafeInteger(totalBytes) || totalBytes > MAX_PROJECT_ASSET_BUNDLE_UNCOMPRESSED_BYTES
      || totalBytes > MAX_PROJECT_ASSET_BYTES) {
      graphBundleFail('PROJECT_GRAPH_BUNDLE_EXPANSION_LIMIT');
    }
    zip.file(asset.path, blob, { createFolders: false, date: FIXED_ZIP_DATE });
  }

  if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
  const archive = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
    mimeType: 'application/zip',
  });
  if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
  if (archive.size > MAX_PROJECT_ASSET_BUNDLE_BYTES) graphBundleFail('PROJECT_GRAPH_BUNDLE_ARCHIVE_LIMIT');
  return archive;
}

/** Parse and verify graph metadata and all binary payloads before the caller persists anything. */
export async function parseProjectGraphBundle(
  input: Blob,
  options: { signal?: AbortSignal } = {},
): Promise<ParsedProjectGraphBundle> {
  if (!(input instanceof Blob) || input.size <= 0 || input.size > MAX_PROJECT_ASSET_BUNDLE_BYTES) {
    graphBundleFail('PROJECT_GRAPH_BUNDLE_ARCHIVE_LIMIT');
  }
  if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
  const bytes = new Uint8Array(await input.arrayBuffer());
  if (bytes.byteLength !== input.size) graphBundleFail('PROJECT_GRAPH_BUNDLE_ARCHIVE_INVALID');
  const metadata = preflightProjectAssetZip(bytes);
  if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');

  const entryByName = new Map(metadata.map((entry) => [entry.name, entry]));
  const graphEntry = entryByName.get(PROJECT_GRAPH_BUNDLE_PATH);
  const manifestEntry = entryByName.get(PROJECT_ASSET_BUNDLE_MANIFEST_PATH);
  if (!graphEntry || !manifestEntry) graphBundleFail('PROJECT_GRAPH_BUNDLE_GRAPH_MISSING');

  const zip = await JSZip.loadAsync(bytes, { checkCRC32: false, createFolders: false });
  const zipNames = Object.keys(zip.files);
  if (zipNames.length !== metadata.length
    || metadata.some((entry) => !zip.files[entry.name] || zip.files[entry.name].dir)) {
    graphBundleFail('PROJECT_GRAPH_BUNDLE_DIRECTORY_MISMATCH');
  }

  const manifestFile = zip.file(PROJECT_ASSET_BUNDLE_MANIFEST_PATH);
  const graphFile = zip.file(PROJECT_GRAPH_BUNDLE_PATH);
  if (!manifestFile || !graphFile) graphBundleFail('PROJECT_GRAPH_BUNDLE_GRAPH_MISSING');

  const manifestBytes = await extractZipEntryBounded(manifestFile, MAX_ASSET_MANIFEST_BYTES, options.signal);
  if (manifestBytes.byteLength !== manifestEntry.uncompressedSize
    || calculateProjectAssetZipCrc32(manifestBytes) !== manifestEntry.crc32) {
    graphBundleFail('ASSET_BUNDLE_CRC_MISMATCH');
  }
  const graphBytes = await extractZipEntryBounded(graphFile, MAX_PROJECT_GRAPH_BYTES, options.signal);
  if (graphBytes.byteLength !== graphEntry.uncompressedSize
    || calculateProjectAssetZipCrc32(graphBytes) !== graphEntry.crc32) {
    graphBundleFail('ASSET_BUNDLE_CRC_MISMATCH');
  }

  let manifestValue: unknown;
  try {
    manifestValue = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifestBytes));
  } catch {
    graphBundleFail('ASSET_BUNDLE_MANIFEST_INVALID');
  }
  const manifest = validateGraphBundleManifest(manifestValue);
  const graph = parseProjectGraph(new TextDecoder('utf-8', { fatal: true }).decode(graphBytes));
  if (graph.projectId !== manifest.projectId || JSON.stringify(graph.assetManifest) !== JSON.stringify(manifest)) {
    graphBundleFail('PROJECT_GRAPH_BUNDLE_MANIFEST_MISMATCH');
  }
  if (manifest.assets.length !== metadata.length - 2) {
    graphBundleFail('PROJECT_GRAPH_BUNDLE_DIRECTORY_MISMATCH');
  }

  const files: ProjectGraphBundleFile[] = [];
  const availableAssetIds = new Set(manifest.assets.map((asset) => asset.id));
  for (const asset of manifest.assets) {
    if (options.signal?.aborted) graphBundleFail('PROJECT_GRAPH_BUNDLE_ABORTED');
    const entry = entryByName.get(asset.path);
    const file = zip.file(asset.path);
    if (!entry || !file || entry.uncompressedSize !== asset.sizeBytes) {
      graphBundleFail('PROJECT_GRAPH_BUNDLE_DIRECTORY_MISMATCH');
    }
    const assetBytes = await extractZipEntryBounded(file, MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, options.signal);
    if (assetBytes.byteLength !== entry.uncompressedSize
      || calculateProjectAssetZipCrc32(assetBytes) !== entry.crc32) {
      graphBundleFail('ASSET_BUNDLE_CRC_MISMATCH');
    }
    if (await sha256Hex(assetBytes) !== asset.sha256) graphBundleFail('ASSET_CHECKSUM_MISMATCH');
    assertImportedFileMatchesAsset(asset, assetBytes, availableAssetIds);
    files.push({
      asset,
      blob: new Blob([toOwnedArrayBuffer(assetBytes)], { type: asset.mimeType }),
    });
  }

  return { graph, files };
}
