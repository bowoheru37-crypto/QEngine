import { auth } from '../firebaseAuth';
import { getApiUrl, hasExternalApiBackend, isStaticPagesWithoutBackend } from './apiBase';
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
  source?: 'server' | 'client-static';
}

const SESSION_KEY_PREFIX = 'qengine-user-api-key-v1:';
const ALPHANUMERIC_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const inFlightEnsureByUid = new Map<string, Promise<UserApiKeySessionState>>();

function storageKeyForUid(uid: string): string {
  return `${SESSION_KEY_PREFIX}${uid}`;
}

async function generateClientStaticKeyRecord(
  uid: string,
  previousVersion = 0
): Promise<{ rawKey: string; record: StoredUserApiKeyMetadata }> {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues || !cryptoObj?.subtle) {
    throw new Error('Web Crypto API tidak tersedia untuk membuat API key sesi.');
  }

  const randomBytes = new Uint8Array(32);
  cryptoObj.getRandomValues(randomBytes);
  let suffix = '';
  for (let i = 0; i < randomBytes.length; i += 1) {
    suffix += ALPHANUMERIC_ALPHABET[randomBytes[i]! % ALPHANUMERIC_ALPHABET.length];
  }
  const rawKey = `qe_live_${suffix}`;

  const digestBuffer = await cryptoObj.subtle.digest('SHA-256', new TextEncoder().encode(rawKey));
  const hashedApiKey = Array.from(new Uint8Array(digestBuffer), (b) => b.toString(16).padStart(2, '0')).join('');

  return {
    rawKey,
    record: {
      uid,
      hashedApiKey,
      keyPrefix: rawKey.slice(0, 12),
      keyLast4: rawKey.slice(-4),
      algorithm: 'sha256',
      status: 'active',
      keyVersion: Math.max(1, Math.min(10_000, previousVersion + 1)),
    },
  };
}

function isStaticMissingEndpointResponse(res: Response): boolean {
  if (hasExternalApiBackend()) return false;
  if (res.status !== 404 && res.status !== 405) return false;
  const contentType = res.headers.get('content-type') || '';
  return !contentType.includes('application/json');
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
        source: parsed.source === 'client-static' ? 'client-static' : 'server',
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

async function provisionClientStaticSession(
  uid: string,
  previousVersion = 0
): Promise<UserApiKeySessionState> {
  const { rawKey, record } = await generateClientStaticKeyRecord(uid, previousVersion);
  await syncUserProfileAndHashedApiKey(record).catch(() => {});
  const state: UserApiKeySessionState = {
    uid,
    apiKey: rawKey,
    hashedApiKey: record.hashedApiKey,
    keyPrefix: record.keyPrefix,
    keyLast4: record.keyLast4,
    keyVersion: record.keyVersion,
    status: 'active',
    source: 'client-static',
  };
  writeCachedUserApiKeySession(state);
  return state;
}

/**
 * Ensures the signed-in verified Google user has an active personal API key provisioned on the
 * backend (or client-side WebCrypto + Firestore sync when deployed statically on GitHub Pages
 * without an external API backend), persists profile & hashed key record to Firestore, and caches
 * the active session key.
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
    const cached = getCachedUserApiKeySession(uid);
    let knownMeta: StoredUserApiKeyMetadata | null = null;
    if (!forceRotate) {
      try {
        knownMeta = await fetchUserApiKeyRecord();
      } catch {
        // Non-blocking: backend or client provisioning will still create/verify record
      }
    }

    // Pure static GitHub Pages without external backend: sync Firestore profile + SHA-256 key directly.
    if (isStaticPagesWithoutBackend()) {
      return provisionClientStaticSession(uid, knownMeta?.keyVersion ?? cached?.keyVersion ?? 0);
    }

    let idToken = await user.getIdToken(forceRotate);
    const knownHash = !forceRotate ? cached?.hashedApiKey ?? knownMeta?.hashedApiKey : undefined;
    const endpoint = getApiUrl('/api/auth/api-key');

    const requestApiKey = async (token: string) =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: forceRotate ? 'rotate' : 'ensure',
          knownHashedApiKey: knownHash,
        }),
      });

    let res: Response;
    try {
      res = await requestApiKey(idToken);
    } catch (error) {
      // If a non-localhost static preview returns network failure without external backend configured,
      // only fall back when running under a subpath build (e.g. GitHub Pages /QEngine/); otherwise rethrow.
      if (!hasExternalApiBackend() && import.meta.env.BASE_URL !== '/') {
        return provisionClientStaticSession(uid, knownMeta?.keyVersion ?? cached?.keyVersion ?? 0);
      }
      throw error;
    }

    if (res.status === 401 && !forceRotate) {
      idToken = await user.getIdToken(true);
      res = await requestApiKey(idToken);
    }

    if (isStaticMissingEndpointResponse(res)) {
      return provisionClientStaticSession(uid, knownMeta?.keyVersion ?? cached?.keyVersion ?? 0);
    }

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
      const rotatedRes = await fetch(endpoint, {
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
        source: 'server',
      };
      writeCachedUserApiKeySession(state);
      return state;
    }

    await syncUserProfileAndHashedApiKey(data.keyRecord).catch(() => {});

    const nextState: UserApiKeySessionState = {
      uid,
      apiKey: effectiveRawKey,
      hashedApiKey: data.keyRecord.hashedApiKey,
      keyPrefix: data.keyRecord.keyPrefix,
      keyLast4: data.keyRecord.keyLast4,
      keyVersion: data.keyRecord.keyVersion,
      status: data.keyRecord.status,
      source: 'server',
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
