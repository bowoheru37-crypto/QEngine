import {
  getAssetMimeType,
  isQEngineAssetFormat,
  isQEngineAssetKind,
  isValidAssetKindFormatCombination,
} from '../types/assets';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ASSET_FILE_BYTES,
  MAX_PROJECT_ASSET_BYTES,
  migrateLegacyAssetManifest,
  serializeAssetManifest,
  validateAssetManifest,
} from './assetManifest.ts';
import {
  collectWorldAssetReferences,
  hasMigratedLegacyGameAssetReferences,
  migrateLegacyGameAssetReferences,
  reconcileProjectWorldReferences,
  resolveLegacyGameAssetReference,
} from './projectAssetReferences.ts';

const asset = (overrides: Record<string, unknown> = {}) => ({
  id: 'asset_12345678-1234-1234-1234-123456789012',
  name: 'sprite.png',
  path: 'assets/image/asset_12345678-1234-1234-1234-123456789012.png',
  kind: 'image',
  format: 'png',
  mimeType: 'image/png',
  sizeBytes: 8,
  sha256: 'a'.repeat(64),
  importedAt: '2026-12-14T00:00:00.000Z',
  source: 'user-import',
  validation: 'validated',
  preview: { available: true, mode: 'image' },
  dependencies: [],
  ...overrides,
});

const manifest = (overrides: Record<string, unknown> = {}) => ({
  schemaVersion: 'qengine.assets/v1',
  projectId: 'project_main',
  updatedAt: '2026-12-14T00:00:00.000Z',
  assets: [asset()],
  references: [{
    assetId: 'asset_12345678-1234-1234-1234-123456789012',
    ownerType: 'scene',
    ownerId: 'scene_main',
    role: 'albedo',
  }],
  ...overrides,
});

describe('QEngine versioned asset manifest', () => {
  it('migrates legacy string-array manifests without inventing binary records', () => {
    const migrated = migrateLegacyAssetManifest('project_main', ['player.png', 'music.ogg'], '2026-12-14T00:00:00.000Z');
    assert.equal(migrated.schemaVersion, 'qengine.assets/v1');
    assert.deepEqual(migrated.assets, []);
    assert.deepEqual(migrated.references, []);
    assert.deepEqual(migrated.legacyEntries, ['player.png', 'music.ogg']);
  });

  it('rejects invalid project IDs instead of silently colliding after sanitization', () => {
    assert.throws(() => migrateLegacyAssetManifest('../project'), /ASSET_MANIFEST_INVALID/);
  });

  it('accepts a typed manifest with a valid reference', () => {
    const validated = validateAssetManifest(manifest());
    assert.equal(validated.assets[0].mimeType, 'image/png');
    assert.equal(validated.references[0].assetId, validated.assets[0].id);
  });

  it('accepts MIDI only as a non-audio-preview MIDI asset with its canonical MIME type', () => {
    assert.equal(isValidAssetKindFormatCombination('midi', 'midi'), true);
    assert.equal(isValidAssetKindFormatCombination('audio', 'midi'), false);
    assert.equal(getAssetMimeType('midi'), 'audio/midi');
    const midiAsset = asset({
      name: 'score.mid',
      path: 'assets/midi/asset_12345678-1234-1234-1234-123456789012.midi',
      kind: 'midi',
      format: 'midi',
      mimeType: 'audio/midi',
      preview: { available: false, mode: 'none', reason: 'SMF event data; playback renderer not enabled.' },
      durationMs: 500,
    });
    const midiManifest = validateAssetManifest({ ...manifest(), assets: [midiAsset], references: [] });
    assert.equal(midiManifest.assets[0].kind, 'midi');
  });

  it('accepts AAC only as an audio asset with its canonical MIME type', () => {
    assert.equal(isValidAssetKindFormatCombination('audio', 'aac'), true);
    assert.equal(isValidAssetKindFormatCombination('image', 'aac'), false);
    assert.equal(getAssetMimeType('aac'), 'audio/aac');
  });

  it('rejects unknown keys to keep the cloud/archive contract bounded', () => {
    assert.throws(() => validateAssetManifest({ ...manifest(), arbitraryPayload: 'unexpected' }), /ASSET_MANIFEST_UNKNOWN_FIELD/);
    assert.throws(() => validateAssetManifest({ ...manifest(), assets: [asset({ execute: true })] }), /ASSET_RECORD_UNKNOWN_FIELD/);
  });

  it('rejects duplicate stable IDs and paths', () => {
    const duplicate = asset();
    assert.throws(() => validateAssetManifest(manifest({ assets: [duplicate, { ...duplicate }] })), /ASSET_DUPLICATE/);
  });

  it('rejects MIME/format confusion and non-canonical paths', () => {
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ mimeType: 'text/html' })] })), /ASSET_MIME_MISMATCH/);
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ path: 'assets/image/../../payload.png' })] })), /ASSET_PATH_INVALID/);
  });

  it('rejects bad hashes, timestamps, and out-of-range metadata', () => {
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ sha256: 'bad' })] })), /ASSET_CHECKSUM_INVALID/);
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ importedAt: 'not-a-date' })] })), /ASSET_TIMESTAMP_INVALID/);
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ width: 0, height: 12 })] })), /ASSET_DIMENSIONS_INVALID/);
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ durationMs: -1 })] })), /ASSET_DURATION_INVALID/);
  });

  it('rejects unresolved, malformed, or duplicate references', () => {
    assert.throws(() => validateAssetManifest(manifest({ references: [{ assetId: 'missing', ownerType: 'scene', ownerId: 'scene_main', role: 'mesh' }] })), /ASSET_REFERENCE_INVALID/);
    const reference = manifest().references[0];
    assert.throws(() => validateAssetManifest(manifest({ references: [reference, { ...reference }] })), /ASSET_REFERENCE_DUPLICATE/);
  });

  it('rejects remote, traversal, encoded-separator and malformed dependencies', () => {
    const unsafe = [
      'https://example.invalid/data.bin',
      '../secret.bin',
      'textures/%2e%2e/private.bin',
      'textures%2f..%2fprivate.bin',
      'textures\\private.bin',
      '%E0%A4%A.bin',
    ];
    for (const dependency of unsafe) {
      assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ dependencies: [dependency] })] })), /ASSET_DEPENDENCY_INVALID/, dependency);
    }
  });

  it('enforces per-file and aggregate project storage limits', () => {
    assert.ok(MAX_PROJECT_ASSET_BYTES > MAX_ASSET_FILE_BYTES);
    assert.throws(() => validateAssetManifest(manifest({ assets: [asset({ sizeBytes: MAX_ASSET_FILE_BYTES + 1 })] })), /ASSET_SIZE_INVALID/);
    const large = [
      asset({ id: 'asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', path: 'assets/image/asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png', sizeBytes: MAX_ASSET_FILE_BYTES }),
      asset({ id: 'asset_bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', path: 'assets/image/asset_bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.png', sizeBytes: MAX_ASSET_FILE_BYTES }),
      asset({ id: 'asset_cccccccc-cccc-cccc-cccc-cccccccccccc', path: 'assets/image/asset_cccccccc-cccc-cccc-cccc-cccccccccccc.png', sizeBytes: MAX_ASSET_FILE_BYTES }),
      asset({ id: 'asset_dddddddd-dddd-dddd-dddd-dddddddddddd', path: 'assets/image/asset_dddddddd-dddd-dddd-dddd-dddddddddddd.png', sizeBytes: MAX_ASSET_FILE_BYTES }),
      asset({ id: 'asset_eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', path: 'assets/image/asset_eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee.png', sizeBytes: MAX_ASSET_FILE_BYTES }),
    ];
    assert.throws(() => validateAssetManifest(manifest({ assets: large, references: [] })), /ASSET_PROJECT_SIZE_LIMIT/);
  });

  it('serializes manifests deterministically regardless of record ordering', () => {
    const first = asset();
    const second = asset({
      id: 'asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      name: 'second.png',
      path: 'assets/image/asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png',
      sha256: 'b'.repeat(64),
    });
    const refA = manifest().references[0];
    const refB = { assetId: second.id, ownerType: 'game', ownerId: 'game_main', role: 'sprite' };
    const left = manifest({ assets: [first, second], references: [refB, refA] });
    const right = manifest({ assets: [second, first], references: [refA, refB] });
    assert.equal(serializeAssetManifest(left), serializeAssetManifest(right));
  });

  it('sorts serialized references by locale-independent UTF-16 code units', () => {
    const reference = manifest().references[0];
    const references = ['a', '_', 'A', '-'].map((ownerId) => ({ ...reference, ownerId }));
    const serialized = JSON.parse(serializeAssetManifest(manifest({ references })));
    assert.deepEqual(serialized.references.map((entry: { ownerId: string }) => entry.ownerId), ['-', 'A', '_', 'a']);
  });
});



describe('project world and legacy asset reference reconciliation', () => {
  it('recognizes a persisted legacy game reference without mistaking document references for migration', () => {
    assert.equal(hasMigratedLegacyGameAssetReferences(manifest()), false);
    assert.equal(hasMigratedLegacyGameAssetReferences(manifest({
      references: [{
        assetId: asset().id,
        ownerType: 'scene',
        ownerId: 'scene_main',
        role: 'scene-resource',
      }],
    })), false);
    assert.equal(hasMigratedLegacyGameAssetReferences(manifest({
      references: [{
        assetId: asset().id,
        ownerType: 'game',
        ownerId: 'game_main',
        role: 'thumbnail',
      }],
    })), false);
    assert.equal(hasMigratedLegacyGameAssetReferences(manifest({
      references: [{
        assetId: asset().id,
        ownerType: 'game',
        ownerId: 'game_main',
        role: 'legacy-manifest',
      }],
    })), true);
  });

  const secondAsset = asset({
    id: 'asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'music.ogg',
    path: 'assets/audio/asset_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.ogg',
    kind: 'audio',
    format: 'ogg',
    mimeType: 'audio/ogg',
    preview: { available: true, mode: 'audio' },
  });

  const baseManifest = () => ({
    ...manifest({ assets: [asset(), secondAsset], references: [] }),
  });

  const scene = () => ({
    schemaVersion: 'qengine.scene/v1',
    id: 'scene_main',
    name: 'Main scene',
    nodes: [
      { id: 'root', name: 'Root', type: 'node', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true },
      { id: 'player', name: 'Player', type: 'sprite', assetId: asset().id, parentId: 'root', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true },
    ],
    assetIds: [asset().id],
  });

  it('collects deterministic typed references from scene, map and level documents', () => {
    const map = {
      schemaVersion: 'qengine.map/v1', id: 'map_main', name: 'Main map',
      width: 1, height: 1, tileSize: 16,
      layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0] }],
      assetIds: [secondAsset.id],
    };
    const level = {
      schemaVersion: 'qengine.level/v1', id: 'level_main', name: 'Main level',
      entities: [{ id: 'enemy', type: 'enemy', x: 0, y: 0, rotation: 0, assetId: asset().id }],
      assetIds: [asset().id],
    };
    const references = collectWorldAssetReferences([level, map, scene()], baseManifest());
    assert.deepEqual(references.map(({ assetId, ownerType, ownerId, role }) => [assetId, ownerType, ownerId, role]), [
      [asset().id, 'level', 'level_main', 'entity:enemy'],
      [asset().id, 'scene', 'scene_main', 'node:sprite'],
      [secondAsset.id, 'map', 'map_main', 'map-resource'],
    ]);
  });

  it('rejects world documents that point outside the project asset registry', () => {
    const missing = { ...scene(), nodes: [], assetIds: ['asset_missing-0001'] };
    assert.throws(() => collectWorldAssetReferences([missing], baseManifest()), /PROJECT_WORLD_ASSET_MISSING/);
  });

  it('rejects duplicate world owner identities instead of silently overwriting references', () => {
    assert.throws(() => collectWorldAssetReferences([scene(), scene()], baseManifest()), /PROJECT_WORLD_OWNER_DUPLICATE/);
  });

  it('rebuilds stale world references but preserves game-owned references', () => {
    const stale = {
      assetId: secondAsset.id, ownerType: 'scene', ownerId: 'scene_deleted', role: 'node:sprite',
    };
    const gameRef = {
      assetId: secondAsset.id, ownerType: 'game', ownerId: 'game_main', role: 'cover',
    };
    const input = {
      ...baseManifest(),
      references: [stale, gameRef],
    };
    const result = reconcileProjectWorldReferences(input, [scene()]);
    assert.deepEqual(result.references, [
      { assetId: asset().id, ownerType: 'scene', ownerId: 'scene_main', role: 'node:sprite' },
      gameRef,
    ]);
  });

  it('migrates only unique exact legacy filename matches and retains unresolved entries', () => {
    const input = {
      ...baseManifest(),
      assets: [asset(), secondAsset],
    };
    const result = migrateLegacyGameAssetReferences(
      input, 'game_main', ['sprite.png', 'music.ogg', 'missing.png', 'sprite.png'], '2026-12-14T00:00:00.000Z',
    );
    assert.deepEqual(result.references, [
      { assetId: asset().id, ownerType: 'game', ownerId: 'game_main', role: 'legacy-manifest' },
      { assetId: secondAsset.id, ownerType: 'game', ownerId: 'game_main', role: 'legacy-manifest' },
    ]);
    assert.deepEqual(result.legacyEntries, ['missing.png']);
  });

  it('does not guess when legacy filenames are ambiguous', () => {
    const duplicateName = asset({
      id: 'asset_bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      path: 'assets/image/asset_bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.png',
    });
    const result = migrateLegacyGameAssetReferences(
      { ...baseManifest(), assets: [asset(), duplicateName] },
      'game_main',
      ['sprite.png'],
      '2026-12-14T00:00:00.000Z',
    );
    assert.deepEqual(result.references, []);
    assert.deepEqual(result.legacyEntries, ['sprite.png']);
  });

  it('rejects malformed legacy entries and invalid owner IDs', () => {
    assert.throws(() => migrateLegacyGameAssetReferences(baseManifest(), '../game', []), /ASSET_REFERENCE_INVALID/);
    assert.throws(() => migrateLegacyGameAssetReferences(baseManifest(), 'game_main', ['bad\u0000name']), /ASSET_LEGACY_ENTRIES_INVALID/);
  });


  it('resolves a retained legacy entry only to a verified project asset', () => {
    const original = manifest({ references: [], legacyEntries: ['unresolved.png', 'keep-unresolved.png'] });
    const resolved = resolveLegacyGameAssetReference(
      original,
      'game_main',
      'unresolved.png',
      asset().id,
      '2026-12-14T01:00:00.000Z',
    );
    assert.deepEqual(resolved.legacyEntries, ['keep-unresolved.png']);
    assert.deepEqual(resolved.references, [{
      assetId: asset().id,
      ownerType: 'game',
      ownerId: 'game_main',
      role: 'legacy-manifest',
    }]);
  });

  it('rejects legacy repairs with unknown entries or asset IDs', () => {
    const original = manifest({ references: [], legacyEntries: ['unresolved.png'] });
    assert.throws(
      () => resolveLegacyGameAssetReference(original, 'game_main', 'other.png', asset().id),
      /ASSET_LEGACY_ENTRY_NOT_FOUND/,
    );
    assert.throws(
      () => resolveLegacyGameAssetReference(original, 'game_main', 'unresolved.png', 'missing_asset'),
      /ASSET_REFERENCE_INVALID/,
    );
    assert.throws(
      () => resolveLegacyGameAssetReference(original, '../game', 'unresolved.png', asset().id),
      /ASSET_REFERENCE_INVALID/,
    );
  });

  it('sorts game-owned references with locale-independent code-unit ordering', () => {
    const references = ['a', '_', 'A', '-'].map((ownerId) => ({
      assetId: asset().id,
      ownerType: 'game' as const,
      ownerId,
      role: 'cover',
    }));
    const result = reconcileProjectWorldReferences(
      { ...baseManifest(), references },
      [],
    );
    assert.deepEqual(
      result.references.map((reference) => reference.ownerId),
      ['-', 'A', '_', 'a'],
    );
  });

});


describe('canonical asset kind/format contract', () => {
  it('accepts only declared kinds, formats and supported pairings', () => {
    assert.equal(isQEngineAssetKind('image'), true);
    assert.equal(isQEngineAssetKind('unknown'), false);
    assert.equal(isQEngineAssetFormat('png'), true);
    assert.equal(isQEngineAssetFormat('wasm'), false);
    assert.equal(isValidAssetKindFormatCombination('image', 'png'), true);
    assert.equal(isValidAssetKindFormatCombination('image', 'mp3'), false);
    assert.equal(isValidAssetKindFormatCombination('unknown', 'png'), false);
    assert.equal(isValidAssetKindFormatCombination('audio', null), false);
  });

  it('returns MIME only for a known V1 format', () => {
    assert.equal(getAssetMimeType('png'), 'image/png');
    assert.equal(getAssetMimeType('mp3'), 'audio/mpeg');
    assert.equal(getAssetMimeType('wasm'), null);
    assert.equal(getAssetMimeType(null), null);
  });

  it('rejects unsupported kind/format pairs at the manifest boundary', () => {
    assert.throws(
      () => validateAssetManifest(manifest({ assets: [asset({ kind: 'image', format: 'mp3', mimeType: 'audio/mpeg', path: 'assets/image/asset_12345678-1234-1234-1234-123456789012.mp3' })] })),
      /ASSET_KIND_FORMAT_MISMATCH/,
    );
  });
});
