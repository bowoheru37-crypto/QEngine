import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  reauthenticateWithPopup,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  clearGoogleRedirectFlag,
  clearPersistedAuthSession,
  clearServerAuthSession,
  markGoogleRedirectPending,
  syncServerAuthSession,
  writePersistedAuthSession,
} from './lib/authSessionPersistence';

function cleanEnvValue(raw: string | undefined): string {
  return (raw || '').trim().replace(/^['"]|['"]$/g, '');
}

function normalizeAuthDomain(raw: string | undefined): string {
  const cleaned = cleanEnvValue(raw).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return cleaned;
}

// Keep Firebase configuration environment-driven. Do not import generated
// Google AI Studio applet config into the application bundle.
const firebaseConfig = {
  apiKey: cleanEnvValue(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: normalizeAuthDomain(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  appId: cleanEnvValue(import.meta.env.VITE_FIREBASE_APP_ID),
  storageBucket: cleanEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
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

// Preserve IndexedDB + localStorage persistence first, falling back gracefully across
// sessionStorage so mobile WebViews, Safari, and GitHub Pages retain sessions smoothly.
const persistenceReadyPromise = (async () => {
  for (const mode of [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]) {
    try {
      await setPersistence(auth, mode);
      return;
    } catch {
      // Try next storage tier
    }
  }
})();

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const googleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  googleProvider.addScope(scope);
}
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Google Drive access token is strictly cached in memory (never localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (currentUser) => {
  if (!currentUser) {
    cachedDriveAccessToken = null;
  }
});

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

function captureDriveAccessTokenFromResult(result: unknown): string | null {
  try {
    const credential = GoogleAuthProvider.credentialFromResult(
      result as Parameters<typeof GoogleAuthProvider.credentialFromResult>[0]
    );
    if (credential?.accessToken) {
      cachedDriveAccessToken = credential.accessToken;
      return cachedDriveAccessToken;
    }
  } catch {
    // Ignore non-OAuth results cleanly.
  }
  return null;
}

export async function requestDriveAccessToken(): Promise<string> {
  await persistenceReadyPromise;
  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, googleProvider)
    : await signInWithPopup(auth, googleProvider);
  const accessToken = captureDriveAccessTokenFromResult(result);
  if (!accessToken) {
    throw new Error('Token akses Google Drive tidak tersedia. Silakan coba masuk kembali.');
  }
  if (result.user) {
    writePersistedAuthSession({
      uid: result.user.uid,
      email: result.user.email,
      displayName: result.user.displayName,
      photoURL: result.user.photoURL,
      emailVerified: result.user.emailVerified,
      providerId: result.user.providerData?.[0]?.providerId || 'google.com',
      source: 'firebase',
    });
    void result.user.getIdToken().then((token) => syncServerAuthSession(token)).catch(() => {});
  }
  return accessToken;
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export { clearGoogleRedirectFlag };

function createIframeAuthError(originalError: unknown): Error & { code: string; cause?: unknown } {
  const err = new Error('Google Sign-In blocked inside embedded preview iframe.') as Error & {
    code: string;
    cause?: unknown;
  };
  err.code = 'auth/iframe-auth-unavailable';
  err.cause = originalError;
  return err;
}

export async function signInWithGoogle() {
  await persistenceReadyPromise;
  const embedded = isEmbeddedIframe();

  // Always prefer signInWithPopup on both desktop and mobile browsers:
  // - Inside embedded preview iframes, signInWithRedirect navigates the inner frame
  //   and fails on X-Frame-Options / 3rd-party cookie partitioning.
  // - Popup opens a top-level OAuth window/tab where first-party Google session cookies work.
  try {
    clearGoogleRedirectFlag();
    const credential = await signInWithPopup(auth, googleProvider);
    captureDriveAccessTokenFromResult(credential);
    if (credential.user) {
      writePersistedAuthSession({
        uid: credential.user.uid,
        email: credential.user.email,
        displayName: credential.user.displayName,
        photoURL: credential.user.photoURL,
        emailVerified: credential.user.emailVerified,
        providerId: credential.user.providerData?.[0]?.providerId || 'google.com',
        source: 'firebase',
      });
      void credential.user.getIdToken().then((token) => syncServerAuthSession(token)).catch(() => {});
    }
    return credential;
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';

    if (embedded) {
      if (
        [
          'auth/popup-blocked',
          'auth/operation-not-supported-in-this-environment',
          'auth/web-storage-unsupported',
          'auth/network-request-failed',
        ].includes(code)
      ) {
        throw createIframeAuthError(error);
      }
      throw error;
    }

    if (
      [
        'auth/popup-blocked',
        'auth/operation-not-supported-in-this-environment',
        'auth/cancelled-popup-request',
        'auth/web-storage-unsupported',
      ].includes(code)
    ) {
      markGoogleRedirectPending();
      await signInWithRedirect(auth, googleProvider);
      return;
    }

    throw error;
  }
}

export async function consumeGoogleRedirectResult() {
  await persistenceReadyPromise;
  try {
    const result = await getRedirectResult(auth);
    if (result) {
      captureDriveAccessTokenFromResult(result);
    }
    const activeUser = result?.user ?? auth.currentUser;
    if (activeUser) {
      writePersistedAuthSession({
        uid: activeUser.uid,
        email: activeUser.email,
        displayName: activeUser.displayName,
        photoURL: activeUser.photoURL,
        emailVerified: activeUser.emailVerified,
        providerId: activeUser.providerData?.[0]?.providerId || 'google.com',
        source: 'firebase',
      });
      void activeUser.getIdToken().then((token) => syncServerAuthSession(token)).catch(() => {});
    }
    return result;
  } finally {
    clearGoogleRedirectFlag();
  }
}

export async function logOut(): Promise<{ warningError?: unknown }> {
  clearDriveAccessToken();
  clearGoogleRedirectFlag();
  clearPersistedAuthSession();
  try {
    sessionStorage.removeItem('qengine-active-cloud-id');
    sessionStorage.removeItem('qengine-pending-gen-v1');
  } catch {
    // ignore storage errors
  }

  const [firebaseResult] = await Promise.allSettled([
    signOut(auth),
    clearServerAuthSession(),
  ]);

  if (firebaseResult.status === 'rejected') {
    return { warningError: firebaseResult.reason };
  }
  return {};
}
