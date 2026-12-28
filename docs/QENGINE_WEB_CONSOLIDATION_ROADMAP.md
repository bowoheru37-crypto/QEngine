# QEngine Web Consolidation Roadmap

**Status:** Web-only delivery is the sole active scope. Incremental merges are permitted per independently accepted work unit; W0–W7 remain the overall production-readiness gates. Historical implementation/CI milestones are retained as evidence, not as proof of current production readiness.
**Active Web delivery path (2026-12-28):** single combined Draft PR #122 on `integration/qengine-pr119-pr120-reconcile`. Standalone PRs #119/#120 are closed as superseded; branches and commit history are retained. Do not merge parent branches separately. Keep `main` unchanged until combined exact-head CI and manual release gates pass. Do not revive the historical `integration/asset-workspace-mainline` path without a new explicit reconciliation.
**Primary application:** root Vite/React application, with `src/` as the maintained web application source; `apps/qengine-prompt-studio/` remains a legacy static PWA pending explicit parity and retirement gates.

## Product and architecture decisions

1. `src/` is the source of truth for the active QEngine web application. Shared static assets, PWA manifest, icons, offline fallback and service worker belong under root `public/` and are wired into the React app.
2. The static application in `apps/qengine-prompt-studio/` is a legacy implementation to be migrated from, not a second long-term product. Keep it intact until feature parity and release gates pass; do not delete it prematurely.
3. The root app is full-stack (Vite/React + Express APIs, Firebase and Gemini integrations). GitHub Pages cannot host its Express API. Do not switch Pages to the React bundle until API hosting, CORS, secrets, auth, rate limiting, SSRF protections, health checks and rollback are addressed.
4. Preserve the Godot source archive and extracted engine source while they remain required inputs. A module reference, excerpt or index record is not equivalent to bundling a complete source module.
5. Scope is browser/web/PWA only until production sign-off. Native Godot editor/engine compilation, Android, desktop, APK/AAB, ARM64 assembly and native runner work remain deferred; do not develop them in parallel.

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


## Web-first execution policy — authoritative scope update (2026-12-14)

**Current priority: finish and release the complete QEngine web project. No parallel native/engine work.** This policy supersedes any older roadmap wording that could be read as permission to develop non-web work concurrently.

### Scope lock

Until the web production Definition of Done below is met and explicitly accepted:

- In scope: root web application, browser game runtime, Prompt Studio, editor/workspace, asset workflows, APIs, persistence, AI/provider orchestration, PWA, security, accessibility, responsive UX, observability, CI, hosting, deployment, documentation and production operations.
- The maintained product source of truth remains root `src/`, `server.ts`, `server/`, `public/`, and the root build/test/deploy configuration. `apps/qengine-prompt-studio/` is a legacy fallback to preserve until the migration/retirement gate is satisfied; do not create a competing product implementation there.
- Godot Web functionality is in scope only where it is part of the existing browser product: browser-compatible project generation/export, validation, preview/integration and web runtime behavior. It does not authorize native engine compilation.
- Deferred: native Android/iOS/desktop applications, native Godot engine builds, APK/AAB, ARM64 native assembly/code generation, native binary toolchains, device-specific native optimization and unrelated engine expansion. Keep these as documented future roadmap items only. Do not start implementation, create parallel branches/PRs, or consume current web delivery capacity for them.
- Existing source trees, archives, licenses and already-implemented non-web foundations are preserved. Scope deferral is not authorization to delete, rewrite, rebase destructively or merge unrelated branches.

### Web production completion phases

Phases are sequential gates. Work within the current phase may be parallelized only when dependencies and ownership are explicit. A phase is not complete because documentation says so; it requires exact commit evidence and acceptance results.

| Phase | Delivery outcome | Required evidence / exit gate |
|---|---|---|
| W0 — Baseline and traceability | One current inventory of routes, screens, components, APIs, schemas, providers, feature flags, workflows, hosting and known issues. | Every feature maps to an owner path, acceptance test and status; duplicates and stale work identified; no undocumented destructive changes. |
| W1 — Product and UX completeness | Complete, coherent, responsive web experience across Generator, Prompt Studio, game preview/Arcade, editor/workspace, asset workflows, Godot Web and account/cloud flows that are actually supported. | Feature matrix; all primary flows reachable; loading/empty/error/offline/success states; no dead controls, placeholders misrepresented as functional, or broken navigation. |
| W2 — Functional and data integrity | Complete API/UI integration, generation/refinement lifecycle, cancellation/retry, validation, persistence, import/export, upload/download/preview and backward-compatible data contracts. | Deterministic unit/integration/E2E coverage; round-trip tests; bounded inputs; idempotency and recovery where required; no silent data loss. |
| W3 — Security and privacy | Harden auth/authorization, provider boundaries, secret handling, rate limits, SSRF, uploads, archives, iframe messaging, CORS/CSRF as applicable, logging and data retention. | Threat model and security checklist; adversarial tests; secret scan; dependency review; no unresolved critical/high findings or explicitly accepted risk with owner and mitigation. |
| W4 — Performance and accessibility | Fast startup and interaction, measured bundle/runtime budgets, efficient assets and rendering, responsive layout, keyboard/touch/screen-reader support. | Repeated Lighthouse runs plus Playwright; WCAG 2.2 AA-oriented checks; Core Web Vitals lab/field distinction; 320px reflow, zoom, keyboard, touch and representative browser verification. |
| W5 — Reliability and release engineering | Stable build, CI, migrations, logs/metrics/alerts, backups, health checks, environment validation, rollback and support/runbooks. | Exact-head CI green; production-like container/API smoke; failure/restart/backup/restore/rollback exercises; no undocumented manual release steps. |
| W6 — Production deployment and live acceptance | Host the full-stack web app and API with production secrets, domains, HTTPS, CORS, auth/provider configuration and controlled quotas. | Owner-controlled credentials/config verified; live smoke tests; real browser checks; no API dependency accidentally served as static-only Pages; deployment and rollback verified. |
| W7 — Consolidation and retirement | Remove only proven-obsolete legacy paths and close the web backlog without deleting required assets or history. | Reference/build/test/deployment proof; zero stale routes/paths; docs and repo inventory updated; final issue checklist and sign-off. |

### Web Definition of Done — production-ready

The web project is complete only when all applicable items below are evidenced on the exact release candidate:

1. **Product completeness:** every agreed web feature has a clear status (complete, intentionally unsupported, or explicitly deferred), working entry point, acceptance criteria and no misleading placeholder behavior.
2. **End-to-end workflows:** new project/game creation, prompt refinement, preview/play, edit/refine, asset upload/import/preview/export/download, save/restore, authentication/cloud features where enabled, and failure recovery all pass real integration tests.
3. **Data correctness:** schemas and migrations are versioned/backward-compatible; validation and size limits are enforced; import/export round trips preserve supported content; no silent truncation or accidental overwrite.
4. **Security:** production secrets remain server-side; authorization and abuse controls are enforced; untrusted HTML/URLs/files/archives/bytecode are constrained; security scans and adversarial tests pass; owner-managed keys are rotated/restricted where required.
5. **Quality:** production build, typecheck, lint, unit, integration, API, browser E2E, offline/PWA, Firebase rules (if enabled), container and secret-scan workflows pass on the exact SHA. Failures are fixed, not hidden by weakening tests.
6. **UX/accessibility:** responsive at 320 CSS px and larger, 200% zoom/reflow, keyboard and touch usable, visible focus, semantic labels, meaningful status/error messaging, reduced-motion support and accessible contrast.
7. **Performance:** repeated Lighthouse results meet the repository's enforced thresholds; bundle and startup regressions are guarded; Core Web Vitals are measured accurately and physical/field evidence is not inferred from emulation.
8. **Production operations:** real host supports the Express API; environment variables and provider quotas are verified; HTTPS, CORS, auth domains, rate limiting, health/readiness, logs/alerts, backup/restore and rollback are tested.
9. **Live acceptance:** deployed production URL and critical journeys are checked in a real browser; live provider smoke tests are cost-limited and explicitly authorized; unresolved owner actions are closed.
10. **Release hygiene:** README, roadmap, development log, runbooks, issue checklists, environment template and architecture diagrams match deployed reality; no stale duplicate product path remains without a documented retention reason.

### Anti-duplication and work-clearance protocol

Use this protocol before every task and before marking any issue complete:

1. **Resolve the request into a single work item.** Find the existing issue/PR/roadmap phase. Reuse it; create a new issue only if no existing record covers the outcome.
2. **Read the handoff sources first.** Read this roadmap's current acceptance state, `docs/DEVELOPMENT_LOG.md`, `docs/INTEGRATION_GOVERNANCE.md`, relevant issue checklist, latest PR diff and exact branch/commit status.
3. **Inspect before implementing.** Search the repository for existing components, APIs, helpers, schemas, tests and prior attempts. Never infer absence from one folder or an old PR. Record the existing implementation and its gaps.
4. **Write acceptance criteria before code.** Split the requested outcome into observable behaviors, edge cases, security/performance constraints and exact tests. Each criterion gets a stable checklist item in the issue/PR.
5. **Maintain one canonical implementation.** Extend shared modules/contracts; do not create parallel versions in legacy and active app paths. Add adapters only for a documented compatibility boundary.
6. **Track evidence per criterion.** Use statuses `NOT STARTED`, `IN PROGRESS`, `BLOCKED`, `IMPLEMENTED`, `TESTED`, `ACCEPTED`. Only `ACCEPTED` counts as done; it requires a code/test or explicit owner/configuration evidence. Link test names, workflow run and exact SHA.
7. **Run targeted tests, then regression gates.** Do not repeatedly rerun unrelated broad checks during development. Run relevant tests for each change, then the full mandatory matrix once the coherent batch is ready. Any code change invalidates exact-head CI evidence.
8. **Close the loop.** Update issue checklist, PR summary, roadmap status and development log in the same delivery batch. Record failures and superseded attempts; never erase them or mark an issue closed while mandatory items remain.
9. **Prevent duplicate pickup.** At session start, read the latest log and issue status. At session end, leave one explicit next action, current SHA, blockers and remaining checklist. Do not restart a completed audit unless new commits, changed requirements or failed evidence justify it.
10. **Promote once.** Use permanent category ownership and the governed integration/release process; avoid parallel PRs editing the same paths. Never merge stale/diverged branches wholesale.

### Status vocabulary and release dashboard rules

- `IMPLEMENTED`: code exists; not yet proven.
- `TESTED`: specified automated/manual tests passed on a recorded SHA; not necessarily production accepted.
- `ACCEPTED`: all issue acceptance criteria and required evidence passed; may be counted toward release completion.
- `BLOCKED`: owner credential, hosting, provider, external permission or dependency prevents completion; state owner and resolution explicitly.
- `DEFERRED`: intentionally outside current web scope; must not be reported as a web release blocker unless it is required by an agreed web feature.
- A green CI badge, draft PR, merged code, static mock, or generated documentation alone never equals production readiness.

### Later roadmap — only after web production sign-off

After W0–W7 are accepted and the web release is stable, create a new scope decision and re-baseline these follow-on workstreams against the mature web architecture. No dates or implementation commitments are implied now:

1. Native Android/iOS/desktop shells that reuse the stable web API, identity, project schema, asset contracts and design system.
2. Godot native runtime/build integration with pinned stable engine release, reproducible builds, licensing/provenance and platform acceptance matrix.
3. Mungil language expansion: typed IR, compiler contracts, portable bytecode versioning, debugger/tooling and deterministic conformance suite.
4. WASM/native execution boundary, sandboxing, capability model and explicit trust policy.
5. ARM64/native assembler and binary toolchain only where profiling proves a need and a reviewed ABI/security design exists.
6. Device-specific optimization and release certification, based on real device telemetry and reproducible benchmarks.

The mature web project is the reference architecture: reuse its auth, APIs, project/data schemas, asset pipeline, provider abstraction, observability, security controls, test fixtures, design system and release governance. Do not recreate these systems independently in later clients.

### Current web-first checkpoint — 2026-12-14

- Scope decision confirmed by project owner: finish the web project through production readiness before any other platform/engine work.
- Current source-of-truth paths: root `src/`, `server.ts`, `server/`, `public/`, root package/lock/build/test/workflow files. Legacy static app is retained as fallback only.
- Existing automated evidence and previous milestones remain recorded in the earlier sections; they are not automatically current-head evidence. Re-check exact current SHA and latest CI before release decisions.
- Known production work remains tracked in the current P5/production blockers section and relevant issues: hosting/provisioning and production environment, owner-controlled Firebase key/config/auth checks, authorized live provider smoke tests, production shared rate limiting/SSRF controls, real browser/device acceptance, complete feature/asset round trips, and any other open web acceptance criteria discovered by W0.
- Non-web workstreams are deferred and must not be started until the web Definition of Done is accepted.


### Current repository evidence checkpoint — 2026-12-14 (supersedes older branch snapshot)

- Current main SHA: `4631ca71bffdbfcd383db572dc72e0e634355f82`.
- PR #43 documentation roadmap/checklist merge is post-merge validated: Validate QEngine Web run `49161109001` and Secret scanning run `49161109003` both completed successfully. Root production build/PWA and Prompt Studio static checks succeeded. This is not a W0–W7 production sign-off.
- PR #37 remains draft/open, head `0f0294262f9e53d4ac19a4d4c8491afcf1018851`, 86 commits ahead / 5 behind current main, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and GitHub reports `mergeable=false`.
- Do not merge PR #37 wholesale. Its older App and StudioDrawer are based on a prior product state; transplant asset-specific modules into a fresh branch from current main and wire them into current components with narrow edits. Preserve mainline auth, tabs, generator attachments, Asset Studio and Google AI Studio fixes.
- Issue #36 remains open. Asset ingestion/workspace/ZIP/world-document capabilities are partial; GLB/glTF/FBX rendering, dependency resolution, robust ZIP cancellation/rollback, adversarial SVG/archive tests, broad Playwright coverage and exact-head CI remain outstanding.
- Next W0/W2 batch: create file-level integration decision matrix, reconcile only safe asset files, and establish exact-head focused + full CI evidence. Do not mark any criterion ACCEPTED without test/evidence.

### Post-audit documentation release — 2026-12-14

- PR #44 (current web-first audit, integration status and issue #36 acceptance gaps) was squash-merged to `main`: `66c77674dd2a6bd46e0671e46705d3484f97015a`.
- Current main baseline is now `66c77674dd2a6bd46e0671e46705d3484f97015a`; this is a documentation-only merge after the previously recorded PR #43 baseline.
- No push-triggered workflows were returned for this documentation-only merge; no application test or deployment is claimed from this commit.
- PR #37 remains open/draft at `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; compare now reports 86 ahead / 6 behind, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and `mergeable=false`. Keep it out of main until a fresh-main selective integration and exact-head acceptance are complete.


## Current execution authority — 2026-12-14

The canonical live work register is `docs/WEB_EXECUTION_LEDGER.md`. Earlier checkpoint appendices are historical; do not use their old branch names, main SHAs, or PR #37 open-state as current instructions.

Current state: main `70129c3572738895812a901c0da77ff7310c8c0d`; one active branch `integration/asset-workspace-mainline`; one active PR #46 at exact tested SHA `7f4907b85e834f0af637c0e3783b7f43fe2579e5`. All five exact-head checks passed. PR #37 is closed without merge. The world-document contract foundation is accepted as a bounded slice; W1–W7 and issue #36 remain in progress/not accepted as detailed in the ledger.


### Live execution reconciliation — 2026-12-14

Use `docs/WEB_EXECUTION_LEDGER.md` as the sole detailed work-clearance register; older branch and PR snapshots in this roadmap are historical.

- Active web branch/PR: `integration/asset-workspace-mainline` / PR #46.
- Main baseline: `70129c3572738895812a901c0da77ff7310c8c0d`.
- Audited head: `13d7610bc838d8f4b875764f5deb688e3135e67e`; 18 commits ahead, 0 behind; four exact-head CI workflows passed.
- World-document aggregate map allocation guard is accepted for its bounded validator criterion only.
- Issue #36 remains open. Do not import the retired asset branch wholesale: ZIP CRC/private metadata use, regex-only SVG sanitization, missing store/bundle tests, ZIP cancellation gap and absent real model renderer are unresolved.
- Next sequence: canonical storage invariants and tests; bounded archive importer/exporter with rollback and cancellation; parser-grade SVG sanitizer; lazy real media/model preview; full desktop/mobile user journeys; production operations and W0–W7 sign-off.
- This documentation update invalidates the preceding exact-head CI evidence for release purposes; rerun required workflows on the new branch head.


### Latest verified Web code batch — 2026-12-14

See `docs/WEB_EXECUTION_LEDGER.md` section 16 for exact changed paths, SHA and evidence. Current verified application/test head: `f179d365ba9855e237e0bf946067b0a2b6c655b1`.

- Scene/level asset reference validation uses precomputed Sets and includes high-cardinality regression coverage.
- Existing attachment parsing now rejects extension/signature mismatches for its supported formats; this is not full decoding or SVG sanitization.
- All four exact-head workflows passed: Validate `49177888265`, Web E2E `49177888302`, Agent API Container `49177888263`, Secret scanning `49177888294`.
- Issue #36 remains open. Next dependency-ordered batch: project-scoped IndexedDB storage with transaction-safe quotas, compound keys, consistency, cross-tab concurrency and recovery tests. Do not wire the UI until the storage contract has reliable tests.
- This checkpoint proves only the recorded slices, not Web production readiness. Documentation changes after this head require fresh exact-head verification.


### Latest application/test checkpoint — standard FBX header correction — 2026-12-14

The full change and exact evidence are in `docs/WEB_EXECUTION_LEDGER.md` section 17.

- Code/test SHA: `48cb0125f952744dc7fff0b6903c35c39c87b2ec`.
- The game-asset parser and upload signature guard now recognize the canonical 21-byte binary FBX magic and validate the following marker/version header.
- Regression tests verify standard binary FBX acceptance and invalid marker rejection; the interim fixture-order compile failure was repaired before the green final SHA.
- All four exact-head workflows passed: Validate `49178592581`, Web E2E `49178592527`, API Container `49178592629`, Secret scanning `49178592586`.
- This does not add full FBX parsing, geometry rendering, conversion or a general project asset library.
- Issue #36 remains open. Next dependency-ordered work remains IndexedDB project storage with real transaction/quota/concurrency tests, followed by secure ZIP and parser-grade SVG, then lazy media/model preview and complete asset journeys.
- This documentation sync creates a new tip requiring fresh exact-head CI.


### Latest verified Web storage batch — 2026-12-14

See `docs/WEB_EXECUTION_LEDGER.md` section 18 for exact paths, tests, failures corrected and evidence. Application/test SHA: `693bb0d30d7dfcd4fd16cb3b47f12fa040cc85e5`.

- Project-scoped IndexedDB store uses compound project/asset key, atomic metadata and Blob persistence, canonical manifest validation, actual SHA-256 verification, transaction-bound project count/byte ceilings, quota error mapping and AbortSignal cancellation.
- Browser tests cover namespace separation, integrity/limits, delete/clear, 201 concurrent writes across two tabs versus a 200-asset cap, and abort behavior including the listener-registration race.
- Legacy PWA runner was isolated from the dedicated asset-store harness after the first combined run exposed overlap. Final exact-head CI passed.
- All four workflows passed: Validate `49180189187`, Web E2E `49180189104`, API Container `49180189107`, Secret Scanning `49180189112`.
- Three Lighthouse lab audits passed thresholds with median Performance 99, Accessibility/Best Practices/SEO 100; LCP 1,678 ms, CLS 0.0032, TBT 0 ms and unused JavaScript reduction 79.45%.
- Status: storage foundation TESTED only. The actual storage quota-exhaustion recovery, UI wiring, secure archive handling, parser-grade SVG sanitization, real media/model preview/dependency resolution and complete asset journeys remain open.
- Next: integrate store into a project-aware Asset Workspace while preserving generator attachments; prove quota exhaustion/recovery and full upload/preview/download/delete journeys before secure ZIP and format previews.
- This documentation sync creates a new tip and requires fresh exact-head CI.


## Current execution checkpoint — 2026-12-14

The current exact-head source of truth is [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46), branch `integration/asset-workspace-mainline`, SHA `4279ef8bcbe2bb9123ab485e4f39ae7ea988ba10` (55 commits ahead / 0 behind main; 22 changed paths). PR #46 is open, non-draft and unmerged. All four mandatory exact-head workflows passed: Validate `49181192132`, Web E2E `49181192123`, Agent API Container `49181192120`, Secret Scanning `49181192125`. The latest CI checks the same SHA, not an earlier application-only checkpoint.

### Current status

- W0 — single-branch governance: ACCEPTED; route/API/data inventory and complete criterion traceability still have open items.
- W2-A — canonical scene/map/level structural contracts: foundation TESTED.
- W2-B — typed asset manifest and project-scoped IndexedDB persistence: foundation TESTED; project-aware Asset Workspace integration and all asset journeys remain incomplete.
- W1, W3, W4, W5 and W6: IN PROGRESS. W7: NOT STARTED.
- Issue #36 remains OPEN. No production deployment or release readiness is claimed.

### Next dependency-ordered work

1. Specify stable project identity/ownership and wire the existing IndexedDB store into an Asset Workspace without changing Generator attachments or saved-game persistence.
2. Deliver file intake, listing, preview for explicitly supported types, download/delete, cancellation and quota/error recovery with responsive desktop/mobile E2E.
3. Prove QuotaExceeded recovery and object URL lifecycle; implement secure ZIP import/export with CRC, bounded decompression, safe paths, external-reference policy, cancellation and rollback.
4. Add parser-grade SVG sanitization and real lazy media/model decoders/dependency resolution only with maintained pinned dependencies and real fixtures. Do not present metadata summaries as model previews.
5. Re-run bundle/Lighthouse gates, accessibility and reliability tests, then verify owner-approved production hosting, provider configuration, live smoke, monitoring, backup/restore and rollback.

Any later commit invalidates the exact-head evidence above and requires a fresh full CI run. Do not merge until W0–W7 acceptance and owner release authorization.

 
## Current roadmap execution checkpoint — 2026-12-14

The latest verified implementation checkpoint is [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46), branch `integration/asset-workspace-mainline`, code SHA `c01501a2f6265fc9783dcc233b8059b7f050eb9d` (76 commits ahead / 0 behind main, 33 changed paths). PR #46 is open, non-draft, unmerged and mergeable. All five exact-head workflows passed: Validate `49194169678`, Web E2E `49194169693`, API Container `49194169719`, Firebase Rules `49194169707`, Secret Scanning `49194169701`.

### Delivered and verified

- Stable project identity across generated/starter games, local drafts and Cloud saves; legacy Cloud identity mapping and one-time Firestore migration lock.
- Project Asset Studio wired to the project-scoped IndexedDB store.
- Dedicated no-Base64 project importer for PNG/WebP/MP3/OGG/WAV, capped at 10 MB/file; safe-name, format allowlist, signature, image-dimension and SHA-256 checks before Blob persistence.
- Unit contracts and Chromium E2E for an active project image: upload, actual preview render, download, delete.
- IndexedDB integrity/isolation/cancellation tests, PWA, root responsive/offline application, Godot headless export, production build/Docker/API/Firestore/secret scanning and Lighthouse/Vitals all passed on the exact code SHA.

### Remaining dependency order

1. Test real constrained quota exhaustion/recovery, quota messaging and object-URL cleanup on delete, unmount and project switching.
2. Expand malformed and truncated PNG/WebP/audio fixtures, multi-file duplicate/cancel, failed mid-batch atomicity and mobile asset interaction.
3. Build ZIP only after public-API CRC, decompression/entry/ratio limits, path validation, external-link policy, cancel and rollback are designed/tested. Never trust archive metadata as the sole security boundary.
4. Build SVG support only after parser-grade sanitization and active/external-resource adversarial coverage.
5. Add real lazy model/media decoders and glTF dependency packaging only with pinned dependencies and genuine fixtures; do not call metadata inspection a preview.
6. Complete production provider/hosting configuration, approved live smoke, observability, backup/restore, rollback and release checklist.

W0/W2 foundation slices and the PNG Asset Studio user journey are tested; overall web production acceptance and issue #36 remain IN PROGRESS. ZIP/SVG/model-preview gates remain closed. No merge/deployment or production-readiness claim is made. Any later commit, including this documentation update, requires a fresh five-workflow exact-head CI run. 

 
## 23. Storage failure recovery + object URL lifecycle checkpoint — 2026-12-14

**Code SHA tested:** `6efba9b1695c64601ba76a786496265a4b1fd628`  
**Delivery path:** `integration/asset-workspace-mainline` → PR #46 → `main` (PR open, unmerged, 79 ahead / 0 behind, 33 changed paths).

### New acceptance evidence

- Download object URLs are now tracked with revocation timers and released immediately when the Asset Studio component unmounts or the project changes; the 30-second timer remains a fallback if the user keeps the panel open.
- Browser E2E records created/revoked object URLs and verifies that removing the selected image releases its preview URL, and leaving Asset Studio releases its still-pending download URL.
- Added a true controlled Chromium quota-exhaustion test using DevTools Protocol `Storage.overrideQuotaForOrigin` with a 1-byte origin quota. The test confirms quota override is active, attempts a 64 KiB IndexedDB Blob write, expects `ASSET_STORAGE_QUOTA_EXCEEDED`, and verifies no asset metadata rows remain after the aborted transaction.
- This is a browser-origin quota override test (not a claim that every OS/browser disk-full condition has been simulated); it exercises the actual IndexedDB quota path, transaction abort and application error mapping.

### Exact-head CI

All five workflows passed on the exact code SHA `6efba9b1695c64601ba76a786496265a4b1fd628`:
- Validate QEngine Web — run `49195666704`: PASS.
- QEngine Web E2E — run `49195666830`: PASS (21 workflow steps; project IndexedDB suite, origin quota exhaustion/atomic rollback test, preview/download URL revocation test, PWA, root responsive/game/offline, Godot headless and three Lighthouse/Web Vitals audits).
- QEngine Agent API Container — run `49195666842`: PASS.
- Firebase Firestore Rules — run `49195666690`: PASS.
- Secret scanning — run `49195666786`: PASS.

### Remaining work

- Exercise recovery UX after quota failure (user-facing cleanup guidance and successful retry after deleting assets/clearing storage), plus repeated failures at different transaction stages and cross-tab contention.
- Broaden malformed/truncated WebP and audio decoder coverage, multi-file cancellation and rollback; the current real quota test uses a controlled Chromium quota override.
- ZIP import/export stays disabled until CRC, safe paths, bounded entries/decompression ratios, external-resource policy, cancellation and atomic rollback are adversarially tested.
- SVG stays disabled until parser-grade sanitization and active/external-resource adversarial fixtures pass.
- GLB/glTF/FBX preview stays disabled until real lazy decoder and project-relative dependency resolution is implemented and tested.
- Production hosting/provider configuration, approved live smoke, monitoring, backup/restore and rollback remain outstanding. Issue #36 remains OPEN; do not merge or claim full production readiness.
- Any subsequent commit invalidates the exact SHA evidence above and requires all five workflows to rerun on the new HEAD.


## Latest web delivery checkpoint — 2026-12-14

The single implementation path remains integration/asset-workspace-mainline → PR #46 → main. Tested application SHA: 6dbdd644f21a4c904e9eacd3d5490d89e53f67f8; main baseline: 70129c3572738895812a901c0da77ff7310c8c0d.

All five exact-head workflows passed: Validate 49200440831; Web E2E 49200440823; Agent API Container 49200440829; Firebase Rules 49200440862; Secret scanning 49200440827. Browser evidence: IndexedDB 7/7, PWA 38/38, root app 11/11, Godot 4.8 headless PASS. Three Lighthouse audits passed with median P100/A100/BP100/SEO100; LCP 1,674.8 ms, CLS 0.0041, TBT 0 ms. Unused JS is 30,739 bytes versus 143,445-byte baseline (78.57% reduction).

Project Asset Studio now has a tested project-scoped store and limited upload/list/image-audio-preview/download/delete journeys, plus controlled quota failure/retry and Object URL cleanup. Enabled formats are PNG, WebP, MP3, OGG and WAV (10 MB/file UI cap). The Generator attachment path remains separate.

Keep SVG, ZIP, video and model formats disabled. Secure archive transfer, CRC, bounded decompression/entry limits, safe paths/external references, cancellation, rollback, parser-grade SVG sanitization, and real model/media decoding remain open.

A read-only Render check found no QEngine service, project or Blueprint. No production deployment target was provisioned. Production hosting/configuration, Firebase restrictions/live auth, Upstash credentials, approved Gemini live smoke/cost limits, domain/HTTPS/CORS, monitoring, backup/restore and rollback remain external release work.

W0 governance is accepted only for one-branch control; W1 is in progress; W2-A is a foundation slice; W2-B/W3/W4/W5/W6 remain in progress or blocked; W7 has not started. Issue #36 remains OPEN. Do not merge merely because GitHub says mergeable/clean. Merge only after W0-W7 acceptance on the final exact SHA and owner release approval.

Next: complete route/API/data traceability, secure archive/SVG/decoder work, accessibility and low-resource mobile validation, then owner-approved production deployment and operations.


## Incremental promotion policy — 2026-12-14

Merge a bounded unit to `main` when its own acceptance criteria, security/performance checks and exact-head CI pass. Do not wait for unrelated W0–W7 work to finish. Keep the umbrella issue and broad work package open until every original criterion is met. To minimize GitHub overhead, batch minor tasks and retain one long-lived branch; keep one PR open at a time and open the next PR only after the previous one merges and a new meaningful slice is ready.


## Current authoritative delivery state — 2026-12-14

Main baseline: `e612241ce7a4d81436458b1f3da1a4fb59efd53a`. Reuse the one long-lived branch `integration/asset-workspace-mainline`; the only active Web PR is [#48](https://github.com/bowoheru37-crypto/QEngine/pull/48). PRs #46/#47 are merged as independently accepted units. PR #48 is an asset-library bundle, not a full project/game/scene graph export; it supports only PNG/WebP/MP3/OGG/WAV and deliberately rejects scene references, external dependencies and legacy entries. Exact-head validation remains pending for the final PR #48 SHA. W0–W7 remain overall production-readiness gates, not blockers for subsequent independently complete units. Issue #36 stays open.

## Authoritative status after PR #58 merge — 2026-12-14

This checkpoint supersedes earlier statements above naming PR #48 or `integration/asset-workspace-mainline` as the current active web promotion path.

### Mainline and accepted delivery

- Current main baseline at this checkpoint: `9d166a42b413d37334e992f4a87a834e826017f1`.
- PR #58 ([manual legacy project asset-reference repair](https://github.com/bowoheru37-crypto/QEngine/pull/58)) is squash-merged. Its final tested head was `35f6906745fade2c1bf28df6d2a89e8e4db7c5ea`.
- Exact-head PR checks: Validate `49270757383`, QEngine Web E2E `49270757357`, Secret Scanning `49270757421` — all PASS.
- Post-merge checks on main: Validate `49271398778`, QEngine Web E2E `49271398467`, Secret Scanning `49271398652` — all PASS. GitHub Pages build/deploy `49271395867` — PASS.
- Post-merge Lighthouse: three runs at 100 for Performance, Accessibility, Best Practices and SEO; median LCP 1,672.50 ms, CLS 0.004061, TBT 0 ms; unused JS reduction 78.44%.
- There is no open web PR at this checkpoint. Open PRs #29 and #38 are Mungil draft work and are not web acceptance items.

### Current delivered web capabilities

- Root React application and Express API build and typecheck; Docker production image and platform `PORT` smoke checks pass.
- Project-scoped IndexedDB asset persistence and the enabled import/preview/download/delete workflow for PNG, WebP, MP3, OGG and WAV.
- Secure bounded asset ZIP and project graph + enabled-binary ZIP round-trip, integrity/revision checks and compensating recovery across the separate stores.
- Schema-based Scene/Map/Level JSON document authoring and graph persistence/export/restore.
- Legacy string-array asset migration with explicit user mapping for unresolved references; existing world-document graphs no longer suppress the first game-manifest migration, and completed mappings remain authoritative in the persisted graph.
- Responsive/mobile, game/offline, PWA, IndexedDB and Godot 4 headless browser/regression gates are green for the accepted slices.

### Remaining critical-path work — issue #36 stays open

1. **Media capability:** actual animated GIF, MP4/WebM, SVG and GLB/glTF/FBX support is not accepted. Parser-grade SVG sanitization, real model/media decoders, dependency resolution/packaging and genuine fixture-based verification remain necessary. Do not describe metadata extraction as a preview.
2. **World editor/runtime:** the existing Scene/Map/Level editor is schema-based JSON authoring, not visual hierarchy manipulation, tile painting, visual level layout or runtime/game binding.
3. **Mobile/reliability:** expand cancellation and rollback/recovery UX, constrained-storage retries, real low-memory/thermal testing on physical devices, cross-tab behavior and full accessibility/assistive-technology coverage.
4. **Production operations:** the root React + Express application is not proven to be deployed to a production host. The Pages workflow serves only `apps/qengine-prompt-studio/`. `render.yaml` remains a free staging blueprint with auto-deploy off and secrets supplied externally. Hosting, approved provider/Firebase/Redis configuration, domain/HTTPS/CORS, live API smoke, monitoring/alerts, backup/restore and tested rollback are still release gates.
5. **Governance/release:** finish W0–W7 route/API/data traceability, operational evidence and explicit owner release sign-off. Preserve all current folders per QDAS-001; do not wholesale merge the stale/diverged integration branch into main.

**Disposition:** PR #58 is fully merged and post-merge CI is green. This is an accepted incremental web delivery, not closure of issue #36 or full production release. The next PR should target `main` and address one independently testable remaining web slice; retain issue #36 as the umbrella acceptance record.


## Authoritative mainline progress — 2026-12-15 (post-merge)

This section supersedes the earlier 2026-12-14 checkpoints above. The historical entries remain for auditability; current status is governed by the live GitHub PR/issue state and `docs/WEB_EXECUTION_LEDGER.md`.

### Accepted mainline deliveries

- PR #74 — merged to `main` as `d2bada8b173ae8b8df45299cc64d88a93e615764`: governed QEngine web integration, prompt presets, asset manifest/import/export hardening, binary toolchain validation, MCP bridge, Gemini client lifecycle, and documentation/market strategy consolidation.
- PR #73 — merged to `main` as `cf6935d95b97f6c2a44036b46f37cfefca0b3c39`: Mungil Web IDE browser source/bytecode round-trip regression coverage.
- PR #77 — merged to `main` as `5ae2468832694cbf8cdaf63868eb07d71dd4f3d7`: bounded typed f64/bool Mungil functions frontend, tests and docs; selected Universal Game DNA validation, serialization and deep-freeze hardening; canonical schema ownership retained in `server/universalGameDNA.ts`.

The current `main` ref was compared with PR #77 merge SHA and returned `identical` (0 ahead, 0 behind). PR #75 and #76 were closed as superseded after their selected changes were ported into #77; their historical branches remain available. PR #38 remains open and Draft because its separate MGB1/toolchain and Mungil Workbench work is highly divergent (159 commits ahead / 177 behind main) and must be selectively reconciled, not wholesale merged.

### Exact-head validation and post-merge status

- PR #77 exact pre-merge head `febec0608f5976801608a3a4c53f6deae6c2e32e`: Validate, Agent API Container, MCP Bridge, Build artifact, Secret Scanning, and Chromium desktop/mobile Web E2E all passed. The E2E workflow included IndexedDB asset-store tests, legacy PWA, root app mobile/game/offline flows, Godot 4 headless validation, three Lighthouse audits and threshold enforcement.
- Post-merge SHA: `5ae2468832694cbf8cdaf63868eb07d71dd4f3d7`. Secret Scanning and Build workflow passed; post-merge Validate and Web E2E were still running at the time of this documentation checkpoint. Recheck final conclusions before claiming complete post-merge acceptance.
- A successful build/artifact workflow on a PR or push is not, by itself, proof of production deployment. Firebase/Google auth, live provider credentials/quota, production host/domain, monitoring, backup/restore/rollback and physical Android-device acceptance remain separate gates.

### Remaining critical path

1. Reconcile PR #38's unique workbench/MGB1 deliverables into a new main-based PR with file-level ownership review, compatibility tests and exact-head CI; preserve the original branch as history.
2. Finish the full Mungil 2.0 capability/provenance/security baseline and roadmap acceptance criteria. Typed f64/bool functions are interpreter-only; typed MGB1/MGB2/WASM32 lowering, ABI design, imports/modules, debugger/source maps and host capability controls remain deferred.
3. Complete remaining asset/workspace cancellation, rollback, real decoder/preview, format-boundary, low-resource/mobile and assistive-technology acceptance where not already covered.
4. Verify production deployment, Firebase authentication/configuration, provider policy, monitoring, backup/restore and tested rollback with direct operational evidence.

**Disposition:** three PRs (#74, #73, #77) are merged and their selected changes are in main. This is substantial mainline integration, not completion of every project issue or full production release. Keep umbrella issues #20, #28 and #36 open until all remaining acceptance criteria have evidence.

---

## Authoritative workspace progress reconciliation — 2026-12-16

> **Live Status Authority:** `docs/WEB_EXECUTION_LEDGER.md` owns live CI/workspace state. This section updates staged P0–P6 / W0–W7 roadmap alignment as of `2026-12-16`.

- **P0–P4 & P5 Implementation Slices (Locally Verified in Workspace)**:
  - **Authentication & API Security**: Added trigger-gated Google OAuth 2.0 `AuthPromptModal` (mobile-responsive down to `320px`, embedded-webview guidance, actionable error recovery), per-user CSPRNG `qe_live_` API keys hashed via HMAC-SHA256 in Firestore, per-key/IP rate limiting, resilient `localStorage` + `HttpOnly` `qengine_session` cookie sync (`authStateReady()` hydration guard), and strict CSRF `Origin` checks.
  - **Prompt Studio, World Editor & Runtime**: Added structured JSON schema validator (`server/aiSchemaValidator.ts`), `Undo`/`Redo` & real-time validation in Prompt Studio, visual drag-and-drop/snapping/tile painting in `ProjectWorldDocumentsEditor.tsx`, non-destructive `qengine-hot-reload` `postMessage` binding, animated GIF/SVG zoom & embedded GLB 3D preview, legacy asset-reference repair tests, and lazy PWA/Desktop/Android ZIP packagers.
  - **GitHub Pages Routing & Hybrid Hosting Model**: Updated root Vite Pages workflow (`.github/workflows/deploy-qengine-web.yml`) to deploy `dist/` under `/QEngine/` with `404.html` subpath restore, `sw.js` (`qengine-shell-v3`), client-static Firebase OAuth/API-key sync, and optional `VITE_QENGINE_API_BASE_URL` + `CORS_ALLOW_GITHUB_PAGES` / `CORS_ALLOWED_ORIGINS` bridging for a separate Express/Cloud Run backend. (Reconciles earlier policy #3: GitHub Pages hosts the static React frontend cleanly with standalone client auth/saves or connected backend URL, while Express routes strictly require the external backend host.)
  - **Verification Snapshot (`2026-12-16`)**: `272/272` automated Node tests pass (`193` planning-adapter + `14` world-documents + `65` asset-manifest), `tsc --noEmit`, `eslint firestore.rules`, `QENGINE_BUNDLE_ANALYSIS=1` (`98,112 B` entry / lazily split Firebase chunks), `QENGINE_GITHUB_PAGES=true npm run build`, and `playwright-cli` mobile/desktop modal viewport checks pass.
- **P5/P6 Remaining Gates**:
  - Push workspace commits and obtain exact-head GitHub Actions green status (`Validate`, `E2E` + 3-run Lighthouse, `Pages Deploy`, `Secret Scanning`, `Firebase Rules`).
  - Complete physical `itel A70` Android Chrome retest (live Google redirect/popup login, logout, touch play, reload persistence), full MP4/WebM/FBX geometry decoding + external `.gltf` dependency packaging, production Express/Upstash Redis operations (`W6`), and legacy `apps/qengine-prompt-studio/` retirement sign-off (`W7`).



## 2026-12-27 — Local language-generation and offline Prompt Studio implementation delta

**Status: implementation partial; exact-head CI accepted, live-model acceptance pending.**

- Added one optional local text-generation route via a user-run llama.cpp GGUF server, with loopback-only addressing and bounded HTTP protocol handling.
- Reused the canonical local capability registry, `qengine-local-ai-settings-v1` settings record, Prompt Studio, user-taught memory retrieval and offline game generator. The AI assistant never mutates the structured brief automatically; the user reviews the candidate and explicitly chooses local-only generation.
- Hosted-provider authentication and requests are bypassed on this explicit local-only action. Existing procedural output remains the offline baseline, not a claim of neural image or photorealistic asset generation.
- Exact code head `68c077b0d06033accca2cb07798a368fb02c615c` passed all six workflow families. The Pages deploy/smoke subjob was skipped by workflow policy.
- Keep the roadmap's local AI/visual acceptance gates open until real user-owned GGUF/CORS inference, representative prompt-preservation evaluation, actual art/asset review, and physical low-entry Android profiling are documented. Do not claim self-training, autonomous source mutation, zero compute/power cost, complete bug-free state, or parity with paid frontier models.

**Next dependency-ordered work:** verify local server reachability from the deployed browser origin; build and run a small-model preset matrix by RAM/context budget; evaluate candidate-vs-original prompt preservation; then improve modality-specific procedural/renderer QA only where measured visual/audio/video evidence shows a gap. Keep all model files external and avoid adding parallel pipelines.


## 2026-12-27 — Hosted-origin local companion browser security gate

A further acceptance gate was identified after the first local GGUF UI E2E: modern Chrome requires user-granted `loopback-network` Local Network Access permission for a public HTTPS origin to connect to a local model server. Prompt Studio now checks permission state without issuing a request during page load, starts the health check only from explicit user action, and provides denied-state remediation. Keep hosted-origin permission/CORS acceptance open until tested against the deployed QEngine HTTPS page. Do not use deprecated PNA preflight headers as a substitute for browser permission.


## 2026-12-27 — Integration acceptance update

**Local GGUF prompt-refinement path: application and CI layer accepted; live-model/device layer pending.**

- Prompt Studio supports opt-in local refinement using a user-run GGUF/llama.cpp service. The reviewed result is routed into the existing offline procedural generator with no hosted provider request.
- The local connection path is loopback-only and now respects current Chrome Local Network Access permission semantics. No network probe occurs on page load; the user initiates the first request; denied permission shows remediation.
- Exact head `6d5c00b8bd3dcd6bdea436f9f94a33c30c93b45e`: all six workflow families passed. E2E completed 25 steps; Lighthouse median Performance 98 with Accessibility/Best Practices/SEO 100.
- Remaining roadmap gate: validate a real GGUF model, actual HTTPS deployment origin and browser permissions/CORS, prompt fidelity, real asset outcomes, and physical low-memory Android performance. The local LLM is not a substitute for neural image/video/audio generation or self-training.


## 2026-12-27 — Prompt integrity and bounded local visual advisory milestone

**Implementation / CI acceptance: passed at code head `39dca569fd0dfd397041ed4367505c4943ea71cd`. Live model and device acceptance: pending.**

- Local GGUF assistant now returns compact, additive visual suggestions instead of attempting a complete brief rewrite within an insufficient output-token budget.
- Original brief remains authoritative. Suggestions enter the existing offline generator through one optional `localRefinementContext` field.
- Suggestions can add supported semantic environment features, visual detail and adaptive palette hints. Explicit negative prompt clauses block conflicting suggestions; explicit colors and user memory win palette decisions.
- Gameplay identity and difficulty remain governed by the original prompt and seed; visual refinement uses a separate seed/fingerprint.
- Unit tests cover constraint hierarchy/negation, repeatable visual advisory, palette precedence and unchanged gameplay fields. Chromium E2E verifies the local-only assistant flow and zero hosted-generation calls. Six workflow families passed.
- Remaining: live GGUF + model/license review, deployed-origin LNA/CORS test, human-scored prompt/visual artifact comparison, true neural image/audio/video models if required, and physical low-end Android profiling. Do not claim frontier-provider parity or photorealistic quality before artifact review.


## 2026-12-27 — Local AI generation roadmap gate update

**Implementation/CI foundation:** current audited branch head `7982fc9e7f95f58bfc23c00c8399ae5867c1f5f8` passed all six workflow families. Documentation updates are being added on the existing PR branch; the resulting new head must receive a fresh exact-head run.

### Completed implementation slices
- Consolidated prompt semantics, creative variation, art-style profiles, constructive drawing, eight-direction/camera planning, local user-taught memory, local capability admission, offline procedural generators and asset refinement into their existing canonical owners.
- Kept explicit seed replay deterministic while generating fresh seeds for normal repeated generations; preserve prompt hard constraints and negative clauses, and keep visual variation from mutating gameplay identity.
- Added/retained local-only optional companion adapters for GGUF language assistance and diffusion image/video generation. Model weights remain external; no paid inference provider or hosted fallback is required for strict local mode.
- Preserved repository hygiene: no duplicate generator/runtime/manifest, no new dependency or model-weight bundle in this audit.

### Remaining release gates (not complete)
1. Run a real user-owned GGUF model and local image/video model; verify model files, component weights, runtime compatibility and each license.
2. Verify the deployed HTTPS QEngine origin can access the user-authorized local companion using current browser Local Network Access permission and CORS behavior; confirm strict offline mode never falls back remotely.
3. Evaluate a representative prompt × seed × asset-role corpus with human/perceptual scoring for semantic adherence, genuine output diversity, visual quality and repeatability.
4. Review actual eight-view artifacts for identity anchors, anatomy, bilateral consistency, occlusion, silhouette, scale, pivot and camera/projection correctness; reject mirrored/faked views.
5. Profile physical low-entry Android memory, CPU/GPU latency, thermal behavior, cancellation and graceful procedural fallback.
6. Re-run all six workflow families on the final documentation/code head before promotion. PR #116 remains Draft; do not merge based on an earlier commit's green checks.

Photorealistic parity with premium hosted models is not claimed. Procedural assets are the zero-cost baseline; neural quality depends on compatible local models, weights and sufficient user-owned hardware.


## 2026-12-27 — CPU-first and connector-isolated local AI policy

- Updated the existing `src/lib/localAiRuntimePolicy.ts`: passive device detection no longer calls `GPU.requestAdapter()` by default. An explicit `{ probeWebGpu: true }` option is required for a user-initiated capability probe.
- Added `preferWebGpu` to local device signals. WebGPU is selected only when explicitly opted in, the adapter is available, data-saver is off, RAM exceeds the existing conservative threshold, and the model is already local and within budget. WASM/CPU is now the default even on WebGPU-capable devices.
- Updated the existing policy tests to cover zero GPU probes during passive detection, explicit probing, CPU-first default routing, and explicit WebGPU routing. Existing low-RAM rules-only and no-download/no-network tests remain.
- No new files, dependencies, model weights, background workers, local servers, hosted model calls or connector runtime dependencies. ChatGPT/GitHub connectors remain development-only for source control and cloud CI; QEngine generation has no connector dependency.
- Code/test commit: `82bdb483e02271398e12b525d0c5756e8140fccd`. Exact-head CI is pending; do not claim tests pass until this commit's workflows complete.
- This policy reduces unintended GPU activation; it does not make neural inference feasible on low-end phones. Procedural in-process generation remains the no-server/no-heavy-GPU baseline. Live Android profiling remains open.

 
## 2026-12-28 — Roadmap checkpoint after PR #116 mainline merge


### Completed and merged
- Visual Lexicon v2 (170 terms / 15 categories; 147 prompt tokens / 23 runtime-only).
- Prompt optimizer and runtime tier optimizer with conflicts, scene presets, renderer fallback policy.
- Prompt semantics, seeded creative variation and regression checks for semantic responsiveness and hard-constraint preservation.
- Local AI capability/runtime policies and local-only no-silent-remote-fallback behavior.
- CPU procedural PBR bake, canonical asset persistence and project-graph references.
- Main Godot ZIP PBR package inclusion and TSCN material binding with explicit override preservation/idempotence.
- Eight-direction camera and constructive drawing planning contracts.

**Merge evidence:** PR #116 merged into main via two-parent merge commit `ce2f90000311b090d0bc280105c6b2d86b3af580`. PR head passed 6/6 workflow families. Mainline merge commit passed 4/4 push workflow families, including GitHub Pages deploy/smoke-test and browser E2E/Lighthouse.

### Next work (open acceptance)
1. Godot editor import/visual appearance/save-reopen test for the PBR-enabled main ZIP (#36).
2. Perceptual eight-view identity/anatomy/silhouette/camera QA (#104).
3. Prompt-to-image/audio perceptual diversity and quality evaluation across controlled prompts and seeds (#105).
4. Live user-owned GGUF/image/audio/video model smoke tests, license/resource/latency records (#107, #109).
5. Multilingual semantic retrieval/embedding quality (#22).
6. Physical low-entry Android RAM/CPU/thermal/cancellation/recovery profiling (#112).

These are not silently marked complete. Keep the linked issues open until evidence is attached. Do not claim frontier-provider visual parity or autonomous model-weight learning.

 
## 2026-12-28 — P0 prompt-to-game semantic fidelity (#118)

**Observed production defect:** Android static-site generation turned a Space Boss Shooter request into a match-tile puzzle. Root cause includes an offline classifier that prioritized any puzzle/tile keyword over an earlier primary shooter intent, and a fallback limited to four gameplay archetypes.

**Immediate correction under PR:** choose the earliest positive explicit genre phrase, apply negation handling, remove generic `tile` as a puzzle signal, and add direct regression tests for the supplied brief.

**Remaining release gate:** do not claim complete prompt understanding until each requested genre either maps to verified genre-specific playable mechanics or returns an explicit unsupported-capability report. Space Boss Shooter must include manual/touch firing, bounded projectiles, enemy waves, boss phase state machine and appropriate HUD; it must never silently become a puzzle. Add output-level semantic coverage checks and real browser/device tests. See open issue #118.


## 2026-12-28 — Gameplay generator semantic fidelity: first playable shooter contract

**Implemented on PR #119 branch:** explicit shooter intent now routes to a manual-fire shooter runtime instead of generic arena auto-target combat. Boss-shooter prompts additionally compile enemy waves, player projectiles, collision/damage, score progression, boss health and three boss attack phases into the generated game.

**Verification added:** exact prompt fixture from the supplied Space Boss Shooter evidence; assertions cover shooter/boss contract, player-fired controls, enemy wave/boss runtime features and generated JavaScript parseability. The output metadata is aligned with implemented mechanics.

**Still open:** broaden the genre compiler with explicit per-genre contracts (not one generic arena template), semantic coverage/unsupported-feature reporting, generated runtime behavior tests, all relevant browser E2E and physical Android profiling. Do not merge or close #118 until those gates pass.

## 2026-12-28 — User clarification before offline fallback

The offline/static generator now runs a prompt preflight before generation. When the primary genre is absent or an unsupported genre is requested, QEngine asks the user to choose an actually supported offline gameplay type rather than silently generating an arena prototype. The selector is compact and mobile-first; the chosen genre is recorded in the effective prompt. The list deliberately calls the existing jump-obstacle runtime an **Endless runner**, not a full platformer. Regression tests cover vague prompts, racing, shooter prompts with incidental tile assets, and horror-themed shooters.

Next release gates: additional independent genre runtimes; a generated specification/coverage report; behavioral gameplay tests (not source-string-only assertions); mobile browser and physical low-end Android verification; and evidence that each genre produces distinct gameplay rather than a visual reskin.

## 2026-12-28 — Online/offline gameplay fidelity gates

Online generation now receives the canonical concept-analysis signals as a structured semantic brief and is explicitly instructed to implement mechanics as real stateful behavior. The server validator receives the original prompt and applies targeted shooter/boss-shooter checks to both first-pass and refinement output, rejecting incompatible genre labels or missing firing/projectile/boss-phase/wave markers. The offline clarification preflight is enforced in direct static generation and both HTTP/network fallback paths. A mobile Playwright test covers unsupported racing intent on an unavailable backend.

Remaining release gates: expand semantic runtime contracts to each supported genre; test real player input, state transitions, objectives and win/loss; inspect output visually on desktop and low-entry Android; and report unsupported features instead of implying they are implemented. Static keyword checks are only a guardrail, not a substitute for playtesting.

## 2026-12-28 — Generator integrity and refinement contract checkpoint

The current delivery adds a refinement semantic guard using the existing gameplay validator and original game brief; explicit genre switches are recognized in English and Indonesian while secondary theme/mechanic requests preserve the current genre. The same branch sanitizes generation errors/progress for end users and fixes the boss-wave kill-threshold progression. No new generator or dependency was introduced.

Exact code/test head \`3a7f065182d57eb1c25ce3e428a2383e51544002\` is 71 commits ahead / 0 behind main and all six PR workflow families pass. Lighthouse median Performance 99, median LCP 1,895.1 ms, CLS/TBT zero, unused JS reduction 63.96%, and guest-route Firebase Auth transfer zero. See the Development Log and Execution Ledger for detailed run IDs and test counts.

Next gates remain: generated gameplay behavioral acceptance and semantic coverage across genres; human visual review; physical low-entry Android profiling; live user-owned model smoke; Godot editor material import/save/reopen. Do not merge or close #118 based only on automated checks.


## 2026-12-28 — UI error safety and ecosystem continuation

A single pure user-facing error mapper now protects ordinary UI notifications from structured Firestore JSON, SDK codes, stack traces, document paths, auth metadata and raw provider errors. The App's asset/runtime/generation/refinement/cloud/profile/export paths use this shared boundary. Four regression tests are part of the existing planning-adapter suite. Internal Firestore diagnostic payload PII redaction remains a distinct follow-up; the UI mapper is not a substitute for fixing diagnostic logging at source.

Exact code/test head \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\` passed all six PR workflows. Planning tests 386/386; world docs 48/48; Mungil offline-video 14/14; extra contracts 2/2; asset identity 71/71. Lighthouse Performance median 99, median LCP 1,917.6 ms, CLS/TBT zero, unused JS reduced 62.15%, and guest-route Firebase Auth transfer zero.

Next gates remain: redact PII in diagnostic logs; physical low-entry Android profiling; gameplay behavior/perceptual review and broader genre semantic coverage; approved production API host and deployment; live user-owned local-model inference; real Godot editor PBR round-trip. Keep release gates distinct from CI evidence.


## 2026-12-28 — Firestore diagnostic source redaction and verification

The Firestore diagnostic source no longer serializes raw SDK exception text, full document path/IDs, UID, email, tenant IDs or provider metadata. The pure canonical builder emits allowlisted error/operation codes, bounded collection type and a signed-in boolean. Three regression tests are part of the existing planning-adapter suite. This complements the previously integrated user-facing error mapper; no duplicate pipeline or dependency was added.

Exact code/test head \`069ecb82806272e7cbe436a7ee2cb986e4515e63\` passed all six PR workflow families: planning adapter 389/389, world documents 48/48, Mungil offline-video 14/14, contracts 2/2, asset identity 71/71, plus desktop/mobile E2E and Godot headless. Lighthouse Performance median 98, median LCP 1,973.2 ms, CLS zero, TBT max 5 ms, unused JS reduction 62.15%, guest-route Firebase Auth transfer zero.

Remaining: broad secret/PII logging audit; physical low-end Android acceptance; human gameplay and visual/perceptual/genre acceptance; owner-approved production API hosting; local neural model smoke; Godot editor PBR round-trip. Do not merge on CI evidence alone.


## 2026-12-29 — Prompt-to-Game semantic coverage checkpoint

The semantic pipeline now compiles prompt evidence into the canonical Universal Game DNA across genre, objectives, mechanics, scenes, independent game/scene/model dimensions, visual style, audio, camera, physics, NPC/AI, HUD, UI and IO. This DNA is passed into both AI Assist and the primary browser/Godot generation prompt. Conflicting gameplay dimensions are stopped for clarification; model or scene dimensions do not silently change the core gameplay plane. Offline unsupported genres are clarified rather than mapped to a generic archetype.

Exact verified source head `32aa394166d2555aaef0570123f6b9c3e33bc7eb`: 6/6 CI workflows passed, 10/10 IndexedDB tests, 38/38 PWA tests, 32/32 root React E2E, Godot 4.8 headless fixture passed, Lighthouse median Performance 99 / LCP 1,907.53 ms / CLS 0 / TBT 0 / unused JS reduction 62.17%.

**Still open:** genre-by-genre generated-game acceptance; complete offline genre runtime coverage; actual 3D/Godot model and scene artifact generation; runtime NPC AI, physics, audio, camera, HUD/UI and IO acceptance; visual/perceptual quality; low-end Android and human gameplay acceptance. Semantic recognition is not equivalent to a finished playable implementation. Do not merge on these CI checks alone.
 

### Follow-up — primary-genre output fidelity

Generated-payload validation now enforces explicit primary genre labels across the recognized genre catalogue and protects primary intent from theme-only mentions. Shooter continues to have deeper runtime checks; other genre mechanics/runtime behavior still require dedicated contracts and generated-game acceptance. Verified source head `3f29bfabcf44d9cf9083b597244b7df1b280302d`: 6/6 CI workflows PASS, IndexedDB 10/10, PWA 38/38, root React E2E 32/32, Godot 4.8 headless PASS, Lighthouse median Performance 99 / LCP 1,898.19 ms / CLS 0 / TBT approximately 0 ms / unused JS reduction 62.17%.


### Follow-up — genre-specific gameplay evidence

Generation validation now checks both primary genre and minimum genre-specific runtime/control evidence for the recognized genre catalogue. Shooter retains the deeper boss/projectile checks. The boss-shooter E2E driver now keeps dodge choices within the boss hitbox and uses a longer reaction window; production difficulty was not reduced. Verified source head `5b5eac0ccacee002e6b4e5824e633dd0f619d721`: 6/6 workflows PASS, IndexedDB 10/10, PWA 38/38, root React E2E 32/32, Godot 4.8 headless PASS, Lighthouse median Performance 99 / LCP 1,899.12 ms / CLS 0 / TBT 0 / unused JS reduction 62.17%.

Marker-based checks remain partial; full deterministic simulation and per-genre generated-game acceptance are still required.
