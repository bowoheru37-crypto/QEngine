import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  AI_ASSIST_SCHEMA,
  BROWSER_GAME_GENERATION_SCHEMA,
  BROWSER_GAME_REFINE_SCHEMA,
  GAME_GENERATION_SCHEMA,
  GAME_REFINE_SCHEMA,
  getAiClient,
  getTtsClient,
} from './geminiClient.ts';

const originalApiKey = process.env.GEMINI_API_KEY;
const originalFreeTier = process.env.GEMINI_API_FREE_TIER_CONFIRMED;
const originalSharedFreeTier = process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER;

afterEach(() => {
  if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalApiKey;
  if (originalFreeTier === undefined) delete process.env.GEMINI_API_FREE_TIER_CONFIRMED;
  else process.env.GEMINI_API_FREE_TIER_CONFIRMED = originalFreeTier;
  if (originalSharedFreeTier === undefined) delete process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER;
  else process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = originalSharedFreeTier;
});

test('Gemini module import and schema exports do not require a configured API key', () => {
  assert.ok(GAME_GENERATION_SCHEMA);
  assert.ok(BROWSER_GAME_GENERATION_SCHEMA);
  assert.ok(GAME_REFINE_SCHEMA);
  assert.ok(BROWSER_GAME_REFINE_SCHEMA);
  assert.ok(AI_ASSIST_SCHEMA);
});

test('Gemini clients fail lazily with a stable configuration error', () => {
  delete process.env.GEMINI_API_KEY;
  assert.throws(() => getAiClient(), /GEMINI_API_KEY_MISSING/);
  assert.throws(() => getTtsClient(), /GEMINI_API_KEY_MISSING/);
});

test('Gemini SDK clients are reused for a stable key and separated by API surface', () => {
  process.env.GEMINI_API_KEY = 'qengine-test-gemini-key-0123456789abcdef';
  process.env.GEMINI_API_FREE_TIER_CONFIRMED = 'true';
  process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = 'true';
  const first = getAiClient();
  const second = getAiClient();
  const tts = getTtsClient();

  assert.strictEqual(first, second, 'generation client should be cached');
  assert.notStrictEqual(first, tts, 'TTS must retain its dedicated v1beta client');
  assert.strictEqual(tts, getTtsClient(), 'TTS client should also be cached');
});

test('Gemini API key rotation replaces cached SDK clients', () => {
  process.env.GEMINI_API_KEY = 'qengine-test-gemini-key-0123456789abcdef';
  process.env.GEMINI_API_FREE_TIER_CONFIRMED = 'true';
  process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = 'true';
  const previous = getAiClient();

  process.env.GEMINI_API_KEY = 'qengine-rotated-gemini-key-0123456789abcdef';
  process.env.GEMINI_API_FREE_TIER_CONFIRMED = 'true';
  process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = 'true';
  const rotated = getAiClient();

  assert.notStrictEqual(previous, rotated, 'a rotated credential must not reuse a client bound to the old key');
  assert.strictEqual(rotated, getAiClient());
});

test('all model-facing dimension fields enforce the backend-supported 2D/3D contract', () => {
  assert.deepEqual(GAME_GENERATION_SCHEMA.properties.dimension.enum, ['2D', '3D']);
  assert.deepEqual(BROWSER_GAME_GENERATION_SCHEMA.properties.dimension.enum, ['2D', '3D']);
  assert.deepEqual(AI_ASSIST_SCHEMA.properties.recommendedDimension.enum, ['2D', '3D']);
});
