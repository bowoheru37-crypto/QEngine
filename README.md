# QEngine

QEngine is a browser-first **Game Generator & Web Game Architect**. The consolidated application combines a React/PWA workspace with an Express API for AI-assisted browser-game generation, refinement, Godot Web project packaging, and optional Firebase-backed game storage.

## Active web application

- **Primary source:** root Vite/React app in src/.
- **API:** Express entry point server.ts with supporting modules in server/.
- **PWA:** root public/ manifest, icons, offline fallback and scoped service worker, registered from src/main.tsx.
- **GitHub Pages:** the root Vite/React app is deployed as a static frontend. GitHub Pages does not execute the Express API in server.ts; AI generation/refinement and other server-backed routes require a separately deployed API host.
- **Legacy fallback:** apps/qengine-prompt-studio/ remains a separate no-backend static fallback and is intentionally retained.

The root application exposes Generator, Prompt Studio, Web IDE, Mungil Language Workbench, Asset Studio, Workflow, Quality Center, Engine Core, Arcade and Godot Explorer in one navigation surface. Secondary views and Firebase/ZIP tooling are lazy-loaded. The browser PWA shell is cached independently of API requests; API and cross-origin traffic are not stored by the service worker.

## Capabilities

- Generate and refine browser-playable 2D/3D game prototypes through a server-side provider router with explicit cost gates. Paid inference is disabled by default; shared Gemini Free Tier requires explicit eligibility attestation and shared-quota opt-in. When no provider is permitted, the app uses its provider-free local procedural generator.
- Provide progress events and an in-browser game workspace with keyboard/touch input and score messaging restricted to the active game iframe.
- Browse the indexed Godot source ecosystem and package a Godot 4 Web project, including an allow-listed set of complete source files, a manifest, shaders, scripts and export preset.
- Use local game drafts and optional Firebase authentication/cloud saves.
- Install the React app as a PWA and reload its app shell after a successful first online load.
- Use the separate static Web Game Architect Prompt Studio as a no-backend fallback when server-side generation is unavailable.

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

- GEMINI_API_KEY: server-only shared Gemini credential. Never prefix it with VITE_, commit it, or expose it to browser code. It is blocked by default; Gemini Free Tier requires both `GEMINI_API_FREE_TIER_CONFIRMED=true` and the explicit shared-quota opt-in `AI_ALLOW_SHARED_GEMINI_FREE_TIER=true`. Per-user Gemini BYOK is not implemented yet.
- OPENAI_API_KEY: optional server-only OpenAI API Platform credential; an API Platform key is separate from a ChatGPT subscription. It is never called unless `AI_ALLOW_PAID_PROVIDER=true`.
- AI_PROVIDER: `auto` (default), `gemini`, or `openai`. Auto prefers Gemini only when its Free Tier and shared-key opt-ins are set. Otherwise it makes no provider call unless paid use is explicitly enabled.
- AI_ALLOW_PAID_PROVIDER: defaults to `false`; set `true` only when paid inference is intentionally accepted. It enables OpenAI and paid Gemini usage.
- GEMINI_API_FREE_TIER_CONFIRMED: operator attestation only; set `true` only after checking the selected Google AI Studio project is eligible for Free Tier and has no linked billing account.
- AI_ALLOW_SHARED_GEMINI_FREE_TIER: defaults to `false`. Enables the existing process-wide Gemini key to consume shared Free Tier quota. Keep disabled until a user-BYOK architecture is implemented and the shared quota trade-off is explicitly accepted.
- OPENAI_MODEL: optional OpenAI model override; defaults to `gpt-6.2-sol`.
- OPENAI_MAX_OUTPUT_TOKENS: optional output-token ceiling; defaults to `24000`.
- QENGINE_AGENT_API_KEY: optional bearer secret (minimum 32 characters) for the secured `/api/agent/*` REST bridge and MCP upstream authentication. Never expose it in frontend variables or commit it.
- QENGINE_MUNGIL_PLANNING_ENABLED: optional server-side planning flag; defaults to `false`. Keep disabled unless deliberately enabled in an authorized environment after review.
- VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID: required Firebase web-app configuration.
- VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_DATABASE_ID: optional/feature-dependent Firebase configuration.
- VITE_QENGINE_API_BASE_URL, CORS_ALLOW_GITHUB_PAGES, CORS_ALLOWED_ORIGINS: optional configuration for connecting the static GitHub Pages frontend (`/QEngine/`) to a separately hosted Express/Cloud Run backend with cross-origin `qengine_session` cookie sync.
- FIREBASE_PROJECT_ID, QENGINE_API_KEY_PEPPER, QENGINE_REQUIRE_USER_AUTH, VITE_QENGINE_REQUIRE_USER_AUTH: server/client configuration for Google OAuth ID-token verification and per-user HMAC-SHA256 `qe_live_` API key binding.

Every VITE_* value is included in the browser build and is **public client configuration**, not secret storage. Restrict the Firebase browser API key by exact HTTP referrers and allowed APIs in Google Cloud Console. Keep Admin SDK/service-account credentials, `QENGINE_API_KEY_PEPPER`, and all AI provider keys server-side. See [Firebase and credential security](docs/SECURITY_FIREBASE.md). For GitHub Pages, add the required web-app values as repository Actions variables (preferred) or secrets; the Pages workflow maps either source. See [GitHub Pages & Firebase configuration](docs/DEPLOYMENT_GITHUB_PAGES_FIREBASE.md).

PORT defaults to 3000 locally and is read from the host environment when provided. The server defaults TRUST_PROXY_HOPS to 0. Set it only to the exact number of trusted reverse-proxy hops for the selected host; do not trust arbitrary forwarded headers. When horizontally scaling, configure both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN and keep REQUIRE_SHARED_RATE_LIMIT=true; the production startup guard prevents silently relying on process-local counters.

## ChatGPT ↔ QEngine integration

QEngine contains a server-side provider integration path, but paid inference is disabled by default. A configured `OPENAI_API_KEY` does not authorize a paid request; the zero-provider-fee baseline uses local/offline generation unless an explicitly permitted provider configuration is active. The secured `/api/agent/*` endpoints provide a generic REST bridge for external clients.

A direct ChatGPT connection is **not configured**. A standalone Streamable HTTP MCP bridge is implemented under `services/qengine-mcp/` and covered by protocol/security CI, but it is unhosted and not connected to a ChatGPT app. The secured REST API and OpenAPI schema are available for an owner-managed integration; future server/provider-specific configuration may be handled separately through Google AI Studio. No hosting or production-secret setup is included in this repository phase.

See [AI Provider and ChatGPT Integration](docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md) and [QEngine Agent REST OpenAPI](docs/QENGINE_AGENT_API_OPENAPI.yaml).

## Build, checks and tests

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

- `.github/workflows/deploy-qengine-web.yml` builds and publishes the consolidated root Vite/React PWA (`dist/`) to GitHub Pages under `/QEngine/` (including SPA `public/404.html`, scoped `public/sw.js`, static Godot index, and `public/proof/` media).
- GitHub Pages hosts static files only: standalone client Firebase Google OAuth login/logout, `localStorage` session persistence, and Firestore WebCrypto API-key sync work without an Express host, while server-backed AI generation, refinement, TTS, and `HttpOnly` cookie endpoints require a separately hosted Express/Cloud Run backend referenced via `VITE_QENGINE_API_BASE_URL` (with `CORS_ALLOW_GITHUB_PAGES` / `CORS_ALLOWED_ORIGINS`).
- `apps/qengine-prompt-studio/` remains retained as the no-backend legacy static fallback until full production migration and retirement gates (`W6`–`W7`) pass.
- Do not delete legacy fallback paths, original source archives, Godot source files, license notices, or shared modules without repository-wide reference proof. See [`docs/WEB_EXECUTION_LEDGER.md`](docs/WEB_EXECUTION_LEDGER.md) for current release gate status.

## Repository layout

- src/, index.html, vite.config.ts — primary React/Vite application source.
- server.ts, server/ — Express API, provider-neutral generation orchestration, OpenAI/Gemini adapters, optional planning adapter, artifact acceptance, request lifecycle and API security controls.
- services/qengine-mcp/ — standalone, unhosted Streamable HTTP MCP bridge with protocol/security tests.
- public/ — root PWA assets, manifest, offline page, icons and service worker.
- apps/qengine-prompt-studio/ — retained static Pages app during migration.
- engine/godot/ — source snapshot used for source inspection and allow-listed Web project bundles; it is not a built editor or export-template installation.
- Compressedfile.zip, SOURCE_ARCHIVES.md — retained source archive and provenance record.
- docs/INDEX.md — canonical documentation map, ownership boundaries and maintenance rules.
- docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md — staged migration, gates and current blockers.
- docs/DEVELOPMENT_LOG.md — detailed project history and handoff log.

## Scope

Current focus is browser games, the website and PWA. Godot Web packaging is supported where justified. Native Android/desktop builds, APK/AAB generation and native engine compilation remain deferred.

## Licensing

See LICENSE and THIRD_PARTY_NOTICES.md. The MungilEngine plugin pack has no confirmed redistribution license; do not publish its contents until permission is verified.
