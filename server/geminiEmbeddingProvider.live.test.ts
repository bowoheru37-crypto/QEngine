import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createGeminiEmbeddingProvider } from './geminiEmbeddingProvider.ts';

const enabled = process.env.QENGINE_LIVE_PROVIDER_SMOKE === 'true';

test('live Gemini embedding provider smoke (explicit opt-in only)', {
  skip: !enabled,
  timeout: 45_000,
}, async () => {
  const text = 'QEngine Mungil Engine 2.0 server-side Gemini embedding provider smoke check.';
  const checksum = createHash('sha256').update(text, 'utf8').digest('hex');
  const provider = createGeminiEmbeddingProvider({ outputDimensionality: 10 });
  const result = await provider.embed({
    text,
    sourceChecksum: checksum,
    signal: AbortSignal.timeout(40_000),
  });
  assert.equal(result.provider, 'gemini');
  assert.equal(result.model, 'gemini-embedding-001');
  assert.equal(result.dimensions, 10);
  assert.equal(result.vector.length, 10);
  assert.equal(result.normalized, true);
  assert.equal(result.sourceChecksum, checksum);
  assert.ok(result.vector.every(Number.isFinite));
  const norm = Math.hypot(...result.vector);
  assert.ok(Math.abs(norm - 1) < 1e-6, `expected unit vector, got norm ${norm}`);
});
