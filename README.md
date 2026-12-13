# QEngine

QEngine is a browser-first **Game Generator & Web Game Architect**. The consolidated application combines a React/PWA workspace with an Express API for AI-assisted browser-game generation, refinement, Godot Web project packaging, and optional Firebase-backed game storage.

## Active web application

- **Primary source:** root Vite/React app in src/.
- **API:** Express entry point server.ts with supporting modules in server/.
- **PWA:** root public/ manifest, icons, offline fallback and scoped service worker, registered from src/main.tsx.
- **Legacy fallback:** apps/qengine-prompt-studio/ remains the current GitHub Pages target while the full-stack app's API hosting and production configuration are completed. It is intentionally retained; GitHub Pages cannot host the Express API.

The root application exposes Generator, Prompt Studio, Arcade and Godot Explorer in one navigation surface. Secondary views and Firebase/ZIP tooling are lazy-loaded. The browser PWA shell is cached independently of API requests; API and cross-origin traffic are not stored by the service worker.

## Capabilities

- Generate and refine browser-playable 2D/3D game prototypes through a server-side multi-provider AI router (OpenAI Responses API and Gemini), with configurable primary provider and automatic fallback.
- Provide progress events and an in-browser game workspace with keyboard/touch input and score messaging restricted to the active game iframe.
- Browse the indexed Godot source ecosystem and package a Godot 4 Web project, including an allow-listed set of complete source files, a manifest, shaders, scripts and export preset.
- Use local game drafts and optional Firebase authentication/cloud saves.
- Install the React app as a PWA and reload its app shell after a successful first online load.
- Use the separate static Web Game Architect Prompt Studio as a no-backend fallback while the full-stack service is not yet production-hosted.

## Local development

Requirements: Bun (for the root app), Node.js 22+ (for Playwright tooling), and a compatible browser for E2E tests.

~~~bash
bun install --frozen-lockfile
cp .env.example .env.local
# Configure the required variables described below, then:
bun run dev
~~~

The root application is served locally at http://localhost:3000. The server honors the hosting platform's PORT environment variable; 3000 is only the local default.

### Environment configuration

- GEMINI_API_KEY: server-only Gemini credential for generation fallback, research grounding, Godot embeddings and TTS. Never prefix it with VITE_, commit it, or expose it to browser code.\n- OPENAI_API_KEY: optional server-only OpenAI API credential for structured game generation. This is an API Platform key, separate from a ChatGPT subscription.\n- AI_PROVIDER: `auto` (default; Gemini first, OpenAI fallback), `openai`, or `gemini`.\n- OPENAI_MODEL: optional OpenAI model override; defaults to `gpt-6.2-sol`.\n- OPENAI_MAX_OUTPUT_TOKENS: optional output-token ceiling; defaults to `24000`.\n- QENGINE_AGENT_API_KEY: optional bearer secret (minimum 32 characters) that exposes the secured `/api/agent/*` bridge for ChatGPT custom GPT Actions. Never expose it in frontend variables or commit it.
- VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID: required Firebase web-app configuration.
- VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_DATABASE_ID: optional/feature-dependent Firebase configuration.

Every VITE_* value is included in the browser build and is **public client configuration**, not secret storage. Restrict the Firebase browser API key by exact HTTP referrers and allowed APIs in Google Cloud Console. Keep Admin SDK/service-account credentials and all AI provider keys server-side. See [Firebase and credential security](docs/SECURITY_FIREBASE.md).

PORT defaults to 3000 locally and is read from the host environment when provided. The server defaults TRUST_PROXY_HOPS to 0. Set it only to the exact number of trusted reverse-proxy hops for the selected host; do not trust arbitrary forwarded headers. API rate limits are currently process-local and need a shared store or edge/WAF enforcement before horizontally scaled public production.

## ChatGPT ↔ QEngine integration\n\nQEngine can call OpenAI directly through the Responses API using `OPENAI_API_KEY`. Separately, ChatGPT can call the secured QEngine browser-game generation endpoint through a custom GPT Action. Configure `QENGINE_AGENT_API_KEY` on the server, deploy the full-stack React/Express application to an HTTPS host, then import `docs/QENGINE_CHATGPT_ACTIONS_OPENAPI.yaml` into the GPT Action editor and configure Bearer authentication with the same secret. Replace the OpenAPI server URL with the deployed QEngine origin. This is an API bridge, not a direct link to a ChatGPT subscription; OpenAI API usage is billed separately.\n\nThe ChatGPT Action currently generates self-contained browser HTML5 games. Godot subsystem embedding, Gemini Search Grounding, and Gemini TTS remain Gemini-specific capabilities; browser-only generation and refinement can use OpenAI.\n\n## Build, checks and tests

~~~bash
bun run build
bun run lint

npm --prefix tests install --no-audit --no-fund
./tests/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/tests/node_modules" ./tests/node_modules/.bin/playwright test
NODE_PATH="$PWD/tests/node_modules" ./tests/node_modules/.bin/playwright test --config=playwright.root.config.cjs
~~~

CI runs the legacy static-PWA suite and the root React/API/PWA suite separately. The root E2E suite uses a deterministic mocked generation stream; it verifies UI and score-message flow, Godot ZIP contents and source retrieval, traversal rejection, API rate limiting, URL validation and offline reload. It does **not** replace a live Gemini smoke test or physical-device testing.

The workflow also checks a generated Godot fixture with the Godot 4.8 stable headless runtime and runs Lighthouse thresholds for Performance, Accessibility, Best Practices and SEO. Lighthouse scores are lab results, not field Core Web Vitals.

## Deployment status and migration guardrails

- GitHub Pages still publishes apps/qengine-prompt-studio/. Keep this workflow and directory until a full-stack host serves the root React app and Express API successfully.
- The root app must not be deployed as a static-only bundle: generation, refinement, TTS and Godot source endpoints require the Express API.
- Before changing production routing, verify hosting, CORS, HTTPS, health checks, environment secrets, Firebase authorized domains/rules, rate limiting, SSRF controls, logs/alerts, smoke tests and a rollback path.
- No connected Render service or Vercel project is currently configured for this repository; do not claim the root application is publicly deployed.
- Legacy retirement is a separate evidence-based step. Do not delete the old Pages app, original source archive, Godot source tree, license notices or components used by the consolidated app merely to reduce repository size.

## Repository layout

- src/, index.html, vite.config.ts — primary React/Vite application source.
- server.ts, server/ — Express API, provider-neutral generation orchestration, OpenAI/Gemini adapters, Godot source index and API security controls.
- public/ — root PWA assets, manifest, offline page, icons and service worker.
- apps/qengine-prompt-studio/ — retained static Pages app during migration.
- engine/godot/ — source snapshot used for source inspection and allow-listed Web project bundles; it is not a built editor or export-template installation.
- Compressedfile.zip, SOURCE_ARCHIVES.md — retained source archive and provenance record.
- docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md — staged migration, gates and current blockers.
- docs/DEVELOPMENT_LOG.md — detailed project history and handoff log.

## Scope

Current focus is browser games, the website and PWA. Godot Web packaging is supported where justified. Native Android/desktop builds, APK/AAB generation and native engine compilation remain deferred.

## Licensing

See LICENSE and THIRD_PARTY_NOTICES.md. The MungilEngine plugin pack has no confirmed redistribution license; do not publish its contents until permission is verified.
