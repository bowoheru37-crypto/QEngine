import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getApiUrl,
  hasExternalApiBackend,
  isGitHubPagesHost,
  isStaticPagesWithoutBackend,
  normalizeApiBaseUrl,
} from './apiBase';

test('normalizeApiBaseUrl accepts https and local http origins and strips trailing slashes', () => {
  assert.equal(
    normalizeApiBaseUrl('https://qengine-backend.a.run.app/'),
    'https://qengine-backend.a.run.app'
  );
  assert.equal(
    normalizeApiBaseUrl('https://api.example.com/v1/'),
    'https://api.example.com/v1'
  );
  assert.equal(normalizeApiBaseUrl('http://localhost:3000/'), 'http://localhost:3000');
  assert.equal(normalizeApiBaseUrl('javascript:alert(1)'), '');
  assert.equal(normalizeApiBaseUrl('http://evil.example.com'), '');
  assert.equal(normalizeApiBaseUrl('https://user:pass@example.com'), '');
  assert.equal(normalizeApiBaseUrl(''), '');
});

test('getApiUrl resolves relative and external backend endpoints consistently', () => {
  assert.equal(getApiUrl('/api/auth/api-key', ''), '/api/auth/api-key');
  assert.equal(getApiUrl('api/games/refine', ''), '/api/games/refine');
  assert.equal(
    getApiUrl('/api/auth/api-key', 'https://qengine-api.run.app/'),
    'https://qengine-api.run.app/api/auth/api-key'
  );
});

test('isGitHubPagesHost and isStaticPagesWithoutBackend distinguish static Pages vs backend-connected builds', () => {
  assert.equal(isGitHubPagesHost('bowoheru37-crypto.github.io', '/QEngine/'), true);
  assert.equal(isGitHubPagesHost('example.com', '/QEngine/'), true);
  assert.equal(isGitHubPagesHost('localhost', '/'), false);
  assert.equal(hasExternalApiBackend('https://qengine-api.run.app'), true);
  assert.equal(hasExternalApiBackend(''), false);

  assert.equal(
    isStaticPagesWithoutBackend({
      hostname: 'bowoheru37-crypto.github.io',
      baseUrl: '/QEngine/',
      apiBaseUrl: '',
    }),
    true
  );
  assert.equal(
    isStaticPagesWithoutBackend({
      hostname: 'bowoheru37-crypto.github.io',
      baseUrl: '/QEngine/',
      apiBaseUrl: 'https://qengine-api.run.app',
    }),
    false
  );
});
