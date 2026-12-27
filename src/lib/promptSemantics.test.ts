import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectPositivePromptMatches,
  hasNegatedPromptMatch,
  hasPositivePromptMatch,
  isPromptClauseNegatedAt,
  positivePromptMatch,
} from './promptSemantics';

test('negation-aware matching handles English and Indonesian constraints', () => {
  const english = 'A knight, not photorealistic; avoid extra text.';
  const indo = 'Karakter fantasi, jangan gunakan efek glow dan tanpa teks.';
  assert.equal(hasPositivePromptMatch(english, /photorealistic/i), false);
  assert.equal(hasPositivePromptMatch(english, /extra text/i), false);
  assert.equal(hasPositivePromptMatch(indo, /glow/i), false);
  assert.equal(hasPositivePromptMatch(indo, /teks/i), false);
  assert.equal(hasPositivePromptMatch('photorealistic fantasy knight', /photorealistic/i), true);
});

test('positive matches continue after an earlier negated occurrence', () => {
  const prompt = 'No dragon in the background; the main subject is a dragon knight.';
  const match = positivePromptMatch(prompt, /dragon/i);
  assert.ok(match);
  assert.equal(match[0], 'dragon');
  assert.ok((match.index ?? 0) > prompt.indexOf('dragon'));
  assert.deepEqual(collectPositivePromptMatches('No red; blue and green accents.', /red|blue|green/gi).map((item) => item[0]),
    ['blue', 'green']);
});

test('negation is scoped to the current clause and does not swallow not-only phrasing', () => {
  const negated = 'A knight, not photorealistic.';
  const positive = 'A knight; photorealistic materials.';
  assert.equal(isPromptClauseNegatedAt(negated, negated.indexOf('photorealistic')), true);
  assert.equal(isPromptClauseNegatedAt(positive, positive.indexOf('photorealistic')), false);
  assert.equal(hasPositivePromptMatch('Not only photorealistic but also cinematic.', /photorealistic/i), true);
});

test('invalid matcher bounds fail closed with stable errors', () => {
  assert.throws(() => isPromptClauseNegatedAt('prompt', 0, 0), /PROMPT_LOOKBEHIND_INVALID/);
  assert.throws(() => collectPositivePromptMatches('prompt', /prompt/, 0), /PROMPT_MATCH_LIMIT_INVALID/);
});


test('negative constraint detection is bounded and remains clause-scoped', () => {
  assert.equal(hasNegatedPromptMatch('A forest without village or waterfall.', /village/i), true);
  assert.equal(hasNegatedPromptMatch('A forest without village or waterfall.', /waterfall/i), true);
  assert.equal(hasNegatedPromptMatch('A village beside a waterfall.', /village/i), false);
  assert.equal(hasNegatedPromptMatch('No dragon in the background; use a dragon hero.', /dragon/i), true);
  assert.throws(() => hasNegatedPromptMatch('brief', /brief/, 0), /PROMPT_MATCH_LIMIT_INVALID/);
});
