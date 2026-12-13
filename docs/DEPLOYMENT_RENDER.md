# Render staging deployment

This repository contains a Render Blueprint and a multi-stage Dockerfile for the consolidated root React + Express application. The Blueprint intentionally defines a **free staging service** with automatic deploys disabled. It is a reviewable deployment plan, not authorization to create infrastructure or expose the app publicly.

## Architecture

- Render Docker web service runs `bun server.ts` and serves the Vite production bundle from `dist/`.
- `/api/health` is the Render health-check endpoint.
- The image includes `engine/godot/` because the Godot source index reads the checked-in engine source at runtime.
- Legacy GitHub Pages remains unchanged and continues to publish `apps/qengine-prompt-studio/`.
- Region is Singapore to keep the staging service near Indonesian users.
- The free plan is suitable only for staging/acceptance checks; it can sleep when idle and is not a production availability commitment.

## Required environment configuration

Set these values in the Render service Environment page. Never commit credentials.

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-only Gemini generation and TTS credential |
| `UPSTASH_REDIS_REST_URL` | Shared rate-limit Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Shared rate-limit credential |
| `REQUIRE_SHARED_RATE_LIMIT` | Must remain `true` in production |
| `REFERENCE_URL_ALLOWED_HOSTS` | Exact comma-separated trusted hostnames; keep empty to disable URL-context |
| `VITE_FIREBASE_API_KEY` | Public Firebase web app key; restrict by production referrer and allowed APIs |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `VITE_FIREBASE_DATABASE_ID` | Firestore database ID |

Firebase `VITE_*` values are public browser configuration and are supplied as Docker build arguments so Vite can embed them in the bundle. Do not add Gemini or Redis secrets as Docker build arguments; those remain runtime-only variables.

The Blueprint sets `TRUST_PROXY_HOPS=1` for the Render ingress. Verify the actual forwarded-header chain after the first staging deploy; adjust this value if a CDN or additional reverse proxy is placed in front.

## Deployment sequence

1. Review the Blueprint plan in Render. Do not approve it until the owner has reviewed the resource, region, free-plan limitations, and manual environment-variable prompts.
2. Connect Git deployment credentials for `bowoheru37-crypto/QEngine` if Render requests them.
3. Provision Upstash Redis separately and enter its REST URL/token in Render. The app fails closed if the configured Redis service cannot be reached.
4. Set Firebase and Gemini values. Restrict/replace the historic Firebase key in Google Cloud and verify Firebase Auth domains/rules before enabling production traffic.
5. Keep `REFERENCE_URL_ALLOWED_HOSTS` empty until trusted hostnames are explicitly selected. Gemini URL-context then rejects all references.
6. Approve the staging Blueprint only after all manual values are ready. Check the deploy logs and `/api/health`; run auth, generation, rate-limit and mobile browser acceptance.
7. Keep GitHub Pages on the legacy app until parity and rollback are verified. Do not promote this free staging service as production.

## Docker image contents

The build stage installs the locked Bun dependencies and builds the React bundle. The runtime stage copies only the runtime dependencies, Express entry point, server modules, built frontend, and required Godot engine source. The Docker build excludes Git history, tests, docs, legacy static app, and the repository ZIP archive.
