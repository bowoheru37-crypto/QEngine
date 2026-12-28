import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBrowserPlanningResult,
  getOptionalBrowserPlanningGuidance,
  MAX_PLANNING_PROMPT_CHARS,
  QENGINE_PLANNING_SCHEMA,
} from './mungilPlanningAdapter.ts';

test('concept planning is deterministic and preserves the source prompt', () => {
  const prompt = 'Buat game platformer 2D dengan gerakan dash dan lompat untuk browser.';
  const first = createBrowserPlanningResult(prompt);
  const second = createBrowserPlanningResult(prompt);
  assert.deepEqual(first, second);
  assert.equal(first.schemaVersion, QENGINE_PLANNING_SCHEMA);
  assert.equal(first.intent, 'game');
  assert.equal(first.dimension, '2D');
  assert.deepEqual(first.genres, ['platformer']);
  assert.ok(first.mechanics.includes('movement'));
  assert.equal(first.promptChecksum.length, 64);
  assert.equal(first.analysisChecksum.length, 64);
});

test('conflicting dimensions and connectivity requirements are reported without guessing', () => {
  const result = createBrowserPlanningResult('Buat game 2D dan 3D, harus offline dan online only.');
  assert.equal(result.dimension, 'unspecified');
  assert.equal(result.constraints.includes('offline'), true);
  assert.equal(result.constraints.includes('online-only'), true);
  assert.ok(result.conflicts.length >= 2);
  assert.equal(result.eligible, false);
});

test('planning prompt and analysis limits are fail-safe', () => {
  assert.throws(() => createBrowserPlanningResult('x'.repeat(MAX_PLANNING_PROMPT_CHARS + 1)), /PROMPT_OUT_OF_BOUNDS/);
  assert.throws(() => createBrowserPlanningResult(''), /PROMPT_OUT_OF_BOUNDS/);
  assert.throws(() => createBrowserPlanningResult('    '), /PROMPT_OUT_OF_BOUNDS/);
  assert.throws(() => createBrowserPlanningResult(null as unknown as string), /PROMPT_MUST_BE_STRING/);

  const truncated = createBrowserPlanningResult('Buat game platformer 2D ' + 'x'.repeat(4100));
  assert.equal(truncated.eligible, false);
  assert.equal(truncated.eligibilityReason, 'prompt-truncated');
  assert.equal(truncated.guidance, '');
});

test('unknown or character-only prompts do not become game plans', () => {
  const unknown = createBrowserPlanningResult('Buat pengalaman interaktif sederhana.');
  const character = createBrowserPlanningResult('Buat karakter humanoid 2D gaya anime dengan pedang.');
  assert.equal(unknown.intent, 'unknown');
  assert.equal(unknown.eligible, false);
  assert.equal(character.intent, 'character');
  assert.equal(character.eligibilityReason, 'unsupported-intent');
  assert.equal(character.guidance, '');
});

test('NFKC normalization preserves deterministic analysis for compatibility characters', () => {
  const result = createBrowserPlanningResult('ｐｌａｔｆｏｒｍｅｒ ２Ｄ dash');
  assert.equal(result.dimension, '2D');
  assert.equal(result.genres.includes('platformer'), true);
  assert.equal(result.mechanics.includes('movement'), true);
});

test('planner eligibility is restricted to the canonical 2D browser path', () => {
  const supported2D = createBrowserPlanningResult('Buat platformer 2D dengan dash dan lompat.');
  const unsupported25D = createBrowserPlanningResult('Buat puzzle 2.5D dengan eksplorasi.');
  const unsupported3D = createBrowserPlanningResult('Buat shooter 3D dengan combat.');
  const unspecified = createBrowserPlanningResult('Buat game platformer dengan dash.');
  const ambiguous = createBrowserPlanningResult('Buat game 2D dan 3D dengan combat.');
  const conflict = createBrowserPlanningResult('Buat platformer 2D offline dan online only dengan dash.');

  assert.equal(supported2D.eligible, true);
  assert.equal(supported2D.eligibilityReason, 'supported-dimension');
  assert.ok(supported2D.guidance.length > 0);
  assert.equal(unsupported25D.eligible, false);
  assert.equal(unsupported25D.eligibilityReason, 'unsupported-2d5d');
  assert.equal(unsupported25D.guidance, '');
  assert.equal(unsupported3D.eligibilityReason, 'unsupported-3d');
  assert.equal(unspecified.eligibilityReason, 'dimension-unspecified');
  assert.equal(ambiguous.eligibilityReason, 'ambiguous-dimension');
  assert.equal(conflict.eligibilityReason, 'conflicting-constraints');
});

test('integration helper skips disabled and Godot requests without invoking planning', () => {
  const invalidPrompt = '   ';
  assert.equal(getOptionalBrowserPlanningGuidance(invalidPrompt, { enabled: false, includeGodot: false }), null);
  assert.equal(getOptionalBrowserPlanningGuidance(invalidPrompt, { enabled: true, includeGodot: true }), null);
});

test('integration helper adds bounded concept hints only for eligible browser game prompts', () => {
  const prompt = 'Buat game platformer 2D dengan dash dan lompat.';
  const guidance = getOptionalBrowserPlanningGuidance(prompt, { enabled: true, includeGodot: false });
  assert.ok(guidance);
  assert.ok(guidance.length <= 2400);
  assert.match(guidance, /Intent: game/);
  assert.match(guidance, /advisory heuristic/);
  assert.equal(
    getOptionalBrowserPlanningGuidance('Buat game 3D dengan combat.', { enabled: true, includeGodot: false }),
    null
  );
});

test('integration helper fails open on malformed prompts and preserves explicit fallback', () => {
  assert.equal(getOptionalBrowserPlanningGuidance('   ', { enabled: true, includeGodot: false }), null);
  assert.equal(getOptionalBrowserPlanningGuidance(null as unknown as string, { enabled: true, includeGodot: false }), null);
});

test('browser planning passes validated semantic coverage for all prompt domains into generation guidance', () => {
  const prompt = 'Build a 2D horror stealth adventure with a forest scene, side-view camera, collision physics, enemy AI and NPC behavior trees, ambient sound and music, health HUD, inventory menu, touch and keyboard controls, survive and rescue the villagers.';
  const result = createBrowserPlanningResult(prompt);
  assert.equal(result.eligible, true);
  assert.ok(result.scenes.includes('forest'));
  assert.ok(result.camera.includes('side_view'));
  assert.ok(result.physics.includes('collision'));
  assert.ok(result.ai.includes('enemy_ai'));
  assert.ok(result.ai.includes('npc'));
  assert.ok(result.gameDNA.ai.some((agent) => agent.actor === 'enemy'));
  assert.equal(result.gameDNAValid, true);
  assert.ok(result.audio.includes('ambience'));
  assert.ok(result.hud.includes('health'));
  assert.ok(result.ui.includes('inventory'));
  assert.ok(result.io.includes('touch'));
  assert.ok(result.objectives.includes('survive'));
  assert.equal(result.gameDNA.schema, 'qengine.universal-game-dna/v1');
  assert.ok(result.semanticCoverage.observed.includes('game-dimension:2D'));
  for (const signal of ['scenes: forest', 'camera: side_view', 'AI/NPC: npc', 'HUD: health', 'input/output: keyboard']) {
    assert.ok(result.guidance.includes(signal), `Missing generation guidance: ${signal}`);
  }
});

 
test('browser planner accepts 2D gameplay with separately requested 3D models and scenes', () => {
  const result = createBrowserPlanningResult('Create a 2D adventure game with 3D character models and a 3D forest scene.');
  assert.equal(result.eligible, true);
  assert.equal(result.dimension, '2D');
  assert.deepEqual(result.modelDimensions, ['3D']);
  assert.deepEqual(result.sceneDimensions, ['3D']);
  assert.equal(result.gameDNA.runtime.dimension, '2D');
  assert.ok(result.guidance.includes('model dimensions: 3D'));
  assert.ok(result.guidance.includes('scene dimensions: 3D'));
});
