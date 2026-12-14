import test from 'node:test';
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createQEngineWorker } from '../src/worker.mjs';

const env = {
  QENGINE_API_BASE_URL: 'https://qengine.example',
  QENGINE_AGENT_API_KEY: 'qengine-upstream-token-0123456789abcdef',
  QENGINE_MCP_API_KEY: 'qengine-mcp-token-0123456789abcdef',
  MCP_ALLOWED_HOST: 'qengine-mcp.test',
};

function mcpRequest(path = '/mcp', init = {}) {
  const headers = new Headers(init.headers);
  headers.set('host', env.MCP_ALLOWED_HOST);
  return new Request(`https://${env.MCP_ALLOWED_HOST}${path}`, {
    ...init,
    headers,
  });
}

function authorizedPost() {
  return mcpRequest('/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.QENGINE_MCP_API_KEY}`,
      'content-type': 'application/json',
    },
    body: '{}',
  });
}

test('QEngine MCP exports a Worker-compatible fetch handler factory', () => {
  assert.equal(typeof createQEngineWorker, 'function');
});

test('Worker health endpoint is public, minimal, and not cached', async () => {
  const worker = createQEngineWorker();
  const response = await worker.fetch(new Request('https://qengine-mcp.test/healthz'), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { ok: true, service: 'qengine-mcp' });
});

test('Worker rejects missing or invalid MCP bearer credentials before protocol handling', async () => {
  const worker = createQEngineWorker();
  const response = await worker.fetch(mcpRequest('/mcp', { method: 'POST', body: '{}' }), env);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('www-authenticate'), 'Bearer');
  assert.deepEqual(await response.json(), { error: 'Unauthorized.' });
});

test('Worker rejects an unexpected host and malformed origin', async () => {
  const worker = createQEngineWorker();
  const wrongHost = new Request('https://qengine-mcp.test/mcp', {
    method: 'POST',
    headers: {
      host: 'attacker.example',
      authorization: `Bearer ${env.QENGINE_MCP_API_KEY}`,
      'content-type': 'application/json',
    },
    body: '{}',
  });
  assert.equal((await worker.fetch(wrongHost, env)).status, 403);

  const wrongOrigin = mcpRequest('/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.QENGINE_MCP_API_KEY}`,
      origin: 'javascript:alert(1)',
      'content-type': 'application/json',
    },
    body: '{}',
  });
  assert.equal((await worker.fetch(wrongOrigin, env)).status, 403);
});

test('Worker enforces the MCP request body limit before protocol parsing', async () => {
  const worker = createQEngineWorker();
  const request = mcpRequest('/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.QENGINE_MCP_API_KEY}`,
      'content-length': String(4 * 1024 * 1024 + 1),
      'content-type': 'application/json',
    },
    body: '{}',
  });
  assert.equal((await worker.fetch(request, env)).status, 413);
});

test('Worker returns a safe configuration error when required bindings are missing', async () => {
  const worker = createQEngineWorker();
  const response = await worker.fetch(authorizedPost(), {});
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'MCP service is not configured.' });
});

test('Worker closes the MCP handler after the response stream completes', async () => {
  let closed = false;
  const worker = createQEngineWorker(
    async () => new Response('{}'),
    () => ({
      fetch: async () => new Response('streamed-response', {
        headers: { 'content-type': 'text/plain' },
      }),
      close: async () => { closed = true; },
    }),
  );

  const response = await worker.fetch(authorizedPost(), env);
  assert.equal(closed, false, 'handler must remain open while the response is unread');
  assert.equal(await response.text(), 'streamed-response');
  assert.equal(closed, true, 'handler must close after the response stream completes');
});

test('Worker closes the MCP handler when the client cancels the response stream', async () => {
  let closed = false;
  const worker = createQEngineWorker(
    async () => new Response('{}'),
    () => ({
      fetch: async () => new Response(new ReadableStream({
        pull(controller) {
          controller.enqueue(new TextEncoder().encode('first chunk'));
        },
      })),
      close: async () => { closed = true; },
    }),
  );

  const response = await worker.fetch(authorizedPost(), env);
  await response.body.cancel('client disconnected');
  assert.equal(closed, true);
});

test('official MCP client can discover and call tools through the Worker adapter', async () => {
  const upstreamCalls = [];
  const worker = createQEngineWorker(async (url, init) => {
    upstreamCalls.push({ url, init });
    return new Response(JSON.stringify({
      ok: true,
      service: 'QEngine Agent REST API',
      providers: { openai: true, gemini: false },
      browserGameGeneration: true,
    }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  const transport = new StreamableHTTPClientTransport(
    new URL('https://qengine-mcp.test/mcp'),
    {
      fetch: (url, init = {}) => {
        const headers = new Headers(init.headers);
        headers.set('host', env.MCP_ALLOWED_HOST);
        headers.set('authorization', `Bearer ${env.QENGINE_MCP_API_KEY}`);
        return worker.fetch(new Request(url, { ...init, headers }), env);
      },
    },
  );
  const client = new Client(
    { name: 'qengine-worker-test', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );

  try {
    await client.connect(transport);
    const tools = await client.listTools();
    assert.deepEqual(tools.tools.map((tool) => tool.name).sort(), [
      'qengine_generate_game',
      'qengine_health',
    ]);

    const result = await client.callTool({ name: 'qengine_health', arguments: {} });
    assert.equal(result.isError, undefined);
    assert.match(result.content[0].text, /QEngine Agent REST API/);
  } finally {
    await client.close();
  }

  assert.equal(upstreamCalls.length, 1);
  assert.equal(upstreamCalls[0].url, 'https://qengine.example/api/agent/health');
  assert.equal(upstreamCalls[0].init.headers.Authorization, `Bearer ${env.QENGINE_AGENT_API_KEY}`);
});
