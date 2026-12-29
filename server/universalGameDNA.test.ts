import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyUniversalGameDNA,
  freezeUniversalGameDNA,
  validateUniversalGameDNA,
  UNIVERSAL_GAME_DNA_SCHEMA,
  serializeUniversalGameDNA,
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

test('validates mechanic node ports and duplicate edges while allowing gameplay feedback cycles', () => {
  const dna = createEmptyUniversalGameDNA('mechanic-graph', 'Mechanic graph', 'checksum');
  dna.gameplay.mechanics = [
    { id: 'input', type: 'input', outputs: ['move'] },
    { id: 'physics', type: 'physics', inputs: ['move'], outputs: ['position'] },
  ];
  dna.gameplay.mechanicEdges = [
    { from: 'input', to: 'physics', event: 'move' },
    { from: 'physics', to: 'input', event: 'feedback' },
  ];
  assert.deepEqual(validateUniversalGameDNA(dna), { valid: true, issues: [] });

  dna.gameplay.mechanics[0]!.inputs = [''];
  dna.gameplay.mechanicEdges.push({ from: 'input', to: 'physics', event: 'move' });
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'mechanic.ports.invalid'));
  assert.ok(result.issues.some((issue) => issue.code === 'mechanic.edge.duplicate'));
});

test('rejects cyclic and malformed world simulation dependencies', () => {
  const dna = createEmptyUniversalGameDNA('system-graph', 'System graph', 'checksum');
  dna.world.simulation = {
    mode: 'event-driven',
    systems: [
      { id: 'weather', kind: 'weather', update: 'event', enabled: true, dependencies: ['economy'] },
      { id: 'economy', kind: 'economy', update: 'tick', enabled: true, dependencies: ['weather'] },
    ],
  };
  let result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'world.system.dependency.cycle'));

  dna.world.simulation.systems![1]!.dependencies = ['weather', 'weather'];
  result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'world.system.dependency.duplicate'));
});

test('validates long world dependency chains without recursive stack growth', () => {
  const dna = createEmptyUniversalGameDNA('long-system-graph', 'Long system graph', 'checksum');
  const count = 12_000;
  dna.world.simulation = {
    mode: 'event-driven',
    systems: Array.from({ length: count }, (_, index) => ({
      id: `system-${index}`,
      kind: 'custom' as const,
      update: 'on-demand' as const,
      enabled: true,
      ...(index > 0 ? { dependencies: [`system-${index - 1}`] } : {}),
    })),
  };
  assert.deepEqual(validateUniversalGameDNA(dna), { valid: true, issues: [] });

  dna.world.simulation.systems![0]!.dependencies = [`system-${count - 1}`];
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'world.system.dependency.cycle'));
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


test('canonical serialization is key-order independent, preserves array order and does not mutate DNA', () => {
  const dna = createEmptyUniversalGameDNA('canonical-1', 'Canonical', 'source-checksum');
  dna.experience.genres = [{ id: 'platformer', weight: 0.75 }, { id: 'puzzle', weight: 0.25 }];
  dna.experience.axes = [{ id: 'tension', value: 0.2, min: -1, max: 1 }];
  const before = JSON.stringify(dna);
  const reordered = Object.fromEntries(Object.entries(dna).reverse()) as typeof dna;
  reordered.identity = Object.fromEntries(Object.entries(dna.identity).reverse()) as typeof dna.identity;
  assert.equal(serializeUniversalGameDNA(dna), serializeUniversalGameDNA(reordered));
  assert.equal(JSON.stringify(dna), before);
  const reorderedArray = structuredClone(dna);
  reorderedArray.experience.genres.reverse();
  assert.notEqual(serializeUniversalGameDNA(dna), serializeUniversalGameDNA(reorderedArray));
});

test('rejects duplicate weighted tags, missing weights and feature axes outside declared bounds', () => {
  const dna = createEmptyUniversalGameDNA('validation-1', 'Validation', 'checksum');
  dna.experience.genres = [{ id: 'action', weight: 0.5 }, { id: 'action', weight: 0.5 }];
  dna.experience.moods = [{ id: 'tense' } as never];
  dna.experience.axes = [{ id: 'tension', value: 0.8, min: -0.2, max: 0.5 }];
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.code === 'tag.ids.invalid'));
  assert.ok(result.issues.some((issue) => issue.path === 'experience.moods[0].weight' && issue.code === 'number.range'));
  assert.ok(result.issues.some((issue) => issue.code === 'axis.value.out_of_bounds'));
});

test('accepts representative pure 2D, 2.5D, 3D and hybrid-genre Game DNA profiles', () => {
  const profiles = [
    { id: 'pure-2d', dimension: '2D' as const, view: 'side-view' as const, projection: 'orthographic' as const, genres: [{ id: 'platformer', weight: 1 }] },
    { id: '2-5d', dimension: '2.5D' as const, view: 'side-view' as const, projection: 'perspective' as const, genres: [{ id: 'adventure', weight: 1 }] },
    { id: 'pure-3d', dimension: '3D' as const, view: 'third-person' as const, projection: 'perspective' as const, genres: [{ id: 'action-rpg', weight: 1 }] },
    { id: 'hybrid-genre', dimension: 'mixed' as const, view: 'hybrid' as const, projection: 'hybrid' as const, genres: [{ id: 'action-rpg', weight: 0.6 }, { id: 'puzzle', weight: 0.4 }] },
  ];
  for (const profile of profiles) {
    const dna = createEmptyUniversalGameDNA(profile.id, profile.id, 'fixture-checksum');
    dna.runtime.platform = 'web';
    dna.runtime.dimension = profile.dimension;
    dna.camera = { view: profile.view, projection: profile.projection };
    dna.experience.genres = profile.genres;
    assert.deepEqual(validateUniversalGameDNA(dna), { valid: true, issues: [] }, profile.id);
  }
});

test('canonical serializer rejects non-finite values and circular unknown metadata', () => {
  const dna = createEmptyUniversalGameDNA('canonical-2', 'Unsafe metadata', 'checksum');
  (dna as unknown as Record<string, unknown>).extension = { value: Number.NaN };
  assert.throws(() => serializeUniversalGameDNA(dna), /DNA_SERIALIZATION_NON_FINITE_NUMBER/);
  const circular = createEmptyUniversalGameDNA('canonical-3', 'Circular metadata', 'checksum');
  const extension: Record<string, unknown> = {};
  extension.self = extension;
  (circular as unknown as Record<string, unknown>).extension = extension;
  assert.throws(() => serializeUniversalGameDNA(circular), /DNA_SERIALIZATION_CIRCULAR_REFERENCE/);
});

test('canonical serializer rejects excessive depth and sparse arrays with bounded errors', () => {
  const deep = createEmptyUniversalGameDNA('canonical-depth', 'Deep metadata', 'checksum');
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let index = 0; index < 70; index += 1) {
    const next: Record<string, unknown> = {};
    cursor.next = next;
    cursor = next;
  }
  (deep as unknown as Record<string, unknown>).extension = root;
  assert.throws(() => serializeUniversalGameDNA(deep), /DNA_SERIALIZATION_DEPTH_LIMIT/);

  const sparse = createEmptyUniversalGameDNA('canonical-sparse', 'Sparse metadata', 'checksum');
  (sparse as unknown as Record<string, unknown>).extension = new Array(2);
  assert.throws(() => serializeUniversalGameDNA(sparse), /DNA_SERIALIZATION_SPARSE_ARRAY/);
});

test('reports the camera projection error at the precise property path', () => {
  const dna = createEmptyUniversalGameDNA('camera-path', 'Camera path', 'checksum');
  (dna.camera as unknown as Record<string, unknown>).projection = 'invalid';
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.path === 'camera.projection' && issue.code === 'camera.projection.invalid'));
});

test('validates AI profile enums and bounded optional settings', () => {
  const dna = createEmptyUniversalGameDNA('ai-validation', 'AI validation', 'checksum');
  (dna.ai as unknown[]).push({
    id: 'director',
    actor: 'unknown',
    approach: 'magic',
    memory: { scope: 'global', capacity: -1 },
    planningBudgetMs: -2,
    fallback: '',
  });
  const result = validateUniversalGameDNA(dna);
  assert.ok(result.issues.some((issue) => issue.path === 'ai[0]' && issue.code === 'ai.profile.invalid'));
  assert.ok(result.issues.some((issue) => issue.path === 'ai[0].memory.scope' && issue.code === 'ai.memory.scope.invalid'));
  assert.ok(result.issues.some((issue) => issue.path === 'ai[0].memory.capacity'));
  assert.ok(result.issues.some((issue) => issue.path === 'ai[0].planningBudgetMs'));
  assert.ok(result.issues.some((issue) => issue.path === 'ai[0].fallback'));
});

test('deep-freezes every nested DNA object and rejects non-serializable graphs', () => {
  const dna = createEmptyUniversalGameDNA('freeze-deep', 'Deep freeze', 'checksum');
  dna.gameplay.mechanics.push({ id: 'move', type: 'movement', parameters: { speed: 3 } });
  freezeUniversalGameDNA(dna);
  assert.ok(Object.isFrozen(dna));
  assert.ok(Object.isFrozen(dna.gameplay));
  assert.ok(Object.isFrozen(dna.gameplay.mechanics));
  assert.ok(Object.isFrozen(dna.gameplay.mechanics[0]));
  assert.ok(Object.isFrozen(dna.gameplay.mechanics[0].parameters));
  assert.throws(() => { (dna.gameplay.mechanics[0].parameters as Record<string, unknown>).speed = 4; }, TypeError);

  const circular = createEmptyUniversalGameDNA('freeze-cycle', 'Circular', 'checksum');
  const extension: Record<string, unknown> = {};
  extension.self = extension;
  (circular as unknown as Record<string, unknown>).extension = extension;
  assert.throws(() => freezeUniversalGameDNA(circular), /DNA_SERIALIZATION_CIRCULAR_REFERENCE/);
});


test('validates world scene identities, dimensions and transition references', () => {
  const dna = createEmptyUniversalGameDNA('scene-graph', 'Scene graph', 'checksum');
  dna.world.scenes = [
    { id: 'village', name: 'Village', dimension: '3D', transitions: ['forest'] },
    { id: 'forest', name: 'Forest', dimension: '3D' },
  ];
  assert.equal(validateUniversalGameDNA(dna).valid, true);
  dna.world.scenes[0]!.transitions = ['missing-scene'];
  const invalid = validateUniversalGameDNA(dna);
  assert.ok(invalid.issues.some((issue) => issue.code === 'world.scene.transition.reference.invalid'));
});

 
test('validates art model-dimension intent records', () => {
  const dna = createEmptyUniversalGameDNA('model-dimension', 'Model dimension', 'checksum');
  dna.art.modelDimensions = [{ id: 'hero-model', role: 'character-model', dimension: '3D' }];
  assert.equal(validateUniversalGameDNA(dna).valid, true);
  dna.art.modelDimensions[0]!.dimension = '4D' as never;
  assert.ok(validateUniversalGameDNA(dna).issues.some((issue) => issue.code === 'art.model_dimension.invalid'));
});

 
test('validates cross-device input bindings and multimodal output channels', () => {
  const dna = createEmptyUniversalGameDNA('io-contract', 'IO contract', 'checksum');
  dna.interface.input = [{ action: 'move', devices: ['keyboard', 'touch', 'voice'], bindings: ['WASD', 'virtual-joystick'] }];
  dna.interface.output = [
    { channel: 'audio', action: 'play-impact-sfx' },
    { channel: 'haptics', action: 'vibrate-on-impact' },
  ];
  assert.equal(validateUniversalGameDNA(dna).valid, true);
  dna.interface.output[1]!.channel = 'midi' as never;
  assert.ok(validateUniversalGameDNA(dna).issues.some((issue) => issue.code === 'interface.output.channel.invalid'));
});
