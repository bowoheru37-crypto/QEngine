import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCorsAllowedOrigin } from './cors.ts';

test('resolveCorsAllowedOrigin allows GitHub Pages owner origin and configured origins without wildcard', () => {
  assert.equal(
    resolveCorsAllowedOrigin('https://bowoheru37-crypto.github.io'),
    'https://bowoheru37-crypto.github.io'
  );
  assert.equal(
    resolveCorsAllowedOrigin('https://custom.qengine.dev', {
      allowedOriginsEnv: 'https://custom.qengine.dev, https://staging.qengine.dev',
      includeLocalDevOrigins: false,
    }),
    'https://custom.qengine.dev'
  );
  assert.equal(
    resolveCorsAllowedOrigin('https://untrusted.example.com', {
      allowedOriginsEnv: 'https://custom.qengine.dev',
      allowAllGitHubPages: false,
      includeLocalDevOrigins: false,
    }),
    null
  );
  assert.equal(
    resolveCorsAllowedOrigin('https://fork-owner.github.io', {
      allowAllGitHubPages: true,
      includeLocalDevOrigins: false,
    }),
    'https://fork-owner.github.io'
  );
});
