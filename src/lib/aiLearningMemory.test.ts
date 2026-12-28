import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addAiLearningNote,
  buildAiLearningContext,
  createEmptyAiLearningMemory,
  getAiLearningMemoryStorageKey,
  loadAiLearningMemory,
  removeAiLearningNote,
  rankAiLearningNotes,
  saveAiLearningMemory,
  type AiMemoryStorage,
} from './aiLearningMemory.ts';

class MemoryStorage implements AiMemoryStorage {
  readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

test('local learning memory is isolated by user scope and survives reload', () => {
  const storage = new MemoryStorage();
  const taught = addAiLearningNote(createEmptyAiLearningMemory(10), {
    kind: 'preference',
    content: 'Gunakan siluet yang jelas dan kontras tinggi untuk aset karakter.',
  }, 11);
  assert.equal(taught.added, true);
  assert.ok(saveAiLearningMemory('user-a', taught.memory, storage));
  assert.equal(loadAiLearningMemory('user-a', storage).notes.length, 1);
  assert.equal(loadAiLearningMemory('user-b', storage).notes.length, 0);
  assert.equal(getAiLearningMemoryStorageKey('user-a'), 'qengine-ai-learning-v1:user-a');
});

test('duplicate taught notes are not inserted twice and note count stays bounded', () => {
  let memory = createEmptyAiLearningMemory(1);
  const first = addAiLearningNote(memory, { kind: 'workflow', content: 'Jaga konsistensi pivot sprite.' }, 2);
  memory = first.memory;
  const duplicate = addAiLearningNote(memory, { kind: 'workflow', content: '  Jaga konsistensi pivot sprite.  ' }, 3);
  assert.equal(first.added, true);
  assert.equal(duplicate.added, false);
  assert.equal(duplicate.memory.notes.length, 1);

  for (let i = 0; i < 70; i += 1) {
    memory = addAiLearningNote(memory, { kind: 'art-technique', content: `Technique note ${i} for asset generation.` }, 10 + i).memory;
  }
  assert.equal(memory.notes.length, 64);
  assert.equal(memory.notes.some((note) => note.content.includes('Technique note 0')), false);
});

test('prompt context ranks matching notes and enforces a hard context budget', () => {
  let memory = createEmptyAiLearningMemory(1);
  memory = addAiLearningNote(memory, { kind: 'art-technique', content: 'Loomis head construction and consistent facial centerlines.' }, 2).memory;
  memory = addAiLearningNote(memory, { kind: 'workflow', content: 'Use compressed ambient audio loops for mobile scenes.' }, 3).memory;
  const relevant = buildAiLearningContext(memory, 'Create a Loomis-based character portrait.', 600);
  assert.match(relevant, /Loomis head construction/);
  assert.doesNotMatch(relevant, /compressed ambient audio/);
  assert.ok(buildAiLearningContext(memory, 'unrelated prompt', 160).length <= 160);
});

test('one bounded local memory stores facts, decisions, patterns, pitfalls, references and skill notes', () => {
  const storage = new MemoryStorage();
  let memory = createEmptyAiLearningMemory(1);
  const entries = [
    { kind: 'fact' as const, content: 'GLB assets use a glTF binary container header and validated accessors.' },
    { kind: 'decision' as const, content: 'Use a 4x2 row-major eight-direction layout for a single character pose.' },
    { kind: 'pattern' as const, content: 'Build character heads from a Loomis cranial sphere, brow line and jaw wedge.' },
    { kind: 'pitfall' as const, content: 'Never mirror left-right identity markers to fake turnaround camera views.' },
    { kind: 'reference' as const, content: 'Mungil media processors provide sprite-sheet slicing and offline WAV synthesis patterns.' },
    { kind: 'skill-note' as const, content: 'Check Notan silhouette readability before adding material and surface detail.' },
  ];
  for (let index = 0; index < entries.length; index += 1) {
    const result = addAiLearningNote(memory, entries[index]!, index + 2);
    assert.equal(result.added, true);
    memory = result.memory;
  }
  assert.ok(saveAiLearningMemory('skill-user', memory, storage));
  const restored = loadAiLearningMemory('skill-user', storage);
  assert.deepEqual(restored.notes.map((note) => note.kind), entries.map((entry) => entry.kind));
  assert.ok(rankAiLearningNotes(restored, 'turnaround left-right identity markers').some((match) => match.note.kind === 'pitfall'));
  assert.ok(buildAiLearningContext(restored, 'Notan silhouette material detail', 2000).includes('[skill-note]'));
  assert.ok(buildAiLearningContext(restored, '8 direction character pose row-major', 2000).includes('[decision]'));
});

test('built-in local production skills retrieve relevant guidance without entering user memory', () => {
  const memory = createEmptyAiLearningMemory(1);
  const turnaround = buildAiLearningContext(
    memory,
    'Create an eight-direction character turnaround spritesheet with consistent camera identity.',
    2000,
  );
  assert.match(turnaround, /built-in skill.*Eight-direction character and camera continuity/i);
  assert.doesNotMatch(turnaround, /Safe source-code asset generation/i);

  const visualLexicon = buildAiLearningContext(
    memory,
    'Visual Lexicon v2 promptable runtime-only role tags tier and explicit negation.',
    2000,
  );
  assert.match(visualLexicon, /Canonical Visual Lexicon v2 integration/i);
  assert.match(visualLexicon, /promptable\/runtime-only terms/i);

  const imageQa = buildAiLearningContext(memory, 'Validate image alpha, sprite atlas padding and tile seams.', 2000);
  assert.match(imageQa, /Image and game-texture artifact QA/i);

  const characterQa = buildAiLearningContext(
    memory,
    'Create an eight direction character turnaround with asymmetry and a held weapon grip in the same hand.',
    2000,
  );
  assert.match(characterQa, /viewer-relative side maps/i);
  assert.match(characterQa, /grip\/contact/i);

  const spriteQa = buildAiLearningContext(
    memory,
    'Validate sprite sheet safe area, pivot, feet baseline, and a seamless 2x2 tile composite.',
    2000,
  );
  assert.match(spriteQa, /safe-area occupancy/i);
  assert.match(spriteQa, /true 2×2 composite/i);

  const storage = new MemoryStorage();
  assert.ok(saveAiLearningMemory('built-in-skill-test', memory, storage));
  assert.equal(loadAiLearningMemory('built-in-skill-test', storage).notes.length, 0);
});

test('invalid or corrupted storage is ignored without throwing', () => {
  const storage = new MemoryStorage();
  storage.values.set(getAiLearningMemoryStorageKey('bad'), '{broken');
  assert.equal(loadAiLearningMemory('bad', storage).notes.length, 0);
  const brokenStorage: AiMemoryStorage = {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); },
  };
  assert.equal(saveAiLearningMemory('x', createEmptyAiLearningMemory(), brokenStorage), false);
});

test('invalid notes are rejected and users can remove taught knowledge', () => {
  const memory = createEmptyAiLearningMemory();
  const invalid = addAiLearningNote(memory, { kind: 'preference', content: '   ' }, 2);
  assert.equal(invalid.added, false);
  const valid = addAiLearningNote(memory, { kind: 'preference', content: 'Do not alter explicit color choices.' }, 3);
  assert.equal(valid.added, true);
  assert.equal(removeAiLearningNote(valid.memory, valid.note!.id, 4).notes.length, 0);
});


test('memory retrieval keeps explicit preferences global and excludes unrelated techniques', () => {
  let memory = createEmptyAiLearningMemory(1);
  memory = addAiLearningNote(memory, {
    kind: 'preference',
    content: 'Always preserve the requested silhouette and never override explicit constraints.',
  }, 2).memory;
  memory = addAiLearningNote(memory, {
    kind: 'art-technique',
    content: 'Use Loomis cranial sphere construction and facial centerlines for portraits.',
  }, 3).memory;
  const unrelated = buildAiLearningContext(memory, 'Create a coastal puzzle map with readable tile paths.');
  assert.match(unrelated, /Always preserve the requested silhouette/);
  assert.doesNotMatch(unrelated, /Loomis cranial sphere/);

  const noGlobalPreference = createEmptyAiLearningMemory(4);
  const techniqueOnly = addAiLearningNote(noGlobalPreference, {
    kind: 'art-technique',
    content: 'Use Loomis cranial sphere construction and facial centerlines for portraits.',
  }, 5).memory;
  assert.equal(buildAiLearningContext(techniqueOnly, 'Create a coastal puzzle map.'), '');
});


test('hybrid retrieval ranks prompt-matched techniques and keeps global preferences bounded', () => {
  let memory = createEmptyAiLearningMemory(1);
  memory = addAiLearningNote(memory, { kind: 'preference', content: 'Always preserve explicit silhouette and palette constraints.' }, 2).memory;
  memory = addAiLearningNote(memory, { kind: 'art-technique', content: 'Use Loomis cranial sphere, brow line and jaw wedge for character portraits.' }, 3).memory;
  memory = addAiLearningNote(memory, { kind: 'workflow', content: 'Use deterministic tile pivots and atlas frame metadata for spritesheets.' }, 4).memory;
  memory = addAiLearningNote(memory, { kind: 'art-technique', content: 'Use physically based roughness and metallic maps for a 3D prop.' }, 5).memory;

  const portrait = rankAiLearningNotes(memory, 'Create a character portrait using Loomis cranial sphere and jaw wedge.');
  assert.equal(portrait[0]?.reason, 'global-preference');
  assert.ok(portrait.some((item) => item.note.content.includes('Loomis cranial sphere')));
  assert.ok(!portrait.some((item) => item.note.content.includes('tile pivots')));

  const sprite = rankAiLearningNotes(memory, 'Create a spritesheet with atlas frame metadata and deterministic tile pivots.');
  assert.ok(sprite.some((item) => item.note.content.includes('atlas frame metadata')));
  assert.ok(!sprite.some((item) => item.note.content.includes('Loomis cranial sphere')));

  const unrelated = rankAiLearningNotes(memory, 'Compose a coastal puzzle soundtrack.');
  assert.equal(unrelated.filter((item) => item.reason === 'global-preference').length, 1);
  assert.ok(!unrelated.some((item) => item.note.kind !== 'preference'));
});


test('retrieved memory notes are separated by real newline characters', () => {
  let memory = createEmptyAiLearningMemory(1);
  memory = addAiLearningNote(memory, {
    kind: 'preference',
    content: 'Preserve the requested art direction.',
  }, 2).memory;
  memory = addAiLearningNote(memory, {
    kind: 'art-technique',
    content: 'Use Loomis cranial construction for character heads.',
  }, 3).memory;

  const context = buildAiLearningContext(memory, 'Create a character head with Loomis construction.');
  assert.match(context, /\n- \[art-technique\]/);
  assert.doesNotMatch(context, /\\n- \[art-technique\]/);
});


test('hybrid BM25 and cosine retrieval ranks multi-term relevance above repeated-term stuffing', () => {
  let memory = createEmptyAiLearningMemory(1);
  memory = addAiLearningNote(memory, {
    kind: 'art-technique',
    content: 'Loomis cranial sphere, jaw wedge and facial centerlines guide consistent character head construction.',
  }, 2).memory;
  memory = addAiLearningNote(memory, {
    kind: 'workflow',
    content: ('sphere '.repeat(36)) + 'unrelated filler words for a long document.',
  }, 3).memory;

  const matches = rankAiLearningNotes(
    memory,
    'Build a character head using Loomis cranial sphere and jaw wedge construction.',
  );
  const strong = matches.find((item) => item.note.content.includes('Loomis cranial sphere'));
  const stuffed = matches.find((item) => item.note.content.includes('unrelated filler words'));
  assert.ok(strong);
  assert.ok(stuffed);
  assert.ok(strong.score > stuffed.score);
  assert.ok(strong.score >= 0.12 && strong.score <= 1);
});


test('built-in production skills retrieve from Indonesian visual-production prompts', () => {
  const memory = createEmptyAiLearningMemory(1);
  const turnaround = buildAiLearningContext(
    memory,
    'Buat delapan arah karakter dengan kamera perspektif konsisten, pertahankan siluet dan tangan kiri.',
    2000,
  );
  assert.match(turnaround, /Eight-direction character and camera continuity/i);
  assert.doesNotMatch(turnaround, /Game music, ambience and SFX production/i);

  const image = buildAiLearningContext(
    memory,
    'Buat lembar sprite dan tekstur ubin seamless tanpa jahitan, dengan pencahayaan merata.',
    2000,
  );
  assert.match(image, /Image and game-texture artifact QA/i);

  const audio = buildAiLearningContext(
    memory,
    'Buat musik dan suara efek untuk animasi game.',
    2000,
  );
  assert.match(audio, /Game music, ambience and SFX production/i);
});
