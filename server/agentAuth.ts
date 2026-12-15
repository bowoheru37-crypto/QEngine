import { timingSafeEqual } from 'node:crypto';

/** Extract a standard HTTP Bearer credential without accepting other schemes. */
export function extractAgentBearerToken(headerValue: string | undefined): string {
  const match = headerValue?.match(/^Bearer\\s+(.+)$/i);
  return match?.[1] ?? '';
}

/**
 * Validate a bearer token without leaking a byte-by-byte comparison result.
 * Temporary byte copies are wiped on a best-effort basis; JavaScript strings
 * and runtime/OS copies cannot be reliably zeroized.
 */
export function isValidAgentBearerToken(supplied: string, expected: string): boolean {
  if (expected.length < 32 || supplied.length !== expected.length) return false;

  const suppliedBytes = Buffer.from(supplied, 'utf8');
  const expectedBytes = Buffer.from(expected, 'utf8');
  try {
    return suppliedBytes.length === expectedBytes.length &&
      timingSafeEqual(suppliedBytes, expectedBytes);
  } finally {
    suppliedBytes.fill(0);
    expectedBytes.fill(0);
  }
}
