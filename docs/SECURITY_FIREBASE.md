# Firebase and credential security

## Incident finding

The Firebase web configuration file `firebase-applet-config.json` was committed to this public repository and included a Firebase API key. The file has been removed from the working tree and the app now reads Firebase configuration from Vite environment variables. The key was present in Git history, so deleting the file does **not** erase the historical exposure.

Firebase web API keys are client identifiers, not authorization secrets: Firebase client SDKs necessarily expose the configured key in browser requests and bundles. The security boundary must be enforced with Google Cloud API-key restrictions, Firebase Authentication, and restrictive Firestore/Storage Security Rules. Never place service-account private keys, Admin SDK credentials, Gemini keys, OAuth client secrets, or other server credentials in `VITE_*` variables or browser code.

## Required operator actions

1. Open Google Cloud Console for the Firebase project and locate the exposed API key in **APIs & Services → Credentials**.
2. Create a replacement browser API key. Restrict it to the production website's exact HTTP referrers (and localhost only for development). Apply API restrictions to only the APIs required by this Firebase app, validating sign-in, Firestore, and any enabled Firebase services after each restriction.
3. Update the deployment/build environment with the replacement value as `VITE_FIREBASE_API_KEY`. Set the other `VITE_FIREBASE_*` values from the Firebase app configuration. These values are public at runtime; environment variables keep them out of Git, not out of the browser.
4. Verify Firebase Authentication authorized domains and Google sign-in configuration. Review Firestore rules in `firestore.rules`; deploy and test them with the Firebase Emulator Suite before production changes. Confirm Storage rules separately if Storage is enabled.
5. Review Google Cloud API-key usage metrics and Firebase Authentication/Firestore activity for unexpected use. Set appropriate quotas, budgets, and alerts.
6. After the replacement is deployed and verified, disable/delete the old exposed API key. Do not revoke it before the replacement is live if that would cause an avoidable outage.
7. If any service-account key, Gemini key, OAuth client secret, or other server credential was exposed in the same incident, rotate that credential independently. Removing it from the latest commit is insufficient.

## Git history

The exposed value remains in reachable historical commits unless repository history is rewritten. This repository's public history and any forks, clones, caches, and release archives may retain it. For a Firebase browser API key, restriction and replacement are the primary containment controls. If a true secret was committed, rotate it first, then coordinate a history rewrite (for example, `git filter-repo`) and force-push all affected refs; notify collaborators to re-clone. A history rewrite is disruptive and cannot clean third-party copies.

## Local development

Copy `.env.example` to `.env.local` (or `.env`) and populate the Firebase variables from the Firebase console. Keep local env files untracked. `GEMINI_API_KEY` is server-only and must never use a `VITE_` prefix.

## Verification

- Run `bun run build` with valid local Firebase configuration.
- Confirm no credentials are present in tracked files or Git history using Gitleaks.
- Confirm the deployed browser bundle contains only the intended Firebase public configuration and no server-side credentials.
- Run the automated Firestore Rules Emulator suite with `./tests/node_modules/.bin/firebase emulators:exec --only firestore --project demo-qengine-firestore-rules "node --test firebase-tests/firestore.rules.test.mjs"`. It covers default-deny, verified-owner writes, private/public reads, score ownership, and every Godot module path entry. Then test sign-in, sign-out, and production behavior against the real Firebase project.
