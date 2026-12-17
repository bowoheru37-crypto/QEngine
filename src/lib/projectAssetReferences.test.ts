import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasMigratedLegacyGameAssetReferences,
  migrateLegacyGameAssetReferences,
  resolveLegacyGameAssetReference,
} from './projectAssetReferences.ts';
import type { QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets.ts';

function makeAsset(id: string, name: string): QEngineAssetRecord {
  return {
    id,
    name,
    path: `assets/image/${id}.png`,
    kind: 'image',
    format: 'png',
    mimeType: 'image/png',
    sizeBytes: 128,
    sha256: 'a'.repeat(64),
    importedAt: '2026-01-01T00:00:00.000Z',
    source: 'user-import',
    validation: 'partial',
    preview: { available: true, mode: 'image' },
    dependencies: [],
  };
}

function makeManifest(assets: QEngineAssetRecord[]): QEngineAssetManifestV1 {
  return {
    schemaVersion: 'qengine.assets/v1',
    projectId: 'proj_legacy',
    updatedAt: '2026-01-01T00:00:00.000Z',
    assets,
    references: [],
  };
}

test('migrateLegacyGameAssetReferences maps unique filename matches and preserves unresolved entries', () => {
  const manifest = makeManifest([
    makeAsset('asset_hero0001', 'hero.png'),
    makeAsset('asset_dup00001', 'coin.png'),
    makeAsset('asset_dup00002', 'coin.png'),
  ]);

  assert.equal(hasMigratedLegacyGameAssetReferences(manifest), false);

  const migrated = migrateLegacyGameAssetReferences(
    manifest,
    'game_123',
    ['HERO.png', 'coin.png', 'missing-boss.png'],
    '2026-01-02T00:00:00.000Z',
  );

  assert.equal(hasMigratedLegacyGameAssetReferences(migrated), true);
  assert.deepEqual(migrated.references, [
    {
      assetId: 'asset_hero0001',
      ownerType: 'game',
      ownerId: 'game_123',
      role: 'legacy-manifest',
    },
  ]);
  assert.deepEqual(migrated.legacyEntries, ['coin.png', 'missing-boss.png']);
});

test('resolveLegacyGameAssetReference links selected project asset and clears resolved entry', () => {
  const manifest = makeManifest([
    makeAsset('asset_hero0001', 'hero.png'),
    makeAsset('asset_boss0001', 'boss-v2.png'),
  ]);
  const firstPass = migrateLegacyGameAssetReferences(manifest, 'game_123', ['missing-boss.png']);
  const repaired = resolveLegacyGameAssetReference(
    firstPass,
    'game_123',
    'missing-boss.png',
    'asset_boss0001',
    '2026-01-03T00:00:00.000Z',
  );

  assert.equal(repaired.legacyEntries, undefined);
  assert.deepEqual(repaired.references, [
    {
      assetId: 'asset_boss0001',
      ownerType: 'game',
      ownerId: 'game_123',
      role: 'legacy-manifest',
    },
  ]);
});
