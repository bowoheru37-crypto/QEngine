import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateImportedAsset, MAX_ASSET_FILE_BYTES, MAX_PROJECT_ASSET_COUNT, limitAssetImportBatch, findDuplicateAssetByChecksum, hasProjectAssetCapacity, createAssetManifest, assertAssetManifestCloudSafe } from './assetPipeline.ts';
import { assertAssetBundleArchiveSize, MAX_ASSET_BUNDLE_ARCHIVE_BYTES, validateAssetBundleManifest } from './assetBundle.ts';

function file(name: string, bytes: number[]) {
  const blob = new Blob([new Uint8Array(bytes)]);
  return Object.assign(blob, { name });
}

describe('QEngine asset import batch limits', () => {
  it('bounds selected files to remaining project slots', () => {
    const files = Array.from({ length: MAX_PROJECT_ASSET_COUNT + 20 }, (_, index) => index);
    const result = limitAssetImportBatch(files, MAX_PROJECT_ASSET_COUNT - 3);
    assert.equal(result.accepted.length, MAX_PROJECT_ASSET_COUNT - 3);
    assert.equal(result.rejected, 23);
    assert.deepEqual(limitAssetImportBatch(files, 0), { accepted: [], rejected: files.length });
  });

  it('rejects invalid remaining capacity', () => {
    assert.throws(() => limitAssetImportBatch([], -1), /ASSET_IMPORT_CAPACITY_INVALID/);
    assert.throws(() => limitAssetImportBatch([], 1.5), /ASSET_IMPORT_CAPACITY_INVALID/);
  });
});

describe('QEngine project asset capacity', () => {
  it('keeps existing capacity boundaries explicit', () => {
    assert.equal(hasProjectAssetCapacity(0), true);
    assert.equal(hasProjectAssetCapacity(MAX_PROJECT_ASSET_COUNT - 1), true);
    assert.equal(hasProjectAssetCapacity(MAX_PROJECT_ASSET_COUNT), false);
    assert.throws(() => hasProjectAssetCapacity(-1), /ASSET_IMPORT_CAPACITY_INVALID/);
    assert.throws(() => hasProjectAssetCapacity(1.5), /ASSET_IMPORT_CAPACITY_INVALID/);
  });
});

describe('QEngine duplicate asset content policy', () => {
  it('detects identical bytes by SHA-256 even when filenames differ', () => {
    const existing = { id: 'asset-existing', name: 'hero.png', sha256: 'a'.repeat(64) } as any;
    assert.equal(findDuplicateAssetByChecksum([existing], 'a'.repeat(64)), existing);
    assert.equal(findDuplicateAssetByChecksum([existing], 'b'.repeat(64)), null);
  });

  it('rejects malformed checksums before duplicate lookup', () => {
    assert.throws(() => findDuplicateAssetByChecksum([], 'not-a-checksum'), /ASSET_CHECKSUM_INVALID/);
  });
});

describe('QEngine asset import validation', () => {
  it('accepts PNG and computes a SHA-256 checksum', async () => {
    const result = await validateImportedAsset(file('sprite.png', [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x00]));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.asset.kind, 'image');
    assert.equal(result.asset.format, 'png');
    assert.equal(result.asset.preview.available, true);
    assert.equal(result.asset.sha256.length, 64);
  });

  it('imports large binary assets without converting their full payload to an ASCII string', async () => {
    const bytes = new Uint8Array(8 * 1024 * 1024);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const largeFile = Object.assign(new Blob([bytes]), { name: 'large.png' });
    const result = await validateImportedAsset(largeFile);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.asset.format, 'png');
  });

  it('bounds GLTF buffer and image dependency metadata', async () => {
    const gltf = JSON.stringify({
      asset: { version: '2.0' },
      scenes: [],
      nodes: [],
      buffers: Array.from({ length: 257 }, (_, index) => ({ uri: 'buffer-' + index + '.bin' })),
    });
    const result = await validateImportedAsset(file('many-dependencies.gltf', [...new TextEncoder().encode(gltf)]));
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'GLTF_DEPENDENCY_LIMIT');
  });

  it('accepts animated GIF as image preview content', async () => {
    const result = await validateImportedAsset(file('loop.gif', [...new TextEncoder().encode('GIF89a'), 1, 0, 1, 0, 0]));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.asset.format, 'gif');
    assert.equal(result.asset.preview.mode, 'image');
  });

  it('rejects an extension/signature mismatch', async () => {
    const result = await validateImportedAsset(file('fake.png', [...new TextEncoder().encode('MZ')]));
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'ASSET_SIGNATURE_MISMATCH');
  });

  it('accepts structurally valid GLB v2 but does not claim a renderer exists', async () => {
    const json = JSON.stringify({ asset: { version: '2.0' }, scenes: [], nodes: [] });
    const paddedJson = json.padEnd(Math.ceil(json.length / 4) * 4, ' ');
    const jsonBytes = new TextEncoder().encode(paddedJson);
    const bytes = new Uint8Array(20 + jsonBytes.length);
    bytes.set([0x67,0x6c,0x54,0x46], 0);
    const view = new DataView(bytes.buffer);
    view.setUint32(4, 2, true);
    view.setUint32(8, bytes.length, true);
    view.setUint32(12, jsonBytes.length, true);
    view.setUint32(16, 0x4e4f534a, true);
    bytes.set(jsonBytes, 20);
    const result = await validateImportedAsset(file('model.glb', [...bytes]));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.asset.kind, 'model-3d');
    assert.equal(result.asset.validation, 'partial');
    assert.equal(result.asset.preview.available, false);
  });

  it('recognizes supported JPEG, WebP, audio and video signatures', async () => {
    const fixtures: Array<[string, number[], string]> = [
      ['photo.jpg', [0xff, 0xd8, 0xff, 0x00], 'jpeg'],
      ['texture.webp', [...new TextEncoder().encode('RIFF'), 0, 0, 0, 0, ...new TextEncoder().encode('WEBP')], 'webp'],
      ['voice.mp3', [...new TextEncoder().encode('ID3'), 0, 0, 0], 'mp3'],
      ['voice.wav', [...new TextEncoder().encode('RIFF'), 0, 0, 0, 0, ...new TextEncoder().encode('WAVE')], 'wav'],
      ['voice.ogg', [...new TextEncoder().encode('OggS'), 0], 'ogg'],
      ['clip.mp4', [0, 0, 0, 16, ...new TextEncoder().encode('ftyp'), 0, 0, 0, 0], 'mp4'],
      ['clip.webm', [0x1a, 0x45, 0xdf, 0xa3, 0x00], 'webm'],
    ];
    for (const [name, bytes, format] of fixtures) {
      const result = await validateImportedAsset(file(name, bytes));
      assert.equal(result.ok, true, name);
      if (result.ok) assert.equal(result.asset.format, format);
    }
  });

  it('accepts a safe SVG and rejects an invalid GLB header', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10v10z"/></svg>';
    const safe = await validateImportedAsset(file('icon.svg', [...new TextEncoder().encode(svg)]));
    assert.equal(safe.ok, true);
    if (safe.ok) assert.equal(safe.asset.preview.mode, 'image');

    const invalidGlb = await validateImportedAsset(file('broken.glb', [...new TextEncoder().encode('glTF')]));
    assert.equal(invalidGlb.ok, false);
    if (!invalidGlb.ok) assert.equal(invalidGlb.code, 'GLB_HEADER_INVALID');
  });

  it('recognizes FBX binary signature without claiming preview support', async () => {
    const header = [...new TextEncoder().encode('Kaydara FBX Binary  '), 0, 0x1a, 0];
    const result = await validateImportedAsset(file('model.fbx', header));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.asset.format, 'fbx');
    assert.equal(result.asset.preview.available, false);
  });

  it('blocks remote GLTF resources', async () => {
    const gltf = JSON.stringify({ asset: { version: '2.0' }, scenes: [], nodes: [], buffers: [{ uri: 'https://evil.example/buffer.bin' }] });
    const result = await validateImportedAsset(file('model.gltf', [...new TextEncoder().encode(gltf)]));
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, 'GLTF_UNSAFE_URI');
  });

  it('rejects SVG script, event handlers and external references', async () => {
    const cases = [
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      '<svg onload="alert(1)"></svg>',
      '<svg><image href="https://evil.example/a.png"/></svg>',
      '<svg><image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="/></svg>',
    ];
    for (const markup of cases) {
      const result = await validateImportedAsset(file('unsafe.svg', [...new TextEncoder().encode(markup)]));
      assert.equal(result.ok, false);
    }
  });

  it('accepts canonical scene, map and level documents as structural previews', async () => {
    const documents = [
      {
        name: 'main-scene.json',
        kind: 'scene',
        value: { schemaVersion: 'qengine.scene/v1', id: 'scene-main', name: 'Main', assetIds: [], nodes: [] },
      },
      {
        name: 'main-map.json',
        kind: 'map',
        value: { schemaVersion: 'qengine.map/v1', id: 'map-main', name: 'Main', width: 1, height: 1, tileSize: 16, assetIds: [], layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0] }] },
      },
      {
        name: 'main-level.json',
        kind: 'level',
        value: { schemaVersion: 'qengine.level/v1', id: 'level-main', name: 'Main', assetIds: [], entities: [] },
      },
    ];
    for (const document of documents) {
      const result = await validateImportedAsset(file(document.name, [...new TextEncoder().encode(JSON.stringify(document.value))]));
      assert.equal(result.ok, true, document.name);
      if (!result.ok) continue;
      assert.equal(result.asset.kind, document.kind);
      assert.equal(result.asset.preview.mode, 'json');
      assert.match(result.asset.preview.reason || '', /bukan simulasi runtime/);
    }
  });

  it('rejects malformed scene, map and level documents using canonical validators', async () => {
    const documents = [
      {
        name: 'bad-scene.json',
        expectedCode: 'SCENE_POSITION_INVALID',
        value: {
          schemaVersion: 'qengine.scene/v1', id: 'scene-bad', name: 'Bad Scene', assetIds: [],
          nodes: [{ id: 'root', name: 'Root', type: 'node', position: [null, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true }],
        },
      },
      {
        name: 'bad-map.json',
        expectedCode: 'MAP_TILES_INVALID',
        value: {
          schemaVersion: 'qengine.map/v1', id: 'map-bad', name: 'Bad Map', width: 2, height: 2, tileSize: 16, assetIds: [],
          layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0] }],
        },
      },
      {
        name: 'bad-level.json',
        expectedCode: 'LEVEL_ASSET_MISSING',
        value: {
          schemaVersion: 'qengine.level/v1', id: 'level-bad', name: 'Bad Level', assetIds: [],
          entities: [{ id: 'player', type: 'character.player', x: 0, y: 0, rotation: 0, assetId: 'missing-asset' }],
        },
      },
    ];
    for (const document of documents) {
      const result = await validateImportedAsset(file(document.name, [...new TextEncoder().encode(JSON.stringify(document.value))]));
      assert.equal(result.ok, false, document.name);
      if (!result.ok) assert.equal(result.code, document.expectedCode, document.name);
    }
  });

  it('rejects unsupported executable formats and over-limit files', async () => {
    const executable = await validateImportedAsset(file('payload.exe', [0x4d,0x5a,0x00]));
    assert.equal(executable.ok, false);
    const oversized = { name: 'large.png', size: MAX_ASSET_FILE_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) };
    const large = await validateImportedAsset(oversized);
    assert.equal(large.ok, false);
    if (!large.ok) assert.equal(large.code, 'ASSET_FILE_TOO_LARGE');
  });

  it('rejects encoded traversal, encoded separators and malformed GLTF resource URIs', async () => {
    const unsafeUris = [
      'textures/%2e%2e/private.bin',
      'textures%2f..%2fprivate.bin',
      'textures/%252e%252e/private.bin',
      'textures/%E0%A4%A.bin',
      'textures\\\\..\\\\private.bin',
    ];
    for (const uri of unsafeUris) {
      const gltf = JSON.stringify({ asset: { version: '2.0' }, scenes: [], nodes: [], buffers: [{ uri }] });
      const result = await validateImportedAsset(file('model.gltf', [...new TextEncoder().encode(gltf)]));
      assert.equal(result.ok, false, uri);
      if (!result.ok) assert.equal(result.code, 'GLTF_UNSAFE_URI', uri);
    }
  });

  it('marks GLTF with relative resources as partial without loading external URLs', async () => {
    const gltf = JSON.stringify({ asset: { version: '2.0' }, scenes: [], nodes: [], buffers: [{ uri: 'mesh.bin' }] });
    const result = await validateImportedAsset(file('model.gltf', [...new TextEncoder().encode(gltf)]));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.asset.validation, 'partial');
    assert.deepEqual(result.asset.dependencies, ['mesh.bin']);
  });

  it('bounds cloud manifest metadata before Firestore persistence', () => {
    assert.throws(() => assertAssetManifestCloudSafe(Array.from({ length: 201 }, () => 'legacy')), /ASSET_MANIFEST_LIMIT/);
    const manifest = createAssetManifest('project_1');
    manifest.references = Array.from({ length: 1000 }, () => ({
      assetId: 'asset_reference',
      ownerType: 'scene' as const,
      ownerId: 'x'.repeat(128),
      role: 'y'.repeat(120),
    }));
    assert.throws(() => assertAssetManifestCloudSafe(manifest), /ASSET_MANIFEST_CLOUD_SIZE_LIMIT/);
  });

  it('creates a versioned empty project manifest', () => {
    const manifest = createAssetManifest('project_1');
    assert.equal(manifest.schemaVersion, 'qengine.assets/v1');
    assert.deepEqual(manifest.assets, []);
    assert.deepEqual(manifest.references, []);
  });
});


describe('QEngine asset bundle archive size limits', () => {
  it('allows bounded ZIP framing overhead and rejects oversized containers', () => {
    assert.ok(MAX_ASSET_BUNDLE_ARCHIVE_BYTES > 200 * 1024 * 1024);
    assert.doesNotThrow(() => assertAssetBundleArchiveSize(MAX_ASSET_BUNDLE_ARCHIVE_BYTES));
    assert.throws(() => assertAssetBundleArchiveSize(MAX_ASSET_BUNDLE_ARCHIVE_BYTES + 1), /ASSET_BUNDLE_SIZE_INVALID/);
    assert.throws(() => assertAssetBundleArchiveSize(0), /ASSET_BUNDLE_SIZE_INVALID/);
  });
});

describe('QEngine asset bundle manifest validation', () => {
  const validAsset = () => ({
    id: 'asset_12345678-1234-1234-1234-123456789012',
    name: 'sprite.png',
    path: 'assets/image/asset_12345678-1234-1234-1234-123456789012.png',
    kind: 'image',
    format: 'png',
    mimeType: 'image/png',
    sizeBytes: 8,
    sha256: 'a'.repeat(64),
    importedAt: '2026-12-13T00:00:00.000Z',
    source: 'project-import',
    validation: 'validated',
    preview: { available: true, mode: 'image' },
    dependencies: [],
  });
  const validManifest = () => ({
    schemaVersion: 'qengine.assets/v1',
    projectId: 'project_test',
    updatedAt: '2026-12-13T00:00:00.000Z',
    assets: [validAsset()],
    references: [{ assetId: 'asset_12345678-1234-1234-1234-123456789012', ownerType: 'scene', ownerId: 'scene_main', role: 'texture' }],
  });

  it('accepts a complete valid manifest with bounded references', () => {
    const manifest = validateAssetBundleManifest(validManifest());
    assert.equal(manifest.assets.length, 1);
    assert.equal(manifest.references.length, 1);
  });

  it('rejects invalid format, kind, size, checksum and preview metadata', () => {
    const mutations = [
      (asset: any) => { asset.format = 'exe'; },
      (asset: any) => { asset.kind = 'script'; },
      (asset: any) => { asset.sizeBytes = MAX_ASSET_FILE_BYTES + 1; },
      (asset: any) => { asset.sha256 = 'not-a-checksum'; },
      (asset: any) => { asset.preview.available = 'yes'; },
      (asset: any) => { asset.preview.mode = 'html'; },
      (asset: any) => { asset.validation = 'trusted'; },
      (asset: any) => { asset.dependencies = ['https://evil.example/payload.bin']; },
      (asset: any) => { asset.dependencies = ['textures/%2e%2e/private.bin']; },
    ];
    for (const mutate of mutations) {
      const manifest = validManifest();
      mutate(manifest.assets[0]);
      assert.throws(() => validateAssetBundleManifest(manifest));
    }
  });

  it('rejects malformed references, duplicate IDs and oversized metadata', () => {
    const badReference = validManifest();
    badReference.references[0].ownerId = '../outside';
    assert.throws(() => validateAssetBundleManifest(badReference), /ASSET_BUNDLE_REFERENCE_INVALID/);

    const duplicate = validManifest();
    duplicate.assets.push({ ...duplicate.assets[0] });
    assert.throws(() => validateAssetBundleManifest(duplicate), /ASSET_BUNDLE_DUPLICATE/);

    const tooLarge = validManifest();
    tooLarge.assets[0].name = 'x'.repeat(121);
    assert.throws(() => validateAssetBundleManifest(tooLarge), /ASSET_BUNDLE_ASSET_INVALID/);
  });
});
