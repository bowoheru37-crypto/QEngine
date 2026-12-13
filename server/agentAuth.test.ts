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
});
