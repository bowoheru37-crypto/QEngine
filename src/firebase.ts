import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { app, auth, firebaseProjectId, googleProvider, signInWithGoogle, consumeGoogleRedirectResult, logOut } from './firebaseAuth';

export { app, auth, firebaseProjectId, googleProvider, signInWithGoogle, consumeGoogleRedirectResult, logOut };
export { getGoogleAuthErrorMessage } from './lib/authErrors';

export const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)';

export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);

let connectionCheckPromise: Promise<boolean> | null = null;

export async function testConnection(force = false): Promise<boolean> {
  if (connectionCheckPromise && !force) return connectionCheckPromise;

  connectionCheckPromise = (async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('the client is offline')) {
        console.error('Please check your Firebase configuration: client is offline.');
        return false;
      }
      // A permission-denied response proves live reachability to the provisioned Firestore backend.
      if (/permission-denied|missing or insufficient permissions/i.test(msg)) {
        return true;
      }
      return false;
    }
  })();

  return connectionCheckPromise;
}

export async function getFirebaseHealth(): Promise<{
  reachable: boolean;
  projectId: string;
  databaseId: string;
  signedIn: boolean;
}> {
  const reachable = await testConnection(true);
  return {
    reachable,
    projectId: firebaseProjectId,
    databaseId: firestoreDatabaseId,
    signedIn: Boolean(auth.currentUser),
  };
}

// Firestore reachability is intentionally probed only when this cloud module is requested.
