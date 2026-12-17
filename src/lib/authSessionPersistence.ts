import { getApiUrl, hasExternalApiBackend, isStaticPagesWithoutBackend } from './apiBase';

export const AUTH_SESSION_STORAGE_KEY = 'qengine-auth-session-v1';
export const GOOGLE_REDIRECT_FLAG_KEY = 'qengine-google-redirect-pending';
export const AUTH_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const GOOGLE_REDIRECT_TTL_MS = 10 * 60 * 1000;

/**
 * Non-secret UI & identity snapshot stored in localStorage so page reloads
 * and cross-tab transitions preserve the active Google session smoothly
 * without holding bearer credentials or raw API keys in web storage.
 */
export interface PersistedAuthSnapshot {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  providerId: string;
  source: 'firebase' | 'cookie';
  updatedAt: number;
  expiresAt: number;
}

function safeStorageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function safeStorageRemove(storage: Storage | undefined, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

function getLocalStorage(): Storage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

function getSessionStorage(): Storage | undefined {
  return typeof window !== 'undefined' ? window.sessionStorage : undefined;
}

export function sanitizePersistedAuthSnapshot(
  raw: Partial<PersistedAuthSnapshot> | null | undefined,
  nowMs = Date.now()
): PersistedAuthSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.uid !== 'string' || !/^[a-zA-Z0-9_\-]{1,128}$/.test(raw.uid)) return null;
  if (typeof raw.email !== 'string' || !raw.email.includes('@')) return null;
  const expiresAt = typeof raw.expiresAt === 'number' ? raw.expiresAt : 0;
  if (!Number.isFinite(expiresAt) || expiresAt <= nowMs) return null;

  return {
    uid: raw.uid,
    email: raw.email.slice(0, 254),
    displayName: (typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName
      : raw.email.split('@')[0] || 'Creator'
    ).slice(0, 80),
    photoURL:
      typeof raw.photoURL === 'string' && raw.photoURL.startsWith('https://')
        ? raw.photoURL.slice(0, 500)
        : '',
    emailVerified: Boolean(raw.emailVerified),
    providerId: typeof raw.providerId === 'string' && raw.providerId ? raw.providerId : 'google.com',
    source: raw.source === 'cookie' ? 'cookie' : 'firebase',
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : nowMs,
    expiresAt,
  };
}

export function readPersistedAuthSession(nowMs = Date.now()): PersistedAuthSnapshot | null {
  const local = getLocalStorage();
  const raw = safeStorageGet(local, AUTH_SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedAuthSnapshot>;
    const valid = sanitizePersistedAuthSnapshot(parsed, nowMs);
    if (!valid) {
      safeStorageRemove(local, AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    return valid;
  } catch {
    safeStorageRemove(local, AUTH_SESSION_STORAGE_KEY);
    return null;
  }
}

export function writePersistedAuthSession(input: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
  providerId?: string;
  source?: 'firebase' | 'cookie';
  nowMs?: number;
}): PersistedAuthSnapshot | null {
  const nowMs = input.nowMs ?? Date.now();
  const candidate = sanitizePersistedAuthSnapshot(
    {
      uid: input.uid,
      email: input.email || '',
      displayName: input.displayName || '',
      photoURL: input.photoURL || '',
      emailVerified: Boolean(input.emailVerified),
      providerId: input.providerId || 'google.com',
      source: input.source ?? 'firebase',
      updatedAt: nowMs,
      expiresAt: nowMs + AUTH_SESSION_TTL_MS,
    },
    nowMs
  );
  if (!candidate) return null;
  safeStorageSet(getLocalStorage(), AUTH_SESSION_STORAGE_KEY, JSON.stringify(candidate));
  return candidate;
}

export function clearPersistedAuthSession(): void {
  safeStorageRemove(getLocalStorage(), AUTH_SESSION_STORAGE_KEY);
}

/**
 * Marks a full-page Google OAuth redirect attempt across both sessionStorage and
 * localStorage with a bounded 10-minute TTL so mobile browsers retain redirect
 * continuity across page reloads without leaving stale pending flags.
 */
export function markGoogleRedirectPending(nowMs = Date.now()): void {
  const payload = JSON.stringify({ startedAt: nowMs, expiresAt: nowMs + GOOGLE_REDIRECT_TTL_MS });
  safeStorageSet(getSessionStorage(), GOOGLE_REDIRECT_FLAG_KEY, payload);
  safeStorageSet(getLocalStorage(), GOOGLE_REDIRECT_FLAG_KEY, payload);
}

export function hasGoogleRedirectPending(nowMs = Date.now()): boolean {
  const candidates = [
    safeStorageGet(getSessionStorage(), GOOGLE_REDIRECT_FLAG_KEY),
    safeStorageGet(getLocalStorage(), GOOGLE_REDIRECT_FLAG_KEY),
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    if (raw === '1') return true;
    try {
      const parsed = JSON.parse(raw) as { expiresAt?: number };
      if (typeof parsed.expiresAt === 'number' && parsed.expiresAt > nowMs) {
        return true;
      }
    } catch {
      // ignore malformed value
    }
  }
  clearGoogleRedirectFlag();
  return false;
}

export function clearGoogleRedirectFlag(): void {
  safeStorageRemove(getSessionStorage(), GOOGLE_REDIRECT_FLAG_KEY);
  safeStorageRemove(getLocalStorage(), GOOGLE_REDIRECT_FLAG_KEY);
}

function getAuthCredentialsMode(): RequestCredentials {
  return hasExternalApiBackend() ? 'include' : 'same-origin';
}

export async function syncServerAuthSession(idToken: string): Promise<{
  synced: boolean;
  mode: 'server-cookie' | 'static-pages' | 'skipped';
}> {
  if (!idToken || isStaticPagesWithoutBackend()) {
    return { synced: false, mode: isStaticPagesWithoutBackend() ? 'static-pages' : 'skipped' };
  }
  try {
    const res = await fetch(getApiUrl('/api/auth/session'), {
      method: 'POST',
      credentials: getAuthCredentialsMode(),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      return { synced: false, mode: 'skipped' };
    }
    return { synced: true, mode: 'server-cookie' };
  } catch {
    return { synced: false, mode: 'skipped' };
  }
}

export async function fetchServerAuthSession(): Promise<PersistedAuthSnapshot | null> {
  if (isStaticPagesWithoutBackend()) return null;
  try {
    const res = await fetch(getApiUrl('/api/auth/session'), {
      method: 'GET',
      credentials: getAuthCredentialsMode(),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      authenticated?: boolean;
      user?: {
        uid?: string;
        email?: string;
        displayName?: string;
        photoURL?: string;
        emailVerified?: boolean;
        providerId?: string;
        expiresAt?: number;
      } | null;
    };
    if (!data?.ok || !data.authenticated || !data.user?.uid) return null;
    return writePersistedAuthSession({
      uid: data.user.uid,
      email: data.user.email,
      displayName: data.user.displayName,
      photoURL: data.user.photoURL,
      emailVerified: data.user.emailVerified,
      providerId: data.user.providerId,
      source: 'cookie',
    });
  } catch {
    return null;
  }
}

export async function clearServerAuthSession(): Promise<boolean> {
  if (isStaticPagesWithoutBackend()) return true;
  try {
    const res = await fetch(getApiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: getAuthCredentialsMode(),
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({}),
    });
    return res.ok || res.status === 404 || res.status === 405;
  } catch {
    return false;
  }
}

export function subscribeAuthSessionSync(
  onChanged: (snapshot: PersistedAuthSnapshot | null) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_SESSION_STORAGE_KEY) return;
    onChanged(readPersistedAuthSession());
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
