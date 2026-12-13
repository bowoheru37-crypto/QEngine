import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyUniversalGameDNA,
  validateUniversalGameDNA,
  UNIVERSAL_GAME_DNA_SCHEMA,
} from './universalGameDNA.ts';

test('creates a genre-neutral canonical DNA document that passes validation', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Untitled concept', 'sha256:source');
  assert.equal(dna.schema, UNIVERSAL_GAME_DNA_SCHEMA);
  assert.deepEqual(dna.experience.genres, []);
  assert.deepEqual(dna.experience.moods, []);
  assert.equal(dna.provenance.analyzer.mode, 'manual');
  assert.deepEqual(validateUniversalGameDNA(dna), { valid: true, issues: [] });
});

test('rejects unknown schema versions and incomplete identity', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  const result = validateUniversalGameDNA({ ...dna, schema: 'other/schema', version: 99, identity: { ...dna.identity, id: '' } });
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.code === 'schema.unsupported'));
  assert.ok(result.issues.some((issue) => issue.code === 'version.unsupported'));
  assert.ok(result.issues.some((issue) => issue.path === 'identity.id'));
});

test('validates bounded feature weights and normalized experience axes', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  dna.experience.genres = [{ id: 'hybrid-genre', weight: 0.7 }];
  dna.experience.moods = [{ id: 'wonder', weight: 1.2 }];
  dna.experience.axes = [{ id: 'tension', value: -1.5 }];
  const result = validateUniversalGameDNA(dna);
  assert.equal(result.valid, false);
  assert.ok(result.issues.some((issue) => issue.path === 'experience.moods[0].weight'));
  assert.ok(result.issues.some((issue) => issue.path === 'experience.axes[0].value'));
});

test('validates camera bounds and zoom range ordering', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  dna.camera = { view: 'first-person', projection: 'perspective', fov: 180, zoomRange: [4, 2] };
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.path === 'camera.fov'));
  assert.ok(result.issues.some((issue) => issue.path === 'camera.zoomRange'));
});

test('checks character state transition references and duplicate ids', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  dna.characters = [{
    id: 'hero',
    states: [{ id: 'idle', layer: 'locomotion', initial: true }, { id: 'run', layer: 'locomotion' }],
    stateTransitions: [{ from: 'idle', to: 'missing', event: 'move' }],
  }];
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'state.reference.invalid'));
  dna.characters[0]!.states = [{ id: 'idle', layer: 'locomotion' }, { id: 'idle', layer: 'action' }];
  assert.ok(validateUniversalGameDNA(dna).issues.some((issue) => issue.code === 'state.ids.invalid'));
});

test('checks gameplay graph edges against declared mechanics', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  dna.gameplay.mechanics = [{ id: 'move', type: 'movement' }, { id: 'combat', type: 'combat' }];
  dna.gameplay.mechanicEdges = [{ from: 'move', to: 'unknown', event: 'entered' }];
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'mechanic.reference.invalid'));
});

test('requires honest provenance and verifies embedding dimensions when present', () => {
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', 'checksum');
  dna.provenance.semanticRepresentation = {
    provider: 'test-provider', model: 'test-model', dimensions: 3,
    vector: [0.1, 0.2], normalized: true, sourceChecksum: 'checksum',
  };
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'embedding.invalid'));
  dna.provenance.analyzer.mode = 'learned';
  assert.equal(validateUniversalGameDNA(dna).valid, false);
});

test('rejects non-object input and invalid factory arguments', () => {
  assert.equal(validateUniversalGameDNA(null).valid, false);
  assert.throws(() => createEmptyUniversalGameDNA('', 'Test', 'checksum'), /DNA_ID_NAME_AND_CHECKSUM_REQUIRED/);
});
