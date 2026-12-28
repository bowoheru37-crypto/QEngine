# QEngine Web Completion Checklist

> **Current authority — 2026-12-28:** Sole open integration review: Draft PR [#122](../pull/122), branch `integration/qengine-pr119-pr120-reconcile`, targeting `main`. PRs #119/#120 remain closed as superseded without merge; branch and commit history are preserved. Latest source/test head `028d6dade911f43a28032150daeb4579e5ba9d81`; main remains `d86052716b06577143fcc22fda04293c2aae2529`. Exact-head Validate `52295725224`, Build/Pages artifact `52295725078`, Secret Scanning `52295725106`, MCP Bridge `52295725124`, and Agent API Container `52295725196` passed. Planning adapter 410/410, world documents 48/48, offline-video kernel 14/14, Gemini client 2/2, canonical asset/identity/import/bundle/graph/references 78/78. New prompt-preflight regression tests passed. Chromium E2E `52295725127` was cancelled before test steps (including retry) and is NOT accepted as a pass. Pages deployment/smoke was skipped by PR policy. No live production deployment, physical-device acceptance, local-model inference or complete media-format acceptance is claimed.
>
> **Release rule:** only mark an item ACCEPTED when its implementation, exact-head automated tests, relevant adversarial/recovery tests and applicable manual/device verification are evidenced. Keep #122 Draft and dependent issues open until all applicable gates pass. `main` remains at `d86052716b06577143fcc22fda04293c2aae2529`.

## Latest acceptance checkpoint — 2026-12-28

- PR #122 remains OPEN/DRAFT and mergeable; no merge. PR #119/#120 remain closed unmerged as superseded. All 24 non-PR issues remain OPEN until their own acceptance evidence is complete.
- Current source/test head: `028d6dade911f43a28032150daeb4579e5ba9d81`; `main` unchanged at `d86052716b06577143fcc22fda04293c2aae2529`.
- Offline prompt preflight now distinguishes a coordinated primary genre pair from a secondary puzzle-like UI mention. The new positive/negative regressions pass in the 410-test planning-adapter suite.
- Exact-head Validate, Build/Pages artifact, Secret Scanning, MCP Bridge and Agent API Container pass. Chromium desktop/mobile E2E was cancelled before test execution; it remains pending, not accepted.
- No production deployment, physical itel A70 test, live local diffusion inference, perceptual eight-view review, Firebase physical-device session acceptance, or complete AAC/WebM/MP4/GLB/glTF/FBX/TSCN support is claimed.
- Release rule unchanged: keep PR #122 Draft and do not close issues or delete branches until each relevant automated and manual/device acceptance gate is evidenced.

# Current acceptance snapshot — 2026-12-28

- Current combined review PR: #122, Draft/open on `integration/qengine-pr119-pr120-reconcile`; verified source/test head `8e347595c0cf62ae7dd3918cbd2ccac3ce5511d4`; 184 commits ahead / 0 behind `main`; GitHub reports mergeable. No merge or deployment.
- PRs #119 and #120 are closed as superseded, unmerged; branches and commit history are preserved.
- Exact-head CI on `8e347595c0cf62ae7dd3918cbd2ccac3ce5511d4`: Validate `52291002978` PASS; Build/Deploy artifact `52291002813` PASS (Pages deployment/smoke SKIPPED by PR policy); Secret Scanning `52291002827` PASS; MCP Bridge `52291003069` PASS; Agent API Container `52291002973` PASS; Chromium E2E `52291002958` PASS.
- Validation tests: planning adapter 408; world-document contracts 48; adapted Mungil offline-video kernel 14; Gemini client 2; canonical asset manifest/project identity/import/bundle/graph/references 78. Root production build/typecheck and production Docker PORT smoke passed.
- Browser evidence: IndexedDB 10/10; legacy PWA 38/38; root React desktop/mobile/game/offline 30/30; Godot 4.8 headless project validation passed; shared Redis rate-limit integration passed across two instances (8 allowed, ninth blocked).
- Lighthouse three-run results: Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100 each; LCP 2,053.0228 / 1,876.0751 / 1,932.839 ms (median 1,932.839 ms); CLS 0 in all runs; TBT 0 ms in all runs; unused JS 54,318 B (62.13% below 143,445 B baseline); all configured thresholds passed.
- MIDI support: canonical asset preview mode `midi`; bounded SMF format 0/1 PPQN import; Project Asset Library offers simple Web Audio oscillator preview capped at 30 seconds and 128 note events; AudioContext is resumed from the user's play action; preview stops on selection change/unmount. ZIP preserves source MIDI bytes and preview capability metadata. This is not a General MIDI/soundfont instrument engine, full MIDI editor, SMPTE timing or SMF format 2 support.
- User-facing asset import errors now use safe generic fallback text instead of exposing unknown internal error identifiers.
- Full asset pipeline remains PARTIAL: AAC device playback compatibility, WebM/MP4 Project Library intake/preview, GLB/glTF/FBX Project Library preview and dependency packaging, safe TSCN import, GIF/SVG adversarial and full preview acceptance, quota/cancel/recovery and low-memory physical-device tests remain open.
- Local diffusion live inference/perceptual quality, eight-direction visual identity, broad prompt-to-game genre acceptance, Mungil compiler/runtime and Web IDE persistence/recovery, Godot editor PBR round-trip, Firebase physical-device session restoration, production API hosting/monitoring/rollback remain open.
- Main remains `d86052716b06577143fcc22fda04293c2aae2529`. Only ACCEPTED counts as complete. This snapshot does not authorize merge, deployment, issue closure, branch deletion or destructive cleanup.
---

# Latest audit reconciliation — 2026-12-15

- Audited main: `0a66dab0ebbb48fc8105384098adc4ff5158248c`.
- Mainline E2E and Pages deploy checks passed; root Validate failed at the explicit PWA assertion forbidding root `firebase-applet-config.json`; full-history Gitleaks failed. Build/typecheck and downstream tests were skipped after the preflight failure.
- Recovery branch `integration/asset-workspace-mainline` has been restored from that exact main SHA. The unreferenced root applet config was removed on the branch; Firebase client code already reads public `VITE_FIREBASE_*` environment variables.
- This does not erase the file from Git history or clear Gitleaks. Inspect the SARIF finding, determine whether any credential requires rotation, and rerun the full-history scan after remediation.
- Run 2 features are implemented but not ACCEPTED until exact-head CI, adversarial media fixtures, MGB1/MGB2/WASM parity and malformed-bytecode tests, mobile low-memory tests, and runtime-bound prompt-to-playable acceptance pass.
- Workflow simulation now prepares the Mungil MGB2/WASM runner once and reuses it across simulation ticks; regression coverage was added for changing parameters and VM/WASM parity. Exact-head CI is pending, and physical itel A70 performance remains unverified.
- The DOMPurify/linkedom SVG sanitizer regression suite is now part of `test:planning-adapter`, so SVG security cases run in required CI rather than relying only on a prior manual invocation. Exact-head result is pending.
- The GLB/glTF preview decoder now validates accessor offsets/counts/strides and both declared bufferView/buffer bounds before reading positions or indices; malformed out-of-range accessor regression coverage is included. Exact-head CI is pending; full glTF conformance/external URI packaging remain open.
- TypeScript now enforces `noUnusedLocals` and `noUnusedParameters`; five unused imports/state symbols identified by the first run were removed. Exact-head build/typecheck, lint, planning-adapter (including Mungil runner/SVG/glTF regressions), world-document and asset-manifest tests, production PORT/Docker smoke, Agent API, Pages artifact build and Secret Scanning passed on `a3ebcd751c2f60003ca88ab2aaad3effd80fa318`. Chromium/mobile E2E, Godot headless and Lighthouse were still in progress; rerun all required checks after documentation sync.
- Production target remains browser-first and mobile-first. Physical itel A70 verification, complete asset formats/dependency resolution, gameplay/runtime binding, offline reliability, hosting/observability/rollback and owner sign-off remain open.
- Preserve QDAS-001 directory layout; do not claim all issue scopes complete merely because code exists.
- Follow-up 2026-12-15 pass (see `docs/WEB_EXECUTION_LEDGER.md`): removed duplicate `MOBILE_WHITE_SCREEN_RECOVERY.md` / `MOBILE_RUNTIME_RECOVERY_2026-12-15.md` docs; hardened SVG `<style>` CSS sanitization; added GIF/video brief parity, media decode error banners, visual Scene hierarchy/rotation/scale and Map multi-layer authoring, StudioDrawer public/private cloud save toggle, Arcade empty-filter state, and expanded unit/rules tests.

---

# QEngine Web Completion Checklist

**Snapshot date:** 2026-12-14  
**Repository:** `bowoheru37-crypto/QEngine`  
**Active scope:** QEngine root web application through production readiness  
**Current active work package:** W2-B — Project Asset Studio, bounded asset ZIP, project graph + enabled-binary ZIP, and schema-based Scene/Map/Level JSON authoring are implemented in incremental units on PR #51; schema-based Scene/Map/Level JSON authoring and graph ZIP restore are implemented and exact-head tested on `1ced668352f88ee0234a172d2ea1e6cd8b2c9b7e`. Full visual authoring, runtime binding, legacy migration, expanded media and production operations remain open; a docs-only head must be rechecked.  
**Source of truth:** `main` is the baseline; implementation uses `integration/asset-workspace-mainline` and one open PR at a time. Merge is incremental per independently accepted work unit; W0–W7 and owner approval remain required for overall production release, not every unit.

## 1. Owner decision and scope lock

Until W0–W7 are accepted, active implementation is restricted to the browser/web product: root application, browser runtime, Prompt Studio, editor/workspace, assets, APIs, persistence, provider integration, PWA, security, accessibility, performance, CI, hosting, deployment and operations.

Deferred and not current implementation targets:
- Native Android/iOS/desktop applications and APK/AAB.
- Native Godot engine/editor compilation and native runners.
- ARM64 assembly, native binary toolchains and unrelated engine expansion.
- Full Mungil language/compiler/runtime expansion and native engine integrations, except an already-existing browser capability that is explicitly required by a web acceptance criterion.

Do not create parallel product implementations. The maintained product source is root `src/`, `server.ts`, `server/`, `public/` and root build/test/deploy configuration. Preserve `apps/qengine-prompt-studio/` as a fallback until parity and retirement gates are demonstrated. Do not delete archives or engine source without reference and rights evidence.

## 2. Status vocabulary

| Status | Meaning |
|---|---|
| NOT STARTED | No implementation/evidence yet |
| IN PROGRESS | Active work with a defined next step |
| BLOCKED | Cannot safely proceed until a named dependency is resolved |
| IMPLEMENTED | Code exists; acceptance is not yet proven |
| TESTED | Required tests passed on the exact recorded commit |
| ACCEPTED | Every applicable criterion has evidence and owner/release acceptance |

Only **ACCEPTED** counts as complete. Unknown, stale, historical, or branch-only evidence must not be promoted to current acceptance.

## 3. W0 — repository and issue inventory

### Repository baseline observed

- Default branch: `main`.
- Main commit after PR #42: `e21b696a0829778f37313ff05725ee3274e5c896`.
- PR #42, documentation-only web-first scope/governance update, was squash-merged successfully. Its exact head `302ddc00f3dda1ee5582f1eb715001f113a8ac1f` had four successful checks: root production build/PWA, Chromium desktop/mobile E2E, Prompt Studio static checks and repository/commit-history secret scanning.
- Root application is Vite + Preact-compatible React surface, with Express server/API, Firebase integration and Gemini/provider integration.
- Root package scripts include `build`, `lint` and `test:planning-adapter`. Browser suites/configuration and GitHub Actions workflows are present.
- Primary web source areas found: `src/App.tsx`, `src/components/`, `src/lib/`, `src/data/`, `src/types/`, `server.ts`, `server/`, `tests/`, `.github/workflows/`.
- Important existing capabilities/files include `PromptStudioView.tsx`, `ArcadeView.tsx`, `AssetStudioView.tsx`, `WebIdeView.tsx`, `WorkflowEditorView.tsx`, `QualityCenterView.tsx`, `src/lib/gameAssets.ts`, `src/lib/godotZip.ts`, `src/lib/workspaceAdapter.ts`, `server/assetPipeline.ts` and their related tests.
- This is an inventory of repository paths, not proof every screen or API is reachable, correct, secure or production-ready.

### Open GitHub issue disposition

| Issue | Subject | Web-first disposition | Status |
|---|---|---|---|
| #36 | Web asset upload/import/preview/workspace/export | Active web work; reconcile existing root asset attachment functionality with integration-branch asset workspace before implementing more | IN PROGRESS |
| #20 | Mungil P0 audit, capabilities and rights | Defer Mungil expansion; retain rights/provenance findings as constraints if web code reuses external material | BLOCKED / DEFERRED |
| #21 | Universal Game DNA schemas | Defer broad Mungil/game-intelligence expansion; reuse existing contracts only where a web acceptance criterion requires them | BLOCKED / DEFERRED |
| #22 | Semantic prompt understanding/embedding adapters | Defer provider/model expansion; preserve current web prompt behavior and security boundaries | BLOCKED / DEFERRED |
| #23 | Latent variation and Concept Lock | Defer engine/intelligence expansion | BLOCKED / DEFERRED |
| #24 | Genre/mood/camera/art/audio design intelligence | Defer engine/intelligence expansion | BLOCKED / DEFERRED |
| #25 | Character movement/animation/physics | Defer runtime/engine expansion | BLOCKED / DEFERRED |
| #26 | Gameplay/AI/world/progression intelligence | Defer runtime/engine expansion | BLOCKED / DEFERRED |
| #27 | HUD/input/accessibility game-design contracts | Defer engine-specific contracts; web app accessibility and responsive UX remain active under W1/W4 | BLOCKED / DEFERRED |
| #28 | Hybrid generation/agent workflow/web-game artifacts | Defer broad Mungil generation work; only concrete existing web-product gaps may be promoted into web backlog after dependency review | BLOCKED / DEFERRED |
| #30 | Mungil language/bytecode/WASM workbench and engine ecosystem | Defer compiler/runtime/toolchain expansion; do not use as a reason to start parallel engine work | BLOCKED / DEFERRED |

Deferred does not mean deleted or closed. Preserve issue history and resume only after web production sign-off, unless a narrowly scoped web dependency is explicitly identified and approved.

### Open PR disposition observed

| PR | Subject | Disposition |
|---|---|---|
| #37 | Browser asset pipeline, base `main` | CLOSED without merge; historical only. Do not reopen or merge wholesale. The divergent asset candidate was superseded by the single-branch PR #46 path. |
| #46 | Project Asset Studio MVP + canonical world contracts | MERGED — accepted bounded unit; merge `bc6df4aa7bc6e030910a4e0e9a3a0e0a3e57a915`. |
| #47 | Strict supported-media structure validation | MERGED — accepted bounded unit; merge `e612241ce7a4d81436458b1f3da1a4fb59efd53a`. |
| #48 | Secure project asset bundle ZIP import/export | Sole active Web PR on the same long-lived branch; implementation/tests are in place, exact-head full CI pending. |
| #38 | Mungil VM hostile-bytecode hardening | Draft; deferred with Mungil work. |
| #29 | Universal Generative Game Intelligence | Draft legacy workstream; deferred. Do not merge wholesale. |

PR #42 is merged and is no longer an open PR. Re-check live GitHub state before acting on any row above.

## 4. Web work packages and acceptance checklist

### W0 — baseline and traceability

- [x] Record owner scope decision and web-only priority in repository governance (PR #42).
- [x] Record sequential W0–W7 roadmap and acceptance vocabulary (PR #42).
- [x] Inventory current default branch, primary source areas, root scripts and workflows.
- [x] Enumerate open issues and classify web-active vs deferred work.
- [x] Identify PR #37 integration divergence and overlapping paths; prohibit wholesale merge.
- [ ] Read and reconcile all web-relevant issue bodies, comments, linked PRs and every acceptance checkbox.
- [ ] Build a complete route/view/component-to-feature matrix from the actual root app navigation and imports.
- [ ] Build an API-to-auth/rate-limit/validation/persistence/test matrix from server route registration.
- [ ] Build a data ownership/schema/migration matrix for local, IndexedDB, Firebase/Firestore and server-owned data.
- [ ] Map each web acceptance criterion to source paths, tests, exact commits, workflow runs and remaining gaps.
- [ ] Record all open web-specific issues discovered beyond the current #36 inventory.
- [ ] Establish one current exact-main baseline for build, typecheck, lint, unit/integration, browser E2E, security, Docker/API smoke, bundle and Lighthouse.
- [ ] Publish the reconciled checklist and update roadmap/development log with evidence and next owner action.

### W1 — product and UX completeness

- [ ] Verify every primary route and view is reachable from the root application.
- [ ] Verify loading, empty, error, success, cancellation and recovery states for every major workflow.
- [ ] Verify editor/workspace, Prompt Studio, generator, Arcade, asset workspace and preview journeys end-to-end.
- [ ] Verify mobile and desktop layouts, keyboard navigation, touch targets, focus, dialogs and navigation.
- [ ] Ensure legacy static PWA is fallback-only and identify parity/retirement gaps without deleting it.

### W2 — functional and data integrity

- [ ] Verify all user-facing controls are wired to real behavior; remove inert or misleading affordances.
- [ ] Verify API request/response schemas, validation, idempotency, cancellation, timeout and error contracts.
- [ ] Verify local persistence, IndexedDB lifecycle/quota handling, Firebase authorization and server persistence boundaries.
- [ ] Verify create/read/update/delete, autosave, restore, import/export and migration behavior.
- [ ] Reconcile #36 asset pipeline with existing `gameAssets` / `server/assetPipeline` and draft PR #37; do not duplicate the two distinct asset concepts.
- [ ] Verify file signatures, parsers, size/count/archive limits, checksums, normalized paths, SVG sanitization, external-resource policy and safe preview.
- [ ] Verify project ZIP round-trip, missing/duplicate references, rollback, cancellation and malformed-file handling.
- [ ] Verify all web-game export/preview flows and explicitly distinguish browser-playable output from native engine execution.

### W3 — security and privacy

- [ ] Review authentication and authorization on every protected API and data operation.
- [ ] Verify server-only secrets and prevent secret leakage to browser bundles, logs, artifacts and error messages.
- [ ] Verify rate limits, shared production limits, abuse controls, CORS, trusted proxy configuration and production PORT behavior.
- [ ] Review SSRF and URL-context boundaries, DNS/private-address protections and provider fetch behavior.
- [ ] Review upload/import/ZIP/asset preview paths against traversal, ZIP bombs, malicious SVG, malformed media, script execution and resource exhaustion.
- [ ] Verify Firestore rules with emulator coverage and production Firebase configuration/referrer restrictions.
- [ ] Review retention, deletion, consent, local data disclosure and backup/recovery expectations.

### W4 — performance and accessibility

- [ ] Run reproducible three-run Lighthouse on the exact release candidate; retain all results and median.
- [ ] Verify Core Web Vitals targets and bundle-size budgets; lazy-load heavy editor/asset/preview features.
- [ ] Verify 320 CSS px reflow, 200% zoom, keyboard-only operation, screen-reader labels/status, contrast and reduced motion.
- [ ] Test memory and responsiveness on representative low-resource mobile browsers.
- [ ] Verify object URL, worker, event-listener, subscription and IndexedDB cleanup/lifecycle.

### W5 — reliability and release engineering

- [ ] Require all applicable workflows on exact release SHA: build/typecheck/lint, unit/integration, browser desktop/mobile E2E, Firebase rules, Docker/API smoke and secret scanning.
- [ ] Verify dependency lockfile consistency and reproducible clean install/build.
- [ ] Verify workflow permissions, branch rules, artifact retention and safe cleanup behavior.
- [ ] Verify structured logging, redaction, health/readiness checks, error boundaries and operational diagnostics.
- [ ] Verify backup/restore, data recovery, rollback and incident response procedures.

### W6 — production deployment and live acceptance

- [ ] Confirm owner-approved hosting target supports the Express API and frontend topology.
- [ ] Configure production domain, HTTPS, CORS, environment variables, Firebase, provider credentials and shared rate limiting.
- [ ] Deploy the exact release SHA and verify health/readiness and critical user journeys against the live deployment.
- [ ] Run live provider smoke only with explicit owner-approved credentials, quota and cost boundaries.
- [ ] Verify monitoring, logs, alerting, backup, restore and rollback against production.

### W7 — consolidation and retirement

- [ ] Close or explicitly defer every web issue with acceptance evidence and owner disposition.
- [ ] Retire legacy app/workflows only after feature parity, reference scan, migration and rollback gates pass.
- [ ] Remove duplicate code only with repository-wide reference and test evidence.
- [ ] Finalize README, architecture, operator/deployment, security, API, data and recovery documentation.
- [ ] Record final release SHA, exact CI runs, live acceptance evidence and production sign-off.
- [ ] Re-baseline deferred native/engine roadmap only after W0–W7 are accepted.

## 5. Integration safety — current blocker

The integration comparison at this snapshot reports:
- `main`: `e21b696a0829778f37313ff05725ee3274e5c896`
- `integration/ready-for-main`: `0f0294262f9e53d4ac19a4d4c8491afcf1018851`
- 86 commits ahead, 4 behind; merge-base `2e911f7402cf060fef4313582c91eee4264b97ec`.
- Overlapping paths include workflows, `docs/DEVELOPMENT_LOG.md`, `docs/INTEGRATION_GOVERNANCE.md`, `package.json`, bundle reporting, `src/App.tsx`, `ArcadeView.tsx`, `StudioDrawer.tsx`, `gameRepository.ts`, `types/game.ts` and root browser tests.
- Integration-only asset additions include `AssetWorkspace.tsx`, `assetBundle.ts`, `assetPipeline.ts`, `assetStore.ts`, `worldDocuments.ts`, asset/world-document tests and `types/assets.ts`.

**Do not force-push, merge the stale integration branch wholesale, or mark PR #37 accepted.** First inspect all main-only commits and full overlapping diffs, preserve mainline Google AI Studio reconciliation/security/runtime fixes, then rebase or otherwise reconcile the permanent branch with explicit per-file decisions. Run the required tests on the resulting exact head. Keep PR #37 draft until its own acceptance criteria are genuinely met.

## 6. Anti-repeat work protocol

For every task:
1. Discover: read this checklist, roadmap, development log, governance, issue and current branch/PR/CI state.
2. Identify: inspect existing implementation and tests; state the specific unmet criterion.
3. Specify: define observable acceptance criteria and expected evidence.
4. Implement: modify the canonical root web implementation; avoid parallel duplicates.
5. Test: run targeted tests plus relevant regressions.
6. Verify: record exact SHA, commands, test counts, workflow IDs/results, browser evidence and limitations.
7. Close/handoff: update issue checklist, PR, this document, roadmap and development log together.

Never infer completion from code presence, a historical green workflow, a branch being ahead, or a draft PR. Any new code commit invalidates earlier exact-head CI evidence.

## 7. Next concrete execution batch

1. Complete W0 route/component, API, data and workflow inventories from current `main`.
2. Reconcile the web scope of #36 and PR #37 against mainline asset attachments and server APIs; produce a file-level conflict/resolution plan before changing code.
3. Establish current exact-main validation baseline and identify only failures or gaps not already accepted.
4. Implement the highest-priority, dependency-unblocked web gap; do not resume deferred Mungil/native work.
5. Update this checklist, roadmap and development log with exact evidence before starting the next batch.


## 8. Latest verified checkpoint — 2026-12-14

- Current `main`: `4631ca71bffdbfcd383db572dc72e0e634355f82`.
- PR #43 post-merge validation: Validate QEngine Web run `49161109001` and Secret scanning run `49161109003` completed successfully; root production build/PWA and Prompt Studio static checks passed. This does not imply production readiness.
- PR #37: OPEN + DRAFT; head `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; 86 commits ahead / 5 behind; merge base `2e911f7402cf060fef4313582c91eee4264b97ec`; 24 changed paths; GitHub reports `mergeable=false`.
- Integration safety decision: do not merge wholesale, force-push or replace current `src/App.tsx` / `StudioDrawer.tsx` with older branch versions. Current main has newer tabs, auth lifecycle, generator attachment and Asset Studio behavior. Transplant asset-only files onto a fresh main-based branch and adapt wiring deliberately.
- Issue #36 remains OPEN. Current integration implementation is partial; 3D loaders/rendering, glTF dependency packaging, actual decode fixtures, archive cancellation/rollback and adversarial ZIP/SVG tests, broad Playwright coverage and exact-head CI are still outstanding.
- Security review flags: regex-based SVG sanitization needs parser/adversarial coverage; JSZip private `_data.uncompressedSize` preflight is version-sensitive; ZIP-bomb resistance must not be claimed without adversarial tests; test IndexedDB multi-tab limits and object URL lifecycle.
- The branch comparison contains 24 changed paths; use the current compare result rather than older counts in earlier snapshots. Keep exact-head CI tied to the tested SHA.
- No production deployment, live-provider smoke, physical-device verification or W0–W7 sign-off occurred in this checkpoint.

### Post-audit documentation release — 2026-12-14

- PR #44 (current web-first audit, integration status and issue #36 acceptance gaps) was squash-merged to `main`: `66c77674dd2a6bd46e0671e46705d3484f97015a`.
- Current main baseline is now `66c77674dd2a6bd46e0671e46705d3484f97015a`; this is a documentation-only merge after the previously recorded PR #43 baseline.
- No push-triggered workflows were returned for this documentation-only merge; no application test or deployment is claimed from this commit.
- PR #37 remains open/draft at `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; compare now reports 86 ahead / 6 behind, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and `mergeable=false`. Keep it out of main until a fresh-main selective integration and exact-head acceptance are complete.


## Current authoritative execution state — 2026-12-14

Read `docs/WEB_EXECUTION_LEDGER.md` first; it is the canonical live status register and supersedes historical branch snapshots in this checklist.

- One active web branch: `integration/asset-workspace-mainline`.
- One active web PR: #46, exact tested head `7f4907b85e834f0af637c0e3783b7f43fe2579e5`.
- Exact-head CI: all five checks passed (runs `49161755720`, `49161755740`, `49161755721`, `49161755746`).
- PR #37 is closed without merge and must not be reopened for duplicate work.
- Accepted slice: canonical world-document contracts and CI wiring. This does not close issue #36 or signify production readiness.
- All subsequent web code, tests and documentation changes must remain on the same active branch/PR until the owner-authorized final release.


## Live reconciliation note — 2026-12-14 (supersedes stale snapshot rows above)

The older repository/PR rows in this checklist are historical snapshots, not current execution authority. The canonical current register is `docs/WEB_EXECUTION_LEDGER.md`.

- Current main: `70129c3572738895812a901c0da77ff7310c8c0d`.
- Only active Web branch/PR: `integration/asset-workspace-mainline` / [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46).
- Audited PR head: `13d7610bc838d8f4b875764f5deb688e3135e67e`, 18 ahead / 0 behind, 14 changed paths.
- Exact-head automated CI: Validate QEngine Web `49175722128`, Web E2E `49175722175`, Agent API Container `49175722199`, Secret scanning `49175722146` — all success on the same SHA.
- Issue #36 remains OPEN. The retired `dev/asset-pipeline` branch is not integrated. Its ZIP importer (CRC disabled/private JSZip metadata), regex-only SVG sanitizer, missing IndexedDB/bundle tests, absent ZIP cancellation and lack of real 3D preview prevent wholesale promotion.
- The world-document aggregate map-cell guard is accepted only as a narrow exact-head-tested criterion. No general project asset library, production asset pipeline or production readiness is claimed.
- This documentation update creates a new head and requires fresh exact-head CI before release decisions.


## Current verified code checkpoint — 2026-12-14

The canonical live status register is `docs/WEB_EXECUTION_LEDGER.md`; older snapshots above are historical.

- Active branch/PR: `integration/asset-workspace-mainline` / PR #46.
- Verified application/test head: `f179d365ba9855e237e0bf946067b0a2b6c655b1` (28 ahead / 0 behind; 16 changed paths).
- Exact-head workflows all passed: Validate `49177888265`, Web E2E `49177888302`, Agent API Container `49177888263`, Secret scanning `49177888294`.
- Added Set-based scene/level asset-reference lookups and a high-cardinality 10,000-ID / 5,000-node / 5,000-entity regression fixture.
- Added attachment format-signature checks with malformed and positive fixtures. These do not replace full media decode, SVG sanitization, ZIP security or 3D geometry preview.
- Issue #36 remains OPEN. IndexedDB project storage, secure ZIP, parser-grade SVG sanitization, real imported-model rendering/dependency resolution and complete upload/export journeys are still not accepted.
- Any subsequent documentation-only head requires its own exact-head CI run before release.


## Verified application/test checkpoint — 2026-12-14 (latest code batch)

The current exact-head evidence and scope boundaries are recorded in `docs/WEB_EXECUTION_LEDGER.md`, section 17.

- Application/test SHA: `48cb0125f952744dc7fff0b6903c35c39c87b2ec` (37 commits ahead / 0 behind main before this documentation synchronization; 16 changed paths).
- Exact-head workflows all passed: Validate `49178592581`, Web E2E `49178592527`, Agent API Container `49178592629`, Secret scanning `49178592586`.
- Binary FBX recognition now validates the canonical 21-byte magic, marker bytes and version field; tests cover standard binary FBX acceptance and malformed marker rejection.
- Prior attachment content-signature guards and high-cardinality world-reference optimization remain covered by the same exact-head full CI.
- Intermediate test-order failure was fixed before the final green SHA; only final SHA evidence is counted.
- Issue #36 remains OPEN. IndexedDB project storage, secure ZIP handling, parser-grade SVG sanitization, actual 3D geometry preview/dependency resolution, full asset-specific journeys and production operations remain incomplete.
- The docs-only commit following this code checkpoint requires fresh exact-head CI before release decisions.


## Latest asset-storage checkpoint — 2026-12-14

The authoritative current evidence is recorded in `docs/WEB_EXECUTION_LEDGER.md`, section 18.

- Exact application/test SHA: `693bb0d30d7dfcd4fd16cb3b47f12fa040cc85e5` (49 commits ahead / 0 behind main; 22 changed paths).
- Implemented project-scoped IndexedDB storage using compound `[projectId, assetId]` keys, atomic metadata/Blob writes, manifest validation, real SHA-256 byte verification, count/byte/file limits checked inside the write transaction, quota error mapping and AbortSignal cancellation.
- Dedicated Chromium tests passed for project isolation, byte/metadata consistency, invalid checksum/MIME/size rejection, delete/clear, 201 cross-tab writes against a 200-asset cap, pre-aborted signals and an abort-listener race.
- Fixed test-runner isolation so the new storage suite runs only in its dedicated Vite harness and does not get swept into the legacy static PWA suite.
- Exact-head workflows all passed: Validate `49180189187`, Web E2E `49180189104`, API Container `49180189107`, Secret Scanning `49180189112`.
- Three Lighthouse lab runs passed all thresholds; median Performance 99, Accessibility/Best Practices/SEO 100; median LCP 1,678 ms, CLS 0.0032, TBT 0 ms, unused JavaScript reduction 79.45%.
- Storage status: TESTED, not full acceptance. Actual disk QuotaExceeded behavior/recovery, Asset Workspace UI integration, secure ZIP, parser-grade SVG sanitization, real media/model preview and full asset workflow E2E remain open.
- Issue #36 remains OPEN; no merge to main and no production-readiness claim.
- Documentation updates after this code SHA require a new exact-head workflow run.


## Current execution checkpoint — 2026-12-14 (supersedes earlier snapshots)

- Active branch/PR: `integration/asset-workspace-mainline` / [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46).
- Exact PR head: `4279ef8bcbe2bb9123ab485e4f39ae7ea988ba10`; base `main` at `70129c3572738895812a901c0da77ff7310c8c0d`; compare 55 ahead / 0 behind; 22 changed paths.
- PR #46 is open, non-draft, unmerged and mergeable. PR #37 is closed without merge. No merge or deployment is authorized by this checkpoint.
- All four mandatory workflows passed on the exact PR head: Validate `49181192132`, Web E2E `49181192123`, Agent API Container `49181192120`, Secret Scanning `49181192125`. Every reported job completed successfully.
- Implemented and tested foundation: canonical scene/map/level validation; typed `qengine.assets/v1` manifest; project-scoped IndexedDB storage with atomic metadata/Blob writes, SHA-256 verification, project/file ceilings, cross-tab count concurrency coverage and AbortSignal race coverage.
- Not complete: Asset Workspace UI/navigation and project identity integration; real QuotaExceeded recovery; secure ZIP import/export/CRC/decompression/path/rollback/cancel; parser-grade SVG sanitization; real media/model decoders and glTF dependency resolution; complete upload/preview/delete/download/import/export desktop/mobile journeys; live production hosting/provider/operations and rollback.
- Issue #36 remains OPEN. Storage foundation is TESTED, not full issue acceptance or production readiness.
- Next batch: define stable project ID ownership and connect upload/list/preview/download/delete to the IndexedDB store, keeping existing Generator attachments distinct. Run quota recovery and object URL lifecycle tests, then secure archive/SVG work and full asset journeys.
- Any new code or documentation commit requires another full exact-head CI run before its SHA can be marked verified.

 
## Current acceptance checkpoint — 2026-12-14 — supersedes earlier snapshots

- Active delivery path: `integration/asset-workspace-mainline` → [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46) → `main`. PR #37 remains closed without merge.
- Tested code SHA: `c01501a2f6265fc9783dcc233b8059b7f050eb9d`; main baseline `70129c3572738895812a901c0da77ff7310c8c0d`; 76 commits ahead / 0 behind; 33 changed paths. PR #46 is open, non-draft, unmerged and mergeable.
- Exact-head gates all PASS: Validate `49194169678`; Web E2E `49194169693`; API Container `49194169719`; Firebase Rules `49194169707`; Secret Scanning `49194169701`.
- Stable game/project ID is implemented for generated/starter games, local draft migration and Cloud saves. Legacy Cloud records receive a deterministic namespace; Firestore permits one-time establishment and prevents subsequent projectId replacement.
- Project Asset Studio UI is connected to the project-scoped IndexedDB store. Dedicated importer accepts PNG/WebP/MP3/OGG/WAV, uses a 10 MB/file UI cap, safe filename/allowlist/signature checks, bounded image dimensions, ArrayBuffer SHA-256 and direct Blob storage (no Base64 expansion).
- Acceptance evidence now includes importer unit tests plus Chromium project asset journey: generate active project → return to home retaining that project → open Asset Studio → upload image → verify rendered preview → download → delete. IndexedDB, PWA, root responsive/offline journeys, Godot headless and three Lighthouse/Web Vitals gates passed on the same SHA.
- The new importer/E2E batch required three targeted fixes (stale `bytes` reference, navigation from workspace to home, and ambiguous global Download selector). All fixes are present in the tested SHA; the final exact-head run is green.
- Accepted slice: stable project identity and the tested PNG project upload/preview/download/delete journey. Do not mark issue #36 complete or claim full production readiness.
- Still OPEN: real constrained-quota recovery and object URL lifecycle tests; broader WebP/audio malformed-media and cancel/rollback tests; secure ZIP import/export (CRC, path traversal, zip-bomb/resource bounds, external refs, cancel/atomic rollback); parser-grade SVG sanitization; real model/media decoders and glTF dependency resolution; full mobile/desktop asset journeys; production hosting/provider/live smoke/monitoring/backup/restore/rollback.
- ZIP, SVG and 3D preview remain explicitly unsupported until their separate security and decoder gates pass.
- Issue #36 remains OPEN; no merge/deployment is authorized by this checkpoint.
- Documentation commit below invalidates the tested code SHA as the PR HEAD; rerun all five workflows on the resulting documentation SHA before marking that HEAD verified.

 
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


## 24. Latest exact-head validation and release-gate status — 2026-12-14

Tested application SHA: 6dbdd644f21a4c904e9eacd3d5490d89e53f67f8  
Main baseline: 70129c3572738895812a901c0da77ff7310c8c0d  
Only active path: integration/asset-workspace-mainline → PR #46 → main.

All five workflows passed on this exact SHA: Validate 49200440831; Web E2E 49200440823; Agent API Container 49200440829; Firebase Rules 49200440862; Secret scanning 49200440827.

Evidence: IndexedDB 7/7, legacy PWA 38/38, root React mobile/game/offline 11/11, Godot 4.8 headless PASS. Three Lighthouse runs: median Performance 100, Accessibility 100, Best Practices 100, SEO 100; median LCP 1,674.8 ms, CLS 0.0041 and TBT 0 ms. Artifact 16712795272.

The Project Asset Studio E2E exercises controlled Chromium 1-byte origin quota, the real failed Blob write, the storage-full alert, absence of a partial asset, successful retry after quota restoration, and preview/download/delete Object URL cleanup. The test preloads lazy Asset Studio chunks while no project exists before enabling the quota constraint.

The tested feature slice supports project-scoped storage and PNG/WebP/MP3/OGG/WAV intake (10 MB/file UI cap), list, image/audio preview, download and delete. Import validation remains partial. SVG, ZIP, video and model preview/import are not accepted capabilities.

W0 governance is accepted only for one-branch/one-PR control; W1 inventory is in progress; W2-A is a foundation slice; W2-B, W3, W4, W5 and W6 remain in progress or blocked; W7 has not started. Issue #36 remains OPEN.

The connected Render workspace has no QEngine service, project or Blueprint. No production deployment was made. Firebase live auth/key restrictions, Upstash production configuration, approved Gemini live smoke/cost boundaries, domain/HTTPS/CORS, monitoring, backup/restore and rollback require owner-controlled setup and evidence.

PR #46 is open, non-draft, unmerged, and GitHub reports mergeable/clean. This is not production acceptance. Do not merge or close issue #36 until remaining criteria are accepted on one final SHA and release authorization is recorded.


## Incremental acceptance clarification — 2026-12-14

A bounded, independently tested sub-slice may be merged without waiting for all W0–W7 work. The umbrella issue and broader work package remain open until every original criterion is met. Keep one long-lived integration branch, batch minor tasks, and keep only one Web PR open at a time. After merge, synchronize the same branch to `main`; open the next PR only when a substantial tested unit is ready.


## 25. Current authoritative execution state — 2026-12-14

- Main baseline: `e612241ce7a4d81436458b1f3da1a4fb59efd53a`.
- Long-lived branch: `integration/asset-workspace-mainline`; only active Web PR: [#48](https://github.com/bowoheru37-crypto/QEngine/pull/48).
- PR #46/#47 are merged as separate accepted units. PR #48 adds asset-only ZIP backup/import/export for PNG/WebP/MP3/OGG/WAV, manual ZIP preflight, CRC/SHA verification, bounds and atomic IndexedDB batch import. It does not preserve scene/game references or complete full project graph round-trip.
- PR #48 exact-head validation is pending on the final documentation-updated SHA. Do not mark it ACCEPTED or merge until the full CI matrix, browser round-trip and Lighthouse thresholds pass on one exact final SHA.
- Issue #36 remains OPEN; SVG/GIF/video/3D decoder/preview, dependencies, full project graph round-trip, low-resource device/heat tests and production operations remain open.


## 26. Schema-based world document authoring — 2026-12-14

- [x] Add starter Scene, Map and Level document creation in the Project Asset Library.
- [x] Add JSON editing with canonical `validateWorldDocument` validation before persistence.
- [x] Persist document changes through project graph revision compare-and-swap; reject stale-tab writes.
- [x] Reload saved documents from project-scoped IndexedDB graph storage.
- [x] Preserve canonical asset-reference closure; documents cannot save references to missing project assets.
- [x] Integrate the editor into `src/components/ProjectAssetLibrary.tsx` without replacing Generator attachments or existing asset preview.
- [x] Extend root browser E2E to create all three document kinds, persist/reload them, and retain them in graph ZIP round-trip.
- [x] Exact-head Validate `49236553081`, Web E2E `49236553109`, Agent API Container `49236553144` and Secret Scanning `49236553091` passed on code SHA `1ced668352f88ee0234a172d2ea1e6cd8b2c9b7e`; three-run Lighthouse passed all thresholds (median Performance 100, LCP 1,517.69 ms, CLS 0.004061, TBT 0 ms). Final docs-synchronized PR head `00f7b8933f3dddc55924bdd8cde0629cf1a23e7c` also passed Validate `49237032781`, Web E2E `49237032731`, Agent API Container `49237032750` and Secret Scanning `49237032809`.
- [ ] Add visual scene hierarchy/manipulation, tile-map painting, level layout tools and runtime/game binding. The current JSON editor is not a visual editor.
- [ ] Complete legacy project/assetManifest migration and verify cross-version round-trips.
- [ ] Complete supported-media capability matrix, mobile/low-memory device testing, and production deployment/monitoring/backup/restore/rollback evidence.

Implementation checkpoint: final docs-synchronized exact PR head `00f7b8933f3dddc55924bdd8cde0629cf1a23e7c`; Validate, Web E2E, Agent API Container and Secret Scanning all PASS (run IDs recorded above). The editor is schema-based JSON authoring only, not a visual editor. PR #51 is ready for review/merge; Issue #36 remains OPEN. Do not mark the editor or issue ACCEPTED until the final exact-head workflow evidence is recorded.

## Current authority — post-merge status (2026-12-14)

This section supersedes older checkpoints above where branch/PR state differs.

- [x] PR #58 manual legacy-reference repair merged to `main`: tested head `35f6906745fade2c1bf28df6d2a89e8e4db7c5ea`; squash merge / current main baseline `9d166a42b413d37334e992f4a87a834e826017f1`.
- [x] Exact-head Validate `49270757383`, Web E2E `49270757357` and Secret Scanning `49270757421` passed before merge.
- [x] Post-merge Validate `49271398778`, Web E2E `49271398467` and Secret Scanning `49271398652` passed on the merge commit.
- [x] Post-merge GitHub Pages workflow `49271395867` passed. Scope remains the static `apps/qengine-prompt-studio/` fallback; this is not deployment of the root React + Express application.
- [x] Three-run post-merge Lighthouse thresholds passed: all three runs scored Performance 100, Accessibility 100, Best Practices 100 and SEO 100; median LCP 1,672.50 ms, CLS 0.004061, TBT 0 ms; unused JS 30,928 bytes (78.44% below 143,445-byte baseline).
- [x] Preserve QDAS-001 directory structure; no folder restructuring was performed.

### Still required before the umbrella web issue / production release can be closed

- [ ] Complete the real media capability matrix and end-to-end fixtures: animated GIF preview, parser-grade SVG sanitization, MP4/WebM playback where supported, and actual lazy GLB/glTF/FBX geometry loading with safe project-relative dependency packaging. Metadata inspection is not a renderer.
- [ ] Complete visual Scene/Map/Level authoring (hierarchy manipulation, tile/map/level tools) and bind those documents/assets to an executing game runtime. Current editor validates and stores canonical JSON; it is not a visual editor or simulation.
- [ ] Expand real mobile asset-workspace flows and constrained-device validation: quota-failure recovery/retry, batch cancellation/rollback, accessibility, low-memory/thermal behavior and representative physical devices.
- [ ] Complete security/reliability verification for every enabled media and archive path, including real-world malformed/truncated fixtures, cross-tab contention and recoverability. Cross-database compensation is not a single atomic IndexedDB transaction.
- [ ] Provision and approve root full-stack hosting, production provider/Firebase/Redis credentials, domain/HTTPS/CORS/trusted-proxy configuration, live API smoke, monitoring/alerts, backup/restore and tested rollback. GitHub Pages remains static-only; `render.yaml` is an auto-deploy-off staging blueprint with externally supplied secrets.
- [ ] Record W0–W7 traceability and owner release sign-off on one final production release SHA.

**Disposition:** PR #58 is complete and merged as an independently accepted web slice. Issue #36 remains OPEN; the overall web ecosystem is not yet production-released. Do not close the issue or mark W0–W7 complete until the remaining evidence above exists.

---

## 27. Repository Audit & 3-Run Forward Development Roadmap (2026-12-14)

### Audit Inventory (Existing Completed Foundations — Preserved, Not Duplicated)
- **Root App & Bundle Discipline:** Preact-compat Vite SPA (`src/App.tsx`, ~74.5 KB entry bundle verified via `scripts/report-web-bundle.mjs`), Express backend (`server.ts`), Gemini routing (`server/geminiClient.ts`, `server/aiProvider.ts`), Firebase rules & client (`firestore.rules`, `src/firebase.ts`, `src/lib/gameRepository.ts`).
- **Asset Pipelines:** Separate 15-format Generator attachment flow (`src/lib/gameAssets.ts`, `server/assetPipeline.ts`, `PromptStudioView.tsx`, `AssetStudioView.tsx`) AND project-scoped IndexedDB store + ZIP/graph bundles (`src/lib/assetStore.ts`, `src/lib/assetBundle.ts`, `src/lib/projectGraph.ts`, `src/components/ProjectAssetLibrary.tsx`) + canonical World Documents (`src/lib/worldDocuments.ts`).
- **11-Layer Core & IDE:** `src/lib/engineArchitecture.ts` (51 systems, origin rebasing, job graph, memory allocator, deterministic clock), `src/lib/qengineBinary.ts` (`QASM1` -> `QEBN v1` + WASM), `WebIdeView.tsx`, `WorkflowEditorView.tsx`, `QualityCenterView.tsx`, `GodotExplorerView.tsx`.
- **Audit Gaps Identified:**
  1. `src/lib/mungilToolchain.ts` was limited to v0.1 raw arithmetic (`9 bytes` per f64 literal, 16-byte header, dead `->` branch in `tokenize`, no variables/control-flow/functions/intrinsics/fuel-halting/portability ABI).
  2. Visual authoring & live HTML5 runtime binding for Scene/Map/Level documents remain schema-JSON only.
  3. Parser-grade SVG sanitization (needs maintained XML/DOM sanitizer dependency) & real GLB/glTF dependency resolution remain open.
  4. Full 320px/200%-zoom accessibility, low-resource thermal testing, and production hosting/observability gates remain open.

### 3-Run Forward Plan

- **Run 1 (Completed & Verified 2026-12-14): Mungil v0.2 Compact ISA (`MGB2`), WASM32 Control-Flow/Intrinsics & Cross-Platform Portability + IDE Integration**
  - Preserve 100% `MGB1` v1 backward compatibility; fix dead tokenizer branch.
  - Implement constant folding, algebraic strength reduction, dead-branch elimination, deduplicated constant pool, 1-to-2 byte small integer/local opcodes (`MGB2`, ~44–75% byte reduction), immutable-by-default `let` / `let mut`, pure helper `fn`, `if/else`, fuel-metered `while`/`for`, capability declarations (`cap`), and 12 deterministic math/engine intrinsics with bit-exact WASM32 MVP + VM parity.
  - Expose Mungil v0.2 size savings, portability matrix (`wasm32-mvp`, `mgb2-vm`, `qengine-fixed-step`), and preset switcher in `WebIdeView.tsx` and self-tests in `QualityCenterView.tsx`.
  - Verified Run 1 results: `17/17` tests pass in `mungilToolchain.test.ts` + `workspaceAdapter.test.ts`; `planning-adapter`, `world-documents`, and `asset-manifest` test suites pass; initial entry bundle stays at `74,519 B`; `WebIdeView` compiles `MUNGIL_V2_SHOWCASE` into `100 B` `MGB2` (`-44.1%` vs `MGB1`) + `249 B` `WASM32` (`VM=39`, `WASM=39`) and `QualityCenterView` parity self-tests pass in live Chromium with 0 console errors.

- **Run 2 (Implemented & Verified 2026-12-14): SVG Sanitization, GIF Support, Real GLB/glTF 3D Decoder, Mungil v0.3 Trig/Calculus & Visual World/Workflow Binding**
  - **SVG Security & GIF Support:** Added `dompurify` (+ server-only `linkedom` via Node `process.getBuiltinModule`) in `src/lib/svgSanitizer.ts` with fail-closed `isSupported` checks and `<!DOCTYPE ... [...]>` handling; expanded asset intake (`types/game.ts`, `gameAssets.ts`, `projectAssetImport.ts`, `projectAssetBundle.ts`, `projectGraphBundle.ts`, `ProjectAssetLibrary.tsx`, `server/assetPipeline.ts`) with validated `GIF87a`/`GIF89a` support (preserving unsupported errors for SVG/GLB in `projectAssetImport`).
  - **Real GLB / glTF 2.0 Decoder & 3D Renderer:** Extended `parseGlbOrGltfInfo` in `src/lib/workspaceAdapter.ts` to decode binary `BIN` (`0x004e4942`) chunks and embedded `data:...;base64` buffers (`POSITION` VEC3 + `INDICES` U8/U16/U32) and report unresolved external dependencies; upgraded `AssetStudioView.tsx` sample GLB + canvas renderer (Lambert directional shading, backface culling, depth sort, zoom slider, wireframe toggle) and added GIF thumbnail/canvas preview.
  - **Mungil v0.3.0 & Web IDE Binary I/O:** Added 11 pure IEEE-754 math/trig/geometry/calculus intrinsics (`sin`, `cos`, `tan`, `atan2`, `hypot`, `dot2`, `dist2`, `wrap_angle`, `smoothstep`, `deriv_step`, `integ_step`) with `MGB2` VM == `WASM32` bit-exact parity (`< 1e-12`), `MUNGIL_V3_PHYSICS_PRESET`, `disassembleMgbBytecode`, and binary `.mgb2`/`.wasm` download + `.mgb`/`.mgl` import in `WebIdeView.tsx`.
  - **Visual Authoring & Live Runtime Binding:** Added Visual/JSON bidirectional Scene (top-down node canvas), Map (tile brush painter), and Level (spawn arena) authoring plus inline delete confirmation in `ProjectWorldDocumentsEditor.tsx`; added live Mungil v0.3 runtime simulation + DNA override commit in `WorkflowEditorView.tsx`; added v0.3 parity check & clear env-guarded Firebase preview status in `QualityCenterView.tsx`.
  - **Unit & Bundle Verification:** `npm run test:planning-adapter` (`88/88` pass), `npm run test:world-documents` (`14/14` pass), `npm run test:asset-manifest` (`57/57` pass across 7 suites), `src/lib/svgSanitizer.test.ts` (`4/4` pass), `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs` (`entryGeneratedBytes: 74,642 B`).

- **Run 3 (Planned Final): Cross-Device Accessibility, PWA Offline Matrix & Production Release Gates**
  - Verify 320 CSS px reflow, 200% zoom, keyboard-only navigation, reduced motion/high contrast across all studio tabs and mobile portrait gameplay (`360x740` / `390x844`).
  - Complete remaining media fixtures (MP4/WebM/FBX geometry decoding beyond headers), external `.gltf` `.bin`/texture archive resolution, physical-device thermal/quota stress tests, and W6 production hosting/Firebase/CORS/observability/rollback gates.

---

## 28. Workspace Reconciliation & Auth/OAuth Acceptance Checkpoint — 2026-12-16

> **Live Status Authority:** See `docs/WEB_EXECUTION_LEDGER.md` for live workspace/CI authority. Items marked `[x]` below reflect workspace implementation and local test/build/Playwright verification as of `2026-12-16`; release-gate `[ ]` items remain open until pushed to GitHub and verified on exact-head CI and live/physical environments.

### Completed & locally verified workspace increments

- [x] **Google OAuth 2.0 Prompt Gate & Mobile Modal (`AuthPromptModal.tsx`, `authErrors.ts`)**: Prompts unauthenticated users before generation, preserves mobile redirect drafts (`qengine-pending-gen-v1`), handles popup-blocked redirect fallback, shows embedded-webview standalone-tab launch guidance, maps auth/network/sign-out error codes cleanly, and renders without overflow down to `320px` (card `259px === 259px` at `280x568`).
- [x] **Auto Per-User Hashed API Key (`apiKeyService.ts`, `server/userAuth.ts`, `firestore.rules`)**: Cryptographically verifies Firebase ID tokens, issues `qe_live_` keys bound to `google_uid`, stores HMAC-SHA256 hashes (`userApiKeys/{uid}`, `users/{uid}`), enforces per-key rate limits across `/api/ai/assist`, `/api/games/*`, and falls back to client-side WebCrypto Firestore sync on static GitHub Pages.
- [x] **Resilient Cross-Mode Session Persistence (`authSessionPersistence.ts`, `server/sessionCookie.ts`, `App.tsx`)**: Mirrors active UI sessions in `localStorage` (`qengine-auth-session-v1`), waits for `firebaseModule.auth.authStateReady?.()` before resetting state on refresh, clears orphaned cookies via `clearServerAuthSession()`, and pairs with HMAC-SHA256 `HttpOnly` `qengine_session` cookies guarded by strict CSRF `Origin` checks.
- [x] **AI Schema Validation & Prompt Studio (`server/aiSchemaValidator.ts`, `PromptStudioView.tsx`)**: Balanced JSON extraction + structural schema validation (`502` on malformed model payloads), real-time brief validation checklist, secret-token guard, and `Undo`/`Redo` edit history.
- [x] **Visual Scene/Map/Level Editors & Non-Destructive Runtime Binding (`ProjectWorldDocumentsEditor.tsx`, `playableHtml.ts`, `App.tsx`)**: Grid-snapped SVG pointer drag-and-drop for Scene nodes & Level entities, continuous click/touch tile brush painting, and `qengine-hot-reload` `postMessage` synchronization updating `window.QEngineWorld` / `window.QEngineDNA` without resetting iframe gameplay.
- [x] **GIF/SVG/GLB Preview, Legacy Asset Migration & Multi-Target Packaging (`AssetStudioView.tsx`, `svgSanitizer.ts`, `projectAssetReferences.test.ts`, `exportTargets.ts`)**: DOMPurify/linkedom SVG sanitization with `100%`/`150%`/`200%` zoom & checkerboard controls, animated GIF Play/Pause toggle, bounded embedded GLB/glTF 3D canvas preview, legacy `string[]` asset-reference repair regression suite (`65/65` pass), and lazy PWA/Desktop/Android ZIP exporters (`98,112 B` entry bundle).
- [x] **GitHub Pages `/QEngine/` Subpath & Optional Backend CORS (`vite.config.ts`, `public/404.html`, `public/sw.js`, `server/cors.ts`)**: Built and verified static Pages output (`QENGINE_GITHUB_PAGES=true npm run build`) alongside optional external Express `VITE_QENGINE_API_BASE_URL` cookie/CORS support (`193/193` planning-adapter tests + `14/14` world-document tests + `65/65` asset-manifest tests = `272/272` pass; `tsc --noEmit` & `eslint firestore.rules` pass).

### Remaining open release & capability gates (W3–W7)

- [ ] **Git Commit, Push & Exact-Head CI Rerun**: Commit workspace changes and pass all required workflows (`Validate QEngine Web`, `QEngine Web E2E` + 3-run Lighthouse thresholds, `Build and deploy QEngine Web`, `Secret Scanning`, `Firebase Firestore Rules`) on the pushed exact SHA.
- [ ] **Physical Device & Live Firebase Acceptance**: Verify live Google OAuth sign-in, reload persistence, sign-out, and touch gameplay on physical `itel A70` Android Chrome against deployed HTTPS origin (`bowoheru37-crypto.github.io` & optional backend).
- [ ] **Remaining Complex Media Decoders**: Complete full MP4/WebM/FBX geometry decoding beyond container headers and external `.gltf` `.bin`/texture dependency resolution.
- [ ] **Production Operations & Legacy Retirement (W6–W7)**: Provision external production backend secrets/Upstash Redis (if serving API endpoints alongside Pages), backup/restore/monitoring runbooks, WCAG assistive-tech audit, and formal sign-off before retiring `apps/qengine-prompt-studio/`.

## 2026-12-28 — Latest continuation checkpoint (PR #119)

- Current work remains on the existing governed branch `fix/prompt-to-game-semantic-fidelity` / PR #119; `main` baseline remains `d86052716b06577143fcc22fda04293c2aae2529` at the last verified repository read.
- E2E diagnosis: the local GGUF test's refined candidate requests an unsupported offline platformer. The product correctly displays the offline genre clarification; the previous test incorrectly expected immediate generation. Test now selects Top-down shooter, confirms, and asserts canvas + shooter HUD while preserving local-only/no-auth/no-hosted-call assertions.
- Frontend local-generation status now uses user-facing language and does not expose raw exception text.
- Status: IMPLEMENTED; exact-head CI pending. This checkpoint is not acceptance evidence. Re-fetch PR head and all required workflow results before changing status to TESTED or ACCEPTED.
- Main is not modified. Preserve current canonical generator, prompt preflight and test ownership; do not introduce duplicate implementations.


## 2026-12-28 — PR #119 exact-head verification (code/test head)

- [x] Refinement sends the original gameplay contract and applies the canonical validator to refined HTML.
- [x] English/Indonesian explicit genre-change and secondary-theme-preservation regression tests.
- [x] User-facing AI/provider error and progress redaction; retry behavior preserved.
- [x] Boss-wave progression regression guard.
- [x] Exact-head CI on \`3a7f065182d57eb1c25ce3e428a2383e51544002\`: all six workflows PASS.
- [x] Planning adapter 382/382; world documents 48/48; Mungil offline video 14/14; contracts 2/2; asset identity 71/71; desktop/mobile E2E, Godot headless and three Lighthouse/Web Vitals audits PASS.
- [ ] Physical itel A70 profiling (RAM/CPU/thermal/touch/cancel/recovery).
- [ ] Human gameplay behavior and perceptual visual acceptance across genre-specific fixtures.
- [ ] Universal multi-genre capability coverage / explicit unsupported-feature report.
- [ ] Live user-owned local neural model smoke and real Godot editor PBR save/reopen.

This exact-head receipt is evidence for the code/test SHA above. Subsequent documentation-only commits create a new head and require fresh exact-head CI before being called fully accepted. PR #119 remains Draft; Issue #118 remains OPEN.


## 2026-12-28 — Frontend safe-error and refinement continuity acceptance

- [x] Canonical user-facing error mapper added and tested; no new dependency.
- [x] Firestore JSON/auth metadata, unknown SDK/stack payloads and provider/internal codes fall back to concise localized UI copy.
- [x] Safe mapper applied across asset, runtime, API key, generation/SSE, refinement, audio, cloud operations, profile and export toasts/modal errors.
- [x] TDD RED confirmed on test-only head \`3d0634ba6e85257afa48ca1b10607d3c073f2860\`: 382 existing pass, 4 new mapper tests fail because helper was absent.
- [x] GREEN exact code/test head \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\`: planning adapter 386/386, world docs 48/48, Mungil offline-video 14/14, extra contracts 2/2, asset identity 71/71.
- [x] All six workflow families PASS, including Chromium desktop/mobile E2E, Godot headless and three-run Lighthouse/Web Vitals.
- [ ] Redact UID/email/provider metadata from internal Firestore diagnostic payload/logging (#106).
- [ ] Physical itel A70 profiling; human gameplay/perceptual acceptance; multi-genre semantic coverage (#118).
- [ ] Owner-approved production API host and server-only secret setup (#98).
- [ ] Live local neural-model smoke and real Godot editor PBR round-trip.

Code/test receipt above is verified on \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\`. Subsequent documentation-only commits create a new PR head and require fresh exact-head CI. PR #119 remains Draft; #118/#98/#106 remain open.


## 2026-12-28 — Firestore source diagnostic redaction acceptance

- [x] Add pure bounded Firestore diagnostic builder with allowlisted codes and operation types.
- [x] Stop writing raw SDK message, complete document path/ID, UID, email, tenant or provider data into Firestore error logs/payloads.
- [x] Add three redaction/allowlist/missing-path regressions and wire into canonical planning suite.
- [x] TDD RED on test-only head \`a9621c05afe8046996ca0f2af7de47fcda850980\` (386 existing tests passed; 3 new failures).
- [x] GREEN exact code/test head \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`: planning adapter 389/389; world documents 48/48; Mungil offline-video 14/14; contracts 2/2; asset identity 71/71.
- [x] All six PR workflows PASS, including desktop/mobile E2E, Godot 4 headless and three-run Lighthouse/Web Vitals.
- [ ] Broad audit of any other diagnostics/logging sinks for secrets/PII.
- [ ] Physical itel A70 profiling; human gameplay/perceptual and multi-genre semantic acceptance.
- [ ] Approved production API host and server-only secret config (#98).
- [ ] Live local neural-model smoke and Godot editor PBR import/save/reopen.

Exact code/test receipt is \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`; subsequent docs commits require fresh exact-head CI. PR #119 remains Draft.
