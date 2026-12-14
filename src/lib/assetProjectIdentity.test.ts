import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAssetProjectId,
  ensureAssetProjectId,
  getAssetProjectId,
  isAssetProjectId,
} from './assetProjectIdentity.ts';

describe('asset project identity', () => {
  it('returns no namespace for absent or invalid identities', () => {
    assert.equal(getAssetProjectId(undefined), null);
    assert.equal(getAssetProjectId(''), null);
    assert.equal(getAssetProjectId('   '), null);
    assert.equal(getAssetProjectId('x'.repeat(513)), null);
    assert.equal(isAssetProjectId('invalid-project-id'), false);
  });

  it('derives a stable, IndexedDB-safe namespace from legacy Cloud game IDs', () => {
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

  it('creates random stable-format identities for local projects', () => {
    const first = createAssetProjectId();
    const second = createAssetProjectId();
    assert.match(first, /^project_[a-f0-9]{32}$/);
    assert.match(second, /^project_[a-f0-9]{32}$/);
    assert.notEqual(first, second);
    assert.equal(isAssetProjectId(first), true);
  });

  it('preserves an explicit project ID and falls back to the legacy Cloud mapping', () => {
    const explicit = 'project_0123456789abcdef0123456789abcdef';
    assert.equal(getAssetProjectId('cloud-game-id', explicit), explicit);
    assert.equal(
      ensureAssetProjectId(undefined, 'cloud-game-id'),
      getAssetProjectId('cloud-game-id'),
    );
  });

  it('creates one local identity when neither a project nor a Cloud game ID exists', () => {
    const first = ensureAssetProjectId();
    const second = ensureAssetProjectId();
    assert.match(first, /^project_[a-f0-9]{32}$/);
    assert.notEqual(first, second);
  });
});
