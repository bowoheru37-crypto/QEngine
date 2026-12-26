import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { generateOpenAIStructuredJson, getGenerationProviderMode, isGeminiAllowed, isGeminiFreeTierConfirmed, isOpenAIAllowed, isOpenAIConfigured, isPaidAiProviderAllowed, isSharedGeminiFreeTierAllowed } from './aiProvider.ts';

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.OPENAI_API_KEY;
const originalProvider = process.env.AI_PROVIDER;
const originalModel = process.env.OPENAI_MODEL;
const originalPaid = process.env.AI_ALLOW_PAID_PROVIDER;
const originalGeminiFree = process.env.GEMINI_API_FREE_TIER_CONFIRMED;
const originalGeminiKey = process.env.GEMINI_API_KEY;
const originalSharedGemini = process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalApiKey;
  if (originalProvider === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = originalProvider;
  if (originalModel === undefined) delete process.env.OPENAI_MODEL;
  else process.env.OPENAI_MODEL = originalModel;
  if (originalPaid === undefined) delete process.env.AI_ALLOW_PAID_PROVIDER;
  else process.env.AI_ALLOW_PAID_PROVIDER = originalPaid;
  if (originalGeminiFree === undefined) delete process.env.GEMINI_API_FREE_TIER_CONFIRMED;
  else process.env.GEMINI_API_FREE_TIER_CONFIRMED = originalGeminiFree;
  if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiKey;
  if (originalSharedGemini === undefined) delete process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER;
  else process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = originalSharedGemini;
});

test('provider mode defaults to auto and rejects unknown values', () => {
  delete process.env.AI_PROVIDER;
  assert.equal(getGenerationProviderMode(), 'auto');
  process.env.AI_PROVIDER = 'openai';
  assert.equal(getGenerationProviderMode(), 'openai');
  process.env.AI_PROVIDER = 'unknown';
  assert.throws(() => getGenerationProviderMode(), /AI_PROVIDER_INVALID/);
});

test('OpenAI inference is hard-disabled even when a paid opt-in variable is set', async () => {
  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  process.env.OPENAI_API_KEY = 'test-secret';
  let requests = 0;
  globalThis.fetch = (async () => {
    requests += 1;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;

  assert.equal(isPaidAiProviderAllowed(), false);
  assert.equal(isOpenAIAllowed(), false);
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'System rules',
      prompt: 'Create a game',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
    /AI_PROVIDER_NOT_CONFIGURED/,
  );
  assert.equal(requests, 0);
});

test('OpenAI adapter fails closed when key is absent or paid inference is disabled', async () => {
  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'rules',
      prompt: 'prompt',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
    /OPENAI_API_KEY_MISSING/,
  );

  process.env.OPENAI_API_KEY = 'test-secret';
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'rules',
      prompt: 'prompt',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
    /AI_PROVIDER_NOT_CONFIGURED/,
  );
});

test('paid providers stay disabled even when an API key and paid opt-in variable exist', () => {
  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  process.env.OPENAI_API_KEY = 'configured-secret';
  process.env.GEMINI_API_KEY = 'configured-gemini-secret';
  delete process.env.GEMINI_API_FREE_TIER_CONFIRMED;
  assert.equal(isOpenAIConfigured(), true);
  assert.equal(isPaidAiProviderAllowed(), false);
  assert.equal(isOpenAIAllowed(), false);
  assert.equal(isGeminiFreeTierConfirmed(), false);
  assert.equal(isGeminiAllowed(), false);
});

test('Gemini is allowed only after explicit Free Tier attestation and shared-key opt-in', () => {
  process.env.GEMINI_API_KEY = 'configured-gemini-secret';
  delete process.env.AI_ALLOW_PAID_PROVIDER;
  process.env.GEMINI_API_FREE_TIER_CONFIRMED = 'true';
  assert.equal(isGeminiFreeTierConfirmed(), true);
  assert.equal(isGeminiAllowed(), false);
  assert.equal(isSharedGeminiFreeTierAllowed(), false);

  process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER = 'true';
  assert.equal(isSharedGeminiFreeTierAllowed(), true);
  assert.equal(isGeminiAllowed(), true);

  delete process.env.GEMINI_API_FREE_TIER_CONFIRMED;
  delete process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER;
  assert.equal(isGeminiAllowed(), false);

  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  assert.equal(isGeminiAllowed(), false);
  assert.equal(isOpenAIAllowed(), false);
});
