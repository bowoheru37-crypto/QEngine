import test from 'node:test';
import assert from 'node:assert/strict';
import { getEnvironmentSummary, loadAndValidateServerEnv, parseDotEnvContent } from './envConfig.ts';

test('loadAndValidateServerEnv returns clean defaults on empty env', () => {
  const cfg = loadAndValidateServerEnv({});
  assert.equal(cfg.nodeEnv, 'development');
  assert.equal(cfg.port, 3000);
  assert.equal(cfg.trustProxyHops, 0);
  assert.equal(cfg.aiProvider, 'auto');
  assert.equal(cfg.aiRefinePasses, 0);
  assert.equal(cfg.userAuthMode, 'auto');
  assert.equal(cfg.redisRestUrl, '');
  assert.deepEqual(cfg.corsAllowedOrigins, []);
  assert.deepEqual(cfg.referenceUrlAllowedHosts, []);
});

test('loadAndValidateServerEnv rejects invalid PORT, TRUST_PROXY_HOPS, AI_PROVIDER, and refine passes', () => {
  assert.throws(() => loadAndValidateServerEnv({ PORT: '70000' }), /PORT/);
  assert.throws(() => loadAndValidateServerEnv({ PORT: 'abc' }), /PORT/);
  assert.throws(() => loadAndValidateServerEnv({ TRUST_PROXY_HOPS: '11' }), /TRUST_PROXY_HOPS/);
  assert.throws(() => loadAndValidateServerEnv({ AI_PROVIDER: 'invalid' }), /AI_PROVIDER/);
  assert.throws(() => loadAndValidateServerEnv({ QENGINE_AI_REFINE_PASSES: '2' }), /0_OR_1/);
  assert.throws(() => loadAndValidateServerEnv({ QENGINE_REQUIRE_USER_AUTH: 'maybe' }), /QENGINE_REQUIRE_USER_AUTH/);
});

test('loadAndValidateServerEnv enforces Upstash pairing and production HTTPS/requirement', () => {
  assert.throws(
    () => loadAndValidateServerEnv({ UPSTASH_REDIS_REST_URL: 'https://redis.example.com' }),
    /configured together/
  );
  assert.throws(
    () =>
      loadAndValidateServerEnv({
        NODE_ENV: 'production',
        UPSTASH_REDIS_REST_URL: 'http://redis.example.com',
        UPSTASH_REDIS_REST_TOKEN: 'secret-token',
      }),
    /https:\/\//
  );
  assert.throws(
    () =>
      loadAndValidateServerEnv({
        NODE_ENV: 'production',
        REQUIRE_SHARED_RATE_LIMIT: 'true',
      }),
    /Upstash Redis is not configured/
  );
  const valid = loadAndValidateServerEnv({
    NODE_ENV: 'production',
    UPSTASH_REDIS_REST_URL: 'https://redis.example.com/',
    UPSTASH_REDIS_REST_TOKEN: 'secret-token',
    REQUIRE_SHARED_RATE_LIMIT: 'true',
  });
  assert.equal(valid.redisRestUrl, 'https://redis.example.com');
});

test('loadAndValidateServerEnv normalizes allowlists, rejects wildcards via warnings, and never leaks secrets in summary', () => {
  const cfg = loadAndValidateServerEnv({
    NODE_ENV: 'production',
    PORT: '8080',
    TRUST_PROXY_HOPS: '1',
    CORS_ALLOWED_ORIGINS: 'https://example.com, *, https://example.com/path, ftp://bad.test',
    REFERENCE_URL_ALLOWED_HOSTS: 'GodotEngine.org., *.evil.com, https://ignored.test',
    QENGINE_AGENT_API_KEY: 'short-key',
    QENGINE_API_KEY_PEPPER: 'short',
    QENGINE_SESSION_SECRET: 'short',
    GEMINI_API_KEY: 'secret-gemini-value',
    OPENAI_API_KEY: 'secret-openai-value',
  });

  assert.equal(cfg.port, 8080);
  assert.deepEqual(cfg.corsAllowedOrigins, ['https://example.com']);
  assert.deepEqual(cfg.referenceUrlAllowedHosts, ['godotengine.org']);
  assert.ok(cfg.warnings.length >= 6);

  const summary = getEnvironmentSummary(cfg, {
    VITE_FIREBASE_DATABASE_ID: 'ai-studio-db',
    QENGINE_AGENT_API_KEY: 'a'.repeat(40),
  });
  const serialized = JSON.stringify(summary);
  assert.equal(summary.corsCustomOriginsCount, 1);
  assert.equal(summary.referenceUrlHostsCount, 1);
  assert.equal(summary.firebaseDatabaseConfigured, true);
  assert.equal(summary.agentBridgeConfigured, true);
  assert.ok(!serialized.includes('secret-gemini-value'));
  assert.ok(!serialized.includes('secret-openai-value'));
  assert.ok(!serialized.includes('short-key'));
  assert.ok(!serialized.includes('ai-studio-db'));
});

test('parseDotEnvContent parses comments, export prefixes, quotes, and ignores invalid keys', () => {
  const parsed = parseDotEnvContent([
    '# comment line',
    '',
    'PORT=3000',
    'export TRUST_PROXY_HOPS="1"',
    "FIREBASE_PROJECT_ID='demo-project'",
    'EMPTY_SECRET=',
    'INVALID-KEY=nope',
  ].join('\n'));
  assert.deepEqual(parsed, {
    PORT: '3000',
    TRUST_PROXY_HOPS: '1',
    FIREBASE_PROJECT_ID: 'demo-project',
    EMPTY_SECRET: '',
  });
});
