import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { VerifiedGoogleUser } from './userAuth.ts';

export const SESSION_COOKIE_NAME = 'qengine_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

// Ephemeral fallback secret per process when QENGINE_SESSION_SECRET is unset.
// Never hardcode a static signing secret in source code.
const PROCESS_EPHEMERAL_SESSION_SECRET = randomBytes(32).toString('hex');

export interface SignedSessionClaims {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  providerId: string;
  iat: number;
  exp: number;
}

function getEffectiveSessionSecret(overrideSecret?: string): string {
  const configured = (overrideSecret ?? process.env.QENGINE_SESSION_SECRET)?.trim();
  if (configured && configured.length >= 16) return configured;
  return PROCESS_EPHEMERAL_SESSION_SECRET;
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function signPayloadSegment(payloadSegment: string, secret: string): string {
  return toBase64Url(createHmac('sha256', secret).update(payloadSegment, 'utf8').digest());
}

/**
 * Creates an HMAC-SHA256 signed session cookie value bound to verified Google user metadata.
 */
export function createSignedSessionCookieValue(
  user: VerifiedGoogleUser,
  options?: { nowSeconds?: number; ttlSeconds?: number; secret?: string }
): string {
  const nowSec = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(30 * 24 * 60 * 60, options?.ttlSeconds ?? SESSION_TTL_SECONDS));
  const claims: SignedSessionClaims = {
    uid: user.uid,
    email: user.email.slice(0, 254),
    displayName: user.displayName.slice(0, 80),
    photoURL: user.photoURL.startsWith('https://') ? user.photoURL.slice(0, 500) : '',
    emailVerified: Boolean(user.emailVerified),
    providerId: user.providerId || 'google.com',
    iat: nowSec,
    exp: nowSec + ttl,
  };
  const payloadSegment = toBase64Url(JSON.stringify(claims));
  const signatureSegment = signPayloadSegment(payloadSegment, getEffectiveSessionSecret(options?.secret));
  return `${payloadSegment}.${signatureSegment}`;
}

/**
 * Verifies an HMAC-SHA256 signed `qengine_session` cookie value using timing-safe comparison.
 */
export function verifySignedSessionCookieValue(
  rawValue: string | undefined,
  options?: { nowSeconds?: number; secret?: string }
): SignedSessionClaims | null {
  if (!rawValue || typeof rawValue !== 'string' || rawValue.length > 4096) return null;
  const dotIdx = rawValue.indexOf('.');
  if (dotIdx <= 0 || dotIdx === rawValue.length - 1) return null;
  const payloadSegment = rawValue.slice(0, dotIdx);
  const signatureSegment = rawValue.slice(dotIdx + 1);
  if (signatureSegment.includes('.')) return null;

  const expectedSig = signPayloadSegment(payloadSegment, getEffectiveSessionSecret(options?.secret));
  const providedBuf = Buffer.from(signatureSegment, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(payloadSegment).toString('utf8')) as Partial<SignedSessionClaims>;
    const nowSec = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (
      typeof parsed.uid !== 'string' ||
      !/^[a-zA-Z0-9_\-]{1,128}$/.test(parsed.uid) ||
      typeof parsed.email !== 'string' ||
      !parsed.email.includes('@') ||
      parsed.emailVerified !== true ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: typeof parsed.displayName === 'string' && parsed.displayName ? parsed.displayName : 'Creator',
      photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : '',
      emailVerified: true,
      providerId: typeof parsed.providerId === 'string' ? parsed.providerId : 'google.com',
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function extractCookieFromHeader(cookieHeader: string | undefined, cookieName = SESSION_COOKIE_NAME): string {
  if (!cookieHeader) return '';
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === cookieName) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

/**
 * Emits a hardened Set-Cookie string compatible with embedded preview iframes,
 * mobile browsers, and cross-site GitHub Pages backends.
 */
export function serializeSessionSetCookie(
  value: string,
  maxAgeSeconds = SESSION_TTL_SECONDS
): string {
  const safeMaxAge = Math.max(0, Math.floor(maxAgeSeconds));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${safeMaxAge}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  if (safeMaxAge === 0) {
    attrs.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  }
  return attrs.join('; ');
}

/**
 * Verifies same-origin or custom-header CSRF protection on cookie-mutating requests.
 */
export function isValidAuthCookieMutationOrigin(headers: {
  origin?: string;
  host?: string;
  forwardedHost?: string;
  xRequestedWith?: string;
  allowedCrossOrigin?: string | null;
}): boolean {
  const rawOrigin = headers.origin?.trim();
  if (rawOrigin) {
    if (headers.allowedCrossOrigin && headers.allowedCrossOrigin === rawOrigin) {
      return true;
    }
    try {
      const parsedOrigin = new URL(rawOrigin);
      const effectiveHost = (headers.forwardedHost || headers.host || '').split(',')[0].trim().toLowerCase();
      return Boolean(effectiveHost && parsedOrigin.host.toLowerCase() === effectiveHost);
    } catch {
      return false;
    }
  }
  return headers.xRequestedWith?.toLowerCase() === 'xmlhttprequest';
}
