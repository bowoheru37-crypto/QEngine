import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCreativeVariationPlan } from './creativeVariation.ts';

test('creative variation is reproducible for the same seed and variation index', () => {
  const input = {
    prompt: 'A red fantasy warrior character, full-body, no text',
    visualStyle: 'photorealistic',
    seed: 731,
    variationIndex: 4,
  };
  assert.deepEqual(buildCreativeVariationPlan(input), buildCreativeVariationPlan(input));
});

test('a new variation index changes art direction without changing prompt identity', () => {
  const base = { prompt: 'A red fantasy warrior character, full-body, no text', seed: 731 };
  const first = buildCreativeVariationPlan({ ...base, variationIndex: 0 });
  const second = buildCreativeVariationPlan({ ...base, variationIndex: 1 });
  assert.equal(first.promptFingerprint, second.promptFingerprint);
  assert.notEqual(first.variationId, second.variationId);
  assert.notEqual(first.direction, second.direction);
  assert.equal(first.constraints.some((item) => item.includes('red')), true);
  assert.equal(first.constraints.some((item) => item.includes('no text')), true);
});

test('explicit camera and visual style remain hard constraints', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Isometric blue robot character, no logo',
    visualStyle: 'cel-shaded',
    seed: 12,
    variationIndex: 9,
  });
  assert.equal(plan.camera, 'isometric');
  assert.equal(plan.visualStyle, 'cel-shaded');
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(plan.constraints.some((item) => item.includes('no logo')));
});

test('character assets receive Loomis construction and separated eight-direction camera guidance', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a game character sprite sheet for a fantasy knight',
    seed: 22,
    variationIndex: 2,
  });
  assert.equal(plan.characterAsset, true);
  assert.match(plan.direction, /Loomis cranial sphere/);
  assert.match(plan.direction, /front-right 3\/4/);
  assert.match(plan.direction, /eye-level, high-angle, low-angle and isometric/);
  assert.match(plan.direction, /equal-size cells/);
});

test('negative color clauses are not promoted to positive constraints', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A robot without red paint, use blue metal',
    seed: 1,
    variationIndex: 0,
  });
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(!plan.constraints.some((item) => item.includes('red')));
});

test('all requested colors and additional negative constraints are preserved', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A red and blue armor with gold trim, without watermark, no border',
    seed: 17,
    variationIndex: 3,
  });
  assert.ok(plan.constraints.some((item) => item.includes('red')));
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(plan.constraints.some((item) => item.includes('gold')));
  assert.ok(plan.constraints.some((item) => item.includes('without watermark')));
  assert.ok(plan.constraints.some((item) => item.includes('no border')));
});

test('invalid seeds and variation indexes are rejected', () => {
  assert.throws(() => buildCreativeVariationPlan({ prompt: 'robot', seed: -1, variationIndex: 0 }), /CREATIVE_SEED/);
  assert.throws(() => buildCreativeVariationPlan({ prompt: 'robot', seed: 1, variationIndex: -1 }), /CREATIVE_VARIATION_INDEX/);
});
