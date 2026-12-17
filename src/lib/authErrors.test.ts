import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStandaloneAuthUrl,
  getGoogleAuthErrorMessage,
  getGoogleSignOutErrorMessage,
} from './authErrors';

test('buildStandaloneAuthUrl preserves existing URL including GitHub Pages subpath and sets auth_gate=1', () => {
  const result = buildStandaloneAuthUrl('https://ais-dev.example.run.app/?tab=generator');
  const parsed = new URL(result);
  assert.equal(parsed.origin, 'https://ais-dev.example.run.app');
  assert.equal(parsed.searchParams.get('tab'), 'generator');
  assert.equal(parsed.searchParams.get('auth_gate'), '1');

  const pagesUrl = buildStandaloneAuthUrl('https://bowoheru37-crypto.github.io/QEngine/?view=arcade');
  const parsedPages = new URL(pagesUrl);
  assert.equal(parsedPages.origin, 'https://bowoheru37-crypto.github.io');
  assert.equal(parsedPages.pathname, '/QEngine/');
  assert.equal(parsedPages.searchParams.get('auth_gate'), '1');
});

test('getGoogleAuthErrorMessage maps iframe, popup, timeout, expired, unauthorized-domain, network, and backend codes clearly', () => {
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/iframe-auth-unavailable' }),
    /Buka di Tab Browser Utama/
  );
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/popup-closed-by-user' }),
    /ditutup sebelum selesai/
  );
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/timeout' }),
    /melebihi batas waktu/
  );
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/user-token-expired' }),
    /kedaluwarsa/
  );
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/unauthorized-domain' }),
    /Authorized domains/
  );
  assert.match(
    getGoogleAuthErrorMessage({ code: 'auth/network-request-failed' }),
    /Koneksi ke Google\/Firebase gagal/
  );
  assert.match(
    getGoogleAuthErrorMessage(new Error('FIREBASE_PROJECT_NOT_CONFIGURED')),
    /FIREBASE_PROJECT_ID/
  );
  assert.match(
    getGoogleAuthErrorMessage(new Error('Firebase configuration is incomplete.')),
    /VITE_FIREBASE_\*/
  );
});

test('getGoogleSignOutErrorMessage formats sign-out warnings gracefully', () => {
  assert.match(
    getGoogleSignOutErrorMessage({ code: 'auth/network-request-failed' }),
    /Sesi lokal dibersihkan/
  );
  assert.match(
    getGoogleSignOutErrorMessage(new Error('Temporary disconnect')),
    /Sesi lokal dibersihkan/
  );
});
