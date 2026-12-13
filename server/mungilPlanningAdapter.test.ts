import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserPlanningResult, MAX_PLANNING_PROMPT_CHARS, QENGINE_PLANNING_SCHEMA } from './mungilPlanningAdapter.ts';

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
