import test from 'node:test';
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createQEngineMcpHandler } from '../src/mcp.mjs';

const config = {
  apiBaseUrl: 'https://qengine.example',
  upstreamToken: 'upstream-test-token-0123456789abcdef',
};

async function withMcpClient(fetchImpl, callback) {
  const handler = createQEngineMcpHandler(config, fetchImpl);
  const transport = new StreamableHTTPClientTransport(new URL('https://qengine-mcp.test/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  });
  const client = new Client(
    { name: 'qengine-mcp-test', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  try {
    await client.connect(transport);
    await callback(client);
  } finally {
    await client.close();
    await handler.close();
  }
}

test('official MCP client discovers QEngine tools through Streamable HTTP', async () => {
  await withMcpClient(async () => new Response('{}'), async (client) => {
    const result = await client.listTools();
    assert.deepEqual(result.tools.map((tool) => tool.name).sort(), [
      'qengine_generate_game',
      'qengine_health',
    ]);
  });
});

test('health tool securely calls the QEngine agent API', async () => {
  const calls = [];
  await withMcpClient(async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({
      ok: true,
      service: 'QEngine Agent REST API',
      providers: { openai: true, gemini: false },
      browserGameGeneration: true,
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }, async (client) => {
    const result = await client.callTool({ name: 'qengine_health', arguments: {} });
    assert.equal(result.isError, undefined);
    assert.match(result.content[0].text, /QEngine Agent REST API/);
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://qengine.example/api/agent/health');
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${config.upstreamToken}`);
});

test('game generation forwards bounded inputs and returns the validated artifact', async () => {
  let captured;
  await withMcpClient(async (url, init) => {
    captured = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({
      ok: true,
      game: { title: 'Test Runner', htmlGame: '<!doctype html><html></html>' },
      validation: { valid: true, level: 'static-preflight' },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }, async (client) => {
    const result = await client.callTool({
      name: 'qengine_generate_game',
      arguments: { prompt: 'Create a small endless runner game.' },
    });
    assert.equal(result.isError, undefined);
    const payload = JSON.parse(result.content[0].text);
    assert.equal(payload.game.title, 'Test Runner');
    assert.equal(payload.validation.level, 'static-preflight');
  });

  assert.equal(captured.url, 'https://qengine.example/api/agent/generate');
  assert.equal(captured.body.prompt, 'Create a small endless runner game.');
  assert.equal(captured.body.targetPlatform, 'Android mobile browser + desktop browser');
  assert.equal(captured.body.visualStyle, 'Responsive, readable, mobile-first game art direction');
});

test('generation tool reports upstream failure as an MCP tool error', async () => {
  await withMcpClient(async () => new Response(JSON.stringify({ error: 'AI provider unavailable.' }), {
    status: 503,
    headers: { 'content-type': 'application/json' },
  }), async (client) => {
    const result = await client.callTool({
      name: 'qengine_generate_game',
      arguments: { prompt: 'Create a puzzle game.' },
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /QEngine HTTP 503/);
  });
});


test('health retries transient failures with a bounded safe GET policy', async () => {
  let attempts = 0;
  await withMcpClient(async () => {
    attempts += 1;
    if (attempts < 3) {
      return new Response(JSON.stringify({ error: 'temporary failure' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true, service: 'QEngine Agent REST API' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }, async (client) => {
    const result = await client.callTool({ name: 'qengine_health', arguments: {} });
    assert.equal(result.isError, undefined);
  });
  assert.equal(attempts, 3, 'two retries means three total attempts');
});

test('generation does not retry a non-idempotent POST after an upstream failure', async () => {
  let attempts = 0;
  await withMcpClient(async () => {
    attempts += 1;
    return new Response(JSON.stringify({ error: 'temporary failure' }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    });
  }, async (client) => {
    const result = await client.callTool({
      name: 'qengine_generate_game',
      arguments: { prompt: 'Create a small puzzle game.' },
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /QEngine HTTP 503/);
  });
  assert.equal(attempts, 1, 'generation must not be repeated without an idempotency contract');
});

test('upstream response size is enforced while streaming, not after full buffering', async () => {
  let cancelled = false;
  const oversized = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024));
      controller.enqueue(new Uint8Array(1024 * 1024));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() {
      cancelled = true;
    },
  });
  await withMcpClient(async () => new Response(oversized, {
    status: 200,
    headers: { 'content-type': 'application/json' },
  }), async (client) => {
    const result = await client.callTool({ name: 'qengine_health', arguments: {} });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /size limit/);
  });
  assert.equal(cancelled, true);
});

test('tool schemas reject fields outside the canonical Agent API contract', async () => {
  await withMcpClient(async () => new Response('{}', {
    status: 200,
    headers: { 'content-type': 'application/json' },
  }), async (client) => {
    const result = await client.callTool({
      name: 'qengine_generate_game',
      arguments: {
        prompt: 'Create a small puzzle game.',
        dimension: '3D',
      },
    });
    assert.equal(result.isError, true);
  });
});
