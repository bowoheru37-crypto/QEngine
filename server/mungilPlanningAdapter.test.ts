import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBrowserPlanningResult,
  getOptionalBrowserPlanningGuidance,
  MAX_PLANNING_PROMPT_CHARS,
  QENGINE_PLANNING_SCHEMA,
} from './mungilPlanningAdapter.ts';

test('planning is deterministic and does not mutate the source prompt', () => {
  const prompt = 'Buat game platformer 2D dengan gerakan dash dan lompat untuk browser.';
  const first = createBrowserPlanningResult(prompt);
  const second = createBrowserPlanningResult(prompt);
  assert.deepEqual(first, second);
  assert.equal(first.schemaVersion, QENGINE_PLANNING_SCHEMA);
  assert.equal(first.dimension, '2D');
  assert.deepEqual(first.genres, ['platformer']);
  assert.deepEqual(first.mechanics, ['movement']);
  assert.equal(first.promptChecksum.length, 64);
});

test('conflicting constraints and dimensions are reported without resolving them', () => {
  const result = createBrowserPlanningResult('Buat game 2D dan 3D, harus offline dan online only.');
  assert.equal(result.dimension, 'unspecified');
  assert.equal(result.constraints.includes('offline'), true);
  assert.equal(result.constraints.includes('online-only'), true);
  assert.equal(result.ambiguities.length >= 2, true);
});

test('prompt size is bounded and invalid input is rejected', () => {
  assert.throws(() => createBrowserPlanningResult('x'.repeat(MAX_PLANNING_PROMPT_CHARS + 1)), /PROMPT_OUT_OF_BOUNDS/);
  assert.throws(() => createBrowserPlanningResult(''), /PROMPT_OUT_OF_BOUNDS/);
  assert.throws(() => createBrowserPlanningResult(null as unknown as string), /PROMPT_MUST_BE_STRING/);
});

test('unmatched terms are not invented', () => {
  const result = createBrowserPlanningResult('Buat pengalaman interaktif sederhana.');
  assert.deepEqual(result.genres, []);
  assert.deepEqual(result.mechanics, []);
  assert.equal(result.ambiguities.length, 2);
});


test('normalization rejects whitespace-only input and handles compatibility characters', () => {
  assert.throws(() => createBrowserPlanningResult('    '), /PROMPT_OUT_OF_BOUNDS/);
  const result = createBrowserPlanningResult('ｐｌａｔｆｏｒｍｅｒ ２Ｄ dash');
  assert.equal(result.dimension, '2D');
  assert.deepEqual(result.genres, ['platformer']);
  assert.deepEqual(result.mechanics, ['movement']);
});

test('keyword detection respects token boundaries', () => {
  const result = createBrowserPlanningResult('Buat game remove item untuk browser.');
  assert.deepEqual(result.mechanics, ['inventory']);
  assert.equal(result.genres.includes('action-rpg'), false);
});


test('planning hints are limited to explicit 2D browser requests', () => {
  const supported2D = createBrowserPlanningResult('Buat platformer 2D dengan dash dan lompat.');
  const unsupported25D = createBrowserPlanningResult('Buat puzzle 2.5D dengan eksplorasi.');
  const unsupported3D = createBrowserPlanningResult('Buat shooter 3D dengan combat.');
  const unspecified = createBrowserPlanningResult('Buat game platformer dengan dash.');
  const ambiguous = createBrowserPlanningResult('Buat game 2D dan 3D dengan combat.');

  assert.equal(supported2D.eligible, true);
  assert.equal(supported2D.eligibilityReason, 'supported-dimension');
  assert.ok(supported2D.guidance.length > 0);
  assert.equal(unsupported25D.eligible, false);
  assert.equal(unsupported25D.eligibilityReason, 'unsupported-2d5d');
  assert.equal(unsupported25D.guidance, '');

  assert.equal(unsupported3D.eligible, false);
  assert.equal(unsupported3D.eligibilityReason, 'unsupported-3d');
  assert.equal(unsupported3D.guidance, '');
  assert.equal(unspecified.eligible, false);
  assert.equal(unspecified.eligibilityReason, 'dimension-unspecified');
  assert.equal(unspecified.guidance, '');
  assert.equal(ambiguous.eligible, false);
  assert.equal(ambiguous.eligibilityReason, 'ambiguous-dimension');
  assert.equal(ambiguous.guidance, '');
});

test('integration helper skips disabled and Godot requests without invoking planning', () => {
  const invalidPrompt = '   ';
  assert.equal(getOptionalBrowserPlanningGuidance(invalidPrompt, { enabled: false, includeGodot: false }), null);
  assert.equal(getOptionalBrowserPlanningGuidance(invalidPrompt, { enabled: true, includeGodot: true }), null);
});

test('integration helper adds bounded hints only for an eligible browser request', () => {
  const prompt = 'Buat game platformer 2D dengan dash dan lompat.';
  const guidance = getOptionalBrowserPlanningGuidance(prompt, { enabled: true, includeGodot: false });
  assert.ok(guidance);
  assert.ok(guidance.length <= 2400);
  assert.match(guidance, /advisory only/);
  assert.equal(getOptionalBrowserPlanningGuidance('Buat game 3D dengan combat.', { enabled: true, includeGodot: false }), null);
});

test('integration helper fails open on malformed prompts and preserves explicit fallback', () => {
  assert.equal(getOptionalBrowserPlanningGuidance('   ', { enabled: true, includeGodot: false }), null);
  assert.equal(getOptionalBrowserPlanningGuidance(null as unknown as string, { enabled: true, includeGodot: false }), null);
});
