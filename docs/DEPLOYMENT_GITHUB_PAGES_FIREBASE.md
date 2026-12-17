# GitHub Pages & Firebase Deployment Configuration

QEngine deploys its consolidated root Vite/React PWA bundle (`dist/`) to GitHub Pages with base path `/QEngine/` (via `.github/workflows/deploy-qengine-web.yml`), including SPA subpath routing (`public/404.html`), scoped offline caching (`public/sw.js` `qengine-shell-v3`), static Godot source index (`public/data/godot-ecosystem.json`), and proof gallery assets (`public/proof/*`).

Browser Firebase configuration is **public client configuration** embedded into the client bundle — never place Firebase Admin SDK credentials, service-account JSON, or private server secrets in `VITE_*` variables.

## Required GitHub Actions values

Add the following under **Repository Settings → Secrets and variables → Actions → Variables** (preferred for public web-app configuration), or under **Secrets** if that is how the repository is already managed:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Optional, depending on deployment mode and Firebase project features:

- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_DATABASE_ID`
- `VITE_QENGINE_API_BASE_URL` — full HTTPS origin of an externally hosted QEngine Express/Cloud Run backend (for example `https://qengine-api.example.com`). Leave empty when running GitHub Pages in **standalone static mode** (client handles Google OAuth login/logout, `localStorage` persistence, and direct Firestore WebCrypto API-key sync without server cookies/AI endpoints).
- `VITE_QENGINE_REQUIRE_USER_AUTH` — optional client override (`true`/`false`/`auto`) controlling whether prompt generation enforces the Google sign-in gate.

The GitHub Pages build workflow maps repository Variables first and falls back to repository Secrets. It logs only `configured` or `MISSING` status; it never prints values.

## Optional external Express backend (when `VITE_QENGINE_API_BASE_URL` is set)

GitHub Pages serves static files only and cannot execute `server.ts`. When pairing GitHub Pages with a separately hosted Node/Express backend:

1. Set `CORS_ALLOW_GITHUB_PAGES=true` or explicitly list the exact origin in `CORS_ALLOWED_ORIGINS=https://bowoheru37-crypto.github.io` on the backend.
2. Configure `FIREBASE_PROJECT_ID` and `QENGINE_API_KEY_PEPPER` on the backend so Firebase ID tokens, per-user hashed `qe_live_*` API keys, and HMAC-SHA256 `HttpOnly` `qengine_session` cookies (`/api/auth/session`, `/api/auth/logout`, `DELETE /api/auth/session`) synchronize cleanly cross-origin (`SameSite=None; Secure` over HTTPS) with strict CSRF `Origin` validation.
3. Configure `TRUST_PROXY_HOPS` accurately behind Cloud Run/Render/Nginx proxies so `X-Forwarded-Proto` and rate-limit IP extraction operate properly.

## Firebase Console requirements

In Firebase Console:

1. Open **Authentication → Sign-in method** and enable Google.
2. Open **Authentication → Settings → Authorized domains** and add `bowoheru37-crypto.github.io` (plus any custom/preview/backend domains used).
3. Confirm the web app configuration belongs to the same Firebase project as Firestore (`VITE_FIREBASE_DATABASE_ID` if non-default) and `firestore.rules` is deployed.
4. Ensure Google OAuth's consent screen and provider configuration are complete.

The Firebase web API key is public by design. Restrict it in Google Cloud Console by HTTP referrer and allowed APIs.

## Verification

1. Trigger `.github/workflows/deploy-qengine-web.yml` and confirm the build log prints `configured` for all four required `VITE_FIREBASE_*` keys and verifies `/QEngine/assets/*`, `dist/404.html`, `dist/sw.js`, `dist/data/godot-ecosystem.json`, and `dist/proof/*`.
2. Open `https://bowoheru37-crypto.github.io/QEngine/` on desktop and Android Chrome (standalone browser tab, not a restricted third-party WebView).
3. Test Google sign-in (`AuthPromptModal`), refresh persistence (`onAuthStateChanged` + `authStateReady()`), API key provisioning, private Firestore save/load, and sign-out (`Sign out` clears `localStorage`, Firebase session, and `/api/auth/logout` cookie when an external backend is configured).
4. If authentication fails, inspect the mapped error message in `AuthPromptModal` (`auth/unauthorized-domain`, `auth/operation-not-allowed`, `auth/popup-blocked`, or `auth/network-request-failed`).

