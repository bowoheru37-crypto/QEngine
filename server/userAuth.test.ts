import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import {
  createUserApiKeyRecord,
  createUserApiKeyRegistry,
  extractBearerToken,
  hashUserApiKey,
  isValidUserApiKeyFormat,
  verifyFirebaseIdToken,
  verifyHashedApiKey,
} from './userAuth.ts';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function signTestJwt(
  payload: Record<string, unknown>,
  privateKeyPem: string,
  kid = 'test-key-1',
  alg = 'RS256'
): string {
  const header = base64UrlEncode(JSON.stringify({ alg, typ: 'JWT', kid }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const sig = base64UrlEncode(signer.sign(privateKeyPem));
  return `${signingInput}.${sig}`;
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
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return port;
}

test('userAuth generates formatted keys, hashes deterministically, and never stores plaintext', async () => {
  const issued = createUserApiKeyRecord('google_user_123');
  assert.equal(isValidUserApiKeyFormat(issued.apiKey), true);
  assert.match(issued.apiKey, /^qe_live_[a-zA-Z0-9]{32}$/);
  assert.match(issued.record.hashedApiKey, /^[a-f0-9]{64}$/);
  assert.notEqual(issued.record.hashedApiKey, issued.apiKey);
  assert.equal(issued.record.keyPrefix, issued.apiKey.slice(0, 12));
  assert.equal(issued.record.keyLast4, issued.apiKey.slice(-4));
  assert.equal(verifyHashedApiKey(issued.apiKey, issued.record.hashedApiKey), true);
  assert.equal(verifyHashedApiKey('qe_live_wrongkeyvalue00000000000000000', issued.record.hashedApiKey), false);
  assert.equal(hashUserApiKey(issued.apiKey).hashedApiKey, issued.record.hashedApiKey);

  const registry = createUserApiKeyRegistry();
  await registry.set(issued.record);
  const loaded = await registry.get('google_user_123');
  assert.equal(loaded?.hashedApiKey, issued.record.hashedApiKey);
  assert.equal(loaded?.keyVersion, 1);

  const rotated = createUserApiKeyRecord('google_user_123', loaded?.keyVersion ?? 1);
  assert.equal(rotated.record.keyVersion, 2);
  assert.notEqual(rotated.apiKey, issued.apiKey);
  assert.equal(verifyHashedApiKey(rotated.apiKey, rotated.record.hashedApiKey), true);
  assert.equal(verifyHashedApiKey(issued.apiKey, rotated.record.hashedApiKey), false);
});

test('verifyFirebaseIdToken validates RS256 signature, claims, expiry, and email_verified', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const nowSec = 1_800_000_000;
  const projectId = 'qengine-test-project';
  const certs = { 'test-key-1': publicKey };

  const validToken = signTestJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid_google_abc_123',
      email: 'creator@example.com',
      email_verified: true,
      name: 'Creator Q',
      picture: 'https://lh3.googleusercontent.com/a/avatar',
      iat: nowSec - 60,
      auth_time: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );

  assert.equal(extractBearerToken(`Bearer ${validToken}`), validToken);

  const verified = await verifyFirebaseIdToken(validToken, {
    expectedProjectId: projectId,
    fetchCertificates: async () => certs,
    nowSeconds: () => nowSec,
  });
  assert.equal(verified.uid, 'uid_google_abc_123');
  assert.equal(verified.email, 'creator@example.com');
  assert.equal(verified.emailVerified, true);

  const expiredToken = signTestJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid_google_abc_123',
      email: 'creator@example.com',
      email_verified: true,
      iat: nowSec - 4000,
      exp: nowSec - 60,
    },
    privateKey
  );
  await assert.rejects(
    verifyFirebaseIdToken(expiredToken, {
      expectedProjectId: projectId,
      fetchCertificates: async () => certs,
      nowSeconds: () => nowSec,
    }),
    /ID_TOKEN_EXPIRED/
  );

  const unverifiedToken = signTestJwt(
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid_google_abc_123',
      email: 'creator@example.com',
      email_verified: false,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    },
    privateKey
  );
  await assert.rejects(
    verifyFirebaseIdToken(unverifiedToken, {
      expectedProjectId: projectId,
      fetchCertificates: async () => certs,
      nowSeconds: () => nowSec,
    }),
    /ID_TOKEN_EMAIL_UNVERIFIED/
  );

  const wrongAudToken = signTestJwt(
    {
      aud: 'other-project',
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid_google_abc_123',
      email: 'creator@example.com',
      email_verified: true,
      iat: nowSec - 10,
      exp: nowSec + 3600,
    },
    privateKey
  );
  await assert.rejects(
    verifyFirebaseIdToken(wrongAudToken, {
      expectedProjectId: projectId,
      fetchCertificates: async () => certs,
      nowSeconds: () => nowSec,
    }),
    /ID_TOKEN_AUDIENCE_MISMATCH/
  );
});

test('HTTP routes enforce 401 AUTH_REQUIRED when Google OAuth user auth is active', async (t) => {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child: ChildProcess = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      FIREBASE_PROJECT_ID: 'qengine-auth-test',
      QENGINE_REQUIRE_USER_AUTH: 'true',
      REQUIRE_SHARED_RATE_LIMIT: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let logs = '';
  child.stdout?.on('data', (chunk: Buffer) => { logs += chunk.toString(); });
  child.stderr?.on('data', (chunk: Buffer) => { logs += chunk.toString(); });

  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise<void>((resolve) => child.once('exit', () => resolve())),
        delay(3_000),
      ]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  });

  const deadline = Date.now() + 20_000;
  let healthy = false;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        const body = (await res.json()) as { authRequired?: boolean; firebaseAuthConfigured?: boolean };
        assert.equal(body.authRequired, true);
        assert.equal(body.firebaseAuthConfigured, true);
        healthy = true;
        break;
      }
    } catch {
      // retry until bound
    }
    await delay(50);
  }
  assert.equal(healthy, true, `Server failed to become healthy: ${logs}`);

  const routes: Array<{ method: 'GET' | 'POST'; path: string; body?: Record<string, unknown> }> = [
    { method: 'GET', path: '/api/auth/api-key' },
    { method: 'POST', path: '/api/auth/api-key', body: { action: 'ensure' } },
    { method: 'POST', path: '/api/auth/api-key/revoke', body: {} },
    { method: 'POST', path: '/api/ai/assist', body: { prompt: 'Arcade shooter' } },
    { method: 'POST', path: '/api/games/generate', body: { prompt: 'Arcade shooter' } },
    { method: 'POST', path: '/api/games/generate-stream', body: { prompt: 'Arcade shooter' } },
    { method: 'POST', path: '/api/games/refine', body: { instruction: 'Add shield', currentGame: { htmlGame: '<html></html>' } } },
    { method: 'POST', path: '/api/games/tts', body: { text: 'Welcome player' } },
  ];

  for (const route of routes) {
    const res = await fetch(`${baseUrl}${route.path}`, {
      method: route.method,
      headers: route.body ? { 'content-type': 'application/json' } : undefined,
      body: route.body ? JSON.stringify(route.body) : undefined,
    });
    assert.equal(res.status, 401, `${route.method} ${route.path} should return 401 without Google auth`);
    const json = (await res.json()) as { error?: string };
    assert.equal(json.error, 'AUTH_REQUIRED');
  }
});
