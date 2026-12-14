import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAssetProjectId } from './assetProjectIdentity.ts';

describe('asset project identity', () => {
  it('returns no namespace for absent or invalid game IDs', () => {
    assert.equal(getAssetProjectId(undefined), null);
    assert.equal(getAssetProjectId(''), null);
    assert.equal(getAssetProjectId('   '), null);
    assert.equal(getAssetProjectId('x'.repeat(513)), null);
  });

  it('derives a stable, IndexedDB-safe namespace from the canonical game ID', () => {
    const first = getAssetProjectId('q-user-123-game-456');
    assert.ok(first);
    assert.match(first, /^game_[a-f0-9]{16}$/);
    assert.equal(getAssetProjectId('q-user-123-game-456'), first);
  });

  it('keeps distinct canonical game IDs in separate project namespaces', () => {
    assert.notEqual(getAssetProjectId('game-alpha'), getAssetProjectId('game-beta'));
  });

  it('normalizes surrounding whitespace without changing the canonical identity', () => {
    assert.equal(getAssetProjectId(' game-alpha '), getAssetProjectId('game-alpha'));
  });
});
