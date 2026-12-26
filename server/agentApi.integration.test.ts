import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { request as httpRequest } from 'node:http';

const REPO_ROOT = process.cwd();
const TOKEN = 'qengine-integration-test-token-0123456789';
const STARTUP_TIMEOUT_MS = 20_000;

function readEvents(file: string): Array<Record<string, unknown>> {
  try {
    return readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitFor(
  predicate: () => boolean | Promise<boolean>,
  timeoutMs = STARTUP_TIMEOUT_MS,
  message = 'Timed out waiting for integration condition'
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await delay(50);
  }
  throw new Error(message);
}

async function getFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not allocate test port');
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

test('HTTP generation routes enforce zero-fee policy despite legacy paid-provider opt-in', async (t) => {
  const tempDir = mkdtempSync(path.join(tmpdir(), 'qengine-agent-api-'));
  const captureFile = path.join(tempDir, 'provider-events.jsonl');
  const preloadFile = path.join(tempDir, 'mock-provider.mjs');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  writeFileSync(preloadFile, `
    import { appendFileSync } from 'node:fs';
    const capture = process.env.QENGINE_TEST_PROVIDER_CAPTURE;
    const originalFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (input, init = {}) => {
      if (String(input) !== 'https://api.openai.com/v1/responses') return originalFetch(input, init);
      const body = JSON.parse(String(init.body || '{}'));
      appendFileSync(capture, JSON.stringify({ kind: 'request', body }) + '\\n');
      if (String(body.input || '').includes('QENGINE_TEST_HANG')) {
        return await new Promise((resolve, reject) => {
          const signal = init.signal;
          const abort = () => {
            appendFileSync(capture, JSON.stringify({ kind: 'abort' }) + '\\n');
            reject(new Error('MOCK_PROVIDER_ABORTED'));
          };
          if (signal?.aborted) return abort();
          signal?.addEventListener('abort', abort, { once: true });
        });
      }
      return new Response(JSON.stringify({ error: { message: 'mock provider unauthorized' } }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    };
  `);

  const child: ChildProcess = spawn(process.execPath, [
    '--import', 'tsx',
    '--import', preloadFile,
    'server.ts',
  ], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      AI_PROVIDER: 'openai',
      AI_ALLOW_PAID_PROVIDER: 'true',
      OPENAI_API_KEY: 'qengine-test-only-not-a-real-key',
      QENGINE_AGENT_API_KEY: TOKEN,
      QENGINE_MUNGIL_PLANNING_ENABLED: 'true',
      QENGINE_TEST_PROVIDER_CAPTURE: captureFile,
      REQUIRE_SHARED_RATE_LIMIT: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let childOutput = '';
  child.stdout?.on('data', (chunk: Buffer) => { childOutput += chunk.toString(); });
  child.stderr?.on('data', (chunk: Buffer) => { childOutput += chunk.toString(); });

  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise<void>((resolve) => child.once('exit', () => resolve())),
        delay(3_000),
      ]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  try {
    await waitFor(async () => {
      try {
        const response = await fetch(`${baseUrl}/api/health`);
        return response.ok;
      } catch {
        return false;
      }
    }, STARTUP_TIMEOUT_MS, `QEngine server did not start. Output: ${childOutput}`);

    const publicHealth = await fetch(`${baseUrl}/api/health`);
    assert.equal(publicHealth.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(publicHealth.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

    const unauthorized = await fetch(`${baseUrl}/api/agent/health`);
    assert.equal(unauthorized.status, 401);
    const authorized = await fetch(`${baseUrl}/api/agent/health`, {
      headers: { authorization: `Bearer ${TOKEN}` },
    });
    assert.equal(authorized.status, 200);
    assert.equal((await authorized.json()).service, 'QEngine Agent REST API');

    const invalidPrompt = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'x' }),
    });
    assert.equal(invalidPrompt.status, 400);

    const browser2D = await fetch(`${baseUrl}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'Buat game platformer 2D dengan dash dan lompat.' }),
    });
    assert.equal(browser2D.status, 503, 'paid OpenAI must remain blocked even when legacy opt-in is true');

    const browser3D = await fetch(`${baseUrl}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'Buat shooter 3D dengan combat.' }),
    });
    assert.equal(browser3D.status, 503);

    const agent2D = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ prompt: 'Buat game platformer 2D dengan dash dan lompat.' }),
    });
    assert.equal(agent2D.status, 503);

    await delay(100);
    assert.equal(readEvents(captureFile).length, 0, 'no paid provider request may leave the server');

  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}\nQEngine server output:\n${childOutput}`);
  }
});
