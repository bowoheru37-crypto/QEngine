import { timingSafeEqual } from 'node:crypto';

const MAX_AGENT_TOKEN_BYTES = 128;

/** Extract a standard HTTP Bearer credential without accepting other schemes. */
export function extractAgentBearerToken(headerValue: string | undefined): string {
  const match = headerValue?.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? '';
}

/**
 * Compare bounded bearer credentials with a fixed-size native comparison.
 * Length and character validity are evaluated after the same 128-byte compare,
 * avoiding the previous length-dependent early return.
 */
export function isValidAgentBearerToken(supplied: string, expected: string): boolean {
  const suppliedBytes = Buffer.alloc(MAX_AGENT_TOKEN_BYTES);
  const expectedBytes = Buffer.alloc(MAX_AGENT_TOKEN_BYTES);
  let validFormat =
    expected.length >= 32 &&
    expected.length <= MAX_AGENT_TOKEN_BYTES &&
    supplied.length === expected.length
      ? 1
      : 0;

  for (let index = 0; index < MAX_AGENT_TOKEN_BYTES; index += 1) {
    const suppliedCode = supplied.charCodeAt(index);
    const expectedCode = expected.charCodeAt(index);
    suppliedBytes[index] =
      suppliedCode >= 0x21 && suppliedCode <= 0x7e ? suppliedCode : 0;
    expectedBytes[index] =
      expectedCode >= 0x21 && expectedCode <= 0x7e ? expectedCode : 0;

    const suppliedPrintable = suppliedCode >= 0x21 && suppliedCode <= 0x7e;
    const expectedPrintable = expectedCode >= 0x21 && expectedCode <= 0x7e;
    const suppliedPresent = Number(index < supplied.length);
    const expectedPresent = Number(index < expected.length);
    validFormat &= (1 - suppliedPresent) | Number(suppliedPrintable);
    validFormat &= (1 - expectedPresent) | Number(expectedPrintable);
  }

  const matches = timingSafeEqual(suppliedBytes, expectedBytes);
  return matches && validFormat === 1;
}
