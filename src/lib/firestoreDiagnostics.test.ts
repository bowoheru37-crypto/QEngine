import assert from 'node:assert/strict';
import test from 'node:test';

type DiagnosticInput = (error: unknown, operationType: string, path: string | null, signedIn?: boolean) => {
  errorCode: string;
  operationType: string;
  resourceType: string | null;
  signedIn: boolean;
};

async function loadBuilder(): Promise<DiagnosticInput> {
  const modulePath: string = './firestoreDiagnostics';
  const loaded = await import(modulePath).catch(() => ({})) as {
    buildFirestoreDiagnostic?: DiagnosticInput;
  };
  assert.equal(
    typeof loaded.buildFirestoreDiagnostic,
    'function',
    'buildFirestoreDiagnostic must exist before Firestore diagnostics are emitted',
  );
  return loaded.buildFirestoreDiagnostic as DiagnosticInput;
}

test('Firestore diagnostics retain bounded operational context without document or account identifiers', async () => {
  const buildFirestoreDiagnostic = await loadBuilder();
  const diagnostic = buildFirestoreDiagnostic(
    Object.assign(new Error('permission denied for user secret-user-123 at games/private-game-456; owner secret@example.invalid'), {
      code: 'permission-denied',
      customData: {
        email: 'secret@example.invalid',
        uid: 'secret-user-123',
        tenantId: 'tenant-private',
        providerData: [{ providerId: 'google.com', email: 'secret@example.invalid' }],
      },
    }),
    'update',
    'games/private-game-456',
    true,
  );
  const serialized = JSON.stringify(diagnostic);

  assert.deepEqual(diagnostic, {
    errorCode: 'permission-denied',
    operationType: 'update',
    resourceType: 'games',
    signedIn: true,
  });
  assert.doesNotMatch(serialized, /secret-user-123|secret@example\.invalid|private-game-456|tenant-private|google\.com|permission denied for user/i);
});

test('Firestore diagnostics do not serialize arbitrary exception messages or unsafe error codes', async () => {
  const buildFirestoreDiagnostic = await loadBuilder();
  const diagnostic = buildFirestoreDiagnostic(
    Object.assign(new Error('Bearer token leaked in raw SDK detail'), { code: 'secret@example.invalid' }),
    'get',
    '/users/secret-user-123/private',
    false,
  );

  assert.deepEqual(diagnostic, {
    errorCode: 'unknown',
    operationType: 'get',
    resourceType: 'users',
    signedIn: false,
  });
  assert.doesNotMatch(JSON.stringify(diagnostic), /Bearer|token|secret@example\.invalid|secret-user-123/);
});

test('Firestore diagnostics accept known codes and safely handle missing paths', async () => {
  const buildFirestoreDiagnostic = await loadBuilder();
  const diagnostic = buildFirestoreDiagnostic({ code: 'unavailable', message: 'internal endpoint details' }, 'list', null);

  assert.deepEqual(diagnostic, {
    errorCode: 'unavailable',
    operationType: 'list',
    resourceType: null,
    signedIn: false,
  });
});
