const KNOWN_FIRESTORE_ERROR_CODES = new Set([
  'aborted',
  'already-exists',
  'cancelled',
  'data-loss',
  'deadline-exceeded',
  'failed-precondition',
  'internal',
  'invalid-argument',
  'not-found',
  'out-of-range',
  'permission-denied',
  'resource-exhausted',
  'unauthenticated',
  'unavailable',
  'unimplemented',
  'unknown',
]);

const ALLOWED_OPERATION_TYPES = new Set(['create', 'update', 'delete', 'list', 'get', 'write']);

export interface FirestoreDiagnosticInfo {
  errorCode: string;
  operationType: string;
  resourceType: string | null;
  signedIn: boolean;
}

function readErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error)) return 'unknown';
  const rawCode = (error as { code?: unknown }).code;
  if (typeof rawCode !== 'string') return 'unknown';
  const normalized = rawCode.trim().toLowerCase().replace(/^firestore\//, '');
  return KNOWN_FIRESTORE_ERROR_CODES.has(normalized) ? normalized : 'unknown';
}

function readResourceType(path: string | null): string | null {
  if (typeof path !== 'string' || !path.trim()) return null;
  const firstSegment = path.trim().replace(/^\/+/, '').split('/')[0] || '';
  const normalized = firstSegment.toLowerCase();
  return /^[a-z][a-z0-9_-]{0,39}$/.test(normalized) ? normalized : null;
}

/**
 * Builds a diagnostic record with bounded operational context only.
 * It deliberately excludes raw exception messages, document paths and account identity.
 */
export function buildFirestoreDiagnostic(
  error: unknown,
  operationType: string,
  path: string | null,
  signedIn = false,
): FirestoreDiagnosticInfo {
  const normalizedOperation = operationType.trim().toLowerCase();
  return {
    errorCode: readErrorCode(error),
    operationType: ALLOWED_OPERATION_TYPES.has(normalizedOperation) ? normalizedOperation : 'unknown',
    resourceType: readResourceType(path),
    signedIn: signedIn === true,
  };
}
