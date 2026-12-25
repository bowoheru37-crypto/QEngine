import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFrontierRefinementPrompt,
  getFrontierRefinementPasses,
  MAX_FRONTIER_CANDIDATE_CHARS,
} from './frontierRefinement.ts';

test('frontier refinement pass count is opt-in and bounded', () => {
  assert.equal(getFrontierRefinementPasses(undefined), 0);
  assert.equal(getFrontierRefinementPasses(''), 0);
  assert.equal(getFrontierRefinementPasses('0'), 0);
  assert.equal(getFrontierRefinementPasses('1'), 1);
  assert.throws(() => getFrontierRefinementPasses('2'), /MUST_BE_0_OR_1/);
  assert.throws(() => getFrontierRefinementPasses('-1'), /MUST_BE_0_OR_1/);
});

test('frontier refinement prompt preserves user constraints and candidate data', () => {
  const prompt = buildFrontierRefinementPrompt({
    userPrompt: 'Create an isometric moonlit forest game with no text overlays.',
    variationDirective: 'orthographic isometric; cool palette; preserve negative constraints',
    candidate: { htmlGame: '<!doctype html>', genre: 'Adventure' },
    qualityPreset: 'desktop-ultra',
    targetFps: 60,
    includeGodot: false,
  });
  assert.match(prompt, /no text overlays/);
  assert.match(prompt, /isometric/);
  assert.match(prompt, /CURRENT GENERATED CANDIDATE JSON/);
  assert.match(prompt, /Adventure/);
  assert.match(prompt, /Do not add APIs, SDKs, dependencies/);
});

test('frontier refinement rejects empty prompt and oversized candidate', () => {
  assert.throws(() => buildFrontierRefinementPrompt({
    userPrompt: '   ',
    variationDirective: '',
    candidate: {},
    qualityPreset: 'mid-mobile',
    targetFps: 30,
    includeGodot: false,
  }), /PROMPT_INVALID/);
  assert.throws(() => buildFrontierRefinementPrompt({
    userPrompt: 'Create a game',
    variationDirective: '',
    candidate: { source: 'x'.repeat(MAX_FRONTIER_CANDIDATE_CHARS + 1) },
    qualityPreset: 'mid-mobile',
    targetFps: 30,
    includeGodot: false,
  }), /CANDIDATE_TOO_LARGE/);
});
