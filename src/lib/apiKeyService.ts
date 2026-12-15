import { auth } from '../firebase';
import {
  fetchUserApiKeyRecord,
  syncUserProfileAndHashedApiKey,
  type StoredUserApiKeyMetadata,
} from './gameRepository';

/**
 * Ephemeral browser-session view of the authenticated user's QEngine API key.
 * Only the current session caches the raw key in `sessionStorage` so requests
 * to AI endpoints automatically attach `X-QEngine-User-Key`; Firestore always
 * stores solely the SHA-256/HMAC hash (`hashedApiKey`).
 */
export interface UserApiKeySessionState {
  uid: string;
  apiKey: string;
  hashedApiKey: string;
  keyPrefix: string;
  keyLast4: string;
  keyVersion: number;
  status: 'active' | 'revoked';
}

const SESSION_KEY_PREFIX = 'qengine-user-api-key-v1:';
const inFlightEnsureByUid = new Map<string, Promise<UserApiKeySessionState>>();

function storageKeyForUid(uid: string): string {
  return `${SESSION_KEY_PREFIX}${uid}`;
}

/**
 * Reads cached session API key metadata (scoped to the current browser tab/session).
 */
export function getCachedUserApiKeySession(uid: string): UserApiKeySessionState | null {
  if (!uid) return null;
  try {
    const raw = window.sessionStorage.getItem(storageKeyForUid(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserApiKeySessionState>;
    if (
      parsed.uid === uid &&
      typeof parsed.apiKey === 'string' &&
      parsed.apiKey.startsWith('qe_live_') &&
      typeof parsed.hashedApiKey === 'string' &&
      /^[a-f0-9]{64}$/.test(parsed.hashedApiKey) &&
      typeof parsed.keyPrefix === 'string' &&
      typeof parsed.keyLast4 === 'string'
    ) {
      return {
        uid,
        apiKey: parsed.apiKey,
        hashedApiKey: parsed.hashedApiKey,
        keyPrefix: parsed.keyPrefix,
        keyLast4: parsed.keyLast4,
        keyVersion: typeof parsed.keyVersion === 'number' ? parsed.keyVersion : 1,
        status: parsed.status === 'revoked' ? 'revoked' : 'active',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedUserApiKeySession(state: UserApiKeySessionState): void {
  try {
    window.sessionStorage.setItem(storageKeyForUid(state.uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted sessionStorage environments
  }
}

/**
 * Clears cached session API key(s) on sign-out or revocation.
 */
export function clearCachedUserApiKeySession(uid?: string): void {
  try {
    if (uid) {
      window.sessionStorage.removeItem(storageKeyForUid(uid));
      return;
    }
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith(SESSION_KEY_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Ensures the signed-in verified Google user has an active personal API key provisioned on the
 * backend, persists the profile and hashed key record to Firestore, and caches the active key
 * in the current session.
 */
export async function ensureUserApiKeyForCurrentUser(options?: {
  forceRotate?: boolean;
}): Promise<UserApiKeySessionState> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED: Silakan login dengan akun Google terlebih dahulu.');
  }
  if (!user.emailVerified) {
    throw new Error('EMAIL_UNVERIFIED: Akun Google memerlukan email terverifikasi.');
  }

  const uid = user.uid;
  const forceRotate = Boolean(options?.forceRotate);

  if (!forceRotate) {
    const existingSession = getCachedUserApiKeySession(uid);
    if (existingSession && existingSession.status === 'active') {
      return existingSession;
    }
    const pending = inFlightEnsureByUid.get(uid);
    if (pending) return pending;
  }

  const task = (async (): Promise<UserApiKeySessionState> => {
    const idToken = await user.getIdToken();
    const cached = getCachedUserApiKeySession(uid);
    let knownHash = !forceRotate ? cached?.hashedApiKey : undefined;

    if (!knownHash && !forceRotate) {
      try {
        const firestoreMeta = await fetchUserApiKeyRecord();
        if (firestoreMeta?.status === 'active') {
          knownHash = firestoreMeta.hashedApiKey;
        }
      } catch {
        // Non-blocking: backend still issues or verifies the active key
      }
    }

    const res = await fetch('/api/auth/api-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        action: forceRotate ? 'rotate' : 'ensure',
        knownHashedApiKey: knownHash,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: 'created' | 'rotated' | 'existing';
      apiKey?: string;
      error?: string;
      message?: string;
      keyRecord?: StoredUserApiKeyMetadata;
    };

    if (!res.ok || !data.keyRecord) {
      throw new Error(data.message || data.error || 'Gagal membuat API key pribadi.');
    }

    const effectiveRawKey = data.apiKey || cached?.apiKey || '';
    if (!effectiveRawKey) {
      // Edge case: session lost raw key while server matched hash — force rotate cleanly once
      const rotatedRes = await fetch('/api/auth/api-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action: 'rotate' }),
      });
      const rotatedData = (await rotatedRes.json().catch(() => ({}))) as typeof data;
      if (!rotatedRes.ok || !rotatedData.apiKey || !rotatedData.keyRecord) {
        throw new Error(rotatedData.message || 'Gagal menyegarkan API key sesi.');
      }
      await syncUserProfileAndHashedApiKey(rotatedData.keyRecord).catch(() => {});
      const state: UserApiKeySessionState = {
        uid,
        apiKey: rotatedData.apiKey,
        hashedApiKey: rotatedData.keyRecord.hashedApiKey,
        keyPrefix: rotatedData.keyRecord.keyPrefix,
        keyLast4: rotatedData.keyRecord.keyLast4,
        keyVersion: rotatedData.keyRecord.keyVersion,
        status: rotatedData.keyRecord.status,
      };
      writeCachedUserApiKeySession(state);
      return state;
    }

    // Persist Google user profile + SHA-256/HMAC hashed key record to Firestore (never plaintext)
    await syncUserProfileAndHashedApiKey(data.keyRecord).catch(() => {});

    const nextState: UserApiKeySessionState = {
      uid,
      apiKey: effectiveRawKey,
      hashedApiKey: data.keyRecord.hashedApiKey,
      keyPrefix: data.keyRecord.keyPrefix,
      keyLast4: data.keyRecord.keyLast4,
      keyVersion: data.keyRecord.keyVersion,
      status: data.keyRecord.status,
    };
    writeCachedUserApiKeySession(nextState);
    return nextState;
  })();

  inFlightEnsureByUid.set(uid, task);
  try {
    return await task;
  } finally {
    inFlightEnsureByUid.delete(uid);
  }
}

/**
 * Builds authenticated headers (`Authorization: Bearer <idToken>` and `X-QEngine-User-Key`)
 * for AI multi-agent endpoints (`/api/ai/assist`, `/api/games/generate-stream`,
 * `/api/games/refine`, `/api/games/tts`).
 */
export async function buildAuthenticatedAiHeaders(options?: {
  forceRefreshKey?: boolean;
}): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const user = auth.currentUser;
  if (!user) return headers;

  const [idToken, keyState] = await Promise.all([
    user.getIdToken(),
    ensureUserApiKeyForCurrentUser({ forceRotate: Boolean(options?.forceRefreshKey) }),
  ]);
  headers.Authorization = `Bearer ${idToken}`;
  headers['X-QEngine-User-Key'] = keyState.apiKey;
  return headers;
}
