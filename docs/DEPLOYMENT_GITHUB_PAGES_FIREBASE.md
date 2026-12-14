# GitHub Pages Firebase configuration

QEngine's browser Firebase configuration is public client configuration. It is included in the built JavaScript bundle; it is not an Admin SDK credential or service-account secret.

## Required GitHub Actions values

Add the following under **Repository Settings → Secrets and variables → Actions → Variables** (preferred for public web-app configuration), or under **Secrets** if that is how the repository is already managed:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Optional, depending on the Firebase project features in use:

- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_DATABASE_ID`

The GitHub Pages build workflow maps repository Variables first and falls back to repository Secrets. It reports only whether each required value is configured; it never prints the values.

## Firebase Console requirements

In Firebase Console:

1. Open **Authentication → Sign-in method** and enable Google.
2. Open **Authentication → Settings → Authorized domains** and add `bowoheru37-crypto.github.io`.
3. Confirm the web app configuration belongs to the same Firebase project as Firestore and the deployed client app.
4. Ensure Google OAuth's consent screen and provider configuration are complete.

The Firebase web API key is public by design. Restrict it in Google Cloud Console by HTTP referrer and allowed APIs; never place Firebase Admin SDK credentials, service-account JSON, or private server keys in any `VITE_*` variable.

## Verification

After adding the values, rerun the GitHub Pages deployment workflow. The build log reports only `configured` or `MISSING` for each required key. Then open the live site and test Google sign-in on Android Chrome. If authentication still fails, use the displayed Firebase error code to distinguish an unauthorized domain, disabled provider, API key issue, or network failure.
