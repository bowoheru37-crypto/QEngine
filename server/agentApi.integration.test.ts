import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { request as httpRequest } from 'node:http';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';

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

test('HTTP generation routes apply planning hints and propagate client cancellation', async (t) => {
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
      if (String(body.input || '').includes('QENGINE_TEST_GENERATE_OK')) {
        const htmlGame = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><canvas id="game"></canvas><script>document.body.dataset.ready = "true";</script></body></html>';
        const game = {
          title: 'Mock Browser Game',
          dimension: '2D',
          genre: 'adventure',
          summary: 'A self-contained test game.',
          controls: ['Arrow keys'],
          announcerLine: 'Ready to play.',
          assetManifest: [],
          htmlGame,
          engineeringPrompt: 'Use a single canvas.',
        };
        return new Response(JSON.stringify({
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(game) }] }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (String(body.input || '').includes('QENGINE_TEST_GENERATE_UNSAFE')) {
        const game = {
          title: 'Unsafe Mock Game', dimension: '2D', genre: 'adventure',
          summary: 'Unsafe fixture.', controls: ['Arrow keys'], announcerLine: 'Ready.',
          assetManifest: [],
          htmlGame: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><canvas></canvas><script>fetch("https://example.com");</script></body></html>',
          engineeringPrompt: 'Unsafe fixture.',
        };
        return new Response(JSON.stringify({
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(game) }] }],
        }), { status: 200, headers: { 'content-type': 'application/json' } });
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
      OPENAI_API_KEY: 'qengine-test-only-not-a-real-key',
      QENGINE_AGENT_API_KEY: TOKEN,
      TRUST_PROXY_HOPS: '1',
      QENGINE_MUNGIL_PLANNING_ENABLED: 'true',
      QENGINE_UNIVERSAL_DNA_ENABLED: 'true',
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

    const unauthorized = await fetch(`${baseUrl}/api/agent/health`);
    assert.equal(unauthorized.status, 401);
    const authorized = await fetch(`${baseUrl}/api/agent/health`, {
      headers: { authorization: `Bearer ${TOKEN}` },
    });
    assert.equal(authorized.status, 200);
    assert.equal((await authorized.json()).service, 'QEngine Agent REST API');
    const unauthenticatedPlan = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gameDNA: {} }),
    });
    assert.equal(unauthenticatedPlan.status, 401);

    const planDNA = createEmptyUniversalGameDNA('agent-plan', 'Agent plan', 'agent-plan-checksum');
    planDNA.runtime.platform = 'pwa';
    const planned = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ gameDNA: planDNA }),
    });
    assert.equal(planned.status, 200);
    const planPayload = await planned.json() as { ok: boolean; plan: { status: string; canGenerate: boolean; generationPrompt: string } };
    assert.equal(planPayload.ok, true);
    assert.equal(planPayload.plan.canGenerate, true);
    assert.equal(planPayload.plan.status, 'needs-review');
    assert.match(planPayload.plan.generationPrompt, /QENGINE UNIVERSAL GAME GENERATION BRIEF/);
    const blockedDNA = createEmptyUniversalGameDNA('blocked-plan', 'Unsupported native target', 'blocked-checksum');
    blockedDNA.runtime.platform = 'desktop';
    const blockedPlan = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ gameDNA: blockedDNA }),
    });
    assert.equal(blockedPlan.status, 422);



    const browser2D = await fetch(`${baseUrl}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'Buat game platformer 2D dengan dash dan lompat.' }),
    });
    assert.equal(browser2D.status, 403, 'mock provider 401 should be mapped to a sanitized 403');
    await waitFor(() => readEvents(captureFile).filter((event) => event.kind === 'request').length >= 1);
    const firstRequest = readEvents(captureFile).find((event) => event.kind === 'request') as {
      body: { input: string };
    };
    assert.match(firstRequest.body.input, /QENGINE INTERNAL CONCEPT ANALYSIS/);
    assert.match(firstRequest.body.input, /USER PROMPT: Buat game platformer 2D/);

    const browser3D = await fetch(`${baseUrl}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'Buat shooter 3D dengan combat.' }),
    });
    assert.equal(browser3D.status, 403);
    await waitFor(() => readEvents(captureFile).filter((event) => event.kind === 'request').length >= 2);
    const requests = readEvents(captureFile).filter((event) => event.kind === 'request') as Array<{
      body: { input: string };
    }>;
    assert.doesNotMatch(requests[1]!.body.input, /QENGINE INTERNAL CONCEPT ANALYSIS/);

    const agent2D = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json',
        'x-forwarded-for': '203.0.113.2',
      },
      body: JSON.stringify({ prompt: 'Buat game platformer 2D dengan dash dan lompat.' }),
    });
    assert.equal(agent2D.status, 403);
    await waitFor(() => readEvents(captureFile).filter((event) => event.kind === 'request').length >= 3);
    const agentRequest = readEvents(captureFile).filter((event) => event.kind === 'request')[2] as {
      body: { input: string };
    };
    assert.match(agentRequest.body.input, /QENGINE INTERNAL CONCEPT ANALYSIS/);
    const gameDNA = createEmptyUniversalGameDNA('agent-game', 'DNA browser game', 'agent-game-checksum');
    gameDNA.runtime.platform = 'web';
    const reviewRequired = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.3' },
      body: JSON.stringify({ gameDNA }),
    });
    assert.equal(reviewRequired.status, 409, 'review warnings require explicit confirmation');
    const ambiguousInput = await fetch(`${baseUrl}/api/agent/plan`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.4' },
      body: JSON.stringify({ prompt: 'Do not use both inputs', gameDNA }),
    });
    assert.equal(ambiguousInput.status, 400);

    gameDNA.identity.summary = 'QENGINE_TEST_GENERATE_OK';
    const successfulGeneration = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.5' },
      body: JSON.stringify({ gameDNA, confirmReview: true }),
    });
    assert.equal(successfulGeneration.status, 200);
    const successfulPayload = await successfulGeneration.json() as {
      ok: boolean;
      game: { title: string; htmlGame: string };
      validation: { valid: boolean; level: string };
    };
    assert.equal(successfulPayload.ok, true);
    assert.equal(successfulPayload.game.title, 'Mock Browser Game');
    assert.match(successfulPayload.game.htmlGame, /<canvas id="game">/);
    assert.equal(successfulPayload.validation.valid, true);
    assert.equal(successfulPayload.validation.level, 'static-preflight');

    const unsafeDNA = createEmptyUniversalGameDNA('agent-game-unsafe', 'Unsafe mock game', 'unsafe-checksum');
    unsafeDNA.runtime.platform = 'web';
    unsafeDNA.identity.summary = 'QENGINE_TEST_GENERATE_UNSAFE';
    const unsafeGeneration = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.6' },
      body: JSON.stringify({ gameDNA: unsafeDNA, confirmReview: true }),
    });
    assert.equal(unsafeGeneration.status, 502, 'unsafe generated HTML must be rejected by the artifact sanitizer');

    await waitFor(() => readEvents(captureFile).filter((event) => event.kind === 'request').length >= 4);
    const dnaProviderRequest = readEvents(captureFile).filter((event) => event.kind === 'request')[3] as {
      body: { input: string };
    };
    assert.match(dnaProviderRequest.body.input, /QENGINE UNIVERSAL GAME GENERATION BRIEF/);
    assert.match(dnaProviderRequest.body.input, /QENGINE_TEST_GENERATE_OK/);

    const unsafeDNA = createEmptyUniversalGameDNA('agent-game-unsafe', 'Unsafe mock game', 'unsafe-checksum');
    unsafeDNA.runtime.platform = 'web';
    unsafeDNA.identity.summary = 'QENGINE_TEST_GENERATE_UNSAFE';
    const unsafeGeneration = await fetch(`${baseUrl}/api/agent/generate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
      body: JSON.stringify({ gameDNA: unsafeDNA, confirmReview: true }),
    });
    assert.equal(unsafeGeneration.status, 502, 'unsafe generated HTML must be rejected by the artifact sanitizer');

    const beforeDisconnect = readEvents(captureFile).length;
    const disconnected = httpRequest(`${baseUrl}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
    });
    disconnected.on('error', () => {});
    disconnected.end(JSON.stringify({
      prompt: 'QENGINE_TEST_HANG Buat game platformer 2D dengan dash dan lompat.',
    }));
    await waitFor(
      () => readEvents(captureFile).some((event) => event.kind === 'request' &&
        JSON.stringify(event.body ?? {}).includes('QENGINE_TEST_HANG')),
      10_000,
      'Mock provider did not receive the disconnect test prompt'
    );
    disconnected.destroy();
    await waitFor(
      () => readEvents(captureFile).some((event) => event.kind === 'abort'),
      10_000,
      'Client disconnect did not abort the in-flight provider request. Events: ' + JSON.stringify(readEvents(captureFile))
    );
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}\nQEngine server output:\n${childOutput}`);
  }
});
