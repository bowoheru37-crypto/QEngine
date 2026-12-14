import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

// Keep Firebase configuration environment-driven. Do not import generated
// Google AI Studio applet config into the application bundle.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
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
export const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)';
export const firebaseProjectId = firebaseConfig.projectId;

export const db =
  firestoreDatabaseId && firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  const isMobileBrowser = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobileBrowser) {
    try { sessionStorage.setItem('qengine-google-redirect-pending', '1'); } catch {}
    await signInWithRedirect(auth, googleProvider);
    return;
  }
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(code)) {
      try { sessionStorage.setItem('qengine-google-redirect-pending', '1'); } catch {}
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    throw error;
  }
}

export function getGoogleAuthErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code === 'auth/unauthorized-domain') return 'Domain GitHub Pages belum diizinkan di Firebase Authentication > Settings > Authorized domains.';
  if (code === 'auth/operation-not-allowed') return 'Provider Google belum diaktifkan di Firebase Authentication > Sign-in method.';
  if (code === 'auth/invalid-api-key') return 'Firebase API key tidak valid atau belum tersedia pada build produksi.';
  if (code === 'auth/network-request-failed') return 'Koneksi ke Google/Firebase gagal. Periksa jaringan lalu coba kembali.';
  if (code) return `Login Google gagal (${code}).`;
  return error instanceof Error ? `Login Google gagal: ${error.message.slice(0, 140)}` : 'Login Google gagal. Periksa konfigurasi Firebase.';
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
