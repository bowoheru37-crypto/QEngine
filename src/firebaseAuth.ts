import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';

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

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseProjectId = firebaseConfig.projectId;
export const auth = getAuth(app);
const persistenceReadyPromise = setPersistence(auth, browserLocalPersistence).catch(() => undefined);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  await persistenceReadyPromise;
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

export async function consumeGoogleRedirectResult() {
  await persistenceReadyPromise;
  try {
    return await getRedirectResult(auth);
  } finally {
    try { sessionStorage.removeItem('qengine-google-redirect-pending'); } catch {}
  }
}

export async function logOut() {
  try { sessionStorage.removeItem('qengine-google-redirect-pending'); } catch {}
  return signOut(auth);
}
