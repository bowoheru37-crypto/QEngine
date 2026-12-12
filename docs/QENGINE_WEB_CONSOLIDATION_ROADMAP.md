# QEngine Web Consolidation Roadmap

**Status:** In progress — planning recorded; implementation and acceptance tests are pending.
**Active branch:** `feat/src-pwa-offline-godot3d-quality`
**Primary application:** root Vite/React application, with `src/` as the only maintained web application source.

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

## Current blockers / explicit non-claims

- Existing Pages workflow publishes the legacy static PWA; root Express APIs are not hosted there.
- Existing Playwright suite targets the legacy PWA, not the React application.
- Root production build, integrated PWA/offline tests, complete Godot ZIP validation and requested gameplay E2E have not yet been run successfully in this consolidation work.
- PR #6 Firebase hardening is still open. Historical key exposure requires owner-side restriction/replacement; merging code alone cannot revoke it.


## Implementation checkpoint — 2026-12-13

- P1 initial implementation is present: root manifest/icons/offline fallback/service worker are in `public/`; registration is in `src/main.tsx`; root HTML no longer clears Cache Storage or unregisters workers. Production build and static PWA checks passed on PR #7 head `8e6d02923a8aaf5fbbc746df90e5cd9d7a8d2e0a` (Actions run `49027659756`). Browser offline acceptance is pending.
- P2 integration slice is present: Generator, Prompt Studio, Arcade and Godot Explorer are reachable from the root React navigation and secondary views are lazy-loaded. UI E2E remains pending.
- P3 implementation slice is present: Cloud saves preserve Godot project fields and 16 module paths; server module retrieval is allowlisted and bounded; Godot ZIP export now copies complete source contents for 16 matched files and validates the 3D project contract. ZIP round-trip E2E and actual Godot import/runtime remain pending.
- P4 deterministic test is added at 360x740 for mocked 3D generation, touch/keyboard score 0 → 135, ZIP inspection and offline reload. Actions run `49027659760` was in progress when this checkpoint was written.
- P5/P6 remain blocked by the need to inspect API security (rate limits/auth, URL/DNS SSRF), choose Express-capable hosting, verify deployment, and prove legacy references are no longer required. No deployment switch or legacy cleanup has occurred.


## Acceptance checkpoint — 2026-12-13 (PR #7 head 2608ca88)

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

### Remaining roadmap gates (do not deploy until complete)
1. Harden public generation/refine/TTS endpoints with robust per-IP/account rate limits, quotas and abuse controls.
2. Harden URL context validation with DNS resolution and public-IP checks; reject loopback/private/link-local/reserved IPv4/IPv6 and protect against rebinding where the provider integration permits.
3. Reconcile PR #6 and PR #7 Firebase changes; project owner must restrict/replace the historical API key and verify Firestore/Storage rules and production referrers.
4. Choose and validate an Express-capable backend host; then configure production VITE_FIREBASE_* and GEMINI_API_KEY server secrets. Do not point GitHub Pages at the root React build alone.
5. Add an optional live Gemini smoke test using a repository secret, strict request quotas and a deterministic spend cap; current green E2E intentionally mocks generation.
6. Finish feature parity review between the old static PWA and root React app. Only then retire the legacy apps/qengine-prompt-studio/ and update deployment. Keep source files until dependency/reference proof confirms removal is safe.
7. Continue deferring Android/desktop builds; current acceptance covers web/PWA and Godot 4 Web project packaging only.


## Security checkpoint — 2026-12-13 (head 05c6d519)

- Implemented baseline API limits: generate 8/10m, refine 12/10m, TTS 12/10m, module retrieval 30/10m per client IP; HTTP 429 includes Retry-After and RateLimit headers.
- Implemented URL defense-in-depth: reject non-HTTP(S), credential-bearing URLs, local/internal hostnames, private/reserved IPv4 and non-global IPv6; DNS lookup must return only public addresses. TRUST_PROXY_HOPS defaults to 0 and must be configured only for known proxy hops.
- Verified by E2E: private IPv4/IPv6/metadata URLs are rejected and the 13th refinement request is rate-limited.
- Latest validation: Validate run 49030598900 passed; E2E run 49030598902 passed (38 legacy + 5 root tests), Godot 4.8 headless passed, Lighthouse 92/100/100/100 with LCP 2700 ms, TBT 0 ms, CLS 0.003.

### Security limitations still blocking production
1. In-memory rate limiting is per process only. Multi-instance deployment needs a shared limiter (for example Redis) or edge/WAF enforcement.
2. Gemini URL-context fetch resolves the host independently after this server's DNS check. To fully close DNS-rebinding/TOCTOU risk, use a strict domain allowlist or controlled fetch proxy with DNS pinning; do not treat the current check as a complete SSRF boundary.
3. The historical Firebase browser key remains in Git history. Owner must restrict/replace it, verify HTTP referrers/API scopes, and reconcile PR #6's overlapping Firebase changes before merging.
4. Live Gemini generation is still not exercised in CI; current fixture is deterministic and does not consume API quota.
5. Express backend hosting and production secret configuration must be validated before changing the GitHub Pages deployment.
