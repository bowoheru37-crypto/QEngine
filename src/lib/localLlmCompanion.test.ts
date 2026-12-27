import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LOCAL_LLM_URL,
  checkLocalLlmCompanion,
  generateLocalLlmCompletion,
  normalizeLocalLlmBaseUrl,
} from './localLlmCompanion.ts';

test('local LLM URL accepts loopback only and rejects LAN/public targets', () => {
  assert.equal(normalizeLocalLlmBaseUrl(DEFAULT_LOCAL_LLM_URL), DEFAULT_LOCAL_LLM_URL);
  assert.equal(normalizeLocalLlmBaseUrl('http://localhost:9931/'), 'http://localhost:9931');
  assert.equal(normalizeLocalLlmBaseUrl('http://[::1]:9931'), 'http://[::1]:9931');
  for (const value of [
    'https://example.com',
    'http://192.168.1.20:9931',
    'http://10.0.0.2:9931',
    'http://0.0.0.0:9931',
    'http://127.0.0.1:9931/path',
    'http://user:pass@127.0.0.1:9931',
    'http://127.0.0.1:9931/?token=x',
    'file:///tmp/model.gguf',
  ]) {
    assert.throws(() => normalizeLocalLlmBaseUrl(value));
  }
});

test('health handshake returns ready only for a healthy loaded llama-server', async () => {
  const ready = await checkLocalLlmCompanion({
    fetchImpl: async (input, init) => {
      assert.equal(String(input), 'http://127.0.0.1:9931/health');
      assert.equal(init?.method, 'GET');
      return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
    },
  });
  assert.equal(ready, true);

  const loading = await checkLocalLlmCompanion({
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Loading model' }), { status: 503 }),
  });
  assert.equal(loading, false);
});

test('chat completion sends bounded OpenAI-compatible messages only to the loopback endpoint', async () => {
  let requestBody: Record<string, unknown> | undefined;
  const result = await generateLocalLlmCompletion({
    messages: [{ role: 'system', content: 'You are a concise QEngine assistant.' }, { role: 'user', content: 'Plan a forest platformer.' }],
    model: 'local-qengine-model',
    maxTokens: 128,
    temperature: 0.4,
    fetchImpl: async (input, init) => {
      assert.equal(String(input), 'http://127.0.0.1:9931/v1/chat/completions');
      assert.equal(init?.method, 'POST');
      assert.equal(new Headers(init?.headers).has('Authorization'), false);
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        model: 'local-qengine-model',
        choices: [{ message: { role: 'assistant', content: 'Create a forest platformer with a readable route.' }, finish_reason: 'stop' }],
      }), { status: 200 });
    },
  });
  assert.equal(result.text, 'Create a forest platformer with a readable route.');
  assert.equal(result.model, 'local-qengine-model');
  assert.equal(result.finishReason, 'stop');
  assert.deepEqual(requestBody?.messages, [
    { role: 'system', content: 'You are a concise QEngine assistant.' },
    { role: 'user', content: 'Plan a forest platformer.' },
  ]);
  assert.equal(requestBody?.stream, false);
  assert.equal(requestBody?.max_tokens, 128);
});

test('invalid message and generation limits are rejected before any network request', async () => {
  let requested = false;
  const fetchImpl = async () => {
    requested = true;
    return new Response('{}');
  };
  await assert.rejects(generateLocalLlmCompletion({ messages: [] , fetchImpl }), /LOCAL_LLM_MESSAGES_INVALID/);
  await assert.rejects(generateLocalLlmCompletion({
    messages: [{ role: 'user', content: 'hello' }],
    maxTokens: 2_000,
    fetchImpl,
  }), /LOCAL_LLM_MAX_TOKENS_INVALID/);
  await assert.rejects(generateLocalLlmCompletion({
    baseUrl: 'https://example.com',
    messages: [{ role: 'user', content: 'hello' }],
    fetchImpl,
  }), /LOCAL_LLM_LOOPBACK_ONLY/);
  assert.equal(requested, false);
});

test('malformed, empty and oversized model responses are rejected', async () => {
  const messages = [{ role: 'user' as const, content: 'Write a brief test plan.' }];
  await assert.rejects(generateLocalLlmCompletion({
    messages,
    fetchImpl: async () => new Response('not json', { status: 200 }),
  }), /LOCAL_LLM_RESPONSE_JSON_INVALID/);
  await assert.rejects(generateLocalLlmCompletion({
    messages,
    fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: ' ' } }] }), { status: 200 }),
  }), /LOCAL_LLM_RESPONSE_CONTENT_INVALID/);
  await assert.rejects(generateLocalLlmCompletion({
    messages,
    fetchImpl: async () => new Response('x'.repeat(270 * 1024), { status: 200 }),
  }), /LOCAL_LLM_RESPONSE_TOO_LARGE/);
});

test('caller cancellation is propagated and request timeout is bounded', async () => {
  const controller = new AbortController();
  const cancelled = generateLocalLlmCompletion({
    messages: [{ role: 'user', content: 'cancel me' }],
    signal: controller.signal,
    fetchImpl: (_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
    }),
  });
  controller.abort();
  await assert.rejects(cancelled, { name: 'AbortError' });

  await assert.rejects(generateLocalLlmCompletion({
    messages: [{ role: 'user', content: 'time out' }],
    timeoutMs: 100,
    fetchImpl: (_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
    }),
  }), /LOCAL_LLM_TIMEOUT/);
});

test('local model server failures are explicit and never trigger retries or remote fallback', async () => {
  let calls = 0;
  await assert.rejects(generateLocalLlmCompletion({
    messages: [{ role: 'user', content: 'do not fallback' }],
    fetchImpl: async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: { message: 'model not ready' } }), { status: 503 });
    },
  }), /LOCAL_LLM_HTTP_503/);
  assert.equal(calls, 1);
});


test('bounded local completion accepts a brief plus advisory context while retaining the per-message cap', async () => {
  let requestBody: Record<string, unknown> | undefined;
  const result = await generateLocalLlmCompletion({
    messages: [
      { role: 'system', content: 'Preserve the user brief.' },
      { role: 'user', content: 'Original brief. ' + 'x'.repeat(13_500) + '\\nAdvisory local context. ' + 'y'.repeat(400) },
    ],
    fetchImpl: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        model: 'local-qengine-model',
        choices: [{ message: { role: 'assistant', content: 'Add only non-conflicting visual detail.' }, finish_reason: 'stop' }],
      }), { status: 200 });
    },
  });
  assert.match(result.text, /non-conflicting/);
  assert.equal(Array.isArray(requestBody?.messages), true);

  await assert.rejects(generateLocalLlmCompletion({
    messages: [{ role: 'user', content: 'x'.repeat(16_001) }],
    fetchImpl: async () => { throw new Error('NETWORK_MUST_NOT_BE_CALLED'); },
  }), /LOCAL_LLM_MESSAGE_LENGTH_INVALID/);
});
