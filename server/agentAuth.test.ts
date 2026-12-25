import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidAgentBearerToken } from './agentAuth.ts';

test('accepts only the exact configured bearer token of sufficient length', () => {
  const secret = 'a'.repeat(64);
  assert.equal(isValidAgentBearerToken(secret, secret), true);
  assert.equal(isValidAgentBearerToken('b'.repeat(64), secret), false);
  assert.equal(isValidAgentBearerToken(secret.slice(0, -1), secret), false);
  assert.equal(isValidAgentBearerToken(secret, 'short'), false);
  assert.equal(isValidAgentBearerToken('', secret), false);
  assert.equal(isValidAgentBearerToken('x'.repeat(129), secret), false);
  assert.equal(isValidAgentBearerToken('é'.repeat(64), 'é'.repeat(64)), false);
});

test('extracts bearer credentials using HTTP whitespace and case-insensitive scheme', async () => {
  const { extractAgentBearerToken } = await import('./agentAuth.ts');
  assert.equal(extractAgentBearerToken('Bearer abc123'), 'abc123');
  assert.equal(extractAgentBearerToken('bearer   abc123'), 'abc123');
  assert.equal(extractAgentBearerToken('BEARER\tabc123'), 'abc123');
  assert.equal(extractAgentBearerToken(undefined), '');
  assert.equal(extractAgentBearerToken('Basic abc123'), '');
  assert.equal(extractAgentBearerToken('Bearer '), '');
});
