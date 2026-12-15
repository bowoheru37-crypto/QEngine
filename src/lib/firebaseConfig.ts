/**
 * Lightweight Firebase environment configuration check.
 * Kept intentionally free of `firebase/*` imports so the initial home bundle
 * remains within the low-entry budget until auth or cloud features are invoked.
 */

export function isFirebaseConfigured(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  return Boolean(
    env.VITE_FIREBASE_API_KEY?.trim() &&
      env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
      env.VITE_FIREBASE_PROJECT_ID?.trim() &&
      env.VITE_FIREBASE_APP_ID?.trim()
  );
}

export function shouldRequireGoogleAuthBeforeGenerate(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  if (env.VITE_QENGINE_REQUIRE_USER_AUTH === 'true') return true;
  if (env.VITE_QENGINE_REQUIRE_USER_AUTH === 'false') return false;
  return isFirebaseConfigured();
}
