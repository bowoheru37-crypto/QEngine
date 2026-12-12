

## Firebase security

The Firebase browser configuration is supplied through `VITE_FIREBASE_*` build variables; do not commit a populated Firebase config file. These variables are visible in the browser bundle and are not secret storage. Restrict the Firebase API key by HTTP referrer and allowed APIs in Google Cloud Console. Keep `GEMINI_API_KEY` server-only. See [Firebase and credential security](docs/SECURITY_FIREBASE.md) for the exposure finding, containment steps, and verification checklist.
