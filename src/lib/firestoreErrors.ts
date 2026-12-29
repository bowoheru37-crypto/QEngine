import { auth } from '../firebase';
import { buildFirestoreDiagnostic, type FirestoreDiagnosticInfo } from './firestoreDiagnostics';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** @deprecated Use FirestoreDiagnosticInfo; retained as a compatibility alias. */
export type FirestoreErrorInfo = FirestoreDiagnosticInfo;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const diagnostic = buildFirestoreDiagnostic(
    error,
    operationType,
    path,
    Boolean(auth.currentUser),
  );
  // Do not log raw SDK messages, full document paths, UIDs, emails or provider data.
  console.error('Firestore operation failed:', diagnostic);
  throw new Error(JSON.stringify(diagnostic));
}
