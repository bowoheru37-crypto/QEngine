import { Buffer } from 'node:buffer';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  calculateProjectAssetZipCrc32,
  extractZipEntryBounded,
  createProjectAssetBundle,
  parseProjectAssetBundle,
  preflightProjectAssetZip,
  PROJECT_ASSET_BUNDLE_MANIFEST_PATH,
} from './projectAssetBundle.ts';
import type { QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets';

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  localName?: string;
  flags?: number;
  method?: number;
  crc32?: number;
  compressedSize?: number;
  uncompressedSize?: number;
  localOffset?: number;
  madeBy?: number;
  externalAttributes?: number;
}

function crc32(bytes: Uint8Array): number {
  return calculateProjectAssetZipCrc32(bytes);
}

function storedZip(entries: ZipEntryInput[]): Uint8Array {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const localName = Buffer.from(entry.localName ?? entry.name, 'utf8');
    const centralName = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const flags = entry.flags ?? 0x0800;
    const method = entry.method ?? 0;
    const checksum = entry.crc32 ?? crc32(data);
    const compressedSize = entry.compressedSize ?? data.byteLength;
    const uncompressedSize = entry.uncompressedSize ?? data.byteLength;
    const localOffset = entry.localOffset ?? offset;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressedSize, 18);
    local.writeUInt32LE(uncompressedSize, 22);
    local.writeUInt16LE(localName.byteLength, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, localName, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(entry.madeBy ?? 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressedSize, 20);
    central.writeUInt32LE(uncompressedSize, 24);
    central.writeUInt16LE(centralName.byteLength, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt32LE(entry.externalAttributes ?? 0, 38);
    central.writeUInt32LE(localOffset, 42);
    centralParts.push(central, centralName);

    offset += local.byteLength + localName.byteLength + data.byteLength;
  }

  const localBytes = Buffer.concat(localParts);
  const centralBytes = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBytes.byteLength, 12);
  eocd.writeUInt32LE(localBytes.byteLength, 16);
  eocd.writeUInt16LE(0, 20);
  return Uint8Array.from(Buffer.concat([localBytes, centralBytes, eocd]));
}

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const PNG_BYTES = Uint8Array.from(Buffer.from(PNG_BASE64, 'base64'));
const JPEG_BYTES = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAABAAEDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgq+iPBP/Z', 'base64'));
const ASSET_ID = 'asset_12345678-1234-1234-1234-123456789012';
const NOW = '2026-12-14T00:00:00.000Z';

function toOwnedArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', toOwnedArrayBuffer(bytes));
  return Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, '0')).join('');
}

async function bundleManifest(sha?: string): Promise<QEngineAssetManifestV1> {
  const asset: QEngineAssetRecord = {
    id: ASSET_ID,
    name: 'sprite.png',
    path: `assets/image/${ASSET_ID}.png`,
    kind: 'image',
    format: 'png',
    mimeType: 'image/png',
    sizeBytes: PNG_BYTES.byteLength,
    sha256: sha || await sha256(PNG_BYTES),
    importedAt: NOW,
    source: 'user-import',
    validation: 'partial',
    preview: { available: true, mode: 'image' },
    dependencies: [],
    width: 1,
    height: 1,
  };
  return {
    schemaVersion: 'qengine.assets/v1',
    projectId: 'project_bundle_test',
    updatedAt: NOW,
    assets: [asset],
    references: [],
  };
}

describe('bounded project asset ZIP preflight', () => {
  it('accepts a canonical stored archive with one manifest and one supported asset', () => {
    const bytes = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') },
      { name: `assets/image/${ASSET_ID}.png`, data: PNG_BYTES },
    ]);
    const entries = preflightProjectAssetZip(bytes);
    assert.deepEqual(entries.map((entry) => entry.name), [
      PROJECT_ASSET_BUNDLE_MANIFEST_PATH,
      `assets/image/${ASSET_ID}.png`,
    ]);
    assert.equal(entries[1].uncompressedSize, PNG_BYTES.byteLength);
    assert.equal(entries[1].method, 0);
  });

  it('rejects traversal, absolute, backslash and encoded-separator paths', () => {
    const unsafe = [
      '../payload.bin',
      '/assets/image/payload.png',
      'assets\\image\\payload.png',
      'assets/image/%2e%2e/payload.png',
      'assets/audio/%2froot.ogg',
    ];
    for (const name of unsafe) {
      const bytes = storedZip([
        { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') },
        { name, data: PNG_BYTES },
      ]);
      assert.throws(() => preflightProjectAssetZip(bytes), /ASSET_BUNDLE_PATH_INVALID/, name);
    }
  });

  it('rejects duplicate paths using case-insensitive comparison', () => {
    const bytes = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') },
      { name: `assets/image/${ASSET_ID}.png`, data: PNG_BYTES },
      { name: `assets/image/${ASSET_ID.toUpperCase()}.PNG`, data: PNG_BYTES },
    ]);
    assert.throws(() => preflightProjectAssetZip(bytes), /ASSET_BUNDLE_DUPLICATE_PATH/);
  });

  it('rejects encrypted entries, unsupported compression and symlinks', () => {
    const base = { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') };
    assert.throws(() => preflightProjectAssetZip(storedZip([{ ...base, flags: 0x0801 }])), /ASSET_BUNDLE_FLAGS_UNSUPPORTED/);
    assert.throws(() => preflightProjectAssetZip(storedZip([{ ...base, method: 12 }])), /ASSET_BUNDLE_COMPRESSION_UNSUPPORTED/);
    assert.throws(() => preflightProjectAssetZip(storedZip([{
      ...base,
      madeBy: (3 << 8) | 20,
      externalAttributes: 0xa000 * 65_536,
    }])), /ASSET_BUNDLE_FILE_TYPE_UNSUPPORTED/);
  });

  it('rejects ZIP64 sentinels and unbounded expansion ratios', () => {
    const base = { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new Uint8Array([1, 2, 3]) };
    const zip64 = storedZip([{ ...base, uncompressedSize: 0xffffffff }]);
    assert.throws(() => preflightProjectAssetZip(zip64), /ASSET_BUNDLE_ZIP64_UNSUPPORTED/);

    const ratio = storedZip([{ ...base, method: 8, compressedSize: 1, uncompressedSize: 100_000 }]);
    assert.throws(() => preflightProjectAssetZip(ratio), /ASSET_BUNDLE_EXPANSION_LIMIT/);
  });

  it('rejects local/central filename disagreement and overlapping local records', () => {
    const mismatch = storedZip([{
      name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH,
      localName: 'qengine-other.json',
      data: new TextEncoder().encode('{}'),
    }]);
    assert.throws(() => preflightProjectAssetZip(mismatch), /ASSET_BUNDLE_LOCAL_HEADER_MISMATCH/);

    const overlap = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') },
      { name: `assets/image/${ASSET_ID}.png`, data: PNG_BYTES, localOffset: 0 },
    ]);
    assert.throws(() => preflightProjectAssetZip(overlap), /ASSET_BUNDLE_LOCAL_HEADER_MISMATCH/);
  });

  it('rejects missing manifest, malformed EOCD and invalid archive size', () => {
    const missingManifest = storedZip([{ name: `assets/image/${ASSET_ID}.png`, data: PNG_BYTES }]);
    assert.throws(() => preflightProjectAssetZip(missingManifest), /ASSET_BUNDLE_DIRECTORY_INVALID/);
    assert.throws(() => preflightProjectAssetZip(new Uint8Array([1, 2, 3])), /ASSET_BUNDLE_ARCHIVE_LIMIT/);
    const truncated = storedZip([{ name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode('{}') }]).slice(0, -4);
    assert.throws(() => preflightProjectAssetZip(truncated), /ASSET_BUNDLE_DIRECTORY_INVALID/);
  });
});

function midiSmfBundleFixture(): Uint8Array {
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 13,
    0, 0x90, 60, 100, 0x83, 0x60, 0x80, 60, 0, 0, 0xff, 0x2f, 0,
  ]);
}

describe('QEngine project asset bundle import/export', () => {
  it('round-trips validated JPEG image bytes and image preview metadata through the project ZIP bundle', async () => {
    const imageAsset: QEngineAssetRecord = {
      id: ASSET_ID,
      name: 'portrait.jpg',
      path: `assets/image/${ASSET_ID}.jpeg`,
      kind: 'image',
      format: 'jpeg',
      mimeType: 'image/jpeg',
      sizeBytes: JPEG_BYTES.byteLength,
      sha256: await sha256(JPEG_BYTES),
      importedAt: NOW,
      source: 'user-import',
      validation: 'validated',
      preview: { available: true, mode: 'image' },
      dependencies: [],
      width: 1,
      height: 1,
    };
    const manifest: QEngineAssetManifestV1 = {
      schemaVersion: 'qengine.assets/v1',
      projectId: 'project_jpeg_roundtrip',
      updatedAt: NOW,
      assets: [imageAsset],
      references: [],
    };
    const archive = await createProjectAssetBundle(
      manifest,
      new Map([[ASSET_ID, new Blob([toOwnedArrayBuffer(JPEG_BYTES)], { type: 'image/jpeg' })]]),
    );
    const parsed = await parseProjectAssetBundle(archive);
    assert.equal(parsed.files.length, 1);
    assert.equal(parsed.files[0].asset.format, 'jpeg');
    assert.deepEqual(parsed.files[0].asset.preview, { available: true, mode: 'image' });
    assert.equal(parsed.files[0].blob.type, 'image/jpeg');
    assert.deepEqual(
      Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())),
      Array.from(JPEG_BYTES),
    );
  });

  it('round-trips validated AAC audio through the project ZIP bundle', async () => {
    const aacBytes = new Uint8Array([0xff, 0xf1, 0x50, 0x80, 0x00, 0xff, 0xfc]);
    const audioAsset: QEngineAssetRecord = {
      id: ASSET_ID,
      name: 'music.aac',
      path: `assets/audio/${ASSET_ID}.aac`,
      kind: 'audio',
      format: 'aac',
      mimeType: 'audio/aac',
      sizeBytes: aacBytes.byteLength,
      sha256: await sha256(aacBytes),
      importedAt: NOW,
      source: 'user-import',
      validation: 'validated',
      preview: { available: true, mode: 'audio' },
      dependencies: [],
    };
    const manifest: QEngineAssetManifestV1 = {
      schemaVersion: 'qengine.assets/v1',
      projectId: 'project_aac_roundtrip',
      updatedAt: NOW,
      assets: [audioAsset],
      references: [],
    };
    const archive = await createProjectAssetBundle(
      manifest,
      new Map([[ASSET_ID, new Blob([toOwnedArrayBuffer(aacBytes)], { type: 'audio/aac' })]]),
    );
    const parsed = await parseProjectAssetBundle(archive);
    assert.equal(parsed.files.length, 1);
    assert.equal(parsed.files[0].asset.format, 'aac');
    assert.equal(parsed.files[0].blob.type, 'audio/aac');
    assert.deepEqual(
      Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())),
      Array.from(aacBytes),
    );
  });

  it('round-trips validated Standard MIDI File event data with lightweight preview metadata', async () => {
    const midiBytes = midiSmfBundleFixture();
    const midiAsset: QEngineAssetRecord = {
      id: ASSET_ID,
      name: 'score.mid',
      path: `assets/midi/${ASSET_ID}.midi`,
      kind: 'midi',
      format: 'midi',
      mimeType: 'audio/midi',
      sizeBytes: midiBytes.byteLength,
      sha256: await sha256(midiBytes),
      importedAt: NOW,
      source: 'user-import',
      validation: 'validated',
      preview: { available: true, mode: 'midi' },
      dependencies: [],
      durationMs: 500,
    };
    const manifest: QEngineAssetManifestV1 = {
      schemaVersion: 'qengine.assets/v1',
      projectId: 'project_midi_roundtrip',
      updatedAt: NOW,
      assets: [midiAsset],
      references: [],
    };
    const archive = await createProjectAssetBundle(
      manifest,
      new Map([[ASSET_ID, new Blob([toOwnedArrayBuffer(midiBytes)], { type: 'audio/midi' })]]),
    );
    const parsed = await parseProjectAssetBundle(archive);
    assert.equal(parsed.files[0].asset.kind, 'midi');
    assert.equal(parsed.files[0].asset.format, 'midi');
    assert.deepEqual(parsed.files[0].asset.preview, { available: true, mode: 'midi' });
    assert.equal(parsed.files[0].blob.type, 'audio/midi');
    assert.deepEqual(
      Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())),
      Array.from(midiBytes),
    );
  });

  it('imports a standard DEFLATE archive emitted by JSZip', async () => {
    const manifest = await bundleManifest();
    const zip = new JSZip();
    zip.file(PROJECT_ASSET_BUNDLE_MANIFEST_PATH, JSON.stringify(manifest), { createFolders: false });
    zip.file(manifest.assets[0].path, PNG_BYTES, { createFolders: false });
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    const inspected = preflightProjectAssetZip(bytes);
    assert.ok(inspected.every((entry) => entry.method === 8));
    const parsed = await parseProjectAssetBundle(new Blob([toOwnedArrayBuffer(bytes)]));
    assert.equal(parsed.files.length, 1);
    assert.equal(parsed.files[0].asset.sha256, manifest.assets[0].sha256);
    assert.deepEqual(Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())), Array.from(PNG_BYTES));
  });

  it('round-trips a supported asset with stable metadata, checksum and bytes', async () => {
    const manifest = await bundleManifest();
    const archive = await createProjectAssetBundle(manifest, new Map([[ASSET_ID, new Blob([PNG_BYTES], { type: 'image/png' })]]));
    const parsed = await parseProjectAssetBundle(archive);
    assert.equal(parsed.manifest.schemaVersion, 'qengine.assets/v1');
    assert.equal(parsed.manifest.projectId, manifest.projectId);
    assert.equal(parsed.files.length, 1);
    assert.equal(parsed.files[0].asset.id, ASSET_ID);
    assert.equal(parsed.files[0].asset.source, 'project-import');
    assert.deepEqual(
      Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())),
      Array.from(PNG_BYTES),
    );
  });

  it('rejects CRC tampering even when the local and central headers agree', async () => {
    const manifest = await bundleManifest();
    const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));
    const tamperedCrc = crc32(PNG_BYTES) ^ 0x01;
    const bytes = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: manifestBytes },
      { name: manifest.assets[0].path, data: PNG_BYTES, crc32: tamperedCrc },
    ]);
    await assert.rejects(() => parseProjectAssetBundle(new Blob([toOwnedArrayBuffer(bytes)])), /ASSET_BUNDLE_CRC_MISMATCH/);
  });

  it('rejects checksum mismatch and bundle references not yet persisted by the local library', async () => {
    const wrongManifest = await bundleManifest('0'.repeat(64));
    const wrongArchive = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode(JSON.stringify(wrongManifest)) },
      { name: wrongManifest.assets[0].path, data: PNG_BYTES },
    ]);
    await assert.rejects(
      () => parseProjectAssetBundle(new Blob([toOwnedArrayBuffer(wrongArchive)])),
      /ASSET_CHECKSUM_MISMATCH/,
    );

    const referenced = await bundleManifest();
    referenced.references = [{
      assetId: ASSET_ID,
      ownerType: 'game',
      ownerId: 'game_main',
      role: 'sprite',
    }];
    await assert.rejects(() => createProjectAssetBundle(referenced, new Map()), /ASSET_BUNDLE_REFERENCES_UNSUPPORTED/);
  });

  it('rejects additional unreferenced entries instead of silently importing payloads', async () => {
    const manifest = await bundleManifest();
    const bytes = storedZip([
      { name: PROJECT_ASSET_BUNDLE_MANIFEST_PATH, data: new TextEncoder().encode(JSON.stringify(manifest)) },
      { name: manifest.assets[0].path, data: PNG_BYTES },
      { name: 'assets/audio/extra.ogg', data: new Uint8Array([1, 2, 3]) },
    ]);
    await assert.rejects(() => parseProjectAssetBundle(new Blob([toOwnedArrayBuffer(bytes)])), /ASSET_BUNDLE_DIRECTORY_MISMATCH/);
  });

  it('honors an already-aborted signal before reading archive data', async () => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      () => parseProjectAssetBundle(new Blob([new Uint8Array([1])]), { signal: controller.signal }),
      /ASSET_BUNDLE_ABORTED/,
    );
  });
});


describe('project asset ZIP stream cancellation', () => {
  it('stops an in-flight entry stream when its AbortSignal fires', async () => {
    const controller = new AbortController();
    const handlers = new Map<string, (value?: unknown) => void>();
    let paused = false;
    const stream = {
      on(event: string, callback: (value?: unknown) => void) {
        handlers.set(event, callback);
        return this;
      },
      pause() {
        paused = true;
      },
      resume() {
        handlers.get('data')?.(new Uint8Array([1, 2, 3]));
        controller.abort();
      },
    };
    const fakeFile = { internalStream: () => stream } as never;

    await assert.rejects(
      () => extractZipEntryBounded(fakeFile, 16, controller.signal),
      /ASSET_BUNDLE_ABORTED/,
    );
    assert.equal(paused, true);
  });

  it('stops consuming an entry as soon as its uncompressed byte limit is exceeded', async () => {
    const handlers = new Map<string, (value?: unknown) => void>();
    let paused = false;
    const stream = {
      on(event: string, callback: (value?: unknown) => void) {
        handlers.set(event, callback);
        return this;
      },
      pause() {
        paused = true;
      },
      resume() {
        handlers.get('data')?.(new Uint8Array(8));
      },
    };
    const fakeFile = { internalStream: () => stream } as never;

    await assert.rejects(
      () => extractZipEntryBounded(fakeFile, 4),
      /ASSET_BUNDLE_ENTRY_LIMIT/,
    );
    assert.equal(paused, true);
  });
});

describe('PBR metadata project asset bundle integration', () => {
  it('round-trips the canonical PBR set metadata record with its referenced maps', async () => {
  const base = await bundleManifest();
  const mapAsset = base.assets[0];
  const roles = ['albedo', 'normal', 'orm', 'curvature', 'weathering', 'height'];
  const embeddedManifest: QEngineAssetManifestV1 = {
    ...base,
    references: roles.map((role) => ({
      assetId: mapAsset.id,
      ownerType: 'game',
      ownerId: 'game_pbr_fixture',
      role: `pbr.stone.desertRace.42.${role}`,
    })),
  };
  const metadataBytes = new TextEncoder().encode(JSON.stringify(embeddedManifest));
  const metadataSha = await sha256(metadataBytes);
  const metadataId = `asset_${metadataSha.slice(0, 32)}`;
  const metadataAsset: QEngineAssetRecord = {
    id: metadataId,
    name: 'qengine-pbrset-stone-desertRace-42.json',
    path: `assets/project/${metadataId}.json`,
    kind: 'project',
    format: 'json',
    mimeType: 'application/json',
    sizeBytes: metadataBytes.byteLength,
    sha256: metadataSha,
    importedAt: NOW,
    source: 'generated',
    validation: 'validated',
    preview: { available: true, mode: 'json' },
    dependencies: [],
  };
  const outerManifest: QEngineAssetManifestV1 = {
    ...base,
    assets: [mapAsset, metadataAsset],
    references: [],
  };
  const mapBlob = new Blob([toOwnedArrayBuffer(PNG_BYTES)], { type: 'image/png' });
  const metadataBlob = new Blob([toOwnedArrayBuffer(metadataBytes)], { type: 'application/json' });
  const archive = await createProjectAssetBundle(
    outerManifest,
    new Map([[mapAsset.id, mapBlob], [metadataAsset.id, metadataBlob]]),
  );
  const parsed = await parseProjectAssetBundle(archive);
  assert.equal(parsed.files.length, 2);
  assert.ok(parsed.files.some((file) => file.asset.kind === 'project' && file.asset.format === 'json'));
  assert.equal(parsed.files.find((file) => file.asset.id === metadataAsset.id)?.blob.size, metadataBytes.byteLength);

  const orphanedManifest: QEngineAssetManifestV1 = { ...outerManifest, assets: [metadataAsset] };
  await assert.rejects(
    () => createProjectAssetBundle(orphanedManifest, new Map([[metadataAsset.id, metadataBlob]])),
    /ASSET_BUNDLE_ASSET_METADATA_MISMATCH/,
  );
  });
});
