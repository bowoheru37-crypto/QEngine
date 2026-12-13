# QEngine Web Consolidation Roadmap

**Status:** P0–P5 repository implementation and automated acceptance are merged to main through PR #17 (merge commit `d2668347459678c0f99c8464ddb7d959d1ed338e`). PR #19 adds a source-grounded capability registry and deterministic Prompt Studio orchestration and is merged to `main` as `3d836c52ca16362c36697db7ad04ef62865c43c8`. Hosting/deployment and owner-managed production provider configuration remain outside the current work scope. Native Android/desktop builds remain deferred.
**Active branch:** no open follow-up branch; Prompt Studio capability orchestration is integrated.
**Primary application:** root Vite/React application, with `src/` as the maintained web application source; `apps/qengine-prompt-studio/` remains a legacy static PWA pending explicit parity and retirement gates.

## Product and architecture decisions

1. `src/` is the source of truth for the active QEngine web application. Shared static assets, PWA manifest, icons, offline fallback and service worker belong under root `public/` and are wired into the React app.
2. The static application in `apps/qengine-prompt-studio/` is a legacy implementation to be migrated from, not a second long-term product. Keep it intact until feature parity and release gates pass; do not delete it prematurely.
3. The root app is full-stack (Vite/React + Express APIs, Firebase and Gemini integrations). GitHub Pages cannot host its Express API. Do not switch Pages to the React bundle until API hosting, CORS, secrets, auth, rate limiting, SSRF protections, health checks and rollback are addressed.
4. Preserve the Godot source archive and extracted engine source while they remain required inputs. A module reference, excerpt or index record is not equivalent to bundling a complete source module.
5. Scope is browser/web/PWA. Native Godot editor/engine compilation, Android, desktop, APK/AAB and native runner work remain deferred.

## Work packages and gates

### P0 — Repository baseline and architecture inventory

- Reconcile the development log, README, active routes, component reachability, API routes, persistence schema, workflows and deployment targets.
- Map each legacy PWA capability to an existing React equivalent or an explicit migration task; avoid parallel implementations.
- Inventory every reference to legacy paths before deleting or moving anything.
- Gate: documented feature/API/data-flow map and no unreviewed destructive cleanup.

### P1 — Consolidate PWA into root React application

- Put manifest, icon set, service worker and offline fallback in root `public/`; register the worker from `src/main.tsx` (or a dedicated module imported there).
- Remove the root HTML behavior that unregisters workers and clears all Cache Storage.
- Cache only same-origin app-shell/build assets with a versioned, QEngine-owned cache namespace. Never intercept API requests or cross-origin resources with unsafe fallback behavior.
- Preserve local-first draft behavior, install prompt, theme, accessibility, responsive layouts and offline-safe navigation. Provide a clear offline/online status and update lifecycle.
- Gate: production build, manifest/icon/reference validation, service-worker policy tests, offline reload and update tests pass.

### P2 — One coherent React product surface

- Audit all components imported by `src/App.tsx`; ensure required Prompt Studio, game preview/arcade and Godot explorer functionality is actually reachable and not dead/unwired UI.
- Reuse existing capabilities and shared schemas; do not embed the legacy app in an iframe or maintain two competing prompt compilers.
- Keep repository-aware prompting honest: the UI may compile a prompt, but repository inspection/build/deploy only occurs through an authorized agent/tool workflow.
- Gate: feature-to-component matrix, keyboard/touch accessibility, state/persistence tests and no orphaned primary views.

### P3 — Godot 4 3D generation and complete bundle integrity

- Resolve all 16 selected module paths against the checked-in engine tree; enforce stable uniqueness and explicit missing-module errors.
- Remove inconsistent 12-module limits across generator, Firestore rules, blueprint, client save/restore and ZIP creation. Validate Firestore document size and schema migration/backward compatibility.
- Persist and restore every ZIP-relevant field (project config, scene, scripts, shader, export preset, module manifest and any bundled source files).
- Validate ZIP entries after creation, including path safety, required files, scene node types, renderer/MSAA settings and shader presence.
- State clearly whether the 16 modules are full source files or references. If complete source files are promised, include complete verified file contents; excerpts are not acceptable.
- Gate: deterministic Godot 4 fixture, ZIP integrity/round-trip test and exact 16-module resolution.

### P4 — Deterministic browser game E2E

- Use a deterministic fixture/mock generation response for regression tests; do not rely on stochastic live AI output for a fixed score assertion.
- Run the root app in Playwright at portrait 360x740. Exercise touch and keyboard controls in the iframe, assert the game starts immediately, score advances exactly from 0 to 135, and no console, page, iframe or runtime errors occur.
- Test ZIP download and inspect the archive contents. Add an optional live-generation smoke test only when required secrets are configured; never print secrets in logs.
- Gate: all tests pass on the PR head and artifacts include trace/video/screenshots on failure.

### P5 — Security, performance, CI and deployment

- Run root production build/typecheck/lint and static security scanning on every PR; test Firebase rules and API authorization/rate limits.
- Review Gemini route quotas, abuse controls, SSRF/DNS rebinding/private-network defenses, upload/ZIP path handling, CORS and error redaction before public exposure.
- Select a host that supports the Express API or deploy frontend/backend separately with explicit API base URL, CORS, secrets, health checks and rollback. Do not claim GitHub Pages serves the backend.
- Re-run Lighthouse and responsive/accessibility checks against the consolidated React app; report lab vs field metrics accurately.
- Gate: CI green, security review addressed, deployment smoke test passes and rollback path documented.

### P6 — Evidence-based retirement and cleanup

- Only after P1–P5 pass, remove legacy PWA application files/workflows and update README/docs/navigation references.
- Preserve engine source, archives, licenses, tests and generated artifacts that remain referenced. Remove duplicate/unused files only with repository-wide reference evidence.
- Gate: clean build, complete test suite, zero stale path references and final inventory attached to the development log.

## Definition of done

- One maintained web app sourced from `src/`, with integrated PWA/offline behavior.
- All primary features reachable in the React UI; no duplicate legacy product path.
- Godot 4 3D bundle meets the required scene/config/shader contract and contains 16 verified module entries with honest source-vs-reference semantics.
- Portrait 360x740 Playwright test proves touch/keyboard gameplay and score 0 → 135 with zero console/page/runtime errors.
- Root build, typecheck, lint, ZIP validation, offline tests, security checks and deployment smoke tests pass on the exact release commit.
- Development log, README and deployment instructions reflect the actual verified architecture.

## Current acceptance state — 2026-12-13

> This section is authoritative. Older timestamped checkpoints below are retained for project history and may describe intermediate states that have since been superseded.

### Prompt Studio capability-orchestration follow-up

- The current follow-up branch introduces `src/data/promptCapabilities.ts`, a deterministic registry of repository-owned browser game, artifact preflight, provider routing, local draft, PWA, optional Firebase, opt-in concept-planning, and optional Godot Web capabilities.
- The React Prompt Studio lets the user select which existing capability modules belong in the generated engineering brief. Each selected module carries evidence paths, status, and activation/boundary notes.
- The workflow remains honest about boundaries: a repository URL is not an automatic repository scan; capability source code does not prove secrets, configuration, permissions, deployment, or runtime availability; provider secrets remain server-side.
- A Playwright regression test verifies selected capability evidence is included in the brief handed to the existing game-generation API.
- PR #19 passed all required CI checks on its exact head (Validate QEngine Web, QEngine Web E2E, Secret Scanning) and was squash-merged into `main` as `3d836c52ca16362c36697db7ad04ef62865c43c8`. The new Playwright handoff test passes alongside the existing legacy/root suites.

### P0–P4 — implementation and automated validation complete

- P0 repository inventory and consolidation decision are documented. No broad cleanup was performed; archive and engine-source retention is deliberate.
- P1 root React PWA integration is implemented: root manifest, icons, scoped service worker, offline fallback and registration from src/main.tsx. The worker excludes API and cross-origin requests and deletes only QEngine-owned old shell caches.
- P2 Generator, Prompt Studio, Arcade and Godot Explorer are reachable from one React surface. Secondary views and Firebase/ZIP capabilities are lazy-loaded; the primary application imports the three secondary view components, so they are not dead files.
- P3 Godot 4 Web ZIP creation includes validated project settings, required 3D scene nodes, shader, scripts, export preset and up to 16 complete allow-listed engine source files with a manifest. Traversal, duplicate paths and file/total size limits are rejected.
- P4 deterministic Playwright coverage exercises the root app at 360×740, keyboard/touch score messaging, ZIP contents and source endpoint, traversal rejection, URL validation, rate-limit behavior (including 30/10m source-snippet reads) and offline reload. Godot 4.8 stable headless validation and Lighthouse are part of the workflow. Production-mode CI also smoke-tests the server with PORT=4175.
- PR #7 was merged to main at 9160341b262726bf521182f2d8dd59ad80b8d51e. Main revalidation on that commit passed: Validate 49032342730, Secret scan 49032342780 and E2E 49032342930. E2E: 38 legacy + 5 root tests, Godot 4.8 headless pass, Lighthouse Performance 94, Accessibility 100, Best Practices 100, SEO 100; LCP 2556 ms, CLS 0.004, TBT 0 ms.
- Security PR #6 was squash-merged into main at a6cd187ef97486feaf3c0b616aabef6d59c8acd3. Firebase configuration is environment-based, the populated config file is removed from the current tree, the incident-response guide is present, and full-history Gitleaks CI is enabled.
- PR #9 was merged at d136742344573edc2cac6d41b7d8f2069174ca2f. The server honors and validates the host-provided PORT (local default 3000); /api/godot/source is limited to 30 requests per IP per 10 minutes. Validation run 49032486490 passed the build, lint and PORT=4175 production smoke test; Secret scan 49032486387 and E2E 49032488227 passed. E2E: 38 legacy + 6 root tests, Godot 4.8 headless pass, Lighthouse Performance 92, Accessibility 100, Best Practices 100, SEO 100; LCP 2706 ms, CLS 0.004, TBT 0 ms.
- Main revalidation after PR #9 passed: Validate 49032677740, Secret scan 49032677959 and E2E 49032677756. E2E: 38 legacy + 6 root tests, Godot 4.8 headless pass, Lighthouse Performance 92, Accessibility 100, Best Practices 100, SEO 100; LCP 2709 ms, CLS 0.003, TBT 0 ms.
- PR #11 merged as 20bc65d627914712a23f587ce3e991cb08a6c02a: atomic Upstash Redis rate limiting, strict production reference-host allowlist, proxy-hop validation and a two-instance mocked Redis integration test.
- PR #12 merged as c9481bd6116c68d6d05b94679a2b043bf59007ec: production Docker image, Render staging Blueprint and deployment runbook. Docker build/container health smoke passed in Validate 49060182455; Secret scan 49060182454 and E2E 49060182440 passed.
- PR #14 merged as 7f9f11d7d1563fb6d66d1f76ca8d1fa718c07ba0: Firestore rules now validate every one of up to 16 Godot module paths and reject traversal, invalid types and wrong-root paths. Firestore Emulator suite covers default deny, verified owner writes, private/public reads and score ownership.
- Latest main post-merge revalidation on 7f9f11d7d1563fb6d66d1f76ca8d1fa718c07ba0 passed: Validate 49061257222 (including Docker build and container health), Secret scan 49061257266, Firebase Rules 49061257250 (4/4) and E2E 49061257271. E2E: 38 legacy + 6 root tests, Godot 4.8 headless pass, Lighthouse Performance 94, Accessibility 100, Best Practices 100, SEO 100; LCP 2556 ms, CLS 0.004, TBT 0 ms.

### P5 — partially implemented; production release blocked

- Implemented per-IP route limits for generation (8/10m), refinement (12/10m), TTS (12/10m), Godot module retrieval (30/10m) and Godot source snippets (30/10m), with RateLimit/Retry-After headers. Upstash Redis REST uses an atomic Lua counter to share limits across app instances and fails closed with 503 if Redis is unavailable; process-local counters are the local/CI fallback. REQUIRE_SHARED_RATE_LIMIT=true prevents production startup without Redis. The server validates host-provided PORT and TRUST_PROXY_HOPS. Production Gemini URL-context requires exact REFERENCE_URL_ALLOWED_HOSTS entries, rejects IP literals/custom ports and still requires all DNS answers to be globally routable.
- Redis-backed limits coordinate configured app instances, but production must set both Upstash credentials and REQUIRE_SHARED_RATE_LIMIT=true; use an edge/WAF as an additional abuse-control layer. Docker image construction and container health are added to CI, and the Render Blueprint is staging-only pending owner review. The Gemini URL-context provider still performs its own fetch; exact hostname allowlisting reduces exposure but does not pin provider-side DNS or make arbitrary URL fetching safe. Keep the production allowlist short and trusted, or disable URL-context until a controlled fetch proxy with DNS pinning is available.
- A repository scan and deterministic mocked integration tests do not prove live Gemini calls. A cost-limited live smoke test still requires the owner to configure a valid server-only GEMINI_API_KEY and approve usage.
- Firebase web config is read from VITE_FIREBASE_* variables. These values are browser-visible identifiers, not secrets. The historical key remains in reachable Git history. Automated Firestore Emulator tests cover default-deny, verified owner access, private/public reads, score ownership and every Godot module path. The owner must still create/restrict a replacement key by exact production HTTP referrers and allowed APIs, configure production build values and Firebase authorized domains, validate real sign-in and Storage rules, then disable the old key after the new deployment is verified.
- PR #12 merged the multi-stage Bun Docker image, Docker context exclusions, Render free-tier Singapore staging Blueprint and deployment runbook. The Blueprint is registered with auto-sync disabled, but Render planning is blocked until workspace payment information is added; no web service or database has been provisioned. GitHub Pages continues to publish only apps/qengine-prompt-studio/. Do not switch Pages to dist/ because that would remove the Express API endpoints. A two-instance mocked Redis integration test is in CI; live Upstash credentials and a real multi-instance host still require owner provisioning.
- Physical Android/iOS browser checks, real GPU/device performance, install/update behavior on physical devices, production auth and live Gemini generation remain manual or credential-dependent release checks.

### P6 — intentionally deferred cleanup

- Keep apps/qengine-prompt-studio/ and its Pages deployment workflow until the consolidated full-stack app has a supported host, verified production configuration, browser smoke tests and a rollback path.
- Keep Compressedfile.zip, SOURCE_ARCHIVES.md, engine/godot/, license notices, tests and any source files still referenced by the root application. No deletion is approved merely because a file is large or outside the app's initial import graph.
- PR #8 was closed unmerged because it was based on the pre-consolidation main and removed PromptStudioView, ArcadeView and GodotExplorerView even though src/App.tsx imports them using React.lazy. No component deletions were applied. Re-audit file reachability only after later architecture changes.
- Native Android/desktop builds, APK/AAB and native engine compilation remain out of scope.

## Current blockers / explicit non-claims

- The current root React/Express app is not yet publicly deployed. A green CI workflow is not a production deployment.
- No production Firebase key restriction/rotation or live authentication/Firestore verification is claimed until completed by the project owner in Google Cloud/Firebase.
- No live Gemini smoke test is claimed; standard E2E uses a deterministic mocked stream.
- No claim is made that the deterministic CSS-based browser fixture proves real-world generated WebGL gameplay. The Godot fixture is separately checked with Godot 4.8 headless runtime.
- P6 cleanup and legacy retirement are not complete; they are deliberately gated on production hosting and parity evidence.


## Historical implementation checkpoint — early PR #7 work-in-progress (superseded by current acceptance state)

- P1 initial implementation is present: root manifest/icons/offline fallback/service worker are in `public/`; registration is in `src/main.tsx`; root HTML no longer clears Cache Storage or unregisters workers. Production build and static PWA checks passed on PR #7 head `8e6d02923a8aaf5fbbc746df90e5cd9d7a8d2e0a` (Actions run `49027659756`). Browser offline acceptance is pending.
- P2 integration slice is present: Generator, Prompt Studio, Arcade and Godot Explorer are reachable from the root React navigation and secondary views are lazy-loaded. UI E2E remains pending.
- P3 implementation slice is present: Cloud saves preserve Godot project fields and 16 module paths; server module retrieval is allowlisted and bounded; Godot ZIP export now copies complete source contents for 16 matched files and validates the 3D project contract. ZIP round-trip E2E and actual Godot import/runtime remain pending.
- P4 deterministic test is added at 360x740 for mocked 3D generation, touch/keyboard score 0 → 135, ZIP inspection and offline reload. Actions run `49027659760` was in progress when this checkpoint was written.
- P5/P6 remain blocked by the need to inspect API security (rate limits/auth, URL/DNS SSRF), choose Express-capable hosting, verify deployment, and prove legacy references are no longer required. No deployment switch or legacy cleanup has occurred.


## Historical acceptance checkpoint — intermediate PR #7 head 2608ca88 (superseded by current acceptance state)

### Completed and verified in CI
- P1 root PWA integration: production manifest, offline fallback, service worker registration and install icons are consolidated under public/ and src/. Offline reload passed.
- P2 root React integration: Generator, Prompt Studio, Arcade and Godot Explorer are reachable through root navigation; secondary views and Firebase/Cloud modules are lazy-loaded. Main bundle: approximately 279.8 KB raw / 87.8 KB gzip.
- P3 Godot 3D bundle: complete Web export preset, required 3D scene nodes, GL Compatibility renderer, MSAA 3D disabled, spatial shader, assets script and 16 actual allowlisted engine source files are included. Server endpoint rejects traversal and caps source response size.
- P4 deterministic E2E: 360x740 mobile Playwright passes keyboard/touch score 0 → 135, actual source endpoint and ZIP inspection, traversal rejection, no captured console/page errors, and offline reload.
- P4 engine validation: Godot 4.8 stable headless run passes for 10 frames.
- P4 performance gates: Lighthouse 91/100/100/100 (Performance/Accessibility/Best Practices/SEO); LCP 2856 ms, TBT 0 ms, CLS 0.004. Thresholds are enforced by CI.
- P4 Firebase client configuration: committed config file removed from working tree and VITE_FIREBASE_* environment setup documented. Historical key remains in Git history; owner-side restriction/replacement is mandatory. PR #6 overlaps on Firebase files; reconcile merge order before merging.

### CI evidence
- Validate QEngine Web: https://github.com/bowoheru37-crypto/QEngine/actions/runs/49029696171 — success.
- QEngine Web E2E: https://github.com/bowoheru37-crypto/QEngine/actions/runs/49029696407 — success.
- Legacy PWA suite: 38 passed; root React E2E: 3 passed; Godot 4.8 headless: passed.

### Historical remaining-gates checklist (superseded by the current P5/P6 status above)
1. Harden public generation/refine/TTS endpoints with robust per-IP/account rate limits, quotas and abuse controls.
2. Harden URL context validation with DNS resolution and public-IP checks; reject loopback/private/link-local/reserved IPv4/IPv6 and protect against rebinding where the provider integration permits.
3. Reconcile PR #6 and PR #7 Firebase changes; project owner must restrict/replace the historical API key and verify Firestore/Storage rules and production referrers.
4. Choose and validate an Express-capable backend host; then configure production VITE_FIREBASE_* and GEMINI_API_KEY server secrets. Do not point GitHub Pages at the root React build alone.
5. Add an optional live Gemini smoke test using a repository secret, strict request quotas and a deterministic spend cap; current green E2E intentionally mocks generation.
6. Finish feature parity review between the old static PWA and root React app. Only then retire the legacy apps/qengine-prompt-studio/ and update deployment. Keep source files until dependency/reference proof confirms removal is safe.
7. Continue deferring Android/desktop builds; current acceptance covers web/PWA and Godot 4 Web project packaging only.


## Historical security checkpoint — pre-final PR #7 head 05c6d519 (superseded by current acceptance state)

- Implemented baseline API limits: generate 8/10m, refine 12/10m, TTS 12/10m, module retrieval 30/10m and source snippets 30/10m per client IP; HTTP 429 includes Retry-After and RateLimit headers. Production CI smoke-tests PORT injection with PORT=4175.
- Implemented URL defense-in-depth: reject non-HTTP(S), credential-bearing URLs, local/internal hostnames, private/reserved IPv4 and non-global IPv6; DNS lookup must return only public addresses. TRUST_PROXY_HOPS defaults to 0 and must be configured only for known proxy hops.
- Verified by E2E: private IPv4/IPv6/metadata URLs are rejected and the 13th refinement request is rate-limited.
- Latest validation: Validate run 49030598900 passed; E2E run 49030598902 passed (38 legacy + 5 root tests), Godot 4.8 headless passed, Lighthouse 92/100/100/100 with LCP 2700 ms, TBT 0 ms, CLS 0.003.

### Security limitations still blocking production
1. In-memory rate limiting is per process only. Multi-instance deployment needs a shared limiter (for example Redis) or edge/WAF enforcement.
2. Gemini URL-context fetch resolves the host independently after this server's DNS check. To fully close DNS-rebinding/TOCTOU risk, use a strict domain allowlist or controlled fetch proxy with DNS pinning; do not treat the current check as a complete SSRF boundary.
3. The historical Firebase browser key remains in Git history. Owner must restrict/replace it, verify HTTP referrers/API scopes, and reconcile PR #6's overlapping Firebase changes before merging.
4. Live Gemini generation is still not exercised in CI; current fixture is deterministic and does not consume API quota.
5. Express backend hosting and production secret configuration must be validated before changing the GitHub Pages deployment.
