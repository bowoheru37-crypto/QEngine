import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSignedSessionCookieValue,
  extractCookieFromHeader,
  isValidAuthCookieMutationOrigin,
  serializeSessionSetCookie,
  SESSION_COOKIE_NAME,
  verifySignedSessionCookieValue,
} from './sessionCookie.ts';

const SAMPLE_USER = {
  uid: 'uid_google_12345',
  email: 'creator@example.com',
  displayName: 'Creator QEngine',
  photoURL: 'https://lh3.googleusercontent.com/a/avatar',
  emailVerified: true,
  providerId: 'google.com',
};

test('signed session cookie mints, extracts, and verifies claims with tamper and expiry checks', () => {
  const nowSec = 1_800_000_000;
  const cookieVal = createSignedSessionCookieValue(SAMPLE_USER, {
    nowSeconds: nowSec,
    ttlSeconds: 3600,
    secret: 'test-session-secret-0123456789abcd',
  });

  const header = `other=abc; ${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieVal)}; theme=dark`;
  const extracted = extractCookieFromHeader(header);
  assert.equal(extracted, cookieVal);

  const verified = verifySignedSessionCookieValue(extracted, {
    nowSeconds: nowSec + 100,
    secret: 'test-session-secret-0123456789abcd',
  });
  assert.ok(verified);
  assert.equal(verified.uid, SAMPLE_USER.uid);
  assert.equal(verified.email, SAMPLE_USER.email);
  assert.equal(verified.displayName, SAMPLE_USER.displayName);

  // Tampered payload rejected
  const tampered = `x${cookieVal.slice(1)}`;
  assert.equal(
    verifySignedSessionCookieValue(tampered, {
      nowSeconds: nowSec + 100,
      secret: 'test-session-secret-0123456789abcd',
    }),
    null
  );

  // Expired cookie rejected
  assert.equal(
    verifySignedSessionCookieValue(extracted, {
      nowSeconds: nowSec + 4000,
      secret: 'test-session-secret-0123456789abcd',
    }),
    null
  );
});

test('serializeSessionSetCookie emits HttpOnly Secure SameSite=None Partitioned attributes', () => {
  const active = serializeSessionSetCookie('abc.def', 604800);
  assert.match(active, /HttpOnly/);
  assert.match(active, /Secure/);
  assert.match(active, /SameSite=None/);
  assert.match(active, /Partitioned/);
  assert.match(active, /Max-Age=604800/);

  const cleared = serializeSessionSetCookie('', 0);
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
});

test('isValidAuthCookieMutationOrigin validates matching host, allowlisted cross-origin, or X-Requested-With', () => {
  assert.equal(
    isValidAuthCookieMutationOrigin({
      origin: 'https://app.example.com',
      host: 'app.example.com',
    }),
    true
  );
  assert.equal(
    isValidAuthCookieMutationOrigin({
      origin: 'https://bowoheru37-crypto.github.io',
      host: 'qengine-api.run.app',
      allowedCrossOrigin: 'https://bowoheru37-crypto.github.io',
    }),
    true
  );
  assert.equal(
    isValidAuthCookieMutationOrigin({
      origin: 'https://evil.example.com',
      host: 'qengine-api.run.app',
      allowedCrossOrigin: null,
      xRequestedWith: 'XMLHttpRequest',
    }),
    false
  );
  assert.equal(
    isValidAuthCookieMutationOrigin({
      xRequestedWith: 'XMLHttpRequest',
    }),
    true
  );
});
