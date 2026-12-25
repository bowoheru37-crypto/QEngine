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

test('OpenAI adapter sends server credential and strict JSON schema through Responses API', async () => {
  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  process.env.OPENAI_API_KEY = 'test-secret';
  process.env.OPENAI_MODEL = 'test-model';
  let request: { url?: string; init?: RequestInit } = {};
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    request = { url: String(input), init };
    return new Response(JSON.stringify({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text: '{"title":"Test"}' }] }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  const result = await generateOpenAIStructuredJson({
    systemInstruction: 'System rules',
    prompt: 'Create a game',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        controls: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['title', 'controls'],
    },
  });

  assert.equal(result, '{"title":"Test"}');
  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal((request.init?.headers as Record<string, string>).Authorization, 'Bearer test-secret');
  const body = JSON.parse(String(request.init?.body));
  assert.equal(body.model, 'test-model');
  assert.equal(body.text.format.type, 'json_schema');
  assert.equal(body.text.format.strict, true);
  assert.deepEqual(body.text.format.schema.required, ['title', 'controls']);
  assert.equal(body.text.format.schema.additionalProperties, false);
  assert.equal(body.text.format.schema.properties.controls.items.type, 'string');
});

test('OpenAI adapter requires explicit paid opt-in, a server-side key and valid JSON', async () => {
  delete process.env.AI_ALLOW_PAID_PROVIDER;
  process.env.OPENAI_API_KEY = 'test-secret';
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'rules',
      prompt: 'prompt',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
    /AI_PROVIDER_NOT_CONFIGURED/,
  );

  process.env.AI_ALLOW_PAID_PROVIDER = 'true';
  delete process.env.OPENAI_API_KEY;
  assert.equal(isOpenAIConfigured(), false);
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'rules',
      prompt: 'prompt',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
    /OPENAI_API_KEY_MISSING/,
  );

  process.env.OPENAI_API_KEY = 'test-secret';
  globalThis.fetch = (async () => new Response(JSON.stringify({
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text: 'not-json' }] }],
  }), { status: 200 })) as typeof fetch;
  await assert.rejects(
    generateOpenAIStructuredJson({
      systemInstruction: 'rules',
      prompt: 'prompt',
      responseSchema: { type: 'OBJECT', properties: {}, required: [] },
    }),
  );
});

test('paid providers stay disabled by default even when an API key exists', () => {
  delete process.env.AI_ALLOW_PAID_PROVIDER;
  process.env.OPENAI_API_KEY = 'configured-secret';
  process.env.GEMINI_API_KEY = 'configured-gemini-secret';
  delete process.env.GEMINI_API_FREE_TIER_CONFIRMED;
  assert.equal(isOpenAIConfigured(), true);
  assert.equal(isPaidAiProviderAllowed(), false);
  assert.equal(isOpenAIAllowed(), false);
  assert.equal(isGeminiFreeTierConfirmed(), false);
  assert.equal(isGeminiAllowed(), false);
});

test('Gemini is allowed only after explicit Free Tier attestation or paid opt-in', () => {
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
  assert.equal(isGeminiAllowed(), true);
  assert.equal(isOpenAIAllowed(), Boolean(process.env.OPENAI_API_KEY?.trim()));
});
