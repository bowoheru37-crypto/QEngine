import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearGoogleRedirectFlag,
  clearPersistedAuthSession,
  hasGoogleRedirectPending,
  markGoogleRedirectPending,
  readPersistedAuthSession,
  sanitizePersistedAuthSnapshot,
  writePersistedAuthSession,
} from './authSessionPersistence';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

test('sanitizePersistedAuthSnapshot validates UID, email, https photoURL, and expiration', () => {
  const nowMs = 1_800_000_000_000;
  const valid = sanitizePersistedAuthSnapshot(
    {
      uid: 'google_uid_abc',
      email: 'user@example.com',
      displayName: 'QEngine User',
      photoURL: 'javascript:alert(1)',
      emailVerified: true,
      source: 'firebase',
      expiresAt: nowMs + 60_000,
    },
    nowMs
  );
  assert.ok(valid);
  assert.equal(valid.photoURL, '');
  assert.equal(
    sanitizePersistedAuthSnapshot(
      {
        uid: 'google_uid_abc',
        email: 'user@example.com',
        expiresAt: nowMs - 10,
      },
      nowMs
    ),
    null
  );
});

test('localStorage session mirror and TTL redirect flag round-trip and clear safely', () => {
  const prevWindow = globalThis.window;
  const localStorageMock = createMemoryStorage();
  const sessionStorageMock = createMemoryStorage();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: localStorageMock,
    sessionStorage: sessionStorageMock,
    location: { hostname: 'localhost' },
  };

  try {
    const written = writePersistedAuthSession({
      uid: 'uid_abc_1',
      email: 'tester@example.com',
      displayName: 'Tester',
      photoURL: 'https://lh3.googleusercontent.com/avatar.png',
      emailVerified: true,
      nowMs: 1_800_000_000_000,
    });
    assert.ok(written);
    const loaded = readPersistedAuthSession(1_800_000_005_000);
    assert.equal(loaded?.uid, 'uid_abc_1');
    assert.equal(loaded?.displayName, 'Tester');

    // Never persist secret credentials
    const raw = localStorageMock.getItem('qengine-auth-session-v1') || '';
    assert.equal(raw.includes('qe_live_'), false);

    markGoogleRedirectPending(1_800_000_000_000);
    assert.equal(hasGoogleRedirectPending(1_800_000_010_000), true);
    assert.equal(hasGoogleRedirectPending(1_800_001_000_000), false);

    clearGoogleRedirectFlag();
    clearPersistedAuthSession();
    assert.equal(readPersistedAuthSession(1_800_000_005_000), null);
  } finally {
    (globalThis as unknown as { window: unknown }).window = prevWindow;
  }
});
