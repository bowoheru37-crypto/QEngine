import { createHash, createHmac, createVerify, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Verified Google/Firebase identity extracted from a cryptographically verified ID token.
 */
export interface VerifiedGoogleUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  providerId: string;
}

/**
 * Stored server-side hashed representation of a user's personal QEngine API key.
 * Plaintext keys are never persisted or logged.
 */
export interface ServerHashedApiKeyRecord {
  uid: string;
  hashedApiKey: string;
  keyPrefix: string;
  keyLast4: string;
  algorithm: 'hmac-sha256' | 'sha256';
  status: 'active' | 'revoked';
  keyVersion: number;
  createdAtIso: string;
  lastUsedAtIso: string;
}

export interface IssuedUserApiKey {
  apiKey: string;
  record: ServerHashedApiKeyRecord;
}

export interface TokenVerificationDeps {
  fetchCertificates?: () => Promise<Record<string, string>>;
  nowSeconds?: () => number;
  expectedProjectId?: string;
}

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const SAFE_UID_PATTERN = /^[a-zA-Z0-9_\-]{1,128}$/;
const USER_KEY_FORMAT_PATTERN = /^qe_live_[a-zA-Z0-9]{24,48}$/;
const ALPHANUMERIC_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

// Ephemeral fallback pepper created once per process if QENGINE_API_KEY_PEPPER is unset.
// Never hardcode a static secret in source code.
const PROCESS_EPHEMERAL_PEPPER = randomBytes(32).toString('hex');

let cachedCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

function getEffectivePepper(): { pepper: string; algorithm: 'hmac-sha256' | 'sha256' } {
  const configured = process.env.QENGINE_API_KEY_PEPPER?.trim();
  if (configured && configured.length >= 16) {
    return { pepper: configured, algorithm: 'hmac-sha256' };
  }
  return { pepper: PROCESS_EPHEMERAL_PEPPER, algorithm: 'hmac-sha256' };
}

let cachedAppletProjectId: string | null = null;

function readAppletConfigProjectId(): string {
  if (process.env.NODE_ENV === 'test') return '';
  if (cachedAppletProjectId !== null) return cachedAppletProjectId;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    cachedAppletProjectId = '';
    return '';
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
    cachedAppletProjectId = typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  } catch {
    cachedAppletProjectId = '';
  }
  return cachedAppletProjectId;
}

/**
 * Resolves the configured Firebase project ID from server or build-time env variables,
 * falling back to the provisioned AI Studio `firebase-applet-config.json` outside test mode.
 */
export function getConfiguredFirebaseProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    readAppletConfigProjectId()
  );
}

/**
 * Determines whether server-side user Google Auth + personal API key enforcement is active.
 * Explicit `QENGINE_REQUIRE_USER_AUTH=true` always enforces; `false` disables enforcement
 * (for controlled unit/CI fixtures without Firebase credentials); otherwise automatically
 * enabled whenever a Firebase project ID is configured.
 */
export function isUserAuthRequired(): boolean {
  const explicit = process.env.QENGINE_REQUIRE_USER_AUTH?.trim().toLowerCase();
  if (explicit === 'true' || explicit === '1') return true;
  if (explicit === 'false' || explicit === '0') return false;
  return Boolean(getConfiguredFirebaseProjectId());
}

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  const parsed = match ? Number(match[1]) : 300;
  if (!Number.isFinite(parsed) || parsed < 30) return 60;
  return Math.min(parsed, 86_400);
}

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now) {
    return cachedCerts.certs;
  }
  const response = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`AUTH_CERTS_UNAVAILABLE_${response.status}`);
  }
  const certs = (await response.json()) as Record<string, string>;
  if (!certs || typeof certs !== 'object' || Object.keys(certs).length === 0) {
    throw new Error('AUTH_CERTS_EMPTY');
  }
  const maxAge = parseMaxAgeSeconds(response.headers.get('cache-control'));
  cachedCerts = {
    certs,
    expiresAtMs: now + maxAge * 1000,
  };
  return certs;
}

/**
 * Extracts a Bearer token from an Authorization header value.
 */
export function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) return '';
  const trimmed = authorizationHeader.trim();
  if (trimmed.length < 20 || trimmed.length > 8192) return '';
  const match = /^Bearer\s+(\S+)$/i.exec(trimmed);
  return match ? match[1] : '';
}

/**
 * Cryptographically verifies a Firebase/Google RS256 ID token against Google's X.509 certs,
 * audience (`aud`), issuer (`iss`), expiration (`exp`), subject (`uid`), and verified email.
 */
export async function verifyFirebaseIdToken(
  rawToken: string,
  deps: TokenVerificationDeps = {}
): Promise<VerifiedGoogleUser> {
  const projectId = deps.expectedProjectId ?? getConfiguredFirebaseProjectId();
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_NOT_CONFIGURED');
  }
  if (!rawToken || rawToken.length > 8192) {
    throw new Error('ID_TOKEN_INVALID');
  }
  const parts = rawToken.split('.');
  if (parts.length !== 3) {
    throw new Error('ID_TOKEN_MALFORMED');
  }

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = JSON.parse(decodeBase64UrlToBuffer(parts[0]).toString('utf8')) as { alg?: string; kid?: string };
    payload = JSON.parse(decodeBase64UrlToBuffer(parts[1]).toString('utf8')) as typeof payload;
  } catch {
    throw new Error('ID_TOKEN_JSON_INVALID');
  }

  if (header.alg !== 'RS256' || !header.kid || typeof header.kid !== 'string') {
    throw new Error('ID_TOKEN_ALG_INVALID');
  }

  const getCerts = deps.fetchCertificates ?? fetchGoogleSecureTokenCerts;
  const certs = await getCerts();
  const certPem = certs[header.kid];
  if (!certPem || typeof certPem !== 'string') {
    throw new Error('ID_TOKEN_KID_UNKNOWN');
  }

  const signingInput = `${parts[0]}.${parts[1]}`;
  const signature = decodeBase64UrlToBuffer(parts[2]);
  const verifier = createVerify('RSA-SHA256');
  verifier.update(signingInput);
  verifier.end();
  if (!verifier.verify(certPem, signature)) {
    throw new Error('ID_TOKEN_SIGNATURE_INVALID');
  }

  const nowSec = deps.nowSeconds ? deps.nowSeconds() : Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new Error('ID_TOKEN_EXPIRED');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('ID_TOKEN_IAT_INVALID');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('ID_TOKEN_AUTH_TIME_INVALID');
  }
  if (payload.aud !== projectId) {
    throw new Error('ID_TOKEN_AUDIENCE_MISMATCH');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('ID_TOKEN_ISSUER_MISMATCH');
  }
  if (typeof payload.sub !== 'string' || !SAFE_UID_PATTERN.test(payload.sub)) {
    throw new Error('ID_TOKEN_UID_INVALID');
  }
  if (payload.email_verified !== true || typeof payload.email !== 'string' || !payload.email.includes('@')) {
    throw new Error('ID_TOKEN_EMAIL_UNVERIFIED');
  }

  return {
    uid: payload.sub,
    email: payload.email.slice(0, 254),
    displayName: (payload.name || payload.email.split('@')[0] || 'Creator').slice(0, 80),
    photoURL: typeof payload.picture === 'string' && payload.picture.startsWith('https://')
      ? payload.picture.slice(0, 500)
      : '',
    emailVerified: true,
    providerId: payload.firebase?.sign_in_provider || 'google.com',
  };
}

/**
 * Generates an alphanumeric cryptographically random token formatted as `qe_live_<32 chars>`.
 */
export function generateRawUserApiKey(): string {
  const bytes = randomBytes(32);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += ALPHANUMERIC_ALPHABET[bytes[i]! % ALPHANUMERIC_ALPHABET.length];
  }
  return `qe_live_${suffix}`;
}

/**
 * Validates the syntactic shape of a user QEngine API key before hashing or verification.
 */
export function isValidUserApiKeyFormat(rawKey: string | undefined): rawKey is string {
  return typeof rawKey === 'string' && USER_KEY_FORMAT_PATTERN.test(rawKey.trim());
}

/**
 * Computes a deterministic 64-char hex HMAC-SHA256 digest of a raw API key.
 * Plaintext keys are never stored in memory registries, Redis, or Firestore.
 */
export function hashUserApiKey(rawKey: string): { hashedApiKey: string; algorithm: 'hmac-sha256' | 'sha256' } {
  const { pepper, algorithm } = getEffectivePepper();
  const digest = pepper
    ? createHmac('sha256', pepper).update(rawKey.trim(), 'utf8').digest('hex')
    : createHash('sha256').update(rawKey.trim(), 'utf8').digest('hex');
  return { hashedApiKey: digest, algorithm };
}

/**
 * Timing-safe comparison of a supplied plaintext API key against a stored 64-char hex hash.
 */
export function verifyHashedApiKey(suppliedRawKey: string, storedHashedHex: string): boolean {
  if (!isValidUserApiKeyFormat(suppliedRawKey)) return false;
  if (!/^[a-f0-9]{64}$/.test(storedHashedHex)) return false;

  const { hashedApiKey } = hashUserApiKey(suppliedRawKey);
  const suppliedBuf = Buffer.from(hashedApiKey, 'hex');
  const expectedBuf = Buffer.from(storedHashedHex, 'hex');
  try {
    if (suppliedBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(suppliedBuf, expectedBuf);
  } finally {
    suppliedBuf.fill(0);
    expectedBuf.fill(0);
  }
}

/**
 * Mints a new personal API key + its hashed metadata record bound to `uid`.
 */
export function createUserApiKeyRecord(uid: string, previousVersion = 0): IssuedUserApiKey {
  if (!SAFE_UID_PATTERN.test(uid)) {
    throw new Error('INVALID_UID');
  }
  const apiKey = generateRawUserApiKey();
  const { hashedApiKey, algorithm } = hashUserApiKey(apiKey);
  const nowIso = new Date().toISOString();
  return {
    apiKey,
    record: {
      uid,
      hashedApiKey,
      keyPrefix: apiKey.slice(0, 12),
      keyLast4: apiKey.slice(-4),
      algorithm,
      status: 'active',
      keyVersion: Math.max(1, Math.min(10_000, previousVersion + 1)),
      createdAtIso: nowIso,
      lastUsedAtIso: nowIso,
    },
  };
}

export interface KeyStoreAdapter {
  get(uid: string): Promise<ServerHashedApiKeyRecord | null>;
  set(record: ServerHashedApiKeyRecord): Promise<void>;
  touchLastUsed(uid: string): Promise<void>;
}

/**
 * Creates a bounded in-memory + optional Upstash Redis backed hashed API key store.
 * Never persists plaintext API keys.
 */
export function createUserApiKeyRegistry(redisConfig?: {
  restUrl?: string;
  restToken?: string;
  maxMemoryEntries?: number;
}): KeyStoreAdapter {
  const maxEntries = redisConfig?.maxMemoryEntries ?? 5000;
  const memoryStore = new Map<string, ServerHashedApiKeyRecord>();
  const redisUrl = redisConfig?.restUrl;
  const redisToken = redisConfig?.restToken;

  const setBoundedMemory = (record: ServerHashedApiKeyRecord) => {
    if (memoryStore.has(record.uid)) memoryStore.delete(record.uid);
    memoryStore.set(record.uid, record);
    if (memoryStore.size > maxEntries) {
      const oldest = memoryStore.keys().next().value;
      if (oldest !== undefined) memoryStore.delete(oldest);
    }
  };

  return {
    async get(uid: string): Promise<ServerHashedApiKeyRecord | null> {
      const memHit = memoryStore.get(uid);
      if (memHit) return memHit;
      if (!redisUrl || !redisToken) return null;
      try {
        const res = await fetch(redisUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${redisToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(['GET', `qengine:user-api-key:${uid}`]),
          signal: AbortSignal.timeout(2000),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { result?: string | null };
        if (!data.result) return null;
        const parsed = JSON.parse(data.result) as ServerHashedApiKeyRecord;
        if (parsed?.uid === uid && /^[a-f0-9]{64}$/.test(parsed.hashedApiKey)) {
          setBoundedMemory(parsed);
          return parsed;
        }
        return null;
      } catch {
        return null;
      }
    },

    async set(record: ServerHashedApiKeyRecord): Promise<void> {
      setBoundedMemory(record);
      if (!redisUrl || !redisToken) return;
      try {
        await fetch(redisUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${redisToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([
            'SET',
            `qengine:user-api-key:${record.uid}`,
            JSON.stringify(record),
          ]),
          signal: AbortSignal.timeout(2000),
        });
      } catch {
        // Keep memory store operational even if optional Redis persistence hiccups
      }
    },

    async touchLastUsed(uid: string): Promise<void> {
      const existing = memoryStore.get(uid);
      if (!existing) return;
      const updated = { ...existing, lastUsedAtIso: new Date().toISOString() };
      setBoundedMemory(updated);
      if (!redisUrl || !redisToken) return;
      try {
        await fetch(redisUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${redisToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([
            'SET',
            `qengine:user-api-key:${uid}`,
            JSON.stringify(updated),
          ]),
          signal: AbortSignal.timeout(2000),
        });
      } catch {
        // ignore non-critical timestamp sync failure
      }
    },
  };
}
