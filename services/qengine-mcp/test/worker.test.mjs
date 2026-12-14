import test from 'node:test';
import assert from 'node:assert/strict';

test('QEngine MCP exports a Worker-compatible fetch handler factory', async () => {
  const module = await import('../src/worker.mjs').catch(() => ({}));
  assert.equal(typeof module.createQEngineWorker, 'function');
});
