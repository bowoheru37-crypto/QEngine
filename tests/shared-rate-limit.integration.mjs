import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';

const counters = new Map();
const redis = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const command = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(req.headers.authorization, 'Bearer qengine-test-token');
  assert.equal(command[0], 'EVAL');
  assert.match(command[1], /INCR/);
  assert.match(command[1], /PEXPIRE/);
  const key = command[3];
  const windowMs = Number(command[4]);
  const count = (counters.get(key) || 0) + 1;
  counters.set(key, count);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ result: [count, windowMs] }));
});

await new Promise((resolve) => redis.listen(0, '127.0.0.1', resolve));
const redisPort = redis.address().port;
const children = [];
const ports = [];
const output = [];

async function startApp(port) {
  const child = spawn('bun', ['server.ts'], {
    env: {
      ...process.env,
      // The fixture uses local HTTP; production HTTPS enforcement is covered by envConfig tests.
      NODE_ENV: 'test',
      PORT: String(port),
      TRUST_PROXY_HOPS: '0',
      UPSTASH_REDIS_REST_URL: `http://127.0.0.1:${redisPort}`,
      UPSTASH_REDIS_REST_TOKEN: 'qengine-test-token',
      REQUIRE_SHARED_RATE_LIMIT: 'true',
      REFERENCE_URL_ALLOWED_HOSTS: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (data) => output.push(data.toString()));
  child.stderr.on('data', (data) => output.push(data.toString()));
  children.push(child);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`QEngine server exited early: ${output.join('')}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`QEngine server failed to start: ${output.join('')}`);
}

try {
  for (let index = 0; index < 2; index += 1) {
    const probe = createServer();
    await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const port = probe.address().port;
    await new Promise((resolve) => probe.close(resolve));
    ports.push(port);
    await startApp(port);
  }

  for (let index = 0; index < 8; index += 1) {
    const port = ports[index % ports.length];
    const response = await fetch(`http://127.0.0.1:${port}/api/games/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'x' })
    });
    assert.equal(response.status, 400, `request ${index + 1} should pass rate limiting and fail prompt validation`);
  }

  const blocked = await fetch(`http://127.0.0.1:${ports[0]}/api/games/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: 'x' })
  });
  assert.equal(blocked.status, 429, 'ninth request across two app instances must be rate limited');
  assert.equal(blocked.headers.get('ratelimit-limit'), '8');
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  console.log('Shared Redis rate limit integration passed across two QEngine instances (8 allowed, 9th blocked).');
} finally {
  for (const child of children) child.kill('SIGTERM');
  await new Promise((resolve) => redis.close(resolve));
}
