import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletFirebaseConfig.projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletFirebaseConfig.appId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletFirebaseConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletFirebaseConfig.messagingSenderId,
};

const requiredConfig = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;
const missingConfig = requiredConfig.filter((key) => !firebaseConfig[key]);

if (missingConfig.length > 0) {
  throw new Error(
    `Firebase configuration is incomplete. Set: ${missingConfig
      .map((key) => `VITE_FIREBASE_${key.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`)
      .join(', ')}`
  );
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || appletFirebaseConfig.firestoreDatabaseId || '(default)';
export const firebaseProjectId = firebaseConfig.projectId;

export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function logOut() {
  return signOut(auth);
}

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

// Run one non-blocking startup reachability probe when this module initializes.
void testConnection();
