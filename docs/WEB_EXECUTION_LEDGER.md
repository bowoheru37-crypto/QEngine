## 2026-12-29 — Low-RAM worker concurrency

- Updated `src/lib/localAiRuntimePolicy.ts`: low-RAM mode and reported device memory at or below 4 GiB now force a single worker, regardless of logical CPU count. Two workers remain available only on higher-memory profiles with more than four logical cores.
- Added/updated regression assertions for 2-GiB, low-RAM/16-core, unknown-hardware, and higher-memory cases. Existing model budgets and no-download/no-remote-network rules are unchanged.
- Source/test commits: `dd785c7a6cbcebfe6f17951eb0d408a37f702a61`, `583131646e186bacf540004c6bd4b29fbb0d17f6`, `b0217f0ffec0b3c476e44fd9dfd2bf8acc27bf84`.
- CI and physical itel A70 validation: pending; no device-level reliability claim.
- PR #122 remains Draft/open; main unchanged.

## 2026-12-28 — Boss-phase-3 dodge coverage and diagnostic assertion

- Exact-head run on `fff0441361673cae4269993560f8198a02badb26` passed Validate, Build/Deploy artifact, Secret Scanning, MCP Bridge and Agent API Container. Chromium Root React E2E had 31/32 passing; IndexedDB 10/10, legacy PWA 38/38, Lighthouse three-run thresholds passed.
- Updated evidence: with deterministic seed the full encounter reaches boss phase 3, but boss defeat is not recorded before the player is defeated. The visual artifact shows the boss remains alive in phase 3 while the player is at the bottom lane.
- The acceptance driver had held the player at 78% arena height throughout the boss fight. Since the production touch control supports both axes, the next E2E iteration moves to 62% arena height during the encounter, shortening projectile travel and testing vertical as well as horizontal dodge behavior. The boss defeat assertion now embeds the measured runtime telemetry (difficulty, enemy/projectile damage counts, player X/lives) in its failure message.
- This changes only the test driver and diagnostic message; it does not lower phase, boss-health, defeat, wave or survival acceptance. No runtime damage tuning is made without the next measured result.
- PR #122 remains Draft/open; issue #118 remains open; main is unchanged.

---

## 2026-12-28 — Boss shooter E2E deterministic seed and damage diagnostics

- Exact-head run on `02775eb7991439612734e5b466be7b709f6a9ffc`: Build, Validate, Secret Scanning, MCP Bridge and Agent API Container passed; Chromium E2E still failed the Space Boss Shooter full encounter. IndexedDB 10/10 and legacy PWA 38/38 passed; root React had 31 passes and one gameplay failure. Lighthouse three-run thresholds passed.
- The updated Playwright run now confirms the clean boss-entry boundary and phase 2, but the player still reaches game-over before phase 3. The screenshot shows BOSS · PHASE 2 and Lives 0; the previous empty-threat parser fix alone was insufficient.
- Next diagnostic step: publish hidden runtime counters for enemy-contact versus hostile-projectile damage, player lane and resolved difficulty. Pin the next creative seed to `1` in this one E2E scenario only, where the prompt hash resolves to the lowest difficulty tier; production seed generation remains fresh/random. Change the test to stop promptly on boss defeat or game-over and include telemetry in assertion output. Keep actual boss phase 3, boss defeat, wave advancement and survival assertions unchanged.
- No gameplay balance change has been made until the damage source is measured. PR #122 remains Draft/open; issue #118 remains open; main is unchanged.

---

## 2026-12-28 — Chromium boss-dodge test driver correction

- Exact-head CI on `6027453b97c624178d75803770012bb215c7feae` completed with 5/6 workflows passing. Production build, Validate, Secret Scanning, MCP Bridge and Agent API Container passed; Chromium E2E failed only in the Space Boss Shooter full encounter scenario. IndexedDB 10/10 and legacy PWA 38/38 passed; root React had 31 passing and the single gameplay scenario failure.
- Inspected the uploaded Playwright screenshot and error context: the shooter reached BOSS phase 3 but the test player was defeated before boss defeat; the gameplay HUD showed Score 80, Wave 1 and Lives 0.
- Root cause in the E2E dodge driver: parsing an empty comma-separated threat string with `split(',').map(Number)` converted the empty token to numeric zero. This fabricated a projectile threat at x=0 and biased the dodge target toward the far-right edge. The production runtime's threat projection was not the source of this false threat.
- Corrected `tests/root-app.spec.js` to trim and discard empty tokens before numeric conversion. The test still requires kill progression, boss phases 1/2/3, boss defeat, wave advancement and no game-over; acceptance has not been weakened.
- Next: run all six workflows on the new final exact head, inspect full browser evidence, then continue the remaining gameplay and manual device gates. PR #122 stays Draft/open; issue #118 stays open; no merge or deployment.

---

## Latest continuation — prompt genre preflight hardening — 2026-12-28

- Branch: `integration/qengine-pr119-pr120-reconcile`; PR #122 remains the sole active combined review, OPEN/DRAFT, targeting `main`. Current source/test head: `028d6dade911f43a28032150daeb4579e5ba9d81`. Main remains `d86052716b06577143fcc22fda04293c2aae2529`.
- Fixed a false conflict in `analyzeOfflineGamePrompt`: a distant secondary “puzzle-like” UI mention no longer conflicts with the primary shooter genre merely because an unrelated “and/dan” appears between the words. Closely coordinated primary pairs (“shooter and puzzle game”) still require clarification.
- Added two regression tests: secondary puzzle-like HUD/UI in a Space Boss Shooter brief stays `Arena Shooter`; an explicit coordinated shooter-and-puzzle primary request remains `conflicting-primary-genres`.
- Exact-head Validate `52295725224` PASS. Planning adapter **410/410**, world-document contracts **48/48**, offline-video kernel **14/14**, Gemini client **2/2**, canonical asset/identity/import/bundle/graph/references **78/78**. The new tests are explicitly logged as passing subtests 381 and 382.
- Exact-head Build/Pages artifact `52295725078`, Secret Scanning `52295725106`, MCP Bridge `52295725124`, and Agent API Container `52295725196` PASS. Pages deployment/smoke is SKIPPED by PR policy.
- Chromium E2E `52295725127` was cancelled before test steps started, including after retry. It is not a pass; browser-level regression, Godot browser validation and Lighthouse have not been re-established for this head.
- Issue #118 and PR #122 received progress comments with exact evidence and explicit remaining gates. #118 stays OPEN. All 24 non-PR issues remain open pending their individual acceptance.
- No merge, production deployment, physical Android acceptance, local model inference/perceptual acceptance, issue closure, branch deletion or history rewrite.
- Next: resolve the E2E run cancellation at workflow/runner level, obtain a successful exact-head browser run, then continue issue #96 Firebase session recovery and remaining asset-format/runtime gates.

---

## Source and asset-preview continuation — 2026-12-28

- Repository: `bowoheru37-crypto/QEngine`; branch: `integration/qengine-pr119-pr120-reconcile`; verified source/test head before this documentation sync: `8e347595c0cf62ae7dd3918cbd2ccac3ce5511d4`.
- Added Project Asset Library MIDI preview by reusing canonical `parseMidiSmf` and `playMidiEventsWithWebAudio`; bounded preview to 30 seconds / 128 note events; resume AudioContext from user interaction; stop playback on selection change/unmount.
- Added canonical `midi` preview mode to asset type and manifest validation so the capability is represented explicitly rather than mislabelled as native audio. Project bundle preserves MIDI source bytes and `midi` preview metadata. MIDI source remains event data, not recorded audio or a General MIDI/soundfont instrument.
- Added parser contract coverage, bundle round-trip coverage and browser E2E assertions for Play/Stop and preview metadata. Replaced unknown raw internal asset error-code fallback with user-facing safe text.
- Exact-head workflow set on `8e347595c0cf62ae7dd3918cbd2ccac3ce5511d4`: Validate `52291002978` PASS; Build/Deploy artifact `52291002813` PASS; Secret Scanning `52291002827` PASS; MCP `52291003069` PASS; Agent API `52291002973` PASS; Chromium E2E `52291002958` PASS.
- Tests: planning adapter 408; world documents 48; offline-video kernel 14; Gemini client 2; asset manifest/project identity/import/bundle/graph/references 78; IndexedDB 10/10; legacy PWA 38/38; root React desktop/mobile/game/offline 30/30; Godot 4.8 headless passed; Redis cross-instance rate-limit passed.
- Lighthouse three-run: Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100; LCP median 1,932.839 ms; CLS/TBT 0; unused JS 54,318 B (62.13% below baseline); all configured thresholds passed.
- Pages build/artifact succeeded; deployment/smoke was skipped by PR policy. No live production deployment, physical Android test, local model inference or full format acceptance is claimed.
- The current doc-only synchronization must receive its own six-workflow exact-head verification. PR #122 remains Draft; all 24 non-PR issues remain open pending issue-specific functional/manual acceptance. Main unchanged at `d86052716b06577143fcc22fda04293c2aae2529`.
- Next: verify the doc-sync head; then continue WebM/MP4 intake and safe preview, glTF/FBX dependency-aware preview, safe TSCN, audio playback compatibility, local inference quality, prompt-to-game genre acceptance, Mungil compiler/IDE parity, Firebase/device recovery and production operations. Preserve branch/commit history.

---

## Verification checkpoint — 2026-12-28 (exact-head CI and acceptance reconciliation)

- Repository: `bowoheru37-crypto/QEngine`; integration branch: `integration/qengine-pr119-pr120-reconcile`.
- Verified pre-documentation head: `d89d8e7c0c66d566f97d4c73ac257a4f457f1623` (PR #122, 168 ahead / 0 behind `main`, mergeable). Main ref remains `d86052716b06577143fcc22fda04293c2aae2529`.
- PR state: #122 remains OPEN/DRAFT; it is the sole open PR. PRs #119 and #120 remain CLOSED/UNMERGED as superseded; branch and commit history retained.
- Exact-head workflow results on `d89d8e7c0c66d566f97d4c73ac257a4f457f1623`: Validate QEngine Web PASS (`52287334008`); Build and deploy QEngine Web PASS for build/artifact (`52287334052`); Secret Scanning PASS (`52287333978`); QEngine MCP Bridge PASS (`52287333958`); QEngine Agent API Container PASS (`52287334005`); QEngine Web E2E PASS (`52287333860`).
- Validation included JavaScript syntax, manifest/app-shell validation, root PWA checks, production build/typecheck, lint/security scripts, deterministic planning adapter, world-document contracts, adapted Mungil offline-video kernel, canonical asset-manifest/project-identity contracts, production PORT/Docker smoke, MCP protocol/security/Worker bundle and API health/secured-agent smoke.
- Browser evidence: project IndexedDB asset-store 10/10; legacy PWA 38/38; root React desktop/mobile/game/offline E2E 30/30; Godot 4.8 headless project validation passed. Shared Redis rate-limit integration passed across two QEngine instances (8 allowed, ninth blocked).
- Three-run Lighthouse: Performance scores 99/98/99 (median 99); Accessibility/Best Practices/SEO 100 each; LCP 1,873.1248 / 2,012.904 / 1,873.1727 ms (median 1,873.1727 ms); CLS 0 in all runs; TBT 0 ms in all runs; unused JavaScript 54,318 B (62.13% below 143,445 B baseline). All configured threshold assertions passed.
- Build/deploy nuance: production site build and Pages artifact upload passed; deploy/smoke job was SKIPPED by PR policy. No live Pages deployment or production API operation is claimed.
- Tracking: 24 non-PR issues remain OPEN, with issue-specific status notes already recorded. Do not close any issue solely because CI passed.
- Remaining release blockers: physical low-entry Android (RAM/frame time/thermal/lifecycle/recovery), live local model inference and perceptual output review, full eight-view identity/anatomy/camera acceptance, MIDI/AAC actual playback, WebM/MP4 Project Library intake/preview, GLB/glTF/FBX preview/dependency packaging, safe TSCN import, Godot editor PBR save/reopen/material assignment, Firebase physical-device session restoration, production API hosting/monitoring/rollback, and remaining scene/runtime/asset binding acceptance.
- This entry records the pre-documentation head. The documentation-only sync containing this entry is a new commit and must receive its own exact-head CI before any merge consideration.
- No runtime source was changed in this documentation reconciliation; no issue was closed, no PR merged, and no deployment performed.

---

## Continuation session — 2026-12-28 (documentation authority reconciliation)

- Corrected the Web completion checklist's stale historical header so it explicitly points to the sole current integration PR #122 and the current release gates.
- Change commit: `bc29d34787a6f4462db3b26e7969569b439f4e86`; branch: `integration/qengine-pr119-pr120-reconcile`.
- This is a documentation-only update; it does not claim new runtime capability, production deployment, physical-device testing, or closure of any issue.
- Re-run all six workflows on the final resulting PR head before using this snapshot as current evidence.
- Preserve #122 as Draft until the manual acceptance items in this ledger and the asset-format matrix are evidenced. Do not merge or close issues based on documentation changes.

---

## Current integration checkpoint — 2026-12-28 11:31 UTC

- **Repository:** `bowoheru37-crypto/QEngine`; default branch `main` is unchanged.
- **Single active PR:** [#122](../pull/122), Draft/open, branch `integration/qengine-pr119-pr120-reconcile`; current code/test head at this checkpoint: `9e91c2e4aafdfd671637c679ac4ac6d96960f089`. Code/test head compare: 162 commits ahead / 0 behind `main`; mergeable, no merge performed.
- **PR consolidation:** standalone PRs #119 and #120 are closed as superseded by #122. Their branches and commit histories are preserved. #122 is the sole combined review surface.
- **Issue tracking:** all 24 open non-PR issues received an issue-specific status comment on 2026-12-28; issue #36 body was updated with the MIDI and remaining-format acceptance matrix. Issues remain open where independent acceptance gates remain.
- **MIDI SMF slice:** canonical `kind=midi`, `format=midi`, MIME `audio/midi`; both `.mid` and `.midi` are accepted. The bounded inspector accepts SMF format 0/1 with PPQN timing, validates header/track/event/VLQ/tempo boundaries, and rejects format 2/SMPTE timing and malformed streams. MIDI is event data, not browser-playable encoded audio; preview/playback is explicitly unavailable. ZIP byte-for-byte round-trip, manifest/MIME, malformed-file tests and a Chromium import/export test were added.
- **Frontend cleanup:** the Project Asset Library now presents a short format summary, identifies MIDI as music data, avoids claiming MIDI playback, and no longer displays the selected asset's raw checksum in the primary preview header.
- **Exact-head CI:** all six workflows passed on code/test SHA `9e91c2e4aafdfd671637c679ac4ac6d96960f089`: Validate QEngine Web `52284689506`; Build and deploy QEngine Web `52284689365`; Secret scanning `52284689352`; QEngine MCP Bridge `52284689299`; QEngine Agent API Container `52284689291`; QEngine Web E2E `52284689287`.
- **Browser evidence:** project-scoped IndexedDB asset-store tests 10/10; legacy PWA browser tests 38/38; root React desktop/mobile/game/offline E2E 30/30 (includes MIDI Asset Library import and ZIP export); Godot 4.8 headless project validation passed.
- **Lighthouse (three runs):** Performance 99/99/98 (median 99); Accessibility, Best Practices and SEO 100 in every run; LCP 1,900.5/1,932.8/2,094.9 ms (median 1,932.8 ms); CLS 0/0/0; TBT 0.5/3/0 ms; unused JS 54,318 B (62.13% below 143,445 B baseline); guest-route Firebase Auth transfer 0 B.
- **Documentation-head CI:** all six workflows also passed on documentation head `c90da2fb7509040aac9d8cbb2769b5c9c2f0ab45`: Validate `52285445679`; Build/Deploy `52285445693`; Secret Scanning `52285445716`; MCP `52285445650`; Agent API `52285445740`; E2E `52285445783`.
- **Documentation-head browser evidence:** IndexedDB 10/10; legacy PWA 38/38; root React 30/30; Godot 4.8 headless validation passed. Lighthouse: Performance 98/99/98 (median 98); Accessibility/Best Practices/SEO 100; LCP 2,051.3/1,896.2/1,983.1 ms (median 1,983.1 ms); CLS 0; TBT 0/0/0 ms; unused JS 54,318 B (62.13% below 143,445 B baseline); guest-route Auth bytes 0.
- **Production build:** build/deploy workflow passed, but GitHub Pages deployment step was skipped by PR policy. No production deployment or production API availability is claimed.
- **Still not accepted:** AAC device/browser playback; MIDI synthesis/playback; GLB/glTF/FBX Project Library preview/dependency resolution; WebM/MP4 import/preview; safe TSCN import; physical itel A70 low-RAM, thermal and recovery QA; real user-owned local diffusion inference; perceptual eight-view/animation review; Godot editor PBR/material save-reopen; production Express API hosting/health/monitoring/rollback; Firebase session restoration on physical Android.
- **Next:** continue physical Android/import-recovery and remaining format acceptance; keep PR #122 Draft until manual gates are evidenced. This documentation-only commit triggers another exact-head CI set. Do not merge, deploy, delete branches or remove history.

---

## Current AI Studio Google Integrations Checkpoint — 2026-12-26

- **Firebase (Google Sign-In & Cloud Firestore)**: Provisioned project `gen-lang-client-0367852207` with named Firestore database `ai-studio-qengine-7ecd6b12-bc66-4cfd-b8bf-57621d410634` (`firebase-applet-config.json`), deployed `firestore.rules` via `fax.DeployRules` (succeeded), and wired safe env fallbacks in `vite.config.ts` and `server/userAuth.ts` (skipped in `NODE_ENV=test` so unit/integration tests and GitHub CI stay isolated without committing `firebase-applet-config.json`).
- **Gemini API**: Already wired server-side via `server/geminiClient.ts` (`@google/genai`, `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`).
- **Hermetic test fix (`server/agentApi.integration.test.ts`)**: Set `QENGINE_REQUIRE_USER_AUTH: 'false'` on the zero-fee policy fixture so local Firebase configuration does not mask the `503` check.
- **Google Drive (`drive.file`)**: Completed OAuth setup on project `gen-lang-client-0367852207` (`set_up_oauth`), added `GOOGLE_DRIVE_SCOPES` + strictly in-memory OAuth access token caching in `src/firebaseAuth.ts`, created `src/lib/googleDrive.ts` (Drive v3 multipart upload/list/download/delete limited to `qengineBackup=true` files), and added lazy-loaded `src/components/GoogleDriveModal.tsx` wired from `StudioDrawer` and `App.tsx` with official Google Sign-In button, empty/loading/error states, and mandatory in-app confirmation before overwriting or deleting Drive backups.
- **Complete Environment Configuration Ecosystem**:
  - Added centralized server validator, zero-dependency `.env` loader (skipped in `NODE_ENV=test`, never overrides platform secrets), and safe non-secret `/api/health` summary in `server/envConfig.ts` (`server/envConfig.test.ts`), wired into `server.ts` startup.
  - Typed all 9 public `VITE_*` variables in `src/vite-env.d.ts`, updated zero-secret `.env.example` with safe defaults, and added `VITE_QENGINE_API_BASE_URL` + `VITE_QENGINE_REQUIRE_USER_AUTH` `ARG`/`ENV` parity to `Dockerfile`.
  - Created gitignored local `.env` pre-filled with all non-secret Google AI Studio, Firebase (`gen-lang-client-0367852207` + restored named DB `ai-studio-qengine-7ecd6b12-bc66-4cfd-b8bf-57621d410634`), Google Drive, CORS (`ais-dev`/`ais-pre`/GitHub Pages), proxy (`TRUST_PROXY_HOPS=1`), and trusted reference host defaults — leaving only optional/secret keys blank.
  - Added zero-dependency `scripts/check-env.mjs` (`npm run check:env`) auditing parity across `src/`, `.env.example`, `.env`, `src/vite-env.d.ts`, and `Dockerfile` plus secret-leak guardrails.
- **Local AI & Local Diffusion Studio Settings (AI Studio Cloud Environment)**:
  - Verified runtime honestly: no `sd`/`sd-server`/`ollama`/`llama-server` binaries, no GPU, and `127.0.0.1:8368` unreachable in this container.
  - Added canonical `src/lib/localAiSettings.ts` (`src/lib/localAiSettings.test.ts`) with `offline-first` default mode, loopback/private-LAN URL enforcement, `CAMERA_VIEW_PRESETS`-derived validation, Low-RAM `384px` / `4`-step / refinement-`off` caps, clean default negative prompt, and corrupted-storage recovery.
  - Added 5 public `VITE_LOCAL_*` variables (`VITE_LOCAL_AI_MODE`, `VITE_LOCAL_DIFFUSION_URL`, `VITE_LOCAL_DIFFUSION_DEFAULT_STEPS`, `VITE_LOCAL_DIFFUSION_MAX_SIZE`, `VITE_LOCAL_AI_MEMORY_ENABLED`) across `.env`, `.env.example`, `src/vite-env.d.ts`, and `Dockerfile` (now 14/14 `VITE_*` parity in `npm run check:env`).
  - Wired automatic persistence, mode selector (`Offline-first (AI Studio)` / `Auto` / `Server sd-server lokal`), dynamic endpoint-synced `sd-server` setup command, and one-tap **Reset Default AI Studio** inside `AssetStudioView`.
- **Verified checks**: `npm run check:env` PASS (14/14 `VITE_*` vars aligned), `npm run test:planning-adapter` PASS (exit 0, includes `server/envConfig.test.ts` and `src/lib/localAiSettings.test.ts`), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`, `eslint firestore.rules`, legacy syntax checks) PASS.

---

## Current AI Studio Local Diffusion & 8-Direction Consistency Checkpoint — 2026-12-26

> **Authority Note:** Local workspace state in `/app/applet`. This container has **no** `sd`/`sd-server` binary and **no** listener on `127.0.0.1:8368`, and no physical low-end Android device is attached. Live diffusion inference proof and physical Android acceptance therefore remain **OPEN / BLOCKED** honestly.

- **Turnaround Overflow & Variation-Poisoning Repair (`src/lib/localDiffusion.ts`, `src/lib/localDiffusionTurnaround.ts`)**:
  - Isolated turnaround identity boilerplate into a dedicated `extraDirective` parameter on `buildLocalDiffusionPrompt`, preventing `LOCAL_DIFFUSION_PROMPT_INVALID` (>4000 chars) crashes on photorealistic briefs and stopping literal words like `"lighting"`/`"materials"` in boilerplate from disabling creative variation.
  - Restored canonical viewer-relative left/right side maps across `0°..315°` and prevented caller-supplied `referenceImage` leaks.
- **Honest Live Diffusion Acceptance Probe & Consistency Report (`src/lib/localDiffusion.ts`, `src/lib/localDiffusionTurnaround.ts`, `src/components/AssetStudioView.tsx`)**:
  - Added `inspectWebpDimensions`, `probeLocalDiffusionRuntime` (`'live-verified' | 'fixture-only' | 'unreachable'` with latency, model, capability flags, and byte budget), `measureTurnaroundFrameRgba`, and `validateLocalDiffusionTurnaround` (yaw order, uniform dimensions, `≤350 KB` byte limit, unique seeds/FNV-1a hashes, optional silhouette scale/baseline/centroid/palette drift).
  - Wired sequential low-RAM `ImageBitmap` measurement (`≤128 px`, immediate `.close()` in `finally`), inline mobile-safe proof card (`min-w-0`, `break-words`), and JSON acceptance report export (`URL.revokeObjectURL`) in `AssetStudioView`.
- **Offline 8-Direction Visual Upgrade & SVG Compaction (`src/lib/offlineGameGenerator.ts`)**:
  - Upgraded projected 3D humanoid atlases with **Notan warm-key / cool-fill Lambertian shading** + rim highlight (`data-shading="notan-lambertian"`) and oriented **68-point facial landmark overlays** (`data-face-landmarks="68"`) on front/3-quarter/side views (omitted on true rear views).
  - Hoisted `stroke-width`, trimmed trailing `.0` decimals, and compacted hex colors: 8-direction atlas shrunk from **551,083 B** (over `MAX_SVG_BYTES`) → **435,829 B** (-21%); camera study atlas shrunk from **486,381 B** → **385,220 B** (-21%).
- **Helper Deduplication (`src/lib/proceduralRefinement.ts`, `src/lib/localDiffusion.ts`, `src/lib/localVideoDiffusion.ts`, `src/lib/offlineVideoAnimator.ts`, `src/lib/offlineGameGenerator.ts`)**:
  - Consolidated `createCreativeSeed32`, `hashString32`, `isPromptClauseNegatedAt`, `bytesToBase64`/`base64ToBytes`, and `MAX_SINGLE_ASSET_BYTES`.
- **Asset Studio Turntable, Per-View Lock/Retry, Guided Server Setup & Mobile UX (`src/components/TurnaroundViewerPanel.tsx`, `src/components/AssetStudioView.tsx`, `src/lib/localDiffusionTurnaround.ts`)**:
  - Added interactive 8-angle drag/scrub/autoplay turntable supporting both live local diffusion frames and bundled offline 8-direction SVG atlases (zero `sd-server` needed).
  - Exported `regenerateLocalDiffusionTurnaroundView` reusing the shared turnaround prompt/side-map builder and view-0 `ref_images` anchor; wired per-view lock/unlock, single-angle regeneration, and one-click horizontal PNG/WebP sprite sheet + `.atlas.json` export.
  - Added compact `<360px`-safe horizontal tabs (`8-Arah`, `Local AI`, `Inspektor`, `Ekspor & Budget`), sticky bottom quick-action bar, collapsible guided `sd-server` setup command with clipboard copy, and auto-detected/toggleable Low-RAM preset (`deviceMemory <= 4` → `384px` cap, `4` steps, refinement off, auto-spin/autoplay paused).
- **Offline Visual Depth Upgrade (`src/lib/offlineGameGenerator.ts`)**:
  - Added radial atmospheric glow (`#atmoGlow`), midground ridge layer (`#midRidge`), and seeded foreground silhouettes to offline scene SVGs; added shoulder pauldrons/collar wrap, waist belt crest, 2-segment flared draped cloak, and crisper Notan specular roll-off within the strict `800`-triangle / `512 KB` mobile budgets (stress-tested up to `790` tris / `502 KB`).
- **Verified Local Checks (2026-12-26, updated)**:
  - `localDiffusion.test.ts` + `localDiffusionTurnaround.test.ts` + `offlineGameGenerator.test.ts`: **64/64 PASS**.
  - `npm run test:planning-adapter`: **PASS** (exit 0 prior pass; targeted suites re-verified at 64/64 above).
  - `npm run test:asset-manifest`: **69/69 PASS**.
  - `npm run test:offline-video`: **2/2 PASS**.
  - `constructiveDrawing.test.ts` + `offlineMusicSynth.test.ts` + `promptSemantics.test.ts`: **17/17 PASS**.
  - `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: **PASS** (`entryBundle: index-DS9Ojjmv.js`, `entryGeneratedBytes: 100,516 B`, 35 sources, `158,636 B` sourceBytes — zero leakage into initial entry).
- **Still Open (Not Claimed)**:
  - Live `sd-server` inference & real generated WebP/WebM pixel quality proof (`probeLocalDiffusionRuntime` reports `'unreachable'` in this container).
  - Physical low-end Android device acceptance (`itel A70` / low-RAM Chrome profiling, thermal, decode speed, touch/viewport reflow).

---

## Current AI Studio Web Execution Checkpoint — 2026-12-16 (Latest Workspace State, Uncommitted/Unpushed)

> **Authority Note:** This checkpoint reflects verified local workspace state in `/app/applet` (not yet committed/pushed to GitHub because this AI Studio workspace has no `.git` remote history; prior PR/Main SHAs below remain historical GitHub baselines until pushed and re-run through GitHub Actions).

- **Google OAuth 2.0 Modal, Error Recovery & Mobile Responsiveness (`src/components/AuthPromptModal.tsx`, `src/lib/authErrors.ts`, `src/firebaseAuth.ts`)**:
  - Updated `AuthPromptModal` for zero overflow on narrow viewports (`min-w-0`, `max-h-[calc(100dvh-1.5rem)]`, `overflow-y-auto`, sticky footer actions, safe padding, `touch-manipulation`, explicit `Batal` dismissal and ESC handling).
  - Normalized Firebase/network/cookie/popup auth errors (`src/lib/authErrors.ts`) into actionable Indonesian messages covering mobile webview/iframe `auth/network-request-failed`, popup-blocked redirect fallback, unauthorized domain, disabled Google provider, and cancelled popup/redirect flows.
  - Added iframe/webview standalone-tab launcher guidance when embedded browser contexts block Google OAuth transport.
- **Resilient Cross-Mode Session Persistence & CSRF Origin Hardening (`src/lib/authSessionPersistence.ts`, `server/sessionCookie.ts`, `server/sessionCookie.test.ts`, `server/cors.ts`, `server/cors.test.ts`, `server.ts`, `src/lib/apiBase.ts`, `src/App.tsx`)**:
  - Implemented dual-layer session continuity: browser UI snapshot persistence (`qengine-auth-session-v1` in `localStorage` with TTL, corrupted-payload guard, and multi-tab `storage` listener) paired with server HMAC-SHA256 signed `HttpOnly` `qengine_session` cookie (`/api/auth/session`, `DELETE /api/auth/session`, `/api/auth/logout`; `SameSite=None; Secure` for cross-origin static Pages → backend).
  - Awaited `firebaseModule.auth.authStateReady?.()` before clearing persisted guest/session state in `src/App.tsx` on page refresh, preventing premature re-prompt flashes and cleaning orphaned server cookies via `clearServerAuthSession()`.
  - Hardened `isValidAuthCookieMutationOrigin` in `server/sessionCookie.ts` to validate `Origin` strictly against allowlisted CORS origins or `Host`/`X-Forwarded-Host` before inspecting `X-Requested-With` (tested with cross-origin spoofing negative fixtures in `server/sessionCookie.test.ts`).
- **GitHub Pages `/QEngine/` Subpath & Optional Backend Sync (`vite.config.ts`, `src/lib/apiBase.ts`, `src/lib/apiKeyService.ts`, `src/components/StudioDrawer.tsx`, `public/404.html`, `public/sw.js`, `.github/workflows/deploy-qengine-web.yml`)**:
  - Supported static GitHub Pages builds (`QENGINE_GITHUB_PAGES=true`) with `/QEngine/` asset paths, SPA `404.html` restore, `qengine-shell-v3` service worker isolation, WebCrypto static API key fallback when no Express API is attached, and optional `VITE_QENGINE_API_BASE_URL` + CORS allowlisting (`CORS_ALLOWED_ORIGINS`, `CORS_ALLOW_GITHUB_PAGES`) when paired with an external Express/Cloud Run backend.
- **Screenshot & Proof Evidence Audited (`public/assets/aistudio/`, `public/proof/`)**:
  - Archived mobile webview OAuth screenshots `public/assets/aistudio/Screenshot_20261217-083501_09d0d24e.png` and `public/assets/aistudio/Screenshot_20261217-083504_9362740f.png` documenting mobile `AuthPromptModal` pre-fix layout and `Koneksi ke Google/Firebase gagal` state; archived 2026-12-13 UI captures (`Screenshot_20261213-024301_55826a22.png`, `Screenshot_20261213-033832_07f8fb08.png`, `Screenshot_20261213-033836_a7309151.png`); and retained generated 3D proof assets in `public/proof/` (`screen_1_prompt.png`..`screen_5_godot_menu.png`, `workflow_3d_portrait.webm`).
- **Verified Workspace Checks (2026-12-16)**:
  - `npm run test:planning-adapter`: **193/193 pass** (`146` core/auth/cookie/CORS/schema/Mungil tests + `47` `test:mungil-typed` tests, 0 fail).
  - `npm run test:world-documents`: **14/14 pass** (2 suites, 0 fail).
  - `npm run test:asset-manifest`: **65/65 pass** (9 suites including `projectAssetReferences.test.ts`, 0 fail).
  - `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: PASS (`entryGeneratedBytes: 98,112 B` / `31.79 kB` gzip; `firebaseAuth` `2.82 kB` + `index.esm` `166.36 kB` and `firebase` Firestore `468.63 kB` remain lazily code-split; generated `977` Godot source entries).
  - `QENGINE_GITHUB_PAGES=true npm run build`: PASS (`/QEngine/assets/*`, `dist/404.html`, `dist/sw.js`, `dist/data/godot-ecosystem.json`).
  - `playwright-cli` (`http://localhost:3000/?auth_gate=1`): `auth-prompt-card` zero horizontal/vertical overflow across `320x568`, `360x640`, `390x844`, `667x375` landscape, and `1440x900` (`overflowX: false`, `clippedV: false`), `280x568` modal card `259px === 259px` (`docScrollWidth: 320` on backdrop), and `Batal` dismissal verified.
  - `tsc --noEmit` + `eslint firestore.rules` + legacy static syntax check (`npm run lint`): PASS.
- **Updated W0–W7 Clearance Summary (Workspace vs Release Gates)**:
  - **W0–W2**: Implemented & unit/bundle-tested locally (Auth OAuth gate + persistent session, per-user HMAC API key, Prompt Studio validation + undo/redo, JSON + Visual Scene/Map/Level editors, non-destructive `qengine-hot-reload`, asset manifest/ZIP/graph integrity, legacy asset-reference repair, PWA/Desktop/Android exporters).
  - **W3–W5**: Security hardening (CSRF origin validation, `HttpOnly` cookie, DOMPurify/linkedom SVG sanitizer, GLB accessor bounds, Zod-free deterministic JSON schema validator, per-key/IP rate limits) and responsive Playwright checks pass locally. Live Cloud Run/Express + Firebase Console production smoke, MP4/WebM/FBX full geometry decoding beyond headers, external `.gltf` `.bin` dependency resolution, physical `itel A70` Android Chrome retest, and assistive-technology/3-run exact-head CI Lighthouse re-verification after push remain open.
  - **W6–W7**: **BLOCKED / OPEN** pending Git commit/push from maintainer, exact-head GitHub Actions CI green run (`Validate`, `E2E`, `Secret Scanning`, `Firebase Rules`, `Build & Deploy`), live Firebase Authorized Domains / Google Cloud OAuth verification on production origins, external Express host + Upstash Redis/secrets provisioning if attached to Pages, and legacy `apps/qengine-prompt-studio/` parity/retirement sign-off.

---

## Current AI Studio Web Completion Checkpoint — 2026-12-16 (Superseded by Latest Workspace Checkpoint Above)

- **FASE 1 Sync & Bundle Discipline (`src/lib/apiKeyService.ts`, `src/App.tsx`, `scripts/report-web-bundle.mjs`)**: Switched `apiKeyService` Auth import to `src/firebaseAuth.ts` so Firestore is not loaded on entry; ensured `needsImmediateAuth` wakes auth early when `pendingGeneration` exists; enforced lazy import guard on `src/lib/exportTargets.ts` (`entryGeneratedBytes: 87,489`).
- **FASE 2 Schema Validation, Prompt Studio & Non-Destructive Hot-Reload (`server/aiSchemaValidator.ts`, `server.ts`, `src/components/PromptStudioView.tsx`, `src/lib/playableHtml.ts`, `src/App.tsx`)**: Added balanced-JSON extraction and structural schema validation (`validateGeneratedGamePayload`, `validateRefinedGamePayload`, `validateAiAssistPayload`) mapping invalid model output to HTTP 502; added `Undo`/`Redo` revision history and real-time `briefValidation` checklist + secret-token guard in `PromptStudioView`; implemented non-destructive `qengine-hot-reload` `postMessage` runtime binding updating `window.QEngineWorld` and `window.QEngineDNA` plus dispatching `qengine:hot-reload` without resetting iframe state.
- **FASE 3 Visual Editors & Media Previews (`src/components/ProjectWorldDocumentsEditor.tsx`, `src/components/AssetStudioView.tsx`, `src/lib/projectAssetReferences.test.ts`)**: Added `snapStep` snapping, SVG pointer drag-and-drop on Scene nodes & Level entities, and continuous click/touch drag tile painting in Map editor; added animated GIF Play/Pause toggle and SVG zoom (`100%`/`150%`/`200%`) + checkerboard backdrop controls in `AssetStudioView`; added unit tests for `migrateLegacyGameAssetReferences` and `resolveLegacyGameAssetReference`.
- **FASE 4 Multi-Target Packager & Verification (`src/lib/exportTargets.ts`, `src/components/StudioDrawer.tsx`, `package.json`)**: Added lazy-loaded multi-target ZIP exporters for PWA (`manifest.webmanifest` + `sw.js`), Desktop (`electron-main.cjs` + `src-tauri/tauri.conf.json`), and Android (`capacitor.config.json`) wired inside `StudioDrawer`. Verified `npm run test:planning-adapter`, `npm run test:world-documents`, `npm run test:asset-manifest`, `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`, `tsc --noEmit`, `eslint firestore.rules`, and headless Chromium UI checks (`1440x900` & `390x844`, 0 horizontal overflow).

---

## Current AI Studio Web Completion Checkpoint — 2026-12-15

- **Google OAuth 2.0 & Per-User Hashed API Key Layer (`src/components/AuthPromptModal.tsx`, `src/lib/firebaseConfig.ts`, `src/lib/apiKeyService.ts`, `src/lib/gameRepository.ts`, `server/userAuth.ts`, `server/multiAgentContract.ts`, `server.ts`, `firestore.rules`, `firebase-blueprint.json`, `security_spec.md`)**: Implemented prompt-gate modal (`AuthPromptModal`) before unauthenticated game generation with mobile redirect draft persistence (`qengine-pending-gen-v1`), cryptographic RS256 Firebase ID token verification (`verifyFirebaseIdToken`), CSPRNG `qe_live_` API key auto-provisioning bound to Google UID with HMAC-SHA256 hashing (`userApiKeys/{uid}`, `users/{uid}`), per-API-key rate limiting across `/api/ai/assist`, `/api/games/generate`, `/api/games/generate-stream`, `/api/games/refine`, and `/api/games/tts`, key copy/rotation controls in `StudioDrawer`, and strict Eight-Pillars Firestore rules without increasing the initial home bundle.
- **Documentation consolidation**: Deleted duplicate `docs/MOBILE_WHITE_SCREEN_RECOVERY.md` and `docs/MOBILE_RUNTIME_RECOVERY_2026-12-15.md` after verifying all recovery details remain intact in canonical `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`. Top-level `docs/` now holds 25 files (plus 3 subdirectories).
- **Prompt Studio & Pipeline (`src/components/PromptStudioView.tsx`, `src/App.tsx`)**: Added GIF animations and WebM/MP4 video metadata to generated briefs (`animationInfo`, `videoInfo`), aligned GIF spritesheet toggling (`handleUpdateAttachedAsset`), added `AbortController` + timer unmount cleanup for AI Assist requests/toasts, and updated asset guidance copy.
- **Security & Media Fallbacks (`src/lib/svgSanitizer.ts`, `src/components/AssetStudioView.tsx`)**: Hardened SVG `<style>` sanitization (`sanitizeSvgStyleCss`) to strip `@import`, `expression()`, `behavior`, `-moz-binding`, and non-`#id` external CSS `url(...)` references plus control-char URI obfuscation; added accessible inline `role="alert"` decode fallbacks (`mediaPreviewError`) for GIF, sprite canvas, `<audio>`, and `<video>` in Asset Studio.
- **Visual World Editor & Cloud Workflow (`src/components/ProjectWorldDocumentsEditor.tsx`, `src/components/StudioDrawer.tsx`, `src/components/ArcadeView.tsx`)**: Added cycle-safe `Parent Node` selector, `Rot Y (°)`, and `Skala` controls in Scene visual editor; `+ Layer` and layer visibility toggle in Map visual editor; `Rotasi (°)` in Level visual editor; direct `Publikasikan ke Community Arcade` toggle inside `StudioDrawer`; accessible toast close button (`aria-label="Tutup notifikasi"`); and empty-filter state reset in `ArcadeView`.
- **Verification Scope**: `npm run test:planning-adapter` (including `server/userAuth.test.ts` + `server/agentApi.integration.test.ts` + `mungil-typed`), `npm run test:world-documents`, `npm run test:asset-manifest`, `eslint firestore.rules`, `tsc --noEmit`, `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`, and headless Chromium browser inspection (`1440x900` and `390x844`, 0 console errors, 0 horizontal overflow) passed. Live Google Sign-In popup/redirect, Firestore Emulator Java runtime rules tests, and production `.env` population remain owner environment verification gates.

---

## Documentation ownership cleanup — 2026-12-15 (superseded as live snapshot)

- Reworked `docs/INTEGRATION_GOVERNANCE.md` into a policy-only document. Removed duplicated and stale live branch/PR/status snapshots from the policy; its current responsibility is branch ownership, promotion controls, duplicate resolution, architecture guardrails and release discipline.
- `docs/INDEX.md` remains the canonical documentation ownership map. The live ledger owns current execution state; the dated repository audit owns its immutable inventory; the development log owns chronology; the roadmap owns sequencing; the completion checklist owns acceptance criteria.
- Kept separate documents where their responsibility is genuinely distinct. In particular, the Google AI Studio operating workflow, project roadmap, acceptance checklist, architecture contracts, dated audit and chronological log are not interchangeable merely because they discuss the same product.
- No source code, runtime behavior, schemas, dependencies, deployment configuration, third-party files, vendored Godot files, or historical Git records were changed or deleted in this cleanup.
- Branch `integration/asset-workspace-mainline`, PR #74, documentation-policy commit `5e7444fbe5240be8b4b51e5dba10a3de420b603b`. The immediately preceding PR head `de230390bd1d9ecb34b0b2f156aab8541120d571` had six successful PR workflows (Web build/deploy, MCP Bridge, Agent API Container, Web E2E, Secret Scanning and Validate) and three successful push workflows (Web E2E, Secret Scanning and Validate). Those results do not validate the new documentation commit.
- Exact-head CI for `5e7444fbe5240be8b4b51e5dba10a3de420b603b` is pending. Do not merge or claim final validation until the required workflows complete successfully on this exact head.

---

## Cross-PR duplicate and overlap control — 2026-12-15

- PR #38 (`dev/mungil-language`) and PR #76 (`dev/mungil-typed-functions-mainline`) both modify the typed Mungil foundation across 10 identical paths, including the parser, IR, compiler, runtime, related tests, `package.json` and development log.
- Their overlapping files are not byte-identical: the PR #76 parser, IR, compiler and runtime are materially larger/different and implement the bounded typed-functions extension. This is an integration/lineage overlap, not proof that one PR is a safe duplicate deletion.
- Do not merge either branch wholesale or independently until the exact ancestry and diff are reconciled. Select one canonical typed-language implementation lineage, carry forward only missing functionality and tests, and run the full exact-head suite. Keep MGB1/MGB2/WASM compatibility and the separate PR #38 acceptance scope explicit.
- PR #75 is a separate canonical Universal Game DNA consolidation: retain `server/universalGameDNA.ts` as the single schema owner and use workspace compatibility aliases; do not introduce another DNA schema/factory/validator/serializer. Its observed Validate, Web E2E and Secret Scanning PR runs succeeded on its recorded head, but it remains Draft and depends on the governed integration branch.
- Current documentation cleanup did not modify typed-language or DNA source. PR #74 remains Draft. The documentation-synchronized head requires its own complete exact-head CI evidence before merge.

## Documentation consolidation checkpoint — 2026-12-15

This is a documentation-only maintenance batch on `integration/asset-workspace-mainline`, governed by PR #74. It does not change runtime behavior, application schemas, dependencies, deployment configuration or production state.

- Added `docs/INDEX.md` as the canonical documentation ownership/navigation map and linked it from the root README.
- Consolidated the prior white-screen recovery (PR #66) and mobile runtime fallback follow-up into `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`, preserving their separate evidence, branch provenance, validation limits and outstanding physical-device checks.
- Verified the consolidated file contains the recovery details before deleting `docs/MOBILE_WHITE_SCREEN_RECOVERY.md` and `docs/MOBILE_RUNTIME_RECOVERY_2026-12-15.md`.
- Scanned all current documentation files and README for references to both retired paths; no stale references remain.
- The documentation set now has 26 files including the new index. Keep the live execution ledger as the only current status register; the checklist owns acceptance criteria, roadmap owns work sequencing, development log owns chronology, and dated repository audit owns point-in-time evidence.
- Exact-blob duplicate inspection outside vendored `engine/godot/` found only the root-app and legacy-app icon PNGs shared by byte identity. These remain separate because the two app surfaces have separate static asset paths. Same-basename `index.html`, `package.json` and `README.md` files also have distinct app/service/test ownership.
- Many identical blobs exist inside vendored Godot source; these are upstream/platform/build/test resources and are not candidates for cleanup by hash alone. QDAS-001, archives, license notices and historical Git evidence remain protected.
- The existing Universal Game DNA consolidation is already isolated in PR #75: `server/universalGameDNA.ts` remains canonical and workspace interfaces become compatibility aliases. Do not create a parallel DNA schema or duplicate factory/validator/serializer.
- PR #74 remains Draft and unmerged. All required workflows must be green on the final documentation-synchronized PR head; prior code-head checks do not validate later documentation commits. No merge, deployment, physical-device acceptance or production-readiness claim is made.

## LATEST REPOSITORY AUDIT AUTHORITY — 2026-12-15 10:53 WIB

- This section supersedes earlier live-status snapshots in this ledger. Earlier entries remain chronological evidence and must not be interpreted as the current GitHub state.
- Live baseline at audit start: `main` = `495c90942a0a934638d7a4b9db6159b13b4531fd`; `integration/asset-workspace-mainline` = `d74f506c4fb4efc72d7c22d321186bf56b51960d`; comparison = 94 ahead / 0 behind.
- PR #74 is the governed Web integration PR (Draft, base main). Its inspected E2E run `49431391363` failed at `tests/root-app.spec.js:233`: the test could not locate the `Tambah aset` file input. 21 E2E tests passed and one failed. Validate `49431391520`, Agent API `49431391892`, MCP `49431391545`, Secret Scanning `49431391473`, and Pages build `49431391326` passed on the inspected head. This does not authorize merge.
- PR #75 is a stacked Draft PR targeting the integration branch. On head `91831b8a9a6d033611c0dec1709f0e693146f8c9`, Validate `49457114964`, E2E `49457114976`, and Secret Scanning `49457115086` passed. Its base dependency remains PR #74; do not promote independently.
- PR #73 E2E run `49390264953` failed because the browser test could not locate `Compile MGB2 + WASM` at `tests/root-app.spec.js:955`; 22 tests passed and one failed. Validate and Secret Scanning passed on its recorded head. Verify actual UI/test contract before changing either.
- PR #38 and #29 are separate Mungil roadmap workstreams with historical green checks, not evidence of current Web integration acceptance.
- Current GitHub inventory: 43 branches; 61 PRs (48 merged, 8 closed unmerged, 5 open); 12 open non-PR issues (#20–#30 staged roadmap items plus #36 and #71); 8 workflow files; 7,693 recursive Git tree entries.
- Five development refs (`dev/editor-workspace`, `dev/game-intelligence`, `dev/gameplay-runtime`, `dev/physics-runtime`, `dev/web-runtime`) share exact SHA `13200e3725db4c6ddc6fec792238c7e0557db79e`. Preserve until branch/PR/issue references are audited.
- All listed branches report `protected: false`; the repository rulesets endpoint is empty. Direct branch-protection detail was inaccessible (HTTP 403). Owner/admin must configure and verify protection/status-check requirements for main and integration.
- Issue #71 remains an owner-side Firebase configuration/provider/authorized-domain blocker. Issue #36 and Mungil issues remain open until their own acceptance evidence is complete.
- Repository-wide inventory, all 43 branch names, PR/issue lists, CI diagnostics, controls and release gates are recorded in [`docs/REPOSITORY_AUDIT_2026-12-15.md`](REPOSITORY_AUDIT_2026-12-15.md). Governance source of truth: [`docs/INTEGRATION_GOVERNANCE.md`](INTEGRATION_GOVERNANCE.md).
- Documentation-only reconciliation commits so far: audit report `b316b1d0b3920f1f1727b9bbbfda288c584e27f2`; governance reconciliation `2298352b5f397e59cb325159be166d2aca998100`. No application source, runtime, schema, dependency or production configuration was changed by this audit.
- Exact-head CI must be rerun after documentation commits. Do not inherit earlier PR #74/#75 check results onto the new head. No PR was merged and no issue was closed.

---

## CURRENT EXECUTION AUTHORITY — 2026-12-15 (Asset Studio intake parity regression coverage)

- Branch/PR governance is unchanged: `integration/asset-workspace-mainline`, PR #74 Draft; no merge, main write, deployment, live provider call, or physical-device acceptance is performed by this work.
- The active Project Asset Library intake format list is now centralized in `src/lib/projectAssetImport.ts` as `PROJECT_ASSET_LIBRARY_FORMATS`; the browser picker hint `PROJECT_ASSET_LIBRARY_ACCEPT` is derived from it, and byte inspection uses the same list. `ProjectAssetLibrary.tsx` no longer maintains a second allowlist.
- Supported active intake remains PNG, WebP, GIF, MP3, OGG and WAV only. SVG, video and 3D model intake/preview are not enabled by this change. The picker `accept` attribute is UX guidance only; untrusted files must still pass byte-level inspection.
- Added a unit regression asserting the canonical formats and derived picker string. Added root-app browser E2E assertions for the rendered desktop/mobile picker hint and for rejecting a crafted SVG selection that bypasses the picker filter, before IndexedDB persistence.
- Existing root-app E2E already covers the real Asset Studio quota recovery, image preview, download, delete, object-URL cleanup, asset ZIP round-trip, project graph ZIP round-trip, world documents, mobile viewport and legacy-reference repair. This work extends those journeys; it does not claim every cancellation/reference/rollback scenario is now fully covered.
- Commit `e94b912cad44201fb14115a507111420a70da6a8` contains the UI regression additions. Exact-head push and PR workflows are running; no result is accepted until all relevant workflows finish on the final documentation-synchronized head.
- Next acceptance work remains targeted: inspect any failures on the exact head; add explicit cancellation/reference-protection/rollback adversarial cases where existing specs do not already prove them; retain the separate physical itel A70 low-memory gate. Do not add video/GLB preview until capability handlers, bounded decoding and runtime integration are implemented and tested.
- Preserve asset manifest V1, project identity, graph revision and rollback contracts, current generation pipeline, QDAS-001 layout and the existing test framework. No duplicate test framework or parallel asset model.

---

## CURRENT EXECUTION AUTHORITY — 2026-12-15 (Asset Studio capability audit)

- Repository/branch: `bowoheru37-crypto/QEngine` / `integration/asset-workspace-mainline`. This is a documentation reconciliation only; no runtime behavior or acceptance status is changed by this entry.
- Audited actual implementation: `src/components/ProjectAssetLibrary.tsx`, `src/types/assets.ts`, `src/lib/projectAssetImport.ts`, `src/lib/projectAssetBundle.ts`, `src/lib/projectGraphBundle.ts`, `src/lib/assetManifest.ts`, `src/lib/assetStore.ts`, and `src/lib/workspaceAdapter.ts`.
- Capability boundary confirmed: asset type contracts enumerate video (MP4/WebM), model-3D (GLB/glTF/FBX), and JSON scene/map/level/project kinds, but the Project Asset Library's active file intake allowlist is PNG, WebP, GIF, MP3, OGG and WAV. Its visible inline media preview currently renders image and audio only. Do not advertise video/3D upload or playback from this component based on type declarations alone.
- Existing bounded flows are retained: local IndexedDB storage; per-file media inspection; asset ZIP and project-graph ZIP import/export; abort controllers; checksum/manifest validation; project graph revision handling; legacy-reference repair. These are code-presence findings, not end-to-end acceptance.
- Cancellation semantics differ by operation and must remain explicit: direct multi-file intake can keep assets already saved before cancellation (partial completion); bundle/graph import paths report cancellation and use batch/rollback handling. Test each path independently; do not promise universal all-or-nothing behavior.
- Important UI integration gap: the inspected Project Asset Library component does not itself render video or 3D preview elements. GLB/glTF decoder capability in `workspaceAdapter.ts` is not proof of a connected asset-library preview or runtime binding. FBX and external glTF dependency resolution remain unsupported/unaccepted unless a separate complete pipeline is proven.
- Required next bounded work package: (1) add browser-level tests for file picker, upload validation, selected asset preview, download URL lifecycle, delete/reference guard, asset ZIP round-trip, graph ZIP round-trip, cancellation and project switching; (2) test storage quota, malformed media, duplicate checksums/IDs, ZIP traversal/overlap/CRC/SHA, and rollback; (3) establish a single explicit capability registry consumed by UI/import/export/runtime so advertised formats cannot exceed verified handlers; (4) only then add video and GLB preview integration behind capability checks, preserving V1 manifest compatibility and keeping FBX marked unsupported.
- Current package scripts expose `test:asset-manifest`, `test:world-documents`, `test:planning-adapter`, `build`, and `lint`. The fetched package manifest does not expose a dedicated ProjectAssetLibrary component/browser test command. Add coverage to the existing established E2E suite rather than introducing a duplicate test framework.
- Acceptance remains BLOCKED for this package until tests run on the exact final PR head and confirm the browser UI + IndexedDB behavior. Physical itel A70 low-memory verification remains a separate gate. No CI result from a prior SHA is inherited.
- Preserve the single integration branch, PR #74 Draft governance, QDAS-001 directory layout, existing manifest V1, project identity, graph revision/rollback behavior, and canonical generation/runtime pipeline. Do not merge PR #74 or alter main as part of this audit.

---

## CURRENT EXECUTION AUTHORITY — 2026-12-15 (latest main audit and recovery)

- Audited main SHA `0a66dab0ebbb48fc8105384098adc4ff5158248c`; its parent is `06563e45ed9cf9b44e02d00e49edfdc880e1c89b`. Commit is unsigned.
- Mainline exact-head checks observed: Chromium desktop/mobile E2E PASS; GitHub Pages build/deploy smoke PASS; root Validate FAIL at the PWA preflight because root `firebase-applet-config.json` existed; full-history Gitleaks FAIL. Root build/typecheck and later suites were skipped after the preflight failure. No successful exact-head acceptance is inferred.
- `src/firebase.ts` already uses environment-driven `VITE_FIREBASE_*` configuration and `.env.example` documents the public browser variables. The root applet config file is not imported by that module. It has been removed on the governed integration branch to satisfy the existing static-root policy; the historical commit remains in Git history and must be handled by the Gitleaks evidence/credential hygiene process, not hidden by broad allowlisting.
- Canonical `integration/asset-workspace-mainline` was absent at audit time and has been restored from the audited main SHA. Recovery commit: `733ab5e56273a378635fac7887160f1f3bd5d62c` removes only the root applet config file. Follow-up docs synchronization is being committed on this same branch.
- TypeScript unused-symbol enforcement is now enabled; five unused imports/state symbols were removed. Exact source SHA `a3ebcd751c2f60003ca88ab2aaad3effd80fa318` passed Root Validate, Agent API, Secret Scanning and Pages artifact build; Chromium/mobile E2E, Godot headless and Lighthouse were still in progress. Documentation synchronization invalidates exact-head status and requires a final rerun.
- Security/decoder hardening in this integration batch: GLB/glTF accessor reads now enforce declared bufferView/buffer bounds, offsets, counts, strides and alignment; malformed accessor regression coverage was added. Existing SVG sanitizer adversarial tests are now part of the required planning-adapter CI suite. Exact-head validation is pending.
- Low-resource runtime improvement in this integration batch: Workflow Editor now prepares the Mungil MGB2/WASM runner once and reuses the compiled bytecode/instantiated WASM module across ticks; a repeated-parameter parity regression test was added. Exact-head CI is pending; no physical-device performance claim is made.
- Latest accepted evidence does not extend to the new Run 2 changes. Re-run all exact-head checks after this bounded fix; no build/typecheck/test result is carried forward from an earlier SHA.
- Mainline Run 2 implementation is present but not accepted: SVG sanitizer, GIF intake/propagation, GLB/glTF embedded geometry preview, Mungil v0.3/MGB2/WASM32, Web IDE binary import/export, world-document authoring and workflow simulation. Issue #36 and Mungil issues remain open pending adversarial, compatibility, low-resource and production acceptance.
- Scope guard: target prompt-to-playable browser game workflow on low-resource Android, while keeping the current root web application authoritative. Preserve QDAS-001 directories. Do not mark FBX, full external glTF dependency resolution, multiplayer/streaming, native desktop/mobile, CAD/EDA, or production hosting complete without concrete implementation and exact-head evidence.

---

## CURRENT EXECUTION AUTHORITY — 2026-12-15 (post-PR #63)

- Main and canonical integration branch baseline: `3de0e037a50139aa1422b5014ded5d2c92d32d4c` (PR #63 squash merge).
- PR #63: MERGED. It consolidates Google AI Studio roadmap and corrects live Web governance/ledger status. Documentation-only; no runtime code changed.
- GitHub automatically removed the integration branch after merge; the canonical branch has been recreated from the exact new main SHA above. Verify it exists before any next code changes.
- PR #48 and PR #51 are MERGED. Issue #36 remains OPEN.
- PR #63 exact-head checks: Validate PASS, Web E2E PASS, Secret Scanning PASS at `133d3ec85a66a256aad624cec53b141461dcb89f`.
- Post-merge main workflows at `3de0e037a50139aa1422b5014ded5d2c92d32d4c`: Secret Scanning PASS; Validate still in progress at last check. Recheck before relying on this baseline.
- SVG hardening is the next security candidate, not yet implemented. No suitable XML parser is present in the declared runtime dependencies or `bun.lock`; do not implement an ad-hoc regex/XML sanitizer or claim parser-grade safety. First select and add a maintained parser dependency with a reproducible lockfile update, or choose a documented platform-native server/browser strategy that provides equivalent validation.
- Mungil Language remains out of scope for this Web execution ledger.

---

## CURRENT EXECUTION AUTHORITY — 2026-12-15

- Main: `17d75d052b4b90639c84c40595c9e8b6c345bffe`.
- Canonical branch: `integration/asset-workspace-mainline`, restored at that SHA because the prior branch ref was absent.
- PR #48 and #51: MERGED. Issue #36: OPEN.
- Exact-main push checks on that SHA: Validate `49276512897` PASS; Web E2E `49276512889` PASS; Secret Scanning `49276512892` PASS. No result is carried forward to later SHAs.
- PR #62 is closed unmerged. Its roadmap is consolidated into this single branch.
- Earlier sections are retained for audit history; where they disagree with this block, this block governs current execution.

---

# QEngine Web — Single-Branch Execution Ledger

**Authority:** This is the canonical live status register for web-project work. Historical logs remain append-only evidence; when a historical snapshot conflicts with this ledger, this ledger wins.

**Last verified:** 2026-12-15  
**Current main:** `17d75d052b4b90639c84c40595c9e8b6c345bffe`  
**Only active web integration branch:** `integration/asset-workspace-mainline`  
**Only active web integration PR:** none at the 2026-12-15 reconciliation checkpoint. PR #48 and PR #51 are merged.  
**Latest merged Web units:** PR #48 and PR #51 are merged; integration branch is restored from main `17d75d052b4b90639c84c40595c9e8b6c345bffe`.  
**Issue #36:** OPEN. PR #51 delivered graph-plus-enabled-binary ZIP round-trip and schema-based Scene/Map/Level authoring. This is not a full visual engine editor, runtime binding or production-readiness claim.  
**PR #37:** CLOSED without merge; historical branch retained for audit.  
**Unrelated open Mungil PRs:** #29 and #38 remain outside the Web delivery path.

## 1. Non-negotiable branch policy

1. All QEngine Web implementation, fixes, tests and documentation updates go to `integration/asset-workspace-mainline`.
2. Keep one Web PR open at a time and reuse `integration/asset-workspace-mainline`. Do not create a new branch per activity or parallel PRs; batch small related tasks. After an accepted unit is merged and GitHub closes its PR, synchronize the same branch to `main` and open the next PR only when another meaningful unit is ready.
3. Do not commit directly to `main`; merge a bounded, independently accepted work unit when its scoped tests and exact-head CI pass. W0–W7 and owner approval remain mandatory for overall production release, not for every incremental unit.
4. Do not reopen or merge PR #37. Its 86-ahead/7-behind divergent snapshot has been superseded. Preserve its branch and discussion as read-only history; selectively recover a file only after comparison against current main and tests.
5. Documentation, issue checklists, test fixes and application changes all use the same branch and PR. No parallel documentation-only PRs.
6. A new commit invalidates exact-head CI evidence. Re-run the required suite on the final head before calling the PR merge-ready.
7. If a GitHub operation unexpectedly requires another branch, stop and reconcile the workflow; do not silently create a second active integration branch.

## 2. Verified branch and CI state

At the last completed application-code CI checkpoint, PR #46 was open, non-draft and mergeable, with 18 commits ahead / 0 behind `main`, 14 changed paths and SHA `13d7610bc838d8f4b875764f5deb688e3135e67e`. The later documentation-only synchronization has advanced the branch beyond that application-code checkpoint. Workflow results from an earlier documentation-only tip do not establish exact-head status for the current branch tip; inspect PR #46 / Actions for the current SHA before release.

All four workflows and all five check-runs completed successfully on SHA `17a309636e43c596abd01a59b42eede6e8142a70`:
| Check | Workflow run | Result |
|---|---:|---|
| Root build/typecheck, PWA, lint, planning adapter, world docs, asset manifest tests and production Docker/PORT smoke | `49174681749` | PASS |
| Chromium desktop/mobile E2E, Godot headless export and three Lighthouse audits/thresholds | `49174681682` | PASS |
| Headless API container | `49174681689` | PASS |
| Secret scanning | `49174681674` | PASS |

Five check-runs attached to that SHA completed successfully. This proves the tested foundation only; it does not prove issue #36 acceptance, dependency-alert clearance, production hosting, or production readiness.

## 3. Work clearance register

Statuses: `ACCEPTED` means the defined slice passed its evidence; `IN PROGRESS` means active; `BLOCKED` requires an external decision/dependency; `DEFERRED` is out of the current web scope; `NOT STARTED` has no implementation evidence yet.

| ID | Work item | Status | Clearance / evidence |
|---|---|---|---|
| W0 | Scope, branch ownership, baseline and no-repeat governance | ACCEPTED | Single branch/PR policy; PR #37 closed without merge; this ledger is canonical |
| W1 | Repository, route, API, data and workflow inventory | IN PROGRESS | Continue from current main and current issue records; do not repeat old audits without a changed SHA or new failure |
| W2-A | Canonical scene/map/level contracts | ACCEPTED (foundation slice) | PR #46 exact-head CI; `src/lib/worldDocuments.test.ts` |
| W2-B | Asset library/storage/upload/preview/transfer integration | IN PROGRESS (incremental slices) | Project Asset Studio UI/store and strict media intake accepted in PRs #46/#47. Asset-only ZIP import/export and atomic batch storage are in PR #48 pending exact-head CI; full project graph/reference round-trip remains open |
| W3 | Complete user journeys and responsive UX | IN PROGRESS | Existing Chromium desktop/mobile suite is a baseline, not complete issue #36 coverage |
| W4 | Security, privacy, abuse and adversarial validation | IN PROGRESS | IndexedDB quota/recovery and URL lifecycle accepted; ZIP path/CRC/SHA/ratio/atomicity tests are in PR #48 pending exact-head CI; SVG sanitization and model dependency resolution remain open |
| W5 | Performance, bundle and reliability | IN PROGRESS | PR #47 three-run Lighthouse median Performance 100, LCP 1,677.56 ms, CLS 0.00406, TBT 0 ms; PR #48 must rerun E2E/Lighthouse at final head. Field/production evidence remains open |
| W6 | Hosting, provider, production operations and recovery | BLOCKED / IN PROGRESS | Live hosting/provider/configuration and production smoke must be verified; do not claim deployment from CI |
| W7 | Final release acceptance and consolidation | NOT STARTED | Requires every mandatory web criterion accepted on one final exact SHA |

## 4. Issue and PR clearance

- [Issue #36 — Web Asset Pipeline](https://github.com/bowoheru37-crypto/QEngine/issues/36): OPEN. Do not close until its original acceptance criteria have evidence.
- [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46): MERGED — Project Asset Studio MVP and canonical world-document contracts.
- [PR #47](https://github.com/bowoheru37-crypto/QEngine/pull/47): MERGED — strict supported-media structural validation.
- [PR #48](https://github.com/bowoheru37-crypto/QEngine/pull/48): MERGED — secure bounded asset-only ZIP bundle.
- [PR #51](https://github.com/bowoheru37-crypto/QEngine/pull/51): MERGED — project graph and enabled-binary ZIP round-trip; schema-based Scene/Map/Level authoring.
- [PR #37](https://github.com/bowoheru37-crypto/QEngine/pull/37): CLOSED without merge; superseded. No duplicate pickup.
- PRs #44 and #45: merged documentation history. Do not reopen or recreate their work.
- PRs #42 and #43: merged web-first governance/checklist history. Do not repeat their work unless the underlying requirements or repository state change.

## 5. Asset subsystem boundaries and known gaps

Preserve two separate capabilities:
1. Generator attachments / Asset Studio: `src/lib/gameAssets.ts`, `server/assetPipeline.ts` and the lazy `src/components/AssetStudioView.tsx` path. This remains the generator/game attachment flow and must not be replaced.
2. Project Asset Studio: typed `qengine.assets/v1` manifest, project-scoped IndexedDB store and supported PNG/WebP/MP3/OGG/WAV upload/list/preview/download/delete UI are accepted in PRs #46/#47. The asset-only ZIP bundle module/UI is in PR #48 pending exact-head CI. This is not a full project graph exporter or 3D renderer.

These are complementary, not duplicate implementations. Keep generator attachments intact and integrate the separate project library using canonical contracts. `src/lib/worldDocuments.ts` remains the canonical schema authority for scene/map/level data. PR #37 and retired `dev/asset-pipeline` branches remain historical only; do not cherry-pick or merge them wholesale.

Outstanding evidence-backed gaps:
- Project-aware Asset Workspace UI and navigation connected to the tested IndexedDB store, with upload queue/progress, cancellation, supported preview, download, delete and actionable recovery states.
- Actual browser QuotaExceededError under constrained quota and explicit recovery/cleanup behavior; object URL lifecycle tests.
- Secure asset ZIP bundle: manual preflight, bounded expansion/entry-count/ratio, canonical paths, CRC/SHA, cancellation checkpoints and atomic IndexedDB transaction are implemented in PR #48; acceptance awaits exact-head CI. References, legacy entries and external dependencies are rejected.
- Parser-grade SVG sanitization and adversarial active-content/external-resource fixtures; signature checks are not sanitization.
- Real media decoder validation and safe preview lifecycle; lazy GLB/glTF/FBX geometry loading and project-relative glTF dependency resolution. Metadata parsing is not a geometry preview.
- Full desktop/mobile Playwright workflows for project asset upload, preview, import, cancel, delete, download and export/round-trip.
- Feature-integrated bundle/Lighthouse budgets, production hosting/provider configuration, live smoke, observability, backup/restore and rollback.
- Scene/map/level validation is structural data validation only; do not describe it as a visual editor, renderer, physics simulation or runtime binding.

## 6. No-repeat execution protocol

Before work:
1. Read this ledger, the current PR #48 diff, the related issue checklist and the exact current main/head SHA.
2. Search existing source, tests and commit history for the requested capability. Record the file/function/test already responsible.
3. Select one uncovered acceptance criterion. If already accepted on the current code SHA, do not repeat it.
4. Write the expected behavior, failure cases, security constraints and one targeted test before implementation.

During work:
1. Make the smallest coherent change on the one active branch.
2. Reuse canonical modules and schemas; no parallel helper or duplicate UI.
3. Run targeted tests once after the change; fix failures at source.
4. Update the same issue/PR and ledger. Never create a second tracking PR for the same work.

At clearance:
1. Record exact SHA, changed paths, test command, workflow run IDs, per-check conclusions and remaining blockers.
2. Mark only the passed criterion `ACCEPTED`; do not promote `IMPLEMENTED` or `TESTED` to accepted without evidence.
3. Run the full required CI once on the final coherent batch. Any later commit requires a fresh exact-head run.
4. Merge a bounded work unit after its scoped acceptance and full exact-head CI pass. W0–W7 and owner release authorization remain mandatory for overall production readiness, not each independently complete unit.

## 7. Immediate next actions (ordered)

1. Keep the single active web delivery path: `integration/asset-workspace-mainline` → PR #48 → `main`; do not create another web branch/PR.
2. Establish and document a stable project identity for the project asset library, then wire `assetStore` into a project-aware Asset Workspace without replacing generator attachments or saved-game persistence.
3. Build upload/list/preview/download/delete journeys first, with per-format truthful capability labels, bounded memory use, progress/cancel and actionable quota/error recovery; add desktop/mobile browser tests.
4. Prove actual quota-exhaustion handling and object URL lifecycle; then implement a public-API, size/entry/ratio-bounded ZIP importer/exporter with CRC, path validation, cancellation and rollback tests.
5. Add parser-grade SVG sanitization and real lazy-loaded decoders/model preview only when pinned dependencies and real fixtures provide defensible coverage. Resolve glTF dependencies safely; otherwise report unsupported.
6. Preserve bundle guard/Lighthouse thresholds and all existing PWA, Generator, saved-game, Godot ZIP and API regressions. Then verify production hosting, approved provider smoke, monitoring, backup/restore and rollback.
7. Update this ledger, checklist, roadmap, development log and issue #36 after every meaningful batch. Keep issue #36 open until all applicable criteria are accepted.

## 8. Deferred scope

Until W0–W7 web production acceptance is complete, defer native Godot/Android/iOS/desktop, ARM64/native assembly, broader Mungil compiler/bytecode/WASM expansion and other non-web initiatives. Reuse the mature web contracts later rather than building parallel systems now.


## 9. Fresh execution checkpoint — 2026-12-14

**Audited repository:** `bowoheru37-crypto/QEngine`  
**Main:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Single web branch / PR:** `integration/asset-workspace-mainline` / [#46](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Audited branch head before this documentation commit:** `7f767945698f6c334f09754dcc4d31703bc5f294`.

### Exact-head workflow evidence at 7f767

All four latest PR workflow runs completed successfully on the same SHA:
- Validate QEngine Web: `49162688800` — success.
- QEngine Agent API Container: `49162688778` — success.
- Secret scanning: `49162688776` — success.
- QEngine Web E2E: `49162688764` — success.

Older cancelled runs on prior SHAs are superseded by these successful exact-head runs. This is CI evidence for the current foundation only, not a production acceptance claim.

### Source-level reconciliation

The live branch was checked directly. `src/lib/gameAssets.ts` and `server/assetPipeline.ts` exist on both main and the integration branch and implement generator-attachment ingestion. `src/App.tsx` and `package.json` also exist on both. The following general-purpose project asset workspace files do not exist on either audited ref: `src/lib/assetPipeline.ts`, `src/lib/assetStore.ts`, `src/lib/assetBundle.ts`, `src/components/AssetWorkspace.tsx`, and `src/types/assets.ts`.

Therefore the old issue #36 narrative describing a typed persistent asset library, IndexedDB store, Asset Workspace and ZIP asset bundle on the retired integration line is historical evidence only; it is not current mainline functionality. Do not count it as shipped or repeat it as an accepted capability. The current PR #46 diff is limited to the world-document contract foundation and governance/build wiring. Its scene/map/level schema validation is not a visual editor, media preview, renderer or physics runtime.

### Corrected clearance

- W0 governance / single-branch control: ACCEPTED.
- W2-A canonical world-document contracts: ACCEPTED foundation slice.
- Generator attachment ingestion: PRESENT on main and integration; bounded attachment workflow only, not a project asset library.
- Persistent project asset registry/storage, workspace UI, general import/export and per-format previews: NOT PRESENT on audited mainline.
- GLB/glTF/FBX loading/rendering and dependency packaging: NOT PRESENT / NOT ACCEPTED.
- ZIP archive validation/cancellation, SVG parser-grade sanitization, IndexedDB quota/concurrency/object URL lifecycle: NOT ACCEPTED on audited mainline.
- Issue #36, W1–W7, and production readiness: OPEN.

### Immediate work order

1. Recover the retired asset-pipeline work as evidence, not as a branch merge: inspect commits `3ceffca7a2d3f78beebdae44d956e72147568555` and `a6dd635d014aa28da2d03fc3a51c2c371557fd05`, compare each changed file against current main, and port only non-conflicting, testable pieces to this branch.
2. First establish the typed asset/project contracts and storage invariants; test size/count limits, content signatures, checksum, IndexedDB quota, concurrent writes, cancellation and deterministic export/import round trips before adding UI.
3. Add secure ZIP/SVG handling and adversarial fixtures; do not depend on ZIP library private fields as a security boundary.
4. Add lazy real decoders/previews only for formats with maintained dependencies and real fixtures. Explicitly distinguish parsed, previewable, convertible and unsupported.
5. Wire the workspace to existing app navigation without replacing generator attachments, saved games, Godot ZIP export, or offline behavior. Add desktop/mobile journeys and budgets.
6. Keep Mungil compiler/bytecode/WASM expansion and native/engine breadth deferred until the web production gates are accepted. Preserve existing MGB1 v0.1 code and tests; do not imply a broad toolchain or runtime already exists.

Any change after this checkpoint creates a new head and invalidates the exact-head evidence above. Re-run the required workflows after the documentation commit and record their new SHA/run IDs before promoting any status.


## 10. Asset contract implementation batch — 2026-12-14

- Live re-audit confirmed that `AssetStudioView`, `src/lib/gameAssets.ts`, and `server/assetPipeline.ts` are the existing generator/game-attachment path. They must remain intact; the project asset library is a separate capability and must not duplicate or replace that path.
- The retired `dev/asset-pipeline` candidate is not safe to promote wholesale. Its `assetBundle.ts` relies on JSZip private `_data.uncompressedSize` fields and disables CRC checking during import; treat that as unaccepted until replaced with documented bounded-entry/decompression checks and adversarial fixtures.
- New batch scope: introduce `qengine.assets/v1` typed manifest contracts, strict allow-listed runtime validation, size/count/reference/path/MIME/checksum/dimension/duration/dependency validation, legacy `string[]` migration and deterministic serialization. No binary storage, upload UI, ZIP import/export or 3D renderer is claimed by this batch.
- Added focused contract tests and wired them into the root validation workflow. ACCEPTED for this limited metadata-contract slice at exact SHA `17a309636e43c596abd01a59b42eede6e8142a70`; CI runs `49174681749`, `49174681682`, `49174681674`, and `49174681689` all passed.
- Security basis: OWASP recommends allow-listed file types, layered validation, safe filenames and size controls; signatures alone are not sufficient. JSZip documents path sanitization in newer versions, but it does not establish an application-specific expansion budget.


## 11. Asset Studio capability-label correction — 2026-12-14

The imported GLB/glTF/FBX code path reads a subset of file metadata through `parseGlbOrGltfInfo`; it does not load imported geometry into the canvas. The canvas uses a hard-coded procedural octahedron mesh. The former viewport heading and “mobile budget validation” success message overstated this behavior.

The UI now labels the canvas as a procedural demo and states that imported model geometry is not rendered. A warning-free metadata parse is explicitly not presented as complete geometry, buffer, dependency, or performance-budget validation. This is a capability-truthfulness/UI correction only; real GLB/glTF rendering remains OPEN.


## 12. Aggregate world-map allocation hardening — 2026-12-14

- Audit finding: the world-map validator bounded each layer to the map's maximum dimensions and bounded layer count separately, but did not bound the sum of tile cells across layers. A document with many individually valid maximum-size layers could therefore trigger excessive validation, cloning and memory allocation.
- Fix on the single active branch: exported `MAX_MAP_TOTAL_TILE_CELLS = 4_000_000`; the validator now accounts for aggregate tile cells and rejects totals above the cap with `MAP_TOTAL_TILE_LIMIT`. The aggregate check runs before scanning/cloning each layer's tile values, limiting avoidable work on rejected documents.
- Regression coverage: `src/lib/worldDocuments.test.ts` constructs two individually dimension-valid layers whose combined tile count exceeds the aggregate cap and asserts rejection.
- Implementation commits: `42caf0d4862707ee1dfdc8ba35f7d5a28eb16ae2` (guard), `962eac613fdf8594c86ad638fd6a2e10374dd789` (early rejection), `a954d5a82caceb321afcfa82aad1e85dc06560e6` (regression test).
- Status: ACCEPTED for this narrow aggregate-allocation guard at exact SHA `13d7610bc838d8f4b875764f5deb688e3135e67e`; all four exact-head workflows passed. This does not imply a visual editor, renderer, physics runtime, or completion of issue #36. Issue #36 and Web production readiness remain OPEN.


## 13. Exact-head CI and retired asset-pipeline candidate audit — 2026-12-14

**Current verified head:** `13d7610bc838d8f4b875764f5deb688e3135e67e`  
**Main baseline:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Branch / PR:** `integration/asset-workspace-mainline` / PR #46  
**Compare:** 18 commits ahead, 0 behind; 14 changed paths.

### Exact-head workflow evidence
All four workflows completed successfully on this same exact SHA:
- Validate QEngine Web: `49175722128` — root production build/typecheck, PWA, lint, planning adapter, world-document tests, asset-manifest tests, PORT/Docker smoke and Prompt Studio static checks.
- QEngine Web E2E: `49175722175` — Chromium desktop/mobile E2E, root mobile/game/offline journeys, Redis shared-rate-limit check, Godot headless export, three Lighthouse audits and enforced thresholds.
- QEngine Agent API Container: `49175722199` — production API container build and secured health/API smoke.
- Secret scanning: `49175722146` — repository and commit-history credential scan.
Every reported job and required step completed successfully. This is exact-head automated CI evidence, not live production deployment, physical-device certification, or issue #36 acceptance.

### Aggregate map validation clearance
- `src/lib/worldDocuments.ts` exports `MAX_MAP_TOTAL_TILE_CELLS = 4_000_000` and rejects aggregate layer cells above the cap before scanning/copying the over-limit layer.
- `src/lib/worldDocuments.test.ts` covers two individually dimension-valid layers whose combined cells exceed the cap.
- The test is included in the root validation workflow and passed on the exact head above.
- ACCEPTED for this narrow validator-hardening criterion only.

### Retired `dev/asset-pipeline` candidate — file-level decision
The branch was inspected as historical evidence only. No candidate file was merged or copied into the active branch.

| Candidate file | Observed blob SHA | Decision |
|---|---|---|
| `src/types/assets.ts` | `26bd3f0032ffec49cbed90e37d6ce7abdc25be0d` | Reuse schema ideas only after reconciling IDs, references and project ownership |
| `src/lib/assetPipeline.ts` | `06ea79a9be2617ca60e611aa5332d5b93c636eaf` | Adapt selectively; regex SVG sanitizer is not a security boundary |
| `src/lib/assetStore.ts` | `599a30248fbaf8bdd4ebaa5ad7ae787022a6cb80` | Hold pending quota/error, metadata/blob integrity, concurrency and lifecycle tests |
| `src/lib/assetBundle.ts` | `f69eb0a1f2ff41778dcf4cb1ae22c5bac61544b9` | Reject current ZIP importer pending redesign |
| `src/components/AssetWorkspace.tsx` | `3638b3df1aab22f52d26ca3602eb4625bf1b91c1` | UI candidate only; reconcile navigation, project identity, accessibility and object URL lifecycle |
| `src/lib/assetPipeline.test.ts` | `450d7d9986f9cdfa3003f1f98885d65fc3231353` | Reuse relevant fixtures after adaptation; does not provide store/bundle integration coverage |

### Rejection reasons and unproven behavior
1. ZIP import sets `checkCRC32: false` and reads private JSZip `_data.uncompressedSize`; neither is an acceptable archive-security or decompression-budget boundary.
2. No `assetStore.test.ts` or `assetBundle.test.ts` exists on the inspected candidate. IndexedDB quota failures, concurrent/cross-tab writes, metadata/blob consistency, archive rollback and adversarial ZIP cases lack direct evidence.
3. SVG validation is regex-based, not parser-grade sanitization.
4. Preview modes are image/audio/video/JSON; GLB/glTF/FBX have no real model renderer. Metadata parsing or a procedural demo is not geometry preview.
5. Per-file cancellation is cooperative; ZIP import cancellation is absent.
6. Store-level quota recovery and project consistency lack a recorded test suite.

### Porting rule and remaining issue #36 gates
Do not cherry-pick or merge the retired branch wholesale. Build the project-asset feature in tested slices on this branch: canonical storage/manifest invariants; bounded archive ingestion with documented public APIs; parser-grade SVG handling; then lazy preview UI. Preserve generator attachments (`gameAssets.ts`, `server/assetPipeline.ts`), saved games, Godot ZIP export and PWA behavior.

Issue #36 remains OPEN. General project asset library/upload, IndexedDB quota/concurrency/recovery tests, safe ZIP import/export/CRC/decompression/rollback/cancellation, parser-grade SVG sanitization, real media/model preview and dependency resolution, complete desktop/mobile asset journeys, and production provider/hosting verification are not accepted. Do not close issue #36, merge PR #46, or declare production readiness from foundation CI alone.


## 14. Documentation synchronization head — 2026-12-14

- Documentation updates were committed only to this active branch and PR #46; no application source or tests changed in this batch.
- Current branch head: `d148f9d9f83bdaf09968ee627d50d195a25c85c5`; PR #46 is 22 commits ahead / 0 behind `main`, 14 changed paths.
- The prior application-code exact-head evidence remains the four successful workflows on `13d7610bc838d8f4b875764f5deb688e3135e67e`.
- Fresh workflow runs on the documentation head are running: Validate `49177257090`, Web E2E `49177257051`, Secret scanning `49177257031`, API container `49177257055`. Do not call them passed until terminal success is observed.
- PR #46 remains open and mergeable at the latest refresh. Do not merge; issue #36 and W0–W7 release acceptance remain open.


## 15. Final ledger reconciliation — 2026-12-14

The earlier exact-head application-code evidence remains SHA `13d7610bc838d8f4b875764f5deb688e3135e67e` with four successful workflows. Subsequent commits in this session changed documentation only. The current branch tip is the commit containing this ledger reconciliation; its SHA is the current PR #46 head. Do not reuse the earlier successful runs as exact-head proof. The current tip must have fresh Validate, Web E2E, Agent API Container and Secret Scanning conclusions before any release decision.


## 16. World-reference performance and upload signature hardening — 2026-12-14

**Verified application/test head:** `f179d365ba9855e237e0bf946067b0a2b6c655b1`  
**Branch / PR:** `integration/asset-workspace-mainline` / PR #46  
**Compare:** 28 commits ahead, 0 behind `main`; 16 changed paths.

### Batch A — world-document lookup optimization
- `src/lib/worldDocuments.ts`: scene nodes and level entities now validate asset references through a precomputed `Set`, replacing repeated `Array.includes` scans.
- This changes lookup work from O(N × A) to O(N + A), where N is node/entity count and A is asset ID count, without changing the schema or missing-reference behavior.
- `src/lib/worldDocuments.test.ts`: high-cardinality regression fixture validates 10,000 asset IDs, 5,000 scene nodes and 5,000 level entities.

### Batch B — attachment content-signature validation
- `src/lib/gameAssets.ts`: `parseBundledGameAssetBytes` now rejects files whose leading signature/container metadata does not match the declared supported extension for PNG, WebP, SVG root structure, atlas JSON/text, GLB v2, glTF 2.0, FBX, OGG, WebM, MP3, AAC, MIDI and WAV.
- `server/assetPipeline.test.ts`: added 14 malformed/mismatched fixtures and positive signature fixtures for representative supported formats. The existing test is included in `test:planning-adapter`.
- This is a content-signature/type consistency guard, not complete media decoding, CRC/integrity verification, parser-grade SVG sanitization, glTF dependency resolution or a model renderer. SVG active-content and external-resource sanitization remain OPEN.

### Exact-head CI — all four workflows passed on the same SHA
| Workflow | Run | Result |
|---|---:|---|
| Validate QEngine Web | `49177888265` | PASS — production build/typecheck, lint, planning adapter (including attachment signature tests), world-document tests, asset-manifest tests, PORT and Docker smoke |
| QEngine Web E2E | `49177888302` | PASS — Chromium desktop/mobile, legacy PWA, root game/offline journeys, shared Redis rate limit, Godot Web headless validation, three Lighthouse audits and enforced thresholds |
| QEngine Agent API Container | `49177888263` | PASS — production container build and secured API smoke |
| Secret scanning | `49177888294` | PASS — repository and commit-history scan |

Lighthouse report artifact: `qengine-lighthouse-report`, artifact ID `16702781923`, associated with E2E run `49177888302`, retained until 2026-12-27. The successful workflow confirms enforced thresholds; do not infer real-user field metrics or physical-device certification from lab CI.

### Scope and release disposition
- The world-document and attachment-ingestion hardening slices are TESTED on the exact SHA above.
- They do not implement the missing persistent project asset library, IndexedDB storage, secure ZIP bundle importer/exporter, ZIP cancellation/atomic rollback, parser-grade SVG sanitizer, real imported-model preview, dependency resolver or complete asset workspace user journeys.
- Issue #36 remains OPEN. W2-B, W3–W7 and production readiness remain incomplete.
- No merge to `main`; PR #46 remains the sole active Web integration PR.
- This entry is the latest full CI evidence for the application/test batch. Any later documentation commit creates a new PR head and requires fresh exact-head CI before release.


## 17. Binary FBX header compatibility correction — 2026-12-14

**Application/test head:** `48cb0125f952744dc7fff0b6903c35c39c87b2ec`  
**Branch / PR:** `integration/asset-workspace-mainline` / PR #46  
**Compare at this head:** 37 commits ahead, 0 behind `main`; 16 changed paths.

### Finding and correction
- The attachment signature guard and model metadata parser previously checked a lowercase/non-canonical FBX header prefix. This could reject standard binary FBX files.
- Both paths now require the 21-byte magic `Kaydara FBX Binary  \0`, marker bytes `0x1A 0x00`, and a 32-bit little-endian version at offset 23 before treating the content as binary FBX.
- The parser and tests use the canonical case. Regression fixtures cover a valid binary FBX header and rejection when the marker bytes are malformed.
- This only establishes binary FBX header recognition and metadata extraction. It is not a complete FBX parser, geometry renderer, conversion or lossless round-trip claim.

### Exact-head CI — all four workflows passed on the same SHA
| Workflow | Run | Result |
|---|---:|---|
| Validate QEngine Web | `49178592581` | PASS — production build/typecheck, lint, planning adapter (including FBX/signature tests), world-document and asset-manifest tests, PORT and Docker smoke |
| QEngine Web E2E | `49178592527` | PASS — Chromium desktop/mobile, PWA, game/offline journeys, shared Redis rate-limit verification, Godot Web headless validation, three Lighthouse audits and enforced thresholds |
| QEngine Agent API Container | `49178592629` | PASS — production container build and secured API smoke |
| Secret scanning | `49178592586` | PASS — repository and commit-history scan |

Lighthouse report artifact: `qengine-lighthouse-report`, artifact ID `16702819863`, associated with E2E run `49178592527`, retained until 2026-12-27. Lab threshold success is not a substitute for real-user metrics or physical-device certification.

### Test-failure trace and resolution
- An intermediate test commit had TypeScript errors TS2448/TS2454 because the invalid binary FBX fixture was referenced before declaration. The fixture was moved before the negative-case array and its byte escapes were corrected.
- Final exact-head build/typecheck and test suites passed on `48cb0125f952744dc7fff0b6903c35c39c87b2ec`; the intermediate failure is not treated as accepted evidence.

### Release boundaries
- Issue #36 remains OPEN. The general project asset library, IndexedDB store/concurrency/quota/recovery, secure ZIP CRC/decompression/path handling and cancellation/rollback, parser-grade SVG sanitization, media decoder validation, glTF dependency resolution, actual imported-model geometry rendering, complete asset-specific desktop/mobile journeys, production hosting/provider verification and final W0–W7 acceptance remain outstanding.
- No merge to `main`; PR #46 remains the sole active Web integration PR.
- The following documentation synchronization will create a new PR head and requires fresh exact-head CI before release consideration.


## 18. Project-scoped IndexedDB asset-store foundation and abort-race hardening — 2026-12-14

**Application/test SHA:** `693bb0d30d7dfcd4fd16cb3b47f12fa040cc85e5`  
**Branch / PR:** `integration/asset-workspace-mainline` / PR #46  
**Compare at this head:** 49 commits ahead, 0 behind `main`; 22 changed paths.  
**Exact-head CI:** all four required workflows completed successfully on this exact SHA.

### Implementation
- Added `src/lib/assetStore.ts` with IndexedDB database `qengine-project-assets`, object store `project-assets`, compound primary key `[projectId, assetId]`, and a project index.
- Project namespacing prevents the same asset ID in separate projects from colliding.
- Metadata and binary Blob are written in one IndexedDB transaction.
- Before storage, metadata is passed through canonical `validateAssetManifest`; blob size and MIME are checked; actual SHA-256 is calculated from the Blob bytes and compared with the manifest checksum.
- Project count (200 assets), aggregate bytes (200 MB) and per-file size (50 MB) are checked inside the `readwrite` transaction. IndexedDB serializes overlapping readwrite transactions, preventing concurrent tabs from both consuming the same remaining capacity.
- Added read, list, totals, single-asset delete, project clear, advisory storage estimate, quota error mapping and AbortSignal support.
- Closed an abort-listener race: after attaching the abort listener, the code rechecks `signal.aborted` before opening a cursor or writing. This handles the case where abort occurs after preflight but just before listener registration.

### Browser regression coverage
- Added `tests/asset-store-harness.html`, `playwright.asset-store.config.cjs` and `tests/asset-store.spec.js`.
- Dedicated Chromium tests cover project namespace isolation, metadata/Blob consistency, readback bytes, delete/clear, checksum mismatch, MIME mismatch, oversized asset rejection, pre-aborted signals and the abort-during-listener-registration race.
- Cross-tab concurrency fixture submits 201 writes concurrently from two browser tabs to one project. Exactly 200 succeed; the 201st returns `ASSET_PROJECT_COUNT_LIMIT`; aggregate totals remain 200 records / 800 bytes.
- Added the dedicated IndexedDB browser suite to `.github/workflows/e2e-qengine-web.yml`.
- Updated `playwright.config.cjs` to exclude `asset-store.spec.js` from the legacy PWA test runner. The dedicated suite is only run through `playwright.asset-store.config.cjs`.

### Failure found and corrected
- Initial combined E2E run `49179463200` ran the new asset-store spec twice: once with its dedicated Vite harness and again through the legacy PWA static server. The latter does not serve the test harness, so the PWA runner failed at its test setup.
- The fix is test-runner isolation, not suppressing failures: `asset-store.spec.js` is excluded from the legacy config and remains required in its dedicated browser step.
- The following exact-head run passed both the storage suite and the legacy PWA suite.

### Exact-head CI — all four passed on the same SHA
| Workflow | Run | Result |
|---|---:|---|
| Validate QEngine Web | `49180189187` | PASS — production build/typecheck, lint, planning adapter, world-document tests, asset-manifest tests, PORT/Docker smoke and Prompt Studio static checks |
| QEngine Web E2E | `49180189104` | PASS — IndexedDB asset-store tests, legacy PWA, root mobile/game/offline E2E, Godot Web headless validation, three Lighthouse audits and enforced thresholds |
| QEngine Agent API Container | `49180189107` | PASS — production container and secured API smoke |
| Secret scanning | `49180189112` | PASS — repository and commit-history scan |

Lighthouse artifact: `qengine-lighthouse-report`, artifact ID `16703509273`, from E2E run `49180189104`, retained until 2026-12-27. Three lab runs: Performance 99/100/99 (median 99), Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; median LCP 1,678 ms, CLS 0.0032, TBT 0 ms; unused JavaScript 29,474 bytes versus 143,445-byte baseline (79.45% reduction). These are CI lab results, not real-user field metrics or physical-device certification.

### Clearance and remaining boundaries
- Status: TESTED for the project-scoped IndexedDB persistence foundation and specified browser regression cases on the exact SHA above.
- The actual browser QuotaExceededError has not been forced in a test with a constrained disk quota; mapping is implemented but quota-exhaustion recovery/cleanup policy remains unaccepted.
- Asset Workspace UI/navigation is not yet wired to this store; the current mainline generator attachment path remains separate and unchanged.
- Secure ZIP CRC/decompression/path traversal/rollback/cancellation, parser-grade SVG sanitization, real media decoder validation, glTF dependency resolution, real GLB/glTF/FBX geometry preview, full asset upload/download/import/export user journeys, production hosting/provider validation and W0–W7 sign-off remain OPEN.
- Issue #36 remains OPEN. No merge to `main` and no production-readiness claim.
- Documentation tip `9c3f1efeb1dbe709d24a971d7d5adce3f7ce122f` was revalidated with all four required exact-head workflows: Validate `49180569550`, Web E2E `49180569525`, Agent API Container `49180569516`, Secret scanning `49180569520`. Any later commit requires fresh exact-head CI.


## 19. Documentation-tip exact-head revalidation — 2026-12-14

- Documentation tip `9c3f1efeb1dbe709d24a971d7d5adce3f7ce122f` was the PR #46 head when the four mandatory workflows were checked.
- Validate QEngine Web `49180569550`: PASS.
- QEngine Web E2E `49180569525`: PASS.
- QEngine Agent API Container `49180569516`: PASS.
- Secret scanning `49180569520`: PASS.
- The E2E run included the IndexedDB asset-store tests, legacy PWA, root desktop/mobile game/offline journeys, Godot Web headless validation and Lighthouse three-run threshold checks.
- Lighthouse artifact `16703074226`, retained until 2026-12-27.
- At that checkpoint PR #46 was open, non-draft, mergeable, 53 commits ahead / 0 behind `main`, 22 changed files. No merge or production deployment was performed.
- This ledger-only correction creates a new PR head. Re-run all four mandatory workflows on the resulting exact SHA before any release decision.


## 20. Final documentation status correction — 2026-12-14

The four mandatory workflows for ledger/documentation head `92ddb142c4aa7210998611ca90360b997cc53fc5` completed successfully on that exact SHA:

- Validate QEngine Web: `49180885187` — PASS.
- QEngine Web E2E: `49180885173` — PASS.
- QEngine Agent API Container: `49180885171` — PASS.
- Secret scanning: `49180885214` — PASS.

This includes the dedicated IndexedDB suite, legacy PWA, root desktop/mobile/game/offline E2E, Godot Web headless validation and three Lighthouse audits with threshold enforcement. Lighthouse artifact: `16704187393`.

At that verified checkpoint PR #46 was open, unmerged, mergeable, 54 commits ahead and 0 behind `main`. The subsequent ledger-only correction creates a new tip and triggers a fresh full CI cycle. The new tip must be verified before any release decision. No merge or production deployment is claimed.


## 21. Current PR #46 exact-head reconciliation — 2026-12-14

**Current branch:** `integration/asset-workspace-mainline`  
**Current PR:** [#46 — QEngine Web](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Current PR head:** `4279ef8bcbe2bb9123ab485e4f39ae7ea988ba10`  
**Main baseline:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Comparison:** 55 commits ahead / 0 behind; 22 changed paths. PR is open, non-draft, unmerged and reported mergeable. This is not release authorization.

### Exact-head CI evidence
All four mandatory workflows and every reported job completed successfully on the exact PR head above:
- Validate QEngine Web — run `49181192132`: PASS (Prompt Studio static checks; root production build/PWA checks).
- QEngine Web E2E — run `49181192123`: PASS (Chromium desktop/mobile E2E job, including the dedicated IndexedDB suite, legacy PWA/root app journeys, Godot Web headless validation and three Lighthouse audits/thresholds).
- QEngine Agent API Container — run `49181192120`: PASS (production API container build/smoke job).
- Secret scanning — run `49181192125`: PASS (repository and commit-history scan job).

### Current clearance
- W0 single-branch delivery governance: ACCEPTED; PR #46 is the sole active QEngine Web integration PR. PR #37 is closed without merge and remains historical evidence.
- W2-A world-document contract foundation: TESTED/accepted for the defined structural validation slice only.
- W2-B typed `qengine.assets/v1` manifest and project-scoped IndexedDB persistence foundation: TESTED on the current code contained in PR #46. The store has compound project/asset keys, atomic metadata+Blob writes, manifest and SHA-256 checks, transaction-bound project count/byte limits, quota error mapping and AbortSignal cancellation tests.
- Overall W2-B, W1, W3, W4, W5, W6 remain IN PROGRESS; W7 remains NOT STARTED. The UI integration, constrained-quota recovery, secure ZIP, parser-grade SVG, real media/model preview/dependency resolution, complete asset user journeys and production operations remain open.
- Issue #36 remains OPEN. No merge to `main`, production deployment or production-readiness claim is made.

### Next action
Continue with project-identity design and project-aware Asset Workspace integration over the tested storage foundation, preserving the independent Generator attachment flow. Do not begin unrelated Mungil/native work before web production acceptance. Any new commit invalidates this exact-head evidence and requires a fresh full exact-head CI cycle.

 
## 22. Current exact-head checkpoint — project identity + Asset Studio import E2E — 2026-12-14

**Branch:** `integration/asset-workspace-mainline`  
**PR:** [#46 — QEngine Web](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Tested code SHA:** `c01501a2f6265fc9783dcc233b8059b7f050eb9d`  
**Main baseline:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Comparison:** 76 commits ahead / 0 behind; 33 changed paths. PR is open, non-draft, unmerged and mergeable. This is not release authorization.

### Exact-head workflow evidence

All five required workflows completed successfully on this exact SHA:

- Validate QEngine Web — run `49194169678`: PASS (Prompt Studio static checks; root React production build, TypeScript, lint, PWA, planning/world-document/asset identity/import contracts, platform PORT smoke and production Docker smoke).
- QEngine Web E2E — run `49194169693`: PASS (project-scoped IndexedDB suite; legacy PWA; root desktop/mobile/game/offline journeys; new Project Asset Studio import → image preview → download → delete journey; Godot 4 headless export; three Lighthouse audits and Web Vitals threshold enforcement).
- QEngine Agent API Container — run `49194169719`: PASS (production container build and health/secured agent API smoke).
- Firebase Firestore Rules — run `49194169707`: PASS (emulator rules suite, including legacy projectId migration and immutable ownership mapping).
- Secret scanning — run `49194169701`: PASS (repository and commit-history scan).

### Implemented and tested in this checkpoint

- Stable project identity is carried by generated/starter games and persisted in local drafts/cloud saves. Legacy Cloud records receive a deterministic bounded namespace. Firestore permits an owner to establish a missing projectId once, then locks it against replacement. Project asset data remains separate from Generator attachments and saved-game payloads.
- Project Asset Studio imports PNG, WebP, MP3, OGG and WAV through a dedicated intake path, independently of the Generator's 350 KB Base64 attachment parser. UI cap is 10 MB/file; MIME is derived from the allowlist, filename is sanitized, signature is checked, image dimensions are bounded to 16,384 per axis and 64 million pixels, SHA-256 is computed from the file ArrayBuffer, and the original file is stored as a Blob without Base64 expansion.
- The IndexedDB layer keeps project-scoped compound keys, atomic metadata/Blob writes, manifest and checksum verification on write/read, project/file ceilings, duplicate checksum skip, AbortSignal cancellation and typed quota errors.
- Added unit coverage for project identity and import allowlist/signature/size/dimension handling; added browser E2E for project-scoped upload, actual image rendering, download and deletion.
- Three corrective iterations were needed in the new importer/E2E batch: replace a stale byte variable after removing Base64 conversion; navigate back from game workspace before selecting the Asset Studio tab; scope Download/Delete to the selected preview panel to avoid ambiguous page-wide buttons. The final correction is included in the exact SHA above and the full E2E now passes.

### Clearance and remaining blockers

- Stable identity integration and the tested PNG project-library path: TESTED on this exact SHA.
- This is not full issue #36 acceptance or production readiness. Real disk `QuotaExceededError` under constrained browser quota and recovery, full object-URL lifecycle/leak tests, full multi-file/mobile media workflows, and import/export round-trip are still open.
- ZIP remains disabled pending CRC validation, strict path normalization, entry-count and decompressed-size/ratio bounds, external-reference policy, cancellation and atomic rollback tests using public library APIs.
- SVG remains disabled pending parser-grade sanitization plus active-content and external-resource fixtures.
- Model 3D (GLB/glTF/FBX) remains unsupported for preview until a real lazy-loaded decoder and safe project-relative glTF dependency resolution are tested. Audio/image decoder and malformed media fixture coverage also needs expansion; metadata/signature validation is not equivalent to full media decoding.
- Production hosting/provider configuration, live smoke, observability, backup/restore and rollback remain unverified. Do not merge or claim production readiness.
- Issue #36 remains OPEN; PR #46 remains the sole active web delivery path. PR #37 stays closed without merge.

### Next dependency-ordered actions

1. Add constrained-quota failure/recovery tests and object-URL cleanup/unmount/project-switch lifecycle tests.
2. Expand file fixtures and browser tests for WebP and audio, malformed/truncated payloads, duplicate behavior, cancellation mid-batch and transaction rollback.
3. Design secure ZIP import/export against explicit archive resource/path policy; keep ZIP disabled until every adversarial test passes.
4. Add parser-grade SVG and real lazy model/media preview only with pinned maintained dependencies and real fixtures.
5. Complete mobile/desktop asset user journeys, accessibility, bundle/performance and reliability review; then verify owner-approved production hosting, monitoring, backup/restore and rollback.
6. Keep all work on this branch and update issue #36, checklist, roadmap and ledger on each meaningful batch. Any subsequent commit invalidates this exact-head evidence and requires all five workflows to rerun on the new SHA.

 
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


## 24. Project Asset Studio quota recovery and exact-head CI checkpoint — 2026-12-14

Application/test SHA: 6dbdd644f21a4c904e9eacd3d5490d89e53f67f8  
Main baseline: 70129c3572738895812a901c0da77ff7310c8c0d  
Delivery path: integration/asset-workspace-mainline → PR #46 → main.

### Exact-head CI evidence

All five required workflows completed successfully on the same application/test SHA:
- Validate QEngine Web — 49200440831: PASS.
- QEngine Web E2E — 49200440823: PASS.
- QEngine Agent API Container — 49200440829: PASS.
- Firebase Firestore Rules — 49200440862: PASS.
- Secret scanning — 49200440827: PASS.

E2E details: project-scoped IndexedDB 7/7; legacy PWA 38/38; root React mobile/game/offline 11/11; Godot 4.8 stable headless fixture PASS; three Lighthouse audits and thresholds PASS.

Lighthouse artifact 16712795272:
- Performance 100/99/100 (median 100).
- Accessibility 100/100/100 (median 100).
- Best Practices 100/100/100 (median 100).
- SEO 100/100/100 (median 100).
- LCP 1,526.8/1,686.7/1,674.8 ms (median 1,674.8 ms).
- CLS 0.0041/0.0041/0.0032 (median 0.0041).
- TBT 0/0/0 ms.
- Unused JS 30,739 bytes versus baseline 143,445 bytes (78.57% reduction).

### Quota test correction

The initial test did not force a quota failure because IndexedDB had already used the origin. Applying a 1-byte limit before the first Asset Studio lazy import then blocked fetching the AssetStudioView chunk itself. This was test setup ordering, not a production storage regression.

The passing test now preloads Asset Studio with no active project (the library returns its no-project guidance without opening IndexedDB), returns to Generator, creates a real project, applies the 1-byte Chromium origin quota, and opens the already-loaded project library. It imports a 64 KiB PNG, checks the storage-full alert and absence of a partial asset row, restores quota, retries successfully, then checks image preview, download, deletion and preview/download Object URL cleanup. This is controlled Chromium origin-quota evidence, not proof of every physical disk-full or multi-tab scenario.

### Current clearance

- W0: ACCEPTED for single-branch governance only; inventory/traceability is tracked under W1.
- W1: IN PROGRESS — route/view, API/auth/rate-limit, data ownership/migration and criterion-to-test matrices remain.
- W2-A: ACCEPTED foundation slice — structural world-document contracts only.
- W2-B: IN PROGRESS — project identity, limited Project Asset Studio, supported-format import and quota recovery tested; secure transfer and full format coverage remain.
- W3: IN PROGRESS — current browser suites pass; complete UX, accessibility and physical/low-resource mobile acceptance remain.
- W4: IN PROGRESS — secure ZIP, parser-grade SVG, adversarial media, cross-tab and wider abuse tests remain.
- W5: IN PROGRESS — lab Lighthouse thresholds pass; field/production and feature-integrated evidence remain.
- W6: BLOCKED / IN PROGRESS — no live QEngine service, project or Blueprint was found in the connected Render workspace.
- W7: NOT STARTED — final issue disposition, production acceptance and release sign-off remain.

Project Asset Studio currently enables PNG, WebP, MP3, OGG and WAV with a 10 MB/file UI cap. SVG, ZIP, MP4/WebM, GLB/glTF and FBX remain disabled. There is no accepted secure asset-bundle module or real imported 3D geometry renderer.

Read-only Render inspection returned no services, projects or Blueprints; no resources were created and no deployment occurred. Production hosting/configuration, Firebase key restrictions and live auth, Upstash shared-rate-limit credentials, owner-approved Gemini live smoke/cost boundaries, domain/HTTPS/CORS, monitoring, backup/restore, rollback and physical-device checks remain outstanding.

Issue #36 remains OPEN. PR #46 remains the sole active web PR. GitHub mergeability is not release acceptance. Do not merge until applicable W0-W7 criteria are accepted on a final exact SHA and owner release authorization is recorded.

Next: complete W0/W1 traceability; finish archive/SVG/decoder security and full asset journeys; complete owner-approved production topology and operations; rerun all five workflows after every subsequent commit.


## 25. Incremental work-unit acceptance and merge checkpoint — 2026-12-14

### Delivery policy

- One long-lived Web integration branch: `integration/asset-workspace-mainline`.
- One Web PR open at a time. Do not create a new branch per activity or parallel PRs; batch small related tasks into a coherent acceptance unit.
- Merge a bounded unit as soon as its own acceptance criteria, relevant security/performance checks and full exact-head CI pass. Do not wait for unrelated W0–W7 work.
- GitHub closes a PR after merge. Synchronize the same branch to the updated `main` baseline and open the next PR only when another meaningful, tested unit is ready.
- Keep Issue #36 and overall production readiness open until all original acceptance criteria and owner-controlled deployment/operations gates are met.

### Accepted unit on current PR

**Unit:** Project-local Asset Studio MVP for supported image/audio formats, together with the canonical asset/world contracts required by this implementation.

Included acceptance:
- Versioned `qengine.assets/v1` metadata and stable project identity.
- Project-isolated IndexedDB Blob+metadata persistence, SHA-256 verification, per-file/project ceilings, transaction-safe count/byte checks and cancellation handling.
- Explicitly limited ingestion of PNG, WebP, MP3, OGG and WAV; format/signature and image-dimension checks; no Base64 expansion into localStorage.
- Project UI for upload, list, image/audio preview, download and delete.
- Controlled Chromium quota-exhaustion test, aborted-write/no-partial-record assertion, quota restoration/retry, and preview/download Object URL cleanup.
- Canonical scene/map/level validation and asset-reference contract tests.

### Exact-head verification

PR #46 head: `ee7fe38c2c58e00e7f82a92a058046ee93c876e2`; comparison to `main`: 85 ahead / 0 behind; 33 changed paths. Five required workflows all completed successfully on this exact SHA:
- Validate QEngine Web — run 49201167242 — PASS (includes Root React production build/PWA and Prompt Studio static checks).
- QEngine Web E2E — run 49201167226 — PASS.
- QEngine Agent API Container — run 49201167229 — PASS.
- Firebase Firestore Rules — run 49201167228 — PASS.
- Secret scanning — run 49201167305 — PASS.

### Explicitly not included in this acceptance

ZIP import/export, parser-grade SVG sanitization, video and real GLB/glTF/FBX geometry preview/dependency resolution, broad decoder coverage, physical low-resource device acceptance, hosting/provider provisioning, live production smoke, monitoring, backup/restore and rollback remain open. SVG, ZIP, video and model formats remain disabled. Issue #36 stays OPEN; this unit is not a production-readiness declaration.

**Promotion rule:** this unit may be merged independently because its scoped behavior and exact PR head have passed; subsequent work continues on the same long-lived branch with a new PR only after the current one closes and the next substantial unit is ready.


## 26. Project asset bundle ZIP — PR #48 merged — 2026-12-14

PR #48 was merged into `main`; the synchronized baseline is `c8879ed29cf8c7217d6ed90b2170f78053e2b88a`. Pre-documentation head: `fa69aeea65d891cc56e2a4e04ecaf7364e02d923`; the documentation synchronization below creates a new head, so earlier CI cannot be reused.

Accepted on PR #48 after exact-head validation:
- `src/lib/projectAssetBundle.ts`: asset-only `qengine.assets/v1` ZIP bundle with `qengine-assets.json`; single-disk standard ZIP only, bounded STORE/DEFLATE, ZIP64/encryption/multidisk rejection, safe canonical paths, duplicates and symlink/reparse rejection, local/central consistency, CRC32/SHA-256 and supported media checks.
- Bounds: 20 MiB archive, 18 MiB expanded data, up to 200 assets plus manifest, per-file import limits, ratio ceiling 100.
- `saveStoredAssets`: all candidate rows and checksums validated before a single IndexedDB readwrite transaction; error/duplicate/quota/abort rejects the entire batch.
- UI: “Impor aset ZIP” / “Ekspor aset ZIP”, currently selected project only; not a scene/game reference or full project graph restore.
- Tests: adversarial path/duplicate/flags/ZIP64/ratio/header/CRC/SHA cases, STORE and JSZip DEFLATE import, atomic batch storage, and browser export-delete-import round-trip.

Only PNG/WebP/MP3/OGG/WAV are supported. ZIP64, encryption, folders, symlinks, references, legacy entries and external dependencies are rejected. SVG/GIF/video/GLB/glTF/FBX remain unsupported. Issue #36 remains OPEN.

PR #48 exact-head checks and browser round-trip were accepted before merge. This acceptance covers the asset-only ZIP workflow only; it does not cover scene/game project graph references or production readiness.


## 27. Project/world asset reference reconciliation — implementation checkpoint — 2026-12-14

**Baseline:** `main` and `integration/asset-workspace-mainline` were both verified at `c8879ed29cf8c7217d6ed90b2170f78053e2b88a`. The branch was cleanly synchronized; no replacement branch was created. PR #48 is merged. There was no open Web PR at the start of this work unit; unrelated Mungil PRs remain separate.

**Implementation batch prepared on the existing integration branch:**
- Add `src/lib/projectAssetReferences.ts` with canonical world-document-to-asset-reference collection for scene/map/level documents.
- Validate every referenced world asset ID against the project's typed asset registry; reject missing assets and duplicate world owner identities.
- Reconcile scene/map/level references from source documents while retaining game-owned references and removing stale world references.
- Migrate legacy `GeneratedGame.assetManifest` filename entries only when a case-insensitive exact filename match resolves to exactly one verified asset record. Ambiguous or missing entries remain in `legacyEntries`; no asset IDs or bytes are invented.
- Add regression coverage to `src/lib/assetManifest.test.ts` for scene/map/level references, missing IDs, duplicate owners, stale-reference cleanup, unique legacy migration and ambiguity handling.

**Acceptance boundary:** this is the reference-contract/migration foundation only. It does not yet persist scene/map/level documents, expand the asset-only ZIP into a complete project graph bundle, modify Firestore game documents, or claim runtime scene binding. Those remain separate acceptance work. SVG/GIF/video/3D remain unsupported.

**Verification:** awaiting exact-head Validate, Web E2E, Agent API Container, Firestore Rules and Secret Scanning workflows. Do not reuse CI evidence from `c8879ed` or mark Issue #36 complete before all applicable checks pass.


**First exact-head CI attempt — 2026-12-14:** build/typecheck and canonical world-document tests passed; the asset-manifest suite reported six failures caused by the new audio test fixture retaining the default image preview mode. This was fixture metadata, not a production-code failure. Correct the fixture to `preview.mode: 'audio'` and rerun the complete exact-head matrix; no earlier green evidence is reusable.


**Second exact-head CI attempt:** the corrected OGG preview fixture allowed the new reference tests to run. Two assertion fixtures then exposed test setup mismatches: the missing-registry case was rejected earlier by the canonical scene validator because a node referenced an ID omitted from its own document list; and the “unique match” migration fixture accidentally included a duplicate filename. Adjusted the scene fixture so its document is internally valid while its registry entry is absent, and separated the unique-match case from the dedicated ambiguity case. Production code and typecheck remain green; rerun all applicable checks on the next exact SHA.


## 28. Post-PR #49 current authority and deterministic reference hardening — 2026-12-14

### Verified repository state
- `main` and `integration/asset-workspace-mainline` were compared and are identical at `d0b5e51cc6e361a1fad64da160b77ac109294887` before this batch.
- PRs #46, #47, #48 and #49 are merged. PR #49 adds canonical scene/map/level reference reconciliation and conservative legacy filename migration; it does not persist complete world documents or make the ZIP a full project-graph archive.
- Post-merge workflows on the PR #49 merge commit: Validate QEngine Web PASS (run 49227917784), QEngine Web E2E PASS (run 49227917630), Secret Scanning PASS (run 49227917727).
- Issue #36 remains OPEN. No production deployment or production-operations acceptance is implied.

### New hardening batch on the existing integration branch
- Replaced locale-sensitive `localeCompare()` ordering in `src/lib/projectAssetReferences.ts` with explicit locale-independent UTF-16 code-unit comparison.
- Added a regression test covering punctuation, uppercase and lowercase owner IDs so reference ordering remains reproducible across differing runtime locales.
- Scope is intentionally narrow: deterministic ordering only. No project graph persistence, cloud storage, runtime binding, or new media formats are claimed.

### Verification gate
- This batch has new commits and therefore invalidates any previous exact-head CI evidence for the changed files.
- Run the complete applicable CI matrix on the final PR head: Validate QEngine Web, QEngine Web E2E, QEngine Agent API Container, Firebase Firestore Rules, and Secret Scanning.
- Do not merge until the exact PR head is green and review/mergeability checks pass.

### Next dependency-ordered implementation
1. Define a versioned project graph envelope that references canonical scene/map/level documents and the typed asset manifest without duplicating binary payloads.
2. Add deterministic serialization, strict schema validation, ID uniqueness, reference closure, size/depth/cardinality bounds, and backward-compatible migration.
3. Implement project-scoped persistence with atomic commit/rollback semantics; keep binary Blob storage in IndexedDB and avoid embedding blobs/Base64 in Firestore documents.
4. Extend archive transfer only after the graph envelope is validated; preserve existing asset-only ZIP compatibility and add graph round-trip, tamper, cancellation, quota and rollback tests.
5. Add UI flows for saving/restoring project graph documents and actionable unresolved-reference repair.
6. Complete mobile/accessibility, decoder/security, production operations and final W0–W7 release gates. Unsupported SVG/GIF/video/3D capabilities remain disabled until separately accepted.


## 29. Versioned project graph contract and revision-safe persistence — 2026-12-14

- Implemented on the sole active integration branch and PR #50. Project graph envelope: `src/lib/projectGraph.ts`, schema `qengine.project-graph/v1`.
- The envelope validates project identity, bounded name/timestamps/revision, document cardinality, canonical scene/map/level documents, duplicate world document IDs, asset-manifest project identity, and asset-reference closure.
- Canonical serialization sorts world documents, assets and references using locale-independent code-unit ordering. JSON parsing/serialization is bounded to 5 MiB.
- Added tests in `src/lib/projectGraph.test.ts` and wired them into `test:world-documents`.
- Added `src/lib/projectGraphStore.ts`, a separate IndexedDB metadata store with SHA-256 integrity verification and compare-and-swap revision checks. Binary Blob payloads remain in the existing `qengine-project-assets` store; graph metadata and binary asset writes are not yet one cross-database atomic transaction.
- This is a validated persistence foundation, not complete end-user save/restore: ProjectAssetLibrary is not yet wired to load/save graph snapshots; scene/map/level editor documents are not yet bound to this store; graph-plus-binary ZIP import/export and legacy project migration remain open.
- CI exposed a malformed template literal in the new test fixture (TS1160). Corrected in commit `c9bef4059c191c9fab0eb5214d1984db92b74f05`. The failed run on the previous head is not evidence for the corrected head.
- Current PR #50 head: `c9bef4059c191c9fab0eb5214d1984db92b74f05`; branch comparison: 8 commits ahead / 0 behind `main`. PR reports mergeable=true and remains draft. Exact-head CI must be rechecked after this documentation update.
- Required next work: integrate graph save/load into the project workspace; add deterministic graph-plus-assets archive round-trip; implement migration and rollback/recovery semantics across graph and binary storage; add browser E2E for save, reload, restore, tamper and stale-revision conflict; then rerun all required workflows on the final PR SHA.


### Project graph workspace integration follow-up — 2026-12-14

- Wired `ProjectAssetLibrary` to the graph metadata store: workspace refresh reads the stored graph revision; the new “Simpan graph” action snapshots the current project asset manifest and retained world documents; reopening the workspace shows the persisted revision.
- Asset Blobs remain in the separate project asset database. The snapshot operation is not an atomic transaction across graph metadata and asset bytes; a crash or quota failure between stores can leave the graph snapshot stale. The UI reports save failure rather than claiming success.
- Deletion is blocked when a stored world document still references the selected asset. Full reference-aware graph archive transfer and cross-database compensation remain open.
- Added a Playwright assertion to save a graph snapshot, unmount/remount the workspace and verify the same revision is recovered.
- Final candidate code head before documentation refresh: `9300f406bdf20cefa4679f4d670939063d912d03`. Re-run exact-head CI after this documentation commit; prior runs do not validate the final SHA.


## 30. Project graph hardening before exact-head CI — 2026-12-14

- Added an early 5 MiB object-size preflight before graph traversal, and deterministic sorting of asset dependency lists.
- Graph IndexedDB reads now await transaction completion as well as the record request.
- Project asset deletion now refuses both world-document and typed-manifest references.
- The Project Asset Library snapshot save/reload Playwright assertion is included in `tests/root-app.spec.js`.
- Latest code head before this ledger update: `eaebfdfaacf97e98582421f1254e25d4dbe597a2`. No exact-head pass is claimed yet; this documentation commit will create another head and all applicable workflows must pass on it.
- Firebase Firestore Rules is not applicable to this PR file set: its workflow path filter requires changes to `firestore.rules`, `firebase.json`, `tests/firestore-rules.test.mjs`, `tests/package.json`, or the workflow itself; PR #50 changes none of these.
- Remaining hard blockers for Issue #36: full editor document binding, graph-plus-binary archive round-trip, cross-database rollback/recovery, legacy project migration, complete mobile/accessibility and production operations acceptance.


### Exact-head CI acceptance — project graph snapshot candidate

- Tested code SHA: `76e6dde99c04bd072d9c42e0d77c3765c4a24d6f`.
- Validate QEngine Web — run `49232462131`: PASS (production build/typecheck, lint, planning adapter, world-document suite including project graph tests, asset manifest tests, PORT smoke and production Docker build/smoke).
- QEngine Web E2E — run `49232462107`: PASS (project IndexedDB suite, legacy PWA, root application desktop/mobile/game/offline journeys, Project Asset Library graph snapshot save/remount/revision recovery, Godot headless export and all three Lighthouse audits/thresholds).
- QEngine Agent API Container — run `49232462123`: PASS.
- Secret Scanning — run `49232462078`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE to this PR's file set because `.github/workflows/firebase-rules.yml` is path-filtered to Firestore configuration/rules/test files, none of which are changed here.
- Lighthouse results (three runs): Performance 99/99/100 (median 99); Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100. Median LCP 1,819.44 ms, CLS 0.00406, TBT 0 ms. Unused JS 30,779 bytes versus 143,445-byte baseline (78.54% reduction). Artifact `qengine-lighthouse-report`, ID `16725564249`.
- This checkpoint validates the graph envelope, metadata store and Project Asset Library snapshot-save/reload journey. It does not accept editor/world-document authoring, graph-plus-binary ZIP round-trip, cross-database atomic rollback, legacy project migration, or production operations.
- Any documentation synchronization after this checkpoint changes the PR head; rerun applicable workflows on the new final PR SHA before merge.


### Final candidate exact-head verification — legacy-reference preservation fix

- Exact code SHA: `d1cdedcbe51b6fa1f2f074d8edb746b7fee3e9cf`.
- Validate QEngine Web — run `49232947735`: PASS.
- QEngine Web E2E — run `49232947418`: PASS. Includes IndexedDB asset-store suite, legacy PWA, root app desktop/mobile/game/offline tests, project graph snapshot save/reload, Godot headless export and three-run Lighthouse thresholds.
- QEngine Agent API Container — run `49232947312`: PASS.
- Secret Scanning — run `49232947284`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE: workflow path filters do not match any changed PR file.
- Three-run Lighthouse: Performance 100/100/100 (median 100); Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100. Median LCP 1,529.09 ms, CLS 0.00406, TBT 0 ms; unused JavaScript 30,779 bytes (78.54% reduction against 143,445-byte baseline). Artifact `qengine-lighthouse-report`, ID `16725902016`.
- Latest fix preserves unresolved legacy entries in graph snapshots and maps graph persistence errors to actionable Indonesian UI messages.
- This is exact-head CI acceptance for the graph snapshot foundation, not full Issue #36 completion. Editor/world document binding, graph-plus-binary ZIP round-trip, cross-database atomic rollback, legacy migration, expanded media and production operations remain open.
- A docs-only synchronization follows this checkpoint; re-run applicable checks on its resulting PR head before merge.


## 31. PR #50 merged — project graph snapshot foundation

- PR #50 merged to `main` as `d7b72292a59a346ecd6b4848841215bd1a9c78f8` using squash merge.
- The long-lived `integration/asset-workspace-mainline` branch was synchronized to the merge commit using an expected-head update; compare is identical to main (0 ahead / 0 behind).
- Post-merge push workflows on the merge commit: Validate QEngine Web run `49233753308` PASS, QEngine Web E2E run `49233753246` PASS, Secret Scanning run `49233753243` PASS.
- Issue #36 remains open; PR #50 is an accepted incremental foundation, not overall asset-pipeline completion.

## 32. PR #51 — graph-plus-binary ZIP round-trip candidate

- Added `src/lib/projectGraphBundle.ts` with graph+asset archive export/import while reusing the hardened ZIP preflight, bounded extraction, CRC32, SHA-256 and media-structure checks.
- Hardened ZIP preflight now permits exactly one optional `qengine-project.json` graph envelope alongside the required `qengine-assets.json` and asset payloads. Asset-only ZIP remains backward compatible; the asset-only parser rejects graph archives rather than silently ignoring graph data.
- Added graph bundle tests for graph documents/reference closure, stable asset metadata and exact bytes, missing/corrupt payloads, manifest tampering, asset-only ZIP rejection and cancellation.
- Project Asset Library now exposes graph ZIP import/export. Import requires the same project ID, verifies the complete archive before storage, rejects asset-ID/content collisions, writes new binary assets as a batch, and commits graph metadata with revision compare-and-swap. If graph commit fails, newly added asset rows are compensated/removed.
- Asset deletion now removes the asset from the graph manifest first and restores the prior graph snapshot if binary deletion fails. Cross-database operations are compensated, not falsely described as one atomic transaction.
- Exact code SHA `6b62a7cf12378a83464680ba808bbb71e8427cc1`: Validate run `49234698600` PASS; Web E2E run `49234698828` PASS; Agent API Container run `49234698665` PASS; Secret Scanning run `49234698681` PASS.
- E2E includes project graph ZIP export, asset removal, graph ZIP import, byte/preview recovery, revision increments and snapshot reload. All three Lighthouse audits passed: Performance/Accessibility/Best Practices/SEO 100; median LCP 1,675.08 ms, CLS 0.00406, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction). Artifact `qengine-lighthouse-report`, ID `16725264887`.
- First build attempt found TS1160 in the new graph bundle fixture; corrected in `6b62a7cf12378a83464680ba808bbb71e8427cc1`. Failed earlier SHA is not accepted as evidence.
- Remaining Issue #36 work: visual editor interactions/runtime binding, legacy project migration, broader media capability matrix, full mobile asset-workspace coverage, low-resource device tests and production operations.


### PR #51 final documentation-synchronized exact-head CI — graph ZIP round-trip

- Final tested PR code/documentation SHA: `c76d7611354a046fa90b622f3d47564b1876fe23`.
- Validate QEngine Web — run `49235203833`: PASS (build/typecheck, lint, planning, world document contracts, asset manifest/project graph/graph bundle tests, PWA and production Docker smoke).
- QEngine Web E2E — run `49235203905`: PASS (IndexedDB, legacy PWA, root app mobile/game/offline, graph ZIP export/delete/import/restore, Godot headless and three Lighthouse runs).
- QEngine Agent API Container — run `49235203851`: PASS.
- Secret Scanning — run `49235203906`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE: no Firestore config/rules/test path changed.
- Lighthouse: Performance 100/100/100, Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100. Median LCP 1,525.02 ms, CLS 0.00406, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction from 143,445-byte baseline). Artifact `qengine-lighthouse-report`, ID `16726628977`.
- The archive round-trip is accepted for the enabled PNG/WebP/WAV/MP3/OGG set. Cross-database operations remain compensating transactions rather than a single atomic IndexedDB transaction.
- Issue #36 remains open for world-editor binding, complete migration, extended media, full mobile asset-workspace coverage, low-resource testing and production operations.


### PR #51 scene/map/level graph round-trip expansion — exact-head acceptance

- Exact tested code SHA: `1ba6c3f0d8882f0d27d301492cd2b690d665b829`.
- Expanded project graph contract tests to round-trip scene, map and level documents together, with canonical reference equality and deterministic serialization.
- Expanded graph archive round-trip fixture to include all three world-document types and their asset references.
- Validate QEngine Web — run `49235739817`: PASS.
- QEngine Web E2E — run `49235739748`: PASS (graph ZIP UI round-trip, asset restoration, revisions, PWA, mobile/game/offline, Godot headless, three-run Lighthouse).
- QEngine Agent API Container — run `49235739765`: PASS.
- Secret Scanning — run `49235739864`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE: no Firestore path changes.
- Lighthouse: all three runs scored 100 in Performance, Accessibility, Best Practices and SEO; median LCP 1,680.10 ms, CLS 0.00406, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction from 143,445-byte baseline). Artifact `qengine-lighthouse-report`, ID `16727271810`.
- The exact-head evidence now supports the Issue #36 scene/map/level deterministic graph round-trip and graph-plus-enabled-binary ZIP criteria. Complete legacy migration and authoring/editor integration remain separate acceptance items.


## 33. Project world-document authoring UI — implementation checkpoint

- Code SHA: `494a8d02fecee7ca2a38667b69de19a088cb46b2`.
- Added `src/components/ProjectWorldDocumentsEditor.tsx`: create Scene/Map/Level starter documents, edit JSON, validate against canonical world-document schemas, save/delete with graph revision compare-and-swap, reload persisted documents, and surface validation/reference/conflict errors.
- Integrated the editor into `src/components/ProjectAssetLibrary.tsx`; project identity and existing asset attachment flows remain unchanged.
- Extended `tests/root-app.spec.js` to create all three document types, persist and reload them, then include them in the graph ZIP export/delete/import/recovery flow.
- Root production build and TypeScript check completed successfully on this code SHA. Secret scanning passed. Validate QEngine Web and Agent API Container were still running at inspection; the E2E attempt was cancelled during commit churn and is not accepted evidence.
- Required before acceptance: complete Validate, Agent API Container, Secret Scanning and full QEngine Web E2E/Lighthouse on the final documentation-synchronized PR head. Fix any failures and rerun all affected checks.
- Scope boundary: this is a schema-driven JSON authoring editor, not a visual 3D scene editor, tile painter, runtime binding layer or live game simulation. Those remain open under Issue #36.


### PR #51 editor refresh and scene/map/level authoring E2E — exact-head acceptance

- Exact tested code SHA: `1ced668352f88ee0234a172d2ea1e6cd8b2c9b7e`.
- Added `ProjectWorldDocumentsEditor` revision synchronization: when Project Asset Library saves, imports, deletes or restores a graph revision, the editor reloads the current document set. When the editor itself persists, it reports the new revision back to the parent workspace.
- Browser E2E creates Scene, Map and Level documents, validates/saves them, reloads them, exports graph ZIP, deletes/restores asset data, imports the ZIP, and verifies all three editor documents are restored at the imported revision.
- Validate QEngine Web — run `49236553081`: PASS.
- QEngine Web E2E — run `49236553109`: PASS (IndexedDB, PWA, root app desktop/mobile/game/offline, graph ZIP + editor restore, Godot headless and three Lighthouse audits).
- QEngine Agent API Container — run `49236553144`: PASS.
- Secret Scanning — run `49236553091`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE; no Firestore path changes.
- Lighthouse: all three runs scored 100 in Performance, Accessibility, Best Practices and SEO; median LCP 1,517.69 ms, CLS 0.004061, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction from 143,445-byte baseline). Artifact `qengine-lighthouse-report`, ID `16728081008`.
- The tested editor is schema-based JSON authoring, not visual scene manipulation, tile painting or runtime binding. Those remain open.


### PR #51 final docs-synchronized acceptance — exact-head evidence

- Final PR head: `00f7b8933f3dddc55924bdd8cde0629cf1a23e7c`.
- Validate QEngine Web — run `49237032781`: PASS.
- QEngine Web E2E — run `49237032731`: PASS (project IndexedDB, legacy PWA, root app mobile/game/offline, Scene/Map/Level create-save-reload, graph ZIP export/delete/import/restore, editor refresh, Godot headless, three Lighthouse audits).
- QEngine Agent API Container — run `49237032750`: PASS.
- Secret Scanning — run `49237032809`: PASS.
- Firebase Firestore Rules — NOT APPLICABLE; no Firestore config/rules/test path changed.
- Lighthouse: three runs all scored 100 in Performance, Accessibility, Best Practices and SEO; median LCP 1,536.01 ms, CLS 0.004061, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction from 143,445-byte baseline). Artifact `qengine-lighthouse-report`, ID `16727173790`.
- This verifies schema-based JSON authoring and graph archive restore for Scene/Map/Level. Visual scene manipulation, tile painting, level layout tools and game-runtime binding remain unimplemented.
- Issue #36 remains OPEN for legacy migration, broader media/preview, full mobile asset-workspace and production operations.

---

## 34. Run 2 milestone — SVG sanitization, GIF pipeline, real GLB/glTF 3D decoder, Mungil v0.3 & Visual World/Workflow binding (2026-12-14)

- **Parser-grade SVG sanitization & GIF media:** Added `dompurify` (+ server-only `linkedom` shim) in `src/lib/svgSanitizer.ts` with fail-closed `isSupported` enforcement and doctype stripping; added validated `GIF87a`/`GIF89a` support across generator/library/ZIP/server routes while preserving `ASSET_FORMAT_UNSUPPORTED` for raw SVG/GLB project binary uploads pending full external-resource sandboxing.
- **Real GLB / glTF 2.0 geometry decoder:** `src/lib/workspaceAdapter.ts` decodes binary GLB `BIN` chunks and embedded base64 `.gltf` buffers (`VEC3` positions + `U8`/`U16`/`U32` indices), surfacing unresolved external URIs cleanly; `src/components/AssetStudioView.tsx` renders decoded triangles with Lambert shading, backface culling, zoom slider, wireframe mode, and interactive orbit drag (procedural wireframe shown only for metadata-only models).
- **Mungil v0.3.0 & Web IDE Binary I/O:** `src/lib/mungilToolchain.ts` adds 11 trig/geometry/calculus intrinsics with bit-exact `MGB2` == `WASM32` parity (`< 1e-12`), `MUNGIL_V3_PHYSICS_PRESET`, and `disassembleMgbBytecode`; `src/components/WebIdeView.tsx` adds `.mgb2`/`.wasm` binary export, `.mgl`/`.mgb` import, host param runner, and disassembly view.
- **Visual World Authoring & Workflow Runtime:** `src/components/ProjectWorldDocumentsEditor.tsx` adds interactive Visual Scene/Map/Level editors synced to canonical schema JSON + inline delete confirmation; `src/components/WorkflowEditorView.tsx` binds live Mungil v0.3 tick simulation and cross-modal cue activation to Universal Game DNA overrides; `src/components/QualityCenterView.tsx` adds the v0.3 parity check and clear env-guarded Firebase preview status.
- **Tests executed:** `npm run test:planning-adapter` (`88/88`), `npm run test:world-documents` (`14/14`), `npm run test:asset-manifest` (`57/57`), `src/lib/svgSanitizer.test.ts` (`4/4`), plus `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs` (`entryGeneratedBytes: 74,642 B`).
- **Remaining open boundaries:** Issue #36 stays OPEN for full FBX/MP4/WebM decoding, project-relative `.gltf` multi-file resolution, physical device tests, and W6–W7 production hosting/rules/rollback acceptance.



## 2026-12-15 — Advanced prompt preset library (implementation checkpoint)

- Workstream: bounded Prompt Preset Library expansion on the canonical `integration/asset-workspace-mainline` branch, based on `main` SHA `495c90942a0a934638d7a4b9db6159b13b4531fd`. The branch ref was absent during this session and was recreated from the current `main` ref; no second Web integration branch was created.
- Implemented `src/data/promptPresets.ts`: expanded the four-entry legacy list into a typed, structured catalogue of 30 game concepts spanning action, RPG, platformer, strategy, tower defense, puzzle, racing, survival, horror, visual novel, card game, idle, simulation, shooter, adventure, fighting, rhythm, metroidvania, roguelike, city builder, sports and educational play.
- Preset metadata now includes stable IDs, subgenre, dimension, art direction, camera, player modes, core loop, mechanics, systems, controls, renderer preference, device tier, performance notes, quality gates, implementation notes and agent assignments. Legacy `label` and `prompt` remain available for `src/App.tsx`.
- Prompt composition adds repository-first implementation rules, truthful exporter capability checks, touch/accessibility requirements, low-entry Android performance budgets, bounded simulation/entity rules, security/data validation, test requirements and explicit implemented/tested/partial/unsupported reporting. Export targets are request metadata only and do not assert exporter availability.
- Added `src/data/promptPresets.test.ts` for ID uniqueness, legacy lookup compatibility, prompt completeness, multi-term search, combined filter semantics and facets. Added it to `test:planning-adapter` in `package.json`.
- Commits: preset implementation `2f225c6a78112fc7575e0fd59b7fa9f3accfb76f`; tests `0c84efde4577a900119b8a548869af1e03d479fa`; test-script integration `e33d3d05d91dc05b77a4370d34e20a5256046b6d`.
- Changed paths: `src/data/promptPresets.ts`, `src/data/promptPresets.test.ts`, `package.json`.
- Validation status: implementation and test source committed; local execution was not available through the GitHub connector. Exact-head CI is required before acceptance; do not infer build/typecheck/test success from prior commits. No PR opened and no merge performed at this checkpoint.
- Remaining checks: inspect exact branch head and workflow results; fix any type/test failures; verify the App legacy call site; open the single governed Web PR only after the scoped CI is available and clean.


### Prompt preset performance refinement — 2026-12-15

- Follow-up optimization: the 30-entry metadata catalogue is available synchronously for the existing home-screen UI, but each long detailed prompt is now composed through an enumerable lazy getter only when a preset is selected. This avoids eagerly allocating every long prompt during initial application startup while preserving the `preset.prompt` contract.
- Added a regression test that checks the prompt getter and generated implementation/performance sections.
- Follow-up commits: lazy prompt composition `9c21fdfeb21724c25145fd96d9850d50702ea1de`; lazy-composition test `0e27cc6eebef1390d71f3e235c4780715a0c64d5`.
- Exact current branch source/test are committed. Final ledger synchronization follows; CI for the final ledger head must be checked independently.


### Prompt Studio preset catalogue integration — 2026-12-15

- Added a searchable, genre-filterable preset browser to `src/components/PromptStudioView.tsx`, reusing the catalogue's full-text `searchPresetsByKeyword` helper.
- Shows a bounded maximum of 12 results at a time to keep the mobile UI compact; the search covers preset labels, descriptions, genres, subgenres, tags, mechanics and systems.
- Added selected-preset preview and an explicit Apply action. Applying a preset fills the project brief, gameplay features, art/camera direction and low-entry Android resource profile without automatically submitting or replacing user work outside the selected fields.
- The generated engineering prompt now includes the selected preset's detailed lazy-composed prompt, metadata, controls, performance notes and quality gates. Reset clears the preset selection and filters.
- Responsive layout uses a single-column card list on narrow screens, large touch-friendly actions and local filtering without network requests or new dependencies.
- Validation: exact-head CI was triggered after these changes; final build, typecheck, browser E2E and secret-scan results must be checked on the latest PR head before acceptance. No local execution or physical itel A70 test is claimed.
- Scope: this integrates the 30-preset catalogue into Prompt Studio; it does not change the game runtime, exporters, or claim native APK generation.


## 2026-12-15 — Asset contract consolidation (compatible V1 slice)

- Work remains on the canonical `integration/asset-workspace-mainline` branch; no new branch, duplicate asset registry, parallel pipeline or release PR was created.
- Updated `src/types/assets.ts` to centralize the exact currently supported V1 format-to-MIME and kind-to-format mappings. Added safe runtime predicates and a MIME lookup that returns `null` for unknown/unimplemented formats.
- Added compile-time constrained views `QEngineAssetRecordFor<K>` and `QEngineTypedAssetRecord` for new typed call sites. The existing `QEngineAssetRecord` shape, V1 schema literal, legacy manifest fields, and currently supported formats remain unchanged.
- Updated `src/lib/assetManifest.ts` to consume the canonical mapping and narrow untrusted kind/format values before indexing. The existing deep manifest validation, path/dependency checks, size budgets, reference rules, and normalization remain in place.
- Extended `src/lib/assetManifest.test.ts` with runtime guard, MIME lookup, invalid-pair and manifest-boundary regression cases. Existing `test:asset-manifest` already includes this test file; no script/dependency change is needed.
- Commits: `3520a53a6c3fc6a3e6f65362f48f1dc1d0d1019f` (type contract), `c1b492d930e2d14c222e1ce578a7e6894d894b30` and `313a6f62dc118bcc555c5fd25fdafb611499355b` (validator integration/narrowing), `470171ecc27ad2a722a39a9ff5e3f682a486b5a6` (regression tests).
- Validation status: source and tests committed to the canonical integration branch. No local execution is claimed. Exact-head Validate, asset-manifest test, Web E2E and Secret Scanning results must be checked on the final branch head before acceptance.
- Explicitly deferred: new media formats, expanded metadata, provenance/optimization persistence, storage schema changes, project graph changes, importer/preview capability expansion and Mungil/WASM execution integration. These require separate capability and migration evidence; no V1 schema migration is introduced here.

### QASM1 / QEBN v1 portable toolchain hardening — 2026-12-15

- Scope is limited to the existing `src/lib/qengineBinary.ts` auxiliary toolchain. It does not recreate, replace, or alter the canonical Mungil compiler, typed IR, MGB1/MGB2 bytecode, optimizer, disassembler, or WASM backend in `src/lib/mungilToolchain.ts`.
- Preserved the existing QEBN v1 wire layout, version number, public compile/VM APIs, QASM presets, and current f64 instruction semantics. The standalone Q16.16 helpers are explicitly documented as separate utilities; QASM1 VM/WASM arithmetic remains f64 for backward compatibility.
- Hardened the shared instruction validator and applied it before encoding, after decoding, and before VM/WASM execution. It enforces opcode arity, byte-sized operands, register/constant/parameter bounds, finite constants, instruction limits, and exactly one terminal HALT.
- Hardened parser input/declaration validation, runtime parameter validation, deterministic PRNG uint32 state transitions, snapshot restoration, and numerically safe random ranges. Q16.16 multiply/divide/lerp now use exact BigInt intermediates with explicit saturation and rounding semantics.
- Corrected JavaScript/WASM semantic mismatches: REBASE now uses ties-to-even to match `f64.nearest`; LOD_TIER's nested WASM `select` operations now match the VM thresholds. The emitter output is checked with `WebAssembly.validate` before being returned or instantiated.
- QEBN v1's existing FNV-1a payload checksum is retained for format compatibility. It detects accidental corruption but is not cryptographic authentication and must not be described as CRC32 or a tamper-proof security boundary. QASM1 has no branch/jump opcode, so execution is a bounded straight-line stream capped at 512 instructions rather than a loop-capable VM requiring a runtime cycle counter.
- Added `src/lib/qengineBinary.test.ts` covering canonical preset compilation, WebAssembly validation and parity, REBASE tie behavior, LOD thresholds, Q16.16 edge cases, PRNG snapshot/restore, corrupted payload rejection, parameter bounds and parser/runtime input rejection. Wired it into the existing core planning/runtime test command without adding dependencies.
- Implementation commits on `integration/asset-workspace-mainline`: `e5243e4f23591c22c7cc3e12e9588b00bb7c2aca`, `cda9ef6458e9a26272e4bd4dafd566eb3ae66b20`, `384be87ab6b2e353a84e9acd2e190aad6d221aab`, `ebcff089b4ae47322be3f6908ccadf2a1607fc7c`, `d62e49164f37172d0805593a0fd8e8243ce44035`.
- Validation status at documentation time: source and regression tests are committed; no local test/build or exact-head GitHub Actions result is claimed. Run the repository's required validation workflows against the final documentation-synchronized head and record each workflow/job outcome before marking this slice ACCEPTED or opening/merging a PR.
- Compatibility note: do not silently change QEBN v1 to fixed-width Q16.16 or replace FNV-1a with CRC32. Such a wire-format or arithmetic-semantics change requires a separately versioned QEBN format and migration/fixture plan.

### QASM/QEBN CI feedback and type-compatibility correction — 2026-12-15

- First observed workflow head: `e6b73eee48f485c35c083cfd26aa0b0b505ed7e7`. Validate QEngine Web and GitHub Pages build/typecheck failed because TypeScript 7 models `Uint8Array<ArrayBufferLike>` more strictly than the WebAssembly `BufferSource` contract; the new test also passed the typed array directly to `WebAssembly.validate`. Chromium E2E consequently stopped at the same production build/typecheck gate.
- On that same earlier head, Secret Scanning passed and the Agent API container job passed. These results do not establish QASM/QEBN correctness or validate the later fixes.
- Corrected the source by copying emitted bytes into an explicit `ArrayBuffer` before `WebAssembly.validate` and `WebAssembly.instantiate`, and by typing the instantiate result as `WebAssemblyInstantiatedSource`. Corrected the regression test to validate an explicit `ArrayBuffer` as well.
- Follow-up code commits: `bc11ad0355b90a937d0dc460f73bb11092d0ff2a` (source typing), `5894085ae773f0c987c243cc6bfd89c48a12e4d3` (test input typing), and `f0d114e750fae29a5cadaf2cbd44752b4750b247` (test source formatting).
- The corrected code head `f0d114e750fae29a5cadaf2cbd44752b4750b247` has not yet produced a new exact-head workflow run in the Actions API. Do not reuse the failed earlier run or the earlier passing independent jobs as acceptance evidence for this corrected head. Re-run build/typecheck, the complete planning/runtime suite (including `src/lib/qengineBinary.test.ts`), Pages, E2E, Agent API and Secret Scanning on the final documentation-synchronized SHA.

### QASM/QEBN final source-review follow-up — 2026-12-15

- A source review found over-escaped decimal regex metacharacters in the strict QASM parser, plus missing decimal-only validation for `param` metadata. Corrected the patterns and added regression coverage for non-decimal parameter slots.
- Added coverage for the bounded Q16.16 PRNG range helper. The final source/test commits in this follow-up are `3403ef84d6d5ebf1c8d2e0d5ab85e33b5210a4d8`, `c052293486791fcad068396cd58649b16143af86`, and `ec6bff8cbc4048c779d99f6c7d80a3ed377e2141`.
- The previously observed type errors were addressed, but the final parser/test follow-up has not been run by exact-head CI or locally. The QASM/QEBN slice remains **IN PROGRESS / NOT ACCEPTED** until the final documentation-synchronized head passes TypeScript build, the integrated planning/runtime suite, the QASM/QEBN regression tests, WebAssembly validation/parity, and the repository-required security/E2E workflows.

### QASM/QEBN boundary validation polish — 2026-12-15

- Corrected the QASM decimal regex escaping discovered during source review; numeric constants and parameter slots now accept only the documented decimal/exponent grammar, not hexadecimal coercions. Added a regression case for malformed `param` slot metadata.
- Added explicit `clampQ16` min/max ordering validation and its regression case. Renamed internal QEBN FNV-1a variables from CRC terminology to checksum terminology; the QEBN v1 bytes and checksum algorithm are unchanged.
- Follow-up commits: `142c934896853690e35fbc97a7548573936b960b`, `805c519c64b17c6f6f4e39c6c3df7dcba9cfb66e`, `445e223a9709030731ceb4fe28e8ca39be177089`, `542f2fea385886936b79ea1d19fbc6a1f16efe94`.
- This is source-level hardening plus test coverage only. No exact-head build/test result is claimed for these follow-up commits; the slice remains unaccepted pending the final required CI evidence.

### WebAssembly type inference compatibility note — 2026-12-15

- Removed an unnecessary explicit WebAssembly instantiation-result annotation and retained TypeScript's overload inference from the explicit `ArrayBuffer` input. This avoids depending on a DOM declaration namespace spelling while preserving the typed `instance.exports` path.
- Source follow-up commit: `4d483ca7a7bc7500a60886db036e54a9efae6996`.
- Exact-head build/typecheck and regression execution remain pending; no acceptance status is changed.


### QEngine MCP bridge hardening and Agent API contract alignment — 2026-12-15

- Work remains on the canonical `integration/asset-workspace-mainline` branch; no directory restructuring, duplicate MCP service, parallel API, or main-branch write was introduced.
- Updated the existing `services/qengine-mcp/src/mcp.mjs` adapter (rather than creating a second implementation). The adapter now validates the configured upstream origin, rejects credentials/path/query/fragment in the base URL, requires HTTPS outside localhost, rejects redirects, and uses the repository's Node 22 runtime baseline.
- Replaced unbounded `response.text()` reads with incremental stream consumption and a strict 2 MiB byte ceiling before UTF-8 decoding. JSON shape and encoding failures are mapped to bounded, sanitized tool errors.
- Added cancellation-aware timeout/backoff behavior. Only the idempotent health GET can retry (two retries after the initial attempt); generation POST is deliberately never retried automatically because the current API has no idempotency-key contract and duplicate generation would be unsafe.
- Structured logs use an allowlist of operational metadata and omit prompts, tokens, response bodies, stacks and raw upstream error content. MCP schemas are strict and match `docs/QENGINE_AGENT_API_OPENAPI.yaml`; unsupported request properties are rejected.
- Added four protocol regression tests in `services/qengine-mcp/test/protocol.test.mjs`: bounded health retries, no generation POST retry, streaming response-size enforcement/cancellation, and rejection of fields outside the canonical API schema.
- Updated `services/qengine-mcp/README.md` and `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` with the actual retry, streaming, API and refinement boundaries.
- Important contract decision: the current Agent REST API exposes only `GET /api/agent/health` and `POST /api/agent/generate`. No `/api/agent/refine` route exists in the OpenAPI contract. Therefore `qengine_refine_game` is intentionally not advertised; the existing backend refinement pipeline remains authoritative until a versioned, authenticated endpoint and revision-conflict/idempotency semantics are implemented and tested.
- Commits: `7fe8179b3b04a51864de39602293006c54dbd737` (MCP adapter), `22126449873025d4ea0c5e9edd564026fe9175da` (protocol regression tests), `01f0e4541a6a5a4b8be877e71fce65c6fe5df321` (MCP README), `0b7bb2ebd70d95864b11298a57f8f1df1e8a848e` (integration documentation).
- Validation status: source and test changes are committed. GitHub Actions returned no workflow runs for the recorded implementation head at the time of inspection; no local execution was available through the GitHub connector. This slice is **IMPLEMENTED / CI-PENDING / NOT ACCEPTED** until the service protocol tests, exact-head repository validation, security checks and required PR workflows pass. No production deployment, live provider call, or physical Android test is claimed.
- No merge was performed. Preserve the existing governed PR and require all acceptance checks on the final documentation-synchronized head before merge.


- Credential validation follow-up: `createQEngineMcpHandler` now independently rejects upstream bearer secrets shorter than 32 characters, in addition to the environment-level validation in `security.mjs`. The protocol-test fixture now uses a 32+ character test-only credential. Commits: `06bd979ccc035fb0864b4d5aff3381eda383b622`, `b47467c6490240815724799a7797a6c6674d0849`. Exact-head CI remains pending.


### Gemini client lifecycle and generation-contract hardening — 2026-12-15

- Reviewed the live `server/geminiClient.ts` and its actual consumers in `server.ts`, `server/requestLifecycle.ts`, `server/aiProvider.ts`, and `server/universalGameDNA.ts` before editing. The existing generation/refinement pipeline already owns transient retry, cancellation, streaming generation progress/SSE, OpenAI fallback and TTS retry; these responsibilities were deliberately not duplicated inside the Gemini SDK adapter.
- Updated the existing `getAiClient()` and `getTtsClient()` factories to lazily reuse separate SDK instances for the active `GEMINI_API_KEY`. Importing the module remains safe without Gemini credentials for OpenAI-only deployments. Changing the environment key causes the next getter call to replace both cached clients; only the currently active key is retained by the cache.
- Added an explicit `X-QEngine-Client` identifier while preserving the existing SDK API version split and User-Agent behavior.
- Constrained `dimension` and `recommendedDimension` in the Gemini structured schemas to `2D | 3D`, matching the current server pipeline, `GeneratedGame` persistence type and public response contract. UniversalGameDNA v1 can represent 2.5D, but the current generation pipeline narrows that value; the change deliberately avoids advertising a value that downstream code silently coerces. 2.5D presentation remains expressible in camera/art/genre descriptions pending an end-to-end contract migration.
- Added `server/geminiClient.test.ts` covering lazy missing-key behavior, stable-key client reuse, distinct generation/TTS clients, key rotation, and schema dimension constraints. Added `npm run test:gemini-client` as a focused test command.
- Updated `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` with the ownership boundaries and exact focused test command. Corrected a literal escaped newline in the adjacent MCP documentation paragraph.
- Commits: `2e5d31d45bffc75346e8acbfcd54f3ee9cd9bc40` (Gemini client lifecycle/schema), `796fcd2925918590c2f2483a57b49f0512c82cf9` (tests), `30d7f5eb3a97fd1aff76a7cd9473bc36f55dd0a3` (test script), `3eb5ef3d2efd4b2062424b31916907afebe100da` (integration docs), `028478d25223fc5fd2acf85dab6b6c021b2b9782` (documentation formatting).
- Validation status: changes are committed to `integration/asset-workspace-mainline`. No local runtime is available through the GitHub connector, and exact-final-head Actions evidence has not yet been established. This slice is **IMPLEMENTED / CI-PENDING / NOT ACCEPTED** until focused Gemini tests, TypeScript build, full planning/runtime tests, provider-mocked integration tests, security checks and required PR workflows pass. No live Gemini call, billing test, generated-game quality claim, or physical Android test is claimed.
- No new retry engine, streaming endpoint, output parser, or parallel game-generation function was introduced. The existing QEngine pipeline remains the single owner of those behaviors; no main-branch merge was performed.

- Final source-review hardening: client rotation now constructs both generation and TTS SDK clients before publishing the new cache entry. If either constructor throws, the cache cannot expose a mixed-credential pair. Follow-up commit: `15a172c376b45d196bee921d15785475900b774a`. Exact-head CI is pending.

- CI wiring follow-up: `server/geminiClient.test.ts` is now included in the existing `test:planning-adapter` suite as well as the focused `test:gemini-client` command, so the established planning/runtime workflow exercises the new lifecycle regression coverage. Commit: `f4ae28b141fb708e61b2617b73c7ada33baa630b`. Exact final-head CI remains pending.


## CURRENT EXECUTION AUTHORITY — 2026-12-15 (per-user Gemini BYOK decision)

- Approved product direction: end-user game-generation requests use each signed-in user's own Gemini Free Tier API key and Google Cloud project (BYOK). The owner's shared `GEMINI_API_KEY` must not be consumed on behalf of end users, and no silent cross-user or paid-provider fallback is allowed.
- This is a target architecture decision, **not an implementation-complete status**. Source audit on `integration/asset-workspace-mainline` found a process-wide `GEMINI_API_KEY` cache in `server/geminiClient.ts`; public generate/stream/refine/AI-assist/TTS routes do not yet verify Firebase ID tokens; and user-facing provider routing still permits server-side OpenAI/Gemini policy. Do not mark BYOK available until the gates in `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` section 7 pass.
- Required bounded work unit: Firebase Admin ID-token verification; encrypted UID-keyed server credential vault; explicit request-scoped Gemini clients; strict owner isolation; all user-facing Gemini call sites wired to that context; per-UID shared quotas/concurrency; setup/validate/rotate/disconnect UX; security and concurrency tests.
- Storage target: Firestore server-only credential collection with authenticated encryption (AES-256-GCM), versioned envelope, and master key supplied only through hosting secrets. No plaintext API key in Firestore, browser storage, URLs, logs, telemetry, or generated output. Firebase client rules must deny direct client access to the credential collection.
- Runtime preservation: do not rewrite `runGameGenerationPipeline`, retry/cancellation/SSE lifecycle, prompt/concept planning, quality presets, generation/refinement schemas, asset intake, output validation, sanitizer, Mungil/WASM, mobile runtime, or the established roadmap ordering. Inject credentials at the request boundary; retain one canonical game-generation workflow.
- Agent REST/MCP is a separate machine-authenticated boundary. Keep its bearer contract isolated from Firebase user sessions and document/test its provider behavior independently.
- Dependency/infrastructure prerequisites are not yet satisfied by the inspected branch: `firebase-admin` is absent from `package.json` and the lockfile; production Admin credentials, Firestore vault access, and `QENGINE_CREDENTIAL_ENCRYPTION_KEY` have not been provisioned or verified. Never simulate a secure vault with plaintext Firestore, localStorage, sessionStorage, or a process-global user key.
- Gemini quota isolation is by Google Cloud project, not by API key. Each user must create/use their own project for independent project-level quotas; limits remain model/account/region/policy dependent. Explain free-tier data-use and human-review caveats before key connection.
- No runtime code, game-generation quality behavior, roadmap completion state, or previously accepted work is changed by this documentation decision. The BYOK unit is BLOCKED until infrastructure and tests are ready; all earlier accepted work remains governed by its existing exact-SHA evidence.


### ChatGPT MCP Worker adapter — 2026-12-15

- Preserved the existing `services/qengine-mcp` service and added `src/worker.mjs` as a fetch-only Cloudflare Workers adapter. The adapter delegates to `createQEngineMcpHandler`; no duplicate MCP server or game-generation pipeline was created.
- Added Worker security and protocol tests for exact host/origin checks, bearer validation, safe configuration failure, 4 MiB declared body limit, handler cleanup on stream completion/cancellation, and official MCP client tool discovery plus health call.
- TDD evidence: the initial contract test failed as expected because the Worker entrypoint did not exist; after implementation, the MCP CI passed. Follow-up lifecycle tests and the bundling step also passed on the exact checkpoint below.
- Added a pinned esbuild bundle command and CI artifact upload. The verified artifact is `qengine-mcp-worker-ce6b07101e215740f8ec4c16a51722933de301d6`, 170,620 bytes as an archive, retained for seven days.
- Exact checkpoint: `2400cc7f9eea0199adeca195c69e754b9ce314ae`; MCP workflow run `49416371983` completed successfully. This checkpoint is source/CI verification only; no live Cloudflare Worker deployment or real ChatGPT connection is claimed.
- Cloudflare account connection was verified, but no QEngine Worker was deployed and no verified Agent API HTTPS origin or production secrets were available. The adapter still uses the machine bearer boundary; user OAuth/Firebase identity and Gemini BYOK remain separate blockers.
- ChatGPT's current custom MCP guidance restricts custom MCP connection creation and full write actions by plan. Free-plan availability requires an approved public plugin route; no approval or connection is claimed.
- No changes to the existing game pipeline, prompt quality stages, Mungil/WASM, QEngine binary format, asset workflow, or previously accepted milestones. Work remains on `integration/asset-workspace-mainline` under Draft PR #74; do not merge until all acceptance gates pass.


### Follow-up verification and backend source audit — 2026-12-15

- Exact checkpoint: `c66894a2ba3fbff70b445793691b09a2c83a6e7e`. MCP workflow run `49416591498` completed successfully: 21 tests passed, 0 failed; Node/Worker syntax checks passed; Worker bundle completed and artifact upload succeeded.
- Bundle output: `services/qengine-mcp/dist/worker.mjs`, 960,055 bytes. The build reports only one external Node built-in: `node:crypto`. Artifact `qengine-mcp-worker-c66894a2ba3fbff70b445793691b09a2c83a6e7e`, ID `16820900971`, archive size 170,620 bytes, seven-day retention.
- Source audit confirmed the existing Firebase client sign-in flow in `src/firebase.ts` and canonical game storage in `src/lib/gameRepository.ts` at `games/{gameId}`, with owner UID, project ID, HTML and Godot fields. Firestore rules are default-deny outside the explicitly allowed game/score/settings paths. Future ChatGPT project operations must reuse this game/project identity and persistence model; do not introduce a second project database.
- The current `/api/agent/health` and `/api/agent/generate` endpoints use only the machine bearer guard `requireAgentAuth`. The existing browser `/api/games/refine` route is not an Agent API/MCP route and is not authenticated as a Firebase user. The server-side Firebase Admin verifier and `firebase-admin` dependency are absent; no encrypted per-user Gemini credential vault exists. The existing process-wide Gemini key path remains a blocker for safe multi-user ChatGPT generation.
- The game repository currently updates a single `games/{gameId}` document; immutable revision history is not yet implemented. A future revision feature must define version conflict/idempotency semantics and use the canonical game repository rather than silently overwriting history.
- No Worker deployment, public Agent API URL, production secrets, OAuth connection, or ChatGPT tool connection is claimed. The current user's Free plan cannot create a private custom MCP connection; a public plugin listing remains a separate review/approval route.
- The source audit did not change the generation pipeline, provider fallback behavior, Firebase rules, game repository, prompt presets, Mungil/WASM, binary toolchain, or any accepted roadmap stage.


### Exact-head integration acceptance — 2026-12-15

- Verified PR #74 exact head: `b15d36208454cc11510a8504ac56ba78987c82e1`.
- All six required pull-request workflow runs completed successfully on this same head:
  - Validate QEngine Web: `49416844598` (root production build/typecheck, PWA checks, planning adapter, canonical world documents, asset manifest/project identity contracts, Docker production smoke test).
  - QEngine Web E2E: `49416844546` (project-scoped IndexedDB asset-store tests, legacy PWA browser tests, mobile/game/offline browser E2E, headless Godot 4 export validation, three Lighthouse audits and Web Vitals thresholds).
  - QEngine Agent API Container: `49416844725` (production container build and secured API smoke tests).
  - QEngine MCP Bridge: `49416844487` (MCP security/protocol tests, Node/Worker syntax, Cloudflare Worker bundle and artifact upload).
  - Secret Scanning: `49416844578` (repository and commit-history scan).
  - Build and deploy QEngine Web: `49416844452` (Pages production-site build, deployable artifact and project-path validation, artifact upload).
- The Pages deployment job was **skipped** in pull-request context. A successful PR build is not evidence of a production deployment.
- Browser mobile E2E and Lighthouse are CI evidence only; they do not replace physical testing on the target itel A70 or other low-memory Android devices.
- Exact-head automated integration status: **PASS**. PR #74 remains Draft and unmerged; keep it unmerged until remaining product, security, Firebase/BYOK, asset-format, operational and physical-device acceptance gates are independently satisfied.
- This entry records evidence only. It does not mark the full Web Asset Pipeline, Gemini BYOK, Firebase authentication/cloud-save production setup, live Cloudflare deployment, or Mungil 2.0 roadmap as complete.


### Exact-head integration acceptance — 2026-12-15 (follow-up)

- Verified PR #74 exact head: `ead505932c481f30c0ddabb272444e98d1baa172`.
- All six pull-request workflows completed successfully on this exact SHA:
  - Validate QEngine Web: `49418240493` — PASS.
  - QEngine Web E2E: `49418240580` — PASS. Chromium desktop/mobile job completed project-scoped IndexedDB asset-store tests, legacy PWA browser tests, root app mobile/game/offline E2E, headless Godot 4 validation, three Lighthouse audits and enforced Web Vitals thresholds.
  - QEngine Agent API Container: `49418240507` — PASS.
  - QEngine MCP Bridge: `49418240563` — PASS.
  - Secret Scanning: `49418240534` — PASS.
  - Build and deploy QEngine Web: `49418240681` — PASS for the PR build/artifact path; production Pages deployment remains skipped in pull-request context.
- This head includes two focused ZIP-stream regression tests: in-flight AbortSignal cancellation pauses extraction, and extraction pauses immediately when the uncompressed entry byte limit is exceeded. No dependency, archive format, manifest, or runtime API contract changed.
- Automated PR integration acceptance: **6/6 PASS on the exact head**. This does not establish physical itel A70 acceptance, live production deployment, real provider credentials/quotas, Firebase configuration, BYOK, full media decoding, or unsupported video/3D/SVG capabilities.
- PR #74 remains Draft and unmerged. Keep the single integration branch; do not merge until the remaining product and operational acceptance criteria are separately completed.


## 2026-12-15 — Market intelligence and live repository reconciliation

- Added `docs/MARKET_INTELLIGENCE_AND_PRODUCT_STRATEGY.md` as the canonical market/competitor research artifact. It distinguishes verified public evidence from hypotheses and unquantified TAM/SAM/SOM.
- Live repository baseline: main `495c90942a0a934638d7a4b9db6159b13b4531fd`; integration branch `integration/asset-workspace-mainline` at `5500146ba67e44c65f81895002f7b879bff1c262`; compare is 85 commits ahead / 0 behind.
- PR #74 is the sole active Web integration PR: Draft, open, mergeable, 24 changed files. PR #73 and other Mungil PRs remain separate workstreams; do not merge them into the Web PR by assumption.
- Six latest workflow runs on exact integration SHA `5500146ba67e44c65f81895002f7b879bff1c262` completed successfully: Validate `49418873201`, Web E2E `49418873175`, Agent API Container `49418873226`, MCP Bridge `49418873180`, Secret Scanning `49418873213`, and Pages build/artifact `49418873186`. The Pages deployment job was skipped in PR context.
- Current research implications: prioritize prompt-to-playable reliability, project-aware incremental changes, evidence-based QA, safe asset/preview/export workflows, low-resource browser performance, and secure user-bound BYOK/MCP integration.
- Open owner/external blockers remain: Issue #36 asset acceptance; Issue #71 Firebase web configuration and authorized domain; live Firebase user identity and encrypted per-user Gemini BYOK; immutable project revision semantics; live MCP Worker deployment/public endpoint/ChatGPT connection; physical Android acceptance.
- No production branch write, merge, live provider request, live deployment, physical-device test, or feature completion is claimed by this documentation update.
- This commit changes the PR head; all exact-head CI evidence must be rerun for the new SHA before merge. Keep PR #74 Draft until its own acceptance and all release gates are satisfied.


### Market strategy documentation finalization — 2026-12-15

- Final competitor watchlist correction added Phaser as the 30th core landscape product; additional frameworks remain explicitly categorized as adjacent references.
- Market strategy document: `docs/MARKET_INTELLIGENCE_AND_PRODUCT_STRATEGY.md`.
- Current documentation head before this ledger synchronization: `5e13714c06b6ad5589f080687d7f88adb17a5c22`; parent is the prior market-strategy commit `ffe3a9d72efde8a07eaa5e9a03d443c16dcc3d35`.
- No runtime, schema, asset, provider, binary, Firebase, deployment or production configuration changed.
- The ledger synchronization itself will create a new PR head and therefore requires fresh exact-head CI. PR #74 remains Draft; do not merge until the new head has all required checks and independent product/release blockers are resolved.


### Canonical asset metadata consolidation — 2026-12-15

- On the governed `integration/asset-workspace-mainline` branch, removed the duplicate Project Asset Library MIME table from `src/lib/projectAssetImport.ts`; intake now reuses `getAssetMimeType` from `src/types/assets.ts`.
- Removed duplicated shared MIME entries from `src/lib/gameAssets.ts`; it now delegates common formats to the same canonical helper and retains only genuinely distinct game-attachment overrides: atlas JSON/text, audio-only WebM, AAC and MIDI.
- Preserved the separate format allowlists, asset models, quotas and validation boundaries. Generator attachments and the persistent project asset library remain complementary workflows, not interchangeable implementations.
- Source commits: `57a54db5f3e9df363a4fdf68e98098d5e04b740b` and `a671a1044d3d5ad01dc9877f7cfecfd75e60e058`.
- Governance now explicitly requires one canonical owner per contract/constant, evidence-based duplicate removal, compatibility aliases/adapters only, and preservation of ADR-0001 directory topology.
- Exact-head validation for the latest source commit is pending; checks on earlier SHAs do not qualify. No merge or production deployment is claimed.


## Live repository reconciliation — 2026-12-15 17:46 WIB

This entry supersedes earlier live-state snapshots above for current branch/PR/check status. Historical audit entries remain immutable evidence.

- Repository: `bowoheru37-crypto/QEngine`; default branch: `main`.
- Verified `main` SHA: `495c90942a0a934638d7a4b9db6159b13b4531fd`.
- Governed integration branch: `integration/asset-workspace-mainline`, exact HEAD `e578dec1b2055ef1fa853e5cea677c24465bae7e`.
- PR #74 remains OPEN and Draft, head `e578dec1b2055ef1fa853e5cea677c24465bae7e` → `main`. GitHub reports mergeable at inspection, but acceptance is blocked by the exact-head Web E2E failure below. No merge was performed.
- Exact-head check inventory for #74:
  - Root React production build/PWA checks — PASS.
  - Prompt Studio static checks — PASS.
  - Agent API container build/smoke — PASS.
  - MCP bridge install/security/Worker bundle — PASS.
  - Secret scanning — PASS.
  - Production site build/artifact — PASS; Pages deployment job was SKIPPED in pull-request context.
  - Chromium desktop/mobile E2E — FAIL, run `49523014020`, job `152467615555`.
- E2E failure is isolated to Project Asset Studio test `tests/root-app.spec.js:233`: locator `label` containing `Tambah aset` and nested `input[type=file]` was not found before the assertion at line 286. Do not weaken the assertion or change the UI blindly; inspect the current AssetWorkspace rendered label/input semantics and align the test with the intended accessible control. Re-run the complete required matrix on the resulting exact HEAD.
- The same E2E job's three Lighthouse runs passed thresholds: Performance 98/98/99, Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; median LCP 1,975 ms, CLS 0, TBT 0 ms, unused JS 34,736 bytes (75.78% below the recorded baseline). These metrics do not override the failing E2E test.
- PR #75 (Universal Game DNA canonicalization) remains Draft/open, head `91831b8a9a6d033611c0dec1709f0e693146f8c9` → `integration/asset-workspace-mainline`; GitHub currently reports `mergeable=false`. Do not merge it independently. Refresh its base and exact-head checks only after reconciling it against the current integration head.
- PR #38 and #76 remain separate open typed-Mungil workstreams. Their 10 overlapping paths are materially different implementations, not confirmed duplicate files. Preserve both histories; reconcile ancestry and unique behavior before choosing one canonical implementation lineage. No wholesale merge or deletion is authorized.
- Documentation ownership remains: this ledger = live execution state; `QENGINE_WEB_COMPLETION_CHECKLIST.md` = acceptance criteria; `QENGINE_WEB_CONSOLIDATION_ROADMAP.md` = sequencing/scope; `DEVELOPMENT_LOG.md` = chronology; dated repository audit = immutable snapshot; `INDEX.md` = navigation. Do not copy full status tables among these owners.
- This reconciliation changes documentation only. No source, runtime, dependency, schema, provider, deployment, Firebase, or production configuration change is claimed. PR #74 remains unmerged and not ready for merge.


## Duplicate-content and generated-cache inventory — 2026-12-15

Read-only verification against `main` at `495c90942a0a934638d7a4b9db6159b13b4531fd`:

- Recursive Git tree: 7,693 entries, 7,049 blobs; response was not truncated.
- Exact Git blob SHA grouping found 114 groups containing multiple paths. 111 groups are inside vendored `engine/godot/`; only three groups occur outside that vendor tree.
- The three non-vendor groups are the byte-identical `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png` pairs shared by `apps/qengine-prompt-studio/` and `public/`. Retain both paths: the legacy static app and root app are distinct deployment surfaces and their asset paths are independently consumed.
- The 111 vendor groups include repeated Godot build scripts, platform configuration, editor icons, source test fixtures and generated test expectations. Identical bytes do not imply interchangeable path ownership; preserve all vendor paths and upstream provenance.
- `Compressedfile.zip` is 23,118,204 bytes and is explicitly named by `SOURCE_ARCHIVES.md` as the source archive for `engine/godot/`. Keep it; it is not an unexplained duplicate or disposable build output.
- Six tracked files exist beneath `engine/godot/platform/android/java/app/src/instrumented/assets/.godot/`, including generated script-class/UID caches and imported icon data. The adjacent `.gitignore` currently excludes `/android/` and `/.godot/editor`, not the entire `.godot` directory. Treat these as generated-cache cleanup candidates, but do not delete until the Android instrumented test asset import/build path is proven to regenerate every required import and the relevant Android/headless tests pass.
- The broad root ignore rules already cover common root-level outputs such as `node_modules/`, `dist/`, `coverage/`, `artifacts/`, `*.log` and `__pycache__/`. No tracked root-level build/coverage directory was identified by the exact path scan; source directories named `Build` are legitimate Godot source and must not be mistaken for build output.
- No source, cache, archive, asset, dependency, runtime, workflow or branch was modified/deleted by this inventory. No exact-blob match is authorized for deletion solely by hash.
- Next safe cleanup gate: inspect the Android instrumented asset import workflow and run its regeneration/build path; if it proves caches disposable, remove only the generated `.godot` outputs, update the local ignore rule to cover regenerated cache, and verify the Android instrumented tests plus the full required PR matrix on the resulting exact head. Keep the app icon pairs, all vendor files, source archive, licenses and historical Git evidence.
- This inventory is a new point-in-time finding; it does not overwrite the immutable earlier audit or supersede live GitHub state. PR #74's current head and all workflow conclusions must be refreshed after any commit.


## 2026-12-15 — Desktop/mobile visual UI audit gate

- Added `tests/root-ui-audit.spec.js` to exercise all nine primary React navigation tabs, verify active-tab state, inventory visible interactive controls for accessible names, detect horizontal overflow, capture per-view screenshots, exercise keyboard activation and Studio Drawer open/close, and check the production API health endpoint plus same-origin HTTP 5xx responses.
- Updated `playwright.root.config.cjs` with two explicit projects: existing root application regressions remain on Pixel 7 emulation; the visual UI audit runs on both Pixel 7 emulation and Desktop Chrome. Existing test files and browser harnesses remain the canonical owners; no duplicate Playwright configuration or runtime library was introduced.
- Screenshots are written under `artifacts/qengine-ui-audit/<project>/`, which is included in the existing E2E artifact upload path.
- Scope is an initial visual/navigation/accessibility/backend-health gate, not proof that every action in every feature has been functionally exercised. Feature-level interactions and backend contracts still require explicit dedicated tests; physical Android, Firefox/WebKit, assistive-technology and real GPU/audio behavior remain separate acceptance evidence.
- Changes committed to the governed `integration/asset-workspace-mainline` branch. Exact-head Validate, Chromium desktop/mobile E2E, Agent API container, MCP, Pages artifact and Secret Scanning checks are required before acceptance. No merge to `main` or production deployment is claimed.


## 2026-12-15 — E2E failure isolation and harness correction

- Rechecked workflow run `49545658880` on the then-current UI-audit head. Five other workflows passed; E2E failed and therefore the integration gate remains red.
- Lighthouse thresholds passed independently: three-run Performance 99/98/98, Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; median LCP 1,967.6 ms, CLS 0, TBT 0 ms, and unused JavaScript 34,736 bytes (75.78% below the recorded baseline).
- Failure isolation found that the new root React UI audit was also discovered by the legacy PWA Playwright configuration. That configuration serves `apps/qengine-prompt-studio` with Python's static server on port 4173, so its `/api/health` request correctly returned 404. Excluded the root-only audit from the legacy PWA config; it remains owned by `playwright.root.config.cjs`, which starts the Express production server.
- The root React test configuration independently exposed one visible, unnamed input on the Prompt Studio view. Added bounded DOM markup and parent-text diagnostics to the failure payload so the next exact-head run identifies the actual control without weakening the accessible-name assertion.
- The legacy PWA suite reported 38 passed and two failures, both from the misrouted root UI audit. Root React suite also failed on the unnamed input assertion; all remaining test outcomes must be rechecked on the new head.
- This correction changes test harness isolation and diagnostic quality only. It does not claim the unnamed input is fixed, does not change production runtime behavior, and does not authorize merge. The next run must pass both legacy PWA and root React desktop/mobile audits on the exact same head.


## 2026-12-15 — Prompt Studio accessible-name defect fixed

- The root React audit's DOM diagnostics isolated the unnamed control to the Prompt Studio field `Arah Visual & Kontrol`. Its visible label was a sibling `<label>` without `htmlFor`, and the input had no matching `id`.
- Corrected the existing field in `src/components/PromptStudioView.tsx` by assigning the stable input id `qengine-design-controls` and associating the label through `htmlFor`. No duplicate input, component, state variable, or helper was introduced.
- Kept the browser audit strict: it still inventories visible interactive controls and fails on unnamed controls. The legacy PWA config now excludes this root-only audit, while the root config remains its only runner.
- The correction is source-level and awaits full exact-head CI proof. Do not treat the previous red E2E run as passing evidence; verify new legacy PWA, root React desktop/mobile, API health, Lighthouse, and all other required checks after the current branch head.


## 2026-12-15 — Mainline merge and post-merge verification ledger

- PR #74 merged to `main`: `d2bada8b173ae8b8df45299cc64d88a93e615764`.
- PR #73 merged to `main`: `cf6935d95b97f6c2a44036b46f37cfefca0b3c39`.
- PR #77 merged to `main`: `5ae2468832694cbf8cdaf63868eb07d71dd4f3d7`.
- PR #77 exact pre-merge head `febec0608f5976801608a3a4c53f6deae6c2e32e`: Validate `49566919196` PASS; Agent API Container `49566919199` PASS; MCP Bridge `49566918332` PASS; Build/artifact `49566918408` PASS; Secret Scanning `49566919251` PASS; Web E2E `49566919125` PASS. E2E included IndexedDB, legacy PWA, root React desktop/mobile/game/offline, Godot 4 headless, three Lighthouse audits and thresholds.
- Post-merge main SHA `5ae2468832694cbf8cdaf63868eb07d71dd4f3d7` is confirmed identical to the current `main` ref. Push workflows: Secret Scanning `49567532332` PASS; Build/artifact `49567532362` PASS; Validate `49567532296` PASS; Web E2E `49567532607` was still IN_PROGRESS at ledger update time. Recheck the final E2E conclusion before marking post-merge verification fully closed.
- PR #75 and #76 are closed as superseded; their selected Universal Game DNA and typed-function changes were ported into PR #77. Original branches are retained for audit/history.
- PR #38 remains Draft/open and is not merged. Its branch is 159 commits ahead and 177 behind `main`; it contains distinct MGB1/workbench work. Do not wholesale merge; selectively port the remaining required work through a fresh main-based PR with reviewed diffs and exact-head CI.
- No production deployment, live external provider credentials/quota verification, physical Android acceptance, Firebase auth completion, monitoring, backup/restore or rollback acceptance is claimed by these GitHub workflow results.


## 2026-12-15 — Mungil Workbench selective reconciliation checkpoint

- Current main baseline at integration start: aef4490d151dd5e9e52b3e740900df401ea71a11.
- PR #38 remains Draft/open and must not be merged wholesale. The old branch is diverged; selected workbench UI was ported to main-based PR #79. Main already contains the current Mungil v0.3.0 toolchain, typed-function frontend/runtime and canonical asset schema/storage/world-document modules.
- PR #79 branch: integration/mungil-workbench-mainline; code head b814a26f199694d22136c5d2ec15f42d4189d019; compare against main: 6 commits ahead, 0 behind; GitHub mergeability was clean at this checkpoint.
- Changed paths: src/components/MungilWorkbenchView.tsx (new), src/App.tsx (lazy nav), tests/root-app.spec.js (MGB1/MGB2 and artifact browser coverage).
- Exact-head checks on code SHA b814a26f199694d22136c5d2ec15f42d4189d019: Secret Scanning 49575884806 PASS; Build 49575884834 PASS; Validate 49575884667 PASS; QEngine Web E2E 49575884653 PASS. E2E includes IndexedDB, legacy PWA, root desktop/mobile/game/offline, Godot 4 headless, three Lighthouse audits and enforced thresholds. Artifact qengine-lighthouse-report ID 16896284782.
- PR #79 deliberately does not copy the older compiler, typed frontend, asset store or asset validation modules from PR #38. Remaining PR #38 AssetWorkspace/assetPipeline/assetBundle changes require separate behavior and duplication audit against main's project asset import/export, manifest, bundle, storage and world-document systems.
- The branch handoff and typed-language docs from PR #38 were not copied verbatim because their PR pointers and milestone status are stale; canonical typed-function/toolchain contracts remain in docs/MUNGIL_TYPED_FUNCTIONS.md and docs/MUNGIL_LANGUAGE_WASM_TOOLCHAIN.md.
- PR #79 remains Draft pending final documentation-head CI and review. No merge, issue closure, production deployment or physical-device acceptance is claimed here.


## E2E setup optimization — exact failure analysis and correction (2026-12-15)

- Baseline: run `49577088273`, successful, approximately 16m 48s; `playwright install --with-deps chromium` consumed approximately 14m 44s. IndexedDB/legacy PWA/root app suites were approximately 5s/10s/24s.
- PR #81 exact head `3475f474cd1539ad58b4c89f13ccd9ace11a062a`, E2E run `49582092955`: pinned Chromium verification passed; IndexedDB setup passed; root React E2E passed 25/25. Legacy PWA server failed to start because `python3` was missing from the official container. Lighthouse produced all three reports but the summary/threshold step failed because `python` was missing. Godot headless validation was skipped because an earlier step failed.
- The initial `unzip` bootstrap issue had already been corrected on the PR #81 branch; that correction is not sufficient to satisfy the PWA and Lighthouse runtime requirements.
- Fresh main-based remediation branch installs `python3` with `unzip` and changes both workflow Python invocations to `python3`. No browser/test suite, threshold, Lighthouse repetition or Godot validation is removed or weakened. This is a compatibility fix; measured end-to-end speedup remains unproven until the full exact-head run succeeds and duration is recorded.
- Issue #80 remains OPEN. Acceptance requires full exact-head E2E, all browser suites, Godot headless, three Lighthouse audits and thresholds, and a valid runtime comparison against the baseline.


## Current live checkpoint — after PR #79 merge (2026-12-15)

**Main SHA:** `40ed88edeb5dbfe4e67d992856449f8e4df5a150`.

- PR #79 merged to main at `40ed88edeb5dbfe4e67d992856449f8e4df5a150`. Exact PR head `0c9e0bbe4960cbc41debe11f3c84c049babd883e`: Validate 49577088547 PASS; Secret Scanning 49577088333 PASS; Build/artifact 49577088266 PASS (deployment skipped for PR event); MCP Bridge 49577088221 PASS; Web E2E 49577088273 PASS. Post-merge push workflow lookup and combined status had no records yet; post-merge verification remains pending.
- PR #81 was closed as superseded after its E2E failure exposed missing `python3` in the official container. Fresh main-based PR #84 carries the corrected setup; full exact-head checks and measured runtime remain pending.
- PR #82 was closed as superseded by the current-main documentation update. PR #83 was also superseded by this combined current-main PR #84 so that documentation paths and the E2E workflow fix can be validated together.
- Remaining product PRs: #38 (159 ahead / 181 behind; no wholesale merge) and #29 (196 ahead / 184 behind; selective current-main reconciliation required). PR #84 carries the documentation checkpoint and E2E workflow compatibility correction.
- Open issue checkpoint comments exist on #20–#28, #30, #36, #71 and #80. #30 records PR #77/#78/#79 merge status; #80 remains open until full browser/Godot/Lighthouse validation and runtime comparison pass.


## CURRENT EXECUTION AUTHORITY — 2026-12-15 (E2E latency remediation merged and verified)

- Canonical implementation: PR #84 merged to `main` as merge commit `a3b7ecfc9df6076402690bbc5c3f611a6f74a5b9`. Exact PR head: `66ced1c3c782bcc83b8a4241a5091ff19afb504c`.
- Baseline E2E run #79 `49577088273` exact job-log bounds: `15:31:59.6456000Z`–`15:48:50.2154498Z` = 1,010.570 s (~16m 50.57s). Dominant stage `playwright install --with-deps chromium` was ~14m 44s and fetched 36.3 MB of APT packages at ~42.3 kB/s.
- Optimized PR #84 E2E run `49583128165` exact job-log bounds: `15:59:20.2288235Z`–`16:02:32.8620719Z` = 192.633 s (~3m 12.63s). Saved ~817.937 s (~13m 37.94s), a measured 80.94% duration reduction. The comparison includes the full job from runner startup through cleanup, not only browser test runtime.
- Full exact-head PR #84 checks passed: Secret Scanning `49583128000`; MCP Bridge `49583128074`; Validate QEngine Web `49583128219`; QEngine Web E2E `49583128165`. E2E included application build, shared Redis, Chromium verification, IndexedDB (8/8), legacy PWA (38/38), root desktop/mobile/game/offline (26/26), Godot 4 headless, three sequential Lighthouse audits and every threshold.
- Lighthouse results on the optimized exact head: Performance 98/100 in all three runs; Accessibility, Best Practices and SEO 100/100 in all three; LCP 1,969.5489 / 1,815.3958 / 1,967.139 ms (median 1,967.139 ms); CLS 0 in all runs; TBT 0 ms in all runs; unused JavaScript 35,037 bytes in all runs, 75.57% below the 143,445-byte baseline. Artifact `qengine-lighthouse-report`, ID `16900052561`.
- Post-merge verification on `main` merge commit `a3b7ecfc9df6076402690bbc5c3f611a6f74a5b9` also passed: Secret Scanning push `49584019490`; QEngine Web E2E push `49584019552`; Validate QEngine Web push `49584019711`. Post-merge E2E repeated browser suites, Godot headless, three Lighthouse audits and thresholds.
- Tracking issue #80 is complete and closed after exact-head and post-merge verification. No browser suites, assertions, Lighthouse repetitions, thresholds or security gates were removed or weakened. Lighthouse remains sequential by design to preserve measurement quality.
- Open product PRs #38 and #29 remain unmerged for independent architectural/acceptance reasons; they are not part of the E2E optimization. PR #38 is a broad Mungil/asset workstream requiring selective reconciliation; PR #29 remains heavily diverged and non-mergeable. Do not wholesale merge either. Issue #30 and #28 now record the current mainline workbench/P8 disposition.


## Current remaining Mungil branch topology — 2026-12-15

Compared against current main `e9747de1354c1bfa9ada19f6da3fee22683dd091`:
- PR #38 / `dev/mungil-language`: 159 ahead / 187 behind. Historical Draft branch. Typed frontend and browser workbench are already integrated via #77 and #79. Preserve the existing Mungil language compatibility boundary; no wholesale merge.
- PR #29 / `feat/mungil-engine-2-universal-game-intelligence`: 196 ahead / 190 behind. Large divergent Draft program branch with remaining runtime/provider/device acceptance. Selectively port only unique approved changes on current main.
- Issues #30 and #28 and PR comments #38/#29 have been refreshed with these current comparisons. No implementation or acceptance criteria were changed by this topology-only update.


## 2026-12-15 — Asset import concurrency integrity hardening

- Active Web integration branch `integration/asset-workspace-mainline` was reconciled to the current main tree via merge commit `c11d6f61a7b0e0f1a14d791c8400986aa85c8c8f`; the merge retains the prior integration branch as a second parent and supersedes its stale workflow/docs snapshot with the verified main tree.
- PR #38 was audited file-by-file against canonical mainline ownership. Its old AssetWorkspace/assetPipeline and workbench are not copied: current main already owns ProjectAssetLibrary, assetManifest, assetStore, projectAssetImport, projectAssetBundle, worldDocuments, and MungilWorkbenchView/toolchain.
- New gap: UI-level SHA-256 deduplication can race across browser tabs because the storage transaction did not check content hashes. `saveStoredAsset` now checks existing project rows inside the same IndexedDB readwrite transaction and rejects identical content with `ASSET_DUPLICATE_CHECKSUM`.
- The ProjectAssetLibrary catches only that expected duplicate race, counts it as skipped, and continues importing remaining files. Other failures still stop the batch and remain visible.
- The IndexedDB browser regression now uses distinct payloads for the 200-item concurrency/count-limit test and adds a two-tab same-content race test. The race must yield exactly one stored record and one `ASSET_DUPLICATE_CHECKSUM` rejection.
- Changed paths: `src/lib/assetStore.ts`, `src/components/ProjectAssetLibrary.tsx`, `tests/asset-store.spec.js`, `docs/DEVELOPMENT_LOG.md`, `docs/WEB_EXECUTION_LEDGER.md`.
- Exact-head Validate, E2E (IndexedDB + legacy PWA + root desktop/mobile/game/offline + Godot + three Lighthouse audits), MCP, Agent API, Build/artifact and Secret Scanning are required before this slice can be accepted or promoted. No test result is claimed until those runs finish on the final head.
- Issue #36 remains open; this bounded race fix does not imply support for SVG/GIF/video/3D decoders, visual world editing/runtime binding, physical-device/assistive-technology acceptance, or production operations.


### PR #88 validation correction — 2026-12-15

- Initial head `7fb6e2630f1dddfae4ab0dfab7baa6868d5baf7c` E2E run `49589142906` failed in the IndexedDB asset-store suite.
- Review of the modified fixture identified the mismatch: unique payloads are now 6 bytes each, but the 200-record aggregate assertion still expected 800 bytes. Corrected the expected aggregate to 1,200 bytes. No production threshold or assertion was weakened.
- This correction creates a new head and invalidates the initial run for acceptance. Require fresh Validate, Web E2E, Build/artifact, MCP, Agent API and Secret Scanning results on the corrected exact SHA.


## 2026-12-15 — Batch asset checksum race closed in implementation; exact-head validation pending

- Extended the atomic content-deduplication guard beyond single-file `saveStoredAsset` to `saveStoredAssets`, the project-bundle batch path. It now rejects duplicate checksums within the incoming batch and checks incoming hashes against existing project rows inside the same IndexedDB readwrite transaction.
- This closes the same cross-tab race for both individual imports and atomic bundle writes; UI preflight alone is not relied upon for integrity.
- Added browser tests for an intra-batch duplicate (must abort without partial writes) and concurrent two-tab batch writes (exactly one success, one `ASSET_DUPLICATE_CHECKSUM`, one stored record).
- Code/test commits: `dd460d962defd5108a95cdb594a45c734ddd1aef`, `385443df13219ccb18e2764c4592a5c9a6314292`, `05af5a0d312e8824cb4c47375c0dbe5a1f860192`.
- Final current branch head at this ledger update: `05af5a0d312e8824cb4c47375c0dbe5a1f860192`. Its exact-head push/PR validation is pending. Earlier-head results do not validate this code.
- PR #88 remains Draft/open and issue #36 remains open. Do not merge until all required exact-head checks pass; remaining format/preview, device/accessibility and operational criteria remain explicitly unaccepted.


### CI orchestration correction — duplicate E2E triggers

- The exact-head integration branch triggered both `push` and `pull_request` E2E runs; both latest-head runs were cancelled before a full test result. This is redundant execution on the same promotion commit, not a test pass.
- Updated `.github/workflows/e2e-qengine-web.yml` so E2E push runs only on `main`; integration branches are covered by the existing pull_request trigger. Post-merge main push retains full browser/Godot/Lighthouse validation.
- Coverage and thresholds are unchanged. The workflow edit creates a new PR head; verify one complete E2E run on that exact head before promotion.


### Exact-head E2E diagnosis — 2026-12-15

- PR #88 head `9b44f546722167b231fde776cb9f6b678a18dfa3`, E2E run `49589861447`: IndexedDB 8/10; root desktop/mobile/game/offline 26/26; Godot headless PASS; three Lighthouse runs/thresholds PASS. Lighthouse artifact `16903592465`.
- Lighthouse medians: Performance 98, LCP 1,868.8069 ms, CLS 0, TBT 0 ms, unused JS 35,037 bytes (75.57% below baseline); accessibility, best practices and SEO were 100 in all three runs.
- IndexedDB failures were fixture-only: the existing atomic bundle test seeded identical checksums despite the established batch deduplication contract; another batch test used invalid asset IDs with underscores. Updated the bundle fixture to use distinct byte content for duplicate-ID precedence and valid hyphenated IDs for checksum tests.
- Exact-head Validate `49589868140`, MCP `49589861284`, Build/artifact `49589861384`, and Secret Scanning `49589861569` passed. E2E remains failed on this old head; the corrected head must rerun every applicable gate, including the legacy PWA suite that was skipped after IndexedDB failed.


### Second IndexedDB exact-head correction

- PR #88 head `f750575b07fac2798f68fb0749448aeb7a80d066`, E2E run `49590807013`: IndexedDB 9/10; root desktop/mobile/game/offline 26/26, Godot and three Lighthouse gates passed.
- The only failure was a pre-existing batch cross-tab fixture using invalid IDs `asset_batch_race_a` / `asset_batch_race_b`; underscores violate the canonical asset ID grammar. The single-asset cross-tab regression and internal batch checksum regression both passed.
- Changed those two fixture IDs to hyphenated forms. Production validation remains strict. Require a complete rerun on the new head before merge.


## Security merge checkpoint — 2026-12-15

- PR #88 merged `76fd1c1b595eb282a696c432cf5cba4b6f35d2a7`; exact-head Validate, E2E, MCP, Build/artifact and Secret Scanning passed. Post-merge main Validate, Build, Secret Scanning and full E2E passed.
- PR #89 merged `e58b64783e06b18ad5d82dc76ee6292eb0889445`; indexed resource-abuse static audit. Its first Lighthouse rerun had one TBT outlier (313 ms); exact same-head retry passed all E2E and thresholds. No source behavior changed in this documentation PR.
- PR #91 merged `01bfb76f3575dd0766d72d4a12234bdae8930c44`; security header baseline, best-effort temporary token Buffer wiping, corresponding tests, and runtime security baseline documentation. Exact PR-head Validate, MCP Bridge, Agent API Container, Secret Scanning and E2E passed. Post-merge Validate, E2E and Secret Scanning were triggered and must be checked against this merge SHA.
- Runtime security baseline is now linked from `docs/INDEX.md`. Operator-side KMS, TLS ingress, signing/provenance, egress policy and live process/network/GPU telemetry remain unverified; repository inspection is not a clean-host attestation.


### PR #91 post-merge main verification — COMPLETE

- Merge commit: `01bfb76f3575dd0766d72d4a12234bdae8930c44`.
- Post-merge Validate QEngine Web: run `49594548161` — success.
- Post-merge Secret Scanning: run `49594548258` — success.
- Post-merge QEngine Web E2E: run `49594548327` — success; IndexedDB, legacy PWA, root desktop/mobile/game/offline, Godot 4 headless and three Lighthouse/Web Vitals audits passed.
- Repository CI validates implementation; it does not attest production KMS/secret store, TLS ingress, artifact signing/provenance, egress policy or live process/network/GPU telemetry.


## CURRENT EXECUTION AUTHORITY — 2026-12-16 (main SHA 420e27d5)

- Canonical main: `420e27d5abcf55694cbb5f6d6b95999dbb44679c`. The main branch advanced beyond the prior `78039879` documentation checkpoint with Prompt Studio GIF/video brief support, SVG CSS sanitizer hardening, server-side Firebase ID-token verification options and API-key hashing configuration.
- Exact main workflow evidence: Validate `49628080965` PASS; Secret Scanning `49628080968` PASS; Firebase Firestore Rules `49628081033` PASS; Build/Deploy `49628081023` PASS, including live GitHub Pages bundle, CSS, service-worker, manifest, Godot index and proof-media smoke checks. Full Web E2E `49628081005` was still running at audit time; keep E2E acceptance PENDING until run conclusion is checked for this exact SHA.
- Deployment build explicitly reports all four Firebase public web-app variables MISSING: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. GitHub Pages static deployment is successful but Firebase cloud features remain unavailable. Owner action remains required: add values as Actions variables/secrets, enable Google sign-in and authorize `bowoheru37-crypto.github.io`; then verify live sign-in, redirect restoration and private cloud-save behavior.
- PR #93 is still open on old base `78039879`. Its checks were green on its own head, but merge was rejected due to conflicts with current main. Do not force merge or reuse old green checks as evidence for a rebased head. Preserve history and deliver a clean main-based docs reconciliation separately.
- Open product issue inventory remains #20–#28, #30, #36 and #71. PR #93 appears in the open-issues endpoint because GitHub models PRs as issues; it is not a thirteenth product issue. Do not close product issues based on documentation or CI-only evidence.
- #36 remains partial: atomic deduplication/concurrency is implemented; migration, full preview/decode matrix, 3D dependency safety, mobile cancel/recovery, accessibility, physical low-end-device, runtime binding and production operations are not fully accepted.
- #20–#30 remain individually open until their own acceptance criteria are met. Mungil workbench UI is integrated; arbitrary imported WASM execution is intentionally disabled. Compiler/runtime/engine ecosystem roadmap items remain distinct from the delivered workbench slice.
- Release blockers: Firebase owner configuration and live cloud acceptance; physical Android Chrome/itel A70 testing; full exact-SHA E2E; production hosting and operational monitoring, backups, restore and rollback; operator-controlled TLS/KMS/secret-store, signing/provenance, egress and telemetry.
- Branch hygiene: keep `integration/asset-workspace-mainline` as the governed Web integration line. Do not wholesale-merge old divergent feature branches or delete historical branches merely because their work is superseded; selectively port only verified missing capability.
- This checkpoint updates execution authority only. It does not claim full production readiness or close any issue.


## 2026-12-16 follow-up — exact-head and Firebase operator-state reconciliation

- Exact main SHA `420e27d5abcf55694cbb5f6d6b95999dbb44679c`: Validate `49628080965` SUCCESS; Secret Scanning `49628080968` SUCCESS; Firestore Rules `49628081033` SUCCESS; Build/Deploy `49628081023` SUCCESS; Web E2E `49628081005` SUCCESS. Chromium desktop/mobile E2E job completed SUCCESS. The prior pending-E2E statement in this ledger is superseded by this result.
- Operator reports Firebase Actions configuration entries are now populated and confirms `bowoheru37-crypto.github.io` is an authorized Firebase Auth domain. This is a user-reported state only. The successful main deployment run predates that change; no claim is made that the updated values have been consumed or that Google sign-in, redirect restoration, Firestore private save/read or denial paths work live.
- Required next proof: fresh main deployment/build after the configuration change; confirm only presence/absence diagnostics, never secret values; then live auth and cloud-data acceptance. Verify Google provider and backend runtime credentials/health separately.
- PR #94 pre-edit checks on `745a6be08df5e3d4c82009670a12be4c315e9a4a` were all SUCCESS: E2E `49628871174`, Validate `49628871243`, Secret Scanning `49628871206`, MCP Bridge `49628871208`. They must be rerun on the updated PR head.
- This is evidence reconciliation only. It does not close product issues or certify production readiness. Physical itel A70 validation and production operational/security controls remain release gates.


## 2026-12-16 — Firebase deployment proof and post-merge reconciliation

- PR #94 merged into main at `872733f1ffcfaebf0cc87f69a328d55f34c96cd5`. Exact PR head `72cf80d18047cdbdf5af0d14470364e11ad87345`: all five checks SUCCESS (Chromium desktop/mobile E2E, repository/history scan, Prompt Studio static checks, Root React production build/PWA, MCP bridge/security/Worker bundle); no review threads.
- Firebase configuration proof is stronger than operator report alone: manual deployment run `49649508387` (main SHA `420e27d5abcf55694cbb5f6d6b95999dbb44679c`) succeeded. Build logs show all four required Vite Firebase variables as `configured` with values masked. Build/artifact verification and GitHub Pages deployment/live asset smoke test passed. This corrects earlier audit notes that had relied on the older run reporting missing variables.
- Issue #71 comment `7750160501` records owner confirmation of Google provider/authorized domain and live-device sign-in/session restoration plus Firestore private cloud-save read/write. This remains owner-confirmed rather than independently observed by this GitHub integration. Issue #71 is closed.
- PR #94 post-merge main checks at the time of this checkpoint: Secret scanning `49651240598` PASS; Validate `49651240453` in progress (static Prompt Studio checks passed; production build/typecheck/lint/planning/world/asset tests and PORT smoke passed; Docker image smoke still running). Docs-only push did not trigger Web E2E/MCP Bridge; exact PR-head checks for those both passed.
- Issue #30 now accurately marks the Mungil browser workbench and exact-head CI slice complete from PR #79, while retaining OPEN/PARTIAL for language/runtime/engine roadmap scope. Current open product issue count is 11: #20–#28, #30 and #36; #71 closed. No issue closure is inferred from documentation or build success.
- Remaining production/release work is distinct from Firebase configuration: full product acceptance, physical device/regression evidence as needed, and operational monitoring, backup/restore, rollback and final release sign-off.


## CURRENT EXECUTION AUTHORITY — 2026-12-16 (Firebase Auth state restoration)

- Issue #96 tracks the reported production regression: Google Sign-In succeeds but QEngine can continue to display the Guest/login-required state.
- Source audit found that `src/App.tsx` only booted Firebase Auth after selected UI interactions or when the redirect-pending session flag was present. This did not guarantee restoration of an existing Firebase local-persistence session on a normal app load.
- Branch `fix/firebase-auth-state-restoration` now starts the dynamically imported Auth module after first render/idle (or immediately for redirect/account/cloud entry), uses `onAuthStateChanged` to restore the current user, and waits for redirect-result recovery before marking initial auth state ready.
- The generation gate defers until `authReady`; pending prompts resume for an authenticated UID or open the login modal for a confirmed Guest. The existing browser test was updated to cover post-render Auth initialization and deduplication when account UI is opened.
- This is an implementation checkpoint only. Exact-head Validate, build, browser E2E, Pages deployment, secret scanning, and physical Android Chrome redirect/session testing are not yet recorded as passing. Issue #96 remains OPEN until evidence and live acceptance are complete.


## CI follow-up — 2026-12-16

- Exact-head Validate passed. Secret scanning, MCP Bridge and production build completed successfully; Pages deployment was skipped because this is a pull-request run.
- E2E workflow exposed a syntax error in the new regression test's over-escaped regular expression. Fixed by using URL substring checks.
- Lighthouse runs reported strong user-facing metrics (median Performance 98, Accessibility/Best Practices/SEO 100, median LCP 1,971 ms, CLS 0, TBT 0) but failed the existing unused-JavaScript reduction threshold: 435,022 bytes versus the 71,722-byte allowed maximum. Inspection traced the regression to importing the general Firebase module (which includes Firestore and a startup reachability probe) for Auth restoration.
- Follow-up architecture split introduced `src/firebaseAuth.ts` and moved startup/sign-in/logout paths to the Auth-only module. Firestore is now loaded only by cloud/database features. Awaiting fresh exact-head CI to validate the optimization.
- PR #97 remains open; no merge or production deployment until all required checks pass.


## CI follow-up — deferred Firebase Auth accounting (2026-12-16)

- The first post-split Lighthouse artifact recorded Performance 97–98 (median 98), Accessibility 100, Best Practices 100, SEO 100, LCP 2,149–2,295 ms, CLS 0.0077 and TBT 0 ms across three runs.
- The only failed assertion was route unused-JavaScript accounting: Lighthouse attributed 144,383 bytes of the shared `index.esm` chunk to unused code on the Guest home route. Its source map identifies only Firebase Auth SDK dependencies (`@firebase/auth`, `@firebase/util`, `@firebase/app`, `@firebase/component`, and `idb`). It was loaded after the root entry alongside the dedicated `firebaseAuth` chunk, not as part of the initial entry bundle.
- Updated the E2E budget to classify the Firebase Auth entry and its verified Firebase-only dependency chunk as deferred Auth code, while keeping a combined 180,000-byte transfer ceiling and an explicit assertion that both load after the root entry. The remaining route unused-JS measurement is 32,703 bytes (below the 71,722-byte ceiling); combined deferred Auth transfer is 168,030 bytes (below 180,000 bytes).
- The revised assertions were replayed against all three archived Lighthouse JSON reports and passed. Exact-head GitHub Actions validation for the final PR head is still required; this local artifact replay is not a substitute for CI.
- PR #97 remains open. Physical Android Chrome Google redirect/session acceptance and owner sign-off remain outstanding.

## 2026-12-26 — Mungil GenQ source adaptation

- Input archive: `mungil-genq-merged.zip` (357 entries; about 6.8 MB uncompressed).
- Audited high-value source areas: creative variation, Loomis drawing, local generators, local AI memory, humanoid generator/anatomy, prompt templates, knowledge base, image forge, procedural media and generator QA.
- Non-destructive integration branch: `integration/mungil-genq-creative-intelligence`, based on main SHA `b16de5869e199380f698564b299ea9e61fcecdb8`.
- Implemented first slice:
  - `server/creativeVariation.ts` adapts prompt-aware creative variation into QEngine's existing server generation architecture. Each new generation receives a fresh seed/index; replay with the same values is deterministic. Explicit visual style/camera/color/exclusion constraints remain locked.
  - Character-related prompts receive a structured art-construction brief: Loomis masses/axis, Asaro planes, Reilly rhythm, Bridgman/Hampton structural checks, eight distinct yaw directions, and a separate camera-perspective study matrix. Orthographic turnaround views are kept distinct from perspective camera studies.
  - `server.ts` adds the variation direction to the existing generation prompt; it does not add a second provider, model client, asset store or generation endpoint.
  - `server/creativeVariation.test.ts` adds six focused regression cases and `package.json` includes them in `test:planning-adapter`.
- Tests and exact-head CI: pending. This entry records implementation only, not passing validation.
- Deferred source modules: localGenerators/localAiMemory/Loomis SVG renderer/humanoid mesh rigging/imageForge/procedural audio/video. They require dependency/API/license and canonical-owner mapping before adoption; no bulk copy was performed.
- Main remains unchanged. No history was deleted or rewritten. No deployment or production-readiness claim.

- Follow-up refinement: expanded explicit color preservation to collect multiple positive color tokens (including Indonesian variants) and added bounded exclusions for watermark/border; added regression coverage. Exact-head CI rerun required.

- CI regression found a literal interpolation escape in the new multi-color directive (four focused tests failed); corrected the interpolation and retained the expanded assertions. Final exact-head CI is rerunning; earlier success on the pre-refinement SHA does not apply to the current head.

- Character drawing-plan refinement: the creative variation planner now emits structured eight-direction orthographic yaw metadata (0/45/90/135/180/225/270/315 degrees), a separate orthographic/perspective camera-study matrix, seed-bounded Loomis head-unit/gesture proportions, and explicit technique/silhouette/material QA guidance. Focused tests cover the matrix and non-character exclusion. This is a construction brief and structured plan, not a raster/mesh renderer or photorealism guarantee.
- Exact-head E2E previously failed only the three-run Lighthouse LCP maximum: 2,226ms and 2,219ms passed, one 3,319ms sample exceeded the 2,500ms per-run cap; median Performance was 98, CLS 0.0077, TBT 6–16ms, unused JS 42,537 bytes. Failed E2E job was rerun; do not accept until rerun concludes.

- Exact-head CI after the structured drawing/camera change: Validate, MCP Bridge, Agent API Container, production web build, and secret scan passed. Browser E2E passed its browser/game/offline/Godot stages but Lighthouse aborted during the first trace with `NO_NAVSTART` (Chrome/Lighthouse trace startup error), before threshold enforcement. The failed E2E job was rerun; accept only a completed exact-head rerun.


## 2026-12-26 — Exact-head CI and local-memory source audit

- Exact-head commit `8c1c3234e55b77462f52bbf3efd4c03131ef840b` completed all six PR workflows successfully: Validate QEngine Web, QEngine MCP Bridge, QEngine Agent API Container, QEngine Web E2E, Build and deploy QEngine Web, and Secret Scanning. This validates the current integration slice only; it is not a production-readiness or physical-device sign-off.
- Re-audited the uploaded `src/studio/engines/localAiMemory.ts` and `src/engine/knowledgeBase.ts` before porting. The memory module is coupled to archive-only `../types/studio`, `gameRules`, and `wavEncoder` contracts, so it is not a drop-in QEngine module. Its storage key is archive-specific (`karsa_local_ai_memory_v1`); do not introduce it unchanged.
- Source-level learning risks identified: generation recording increases palette/scene/preset/layout/technique weights even without user approval; feedback is limited to selected payload types and is not bound to a generation fingerprint; prompt-variant counters and fingerprints are bounded but are not yet a complete retrieval/ranking loop. These behaviors must be corrected before adoption to avoid treating mere generation as positive feedback.
- The archive `AgentKnowledgeBase` is bounded and provenance-aware in memory, but its class does not itself persist across reloads. Its `importSnapshot` validates data before replacing state, a useful pattern to adapt; the bundled static archive knowledge needs provenance/licence review before seeding QEngine.
- QEngine already has distinct owners for Prompt Studio draft state, local game cache, Firebase game/project persistence, concept analysis, generation planning, asset validation and game DNA. The next memory slice must remain a bounded, offline-first, per-user preference/knowledge layer and must not become a second project database or provider registry. It should learn only from explicit ratings/edits/acceptance, keep prompt secrets out of stored records, and expose memory context through the existing prompt-planning path.
- No source files or dependencies were added in this audit. Main remains unchanged; PR #102 remains Draft and unmerged.


## 2026-12-26 — Mungil GenQ local AI, procedural generator and camera-study integration (verified)

- Exact tested code head: `a056e34af5094067bd7d055ebd935a649b089f10` on `integration/mungil-genq-creative-intelligence`; PR #102 remains Draft and unmerged. `main` is unchanged.
- Integrated a bounded browser-local learning memory in `src/lib/aiLearningMemory.ts`, wired to Prompt Studio and the canonical generation request. It is per-user scoped, capped at 40 notes / 280 characters each / 24 KB serialized storage, deduplicates entries, handles unavailable/quota-failed localStorage, and ranks up to 1,600 characters of prompt-relevant user-taught knowledge. It stores neither raw prompts, generated code nor provider credentials. Exposure to a generated result does not count as positive learning.
- Added a lazy-loaded local procedural HTML5 generator for arena, runner/platformer, puzzle and tower-defense prototypes. It produces seeded variations and responsive Canvas 2D games with touch/keyboard interaction, HUD, restart/pause and procedural Web Audio SFX. This is a bounded local prototype generator, not a frontier LLM or diffusion model.
- Offline asset output includes a seeded SVG scene, synthesized 2-second PCM WAV, character 8-direction orthographic SVG atlas, separate seven-panel camera-study atlas (front/side/rear orthographic, eye-level/high/low perspective and isometric orthographic), and static low-poly GLB humanoid proxy. Asset frames, metadata, SVG sanitization and GLB/WAV payload structure have focused tests. The GLB has no skeleton, skinning or animation; figure atlas/camera sheet are vector construction proxies, not photorealistic assets.
- Adapted drawing construction guidance (Vilppu, Loomis, Reilly, Bridgman, Asaro, Hampton, Bargue and Notan), head-unit/gesture/mass/joint/silhouette/material checks. Fixed 8-direction yaw: 0/45/90/135/180/225/270/315 degrees at shared orthographic elevation; camera studies are a separate atlas so perspective does not alter the turnaround set.
- User-provided assets are merged before optional generated assets and retain priority under QEngine's existing eight-asset cap. No new dependency package was added; four new source/test files were added where no canonical implementation existed. Existing game/asset/project/provider owners remain in use.
- Provider cost controls: paid OpenAI/Gemini calls are off by default. OpenAI/paid Gemini require `AI_ALLOW_PAID_PROVIDER=true`. The existing shared Gemini key requires both `GEMINI_API_FREE_TIER_CONFIRMED=true` and `AI_ALLOW_SHARED_GEMINI_FREE_TIER=true`; these are explicit operator gates, not remote billing verification. Per-user Gemini BYOK and Cloudflare Workers AI integration are not implemented. When no provider is permitted, eligible no-backend/offline paths use local generation; hosted model inference is not promised to be unlimited or fully free.
- Exact-head CI on `a056e34af5094067bd7d055ebd935a649b089f10`: all six workflows passed — Validate QEngine Web, QEngine Web E2E, Build and deploy QEngine Web (artifact build; PR deploy step skipped), QEngine Agent API Container, QEngine MCP Bridge and Secret Scanning. E2E included root mobile/game/offline tests, headless Godot export validation, three Lighthouse audits and Web Vitals threshold enforcement. Prompt Studio static checks, production build/typecheck, planner/memory/offline generator tests, world documents, asset manifest/project identity tests, PORT smoke test and Docker smoke test passed.
- This evidence confirms the tested integration slice only. It does not establish photorealism, rigged/animated character readiness, support for every game genre, production deployment, physical itel A70 acceptance, all-runtime bug freedom, or completion of all roadmap stages. PR stays Draft; review and explicit owner approval are still required before promotion.


## 2026-12-26 — Uploaded Grok workspace audit and prompt interpretation fix

- Source: user-uploaded `grok-workspace.zip` (312 archive entries).
- Relevant code reviewed: `src/lib/genq/engine.ts` (2,077 lines; seeded generator, Canvas renderer, IK/skeleton, Loomis/Asaro guides, eight-direction sheets, camera studies, procedural WAV); `src/components/studio/Studio.tsx`; 18 Grok skill definitions and their references/scripts.
- Reuse map:
  - Existing canonical prompt variation: `server/creativeVariation.ts`.
  - Existing canonical local knowledge: `src/lib/aiLearningMemory.ts`.
  - Existing canonical offline game/asset generation: `src/lib/offlineGameGenerator.ts`.
  - Existing QEngine asset contract: `src/types/game.ts` and `src/lib/gameAssets.ts`.
- No bulk import: archive planner/memory/8-direction/camera/audio responsibilities overlap existing QEngine modules. Grok tool skills, Vercel deployment output, platform scaffold, and package lock are excluded from QEngine runtime.
- Gap candidates retained for focused follow-up: true camera projection (the existing QEngine camera sheet is a vector study with simplified camera metrics), more complete skeletal/IK posing, face construction/rendering, and animation-shot sequencing. The archive's Canvas “photoreal” label is not evidence of photorealistic image synthesis.
- Change on integration branch: explicit camera detection now respects negative language by reusing `positiveMatch`; added three regression cases covering “not isometric”, “not portrait”, and “without macro”.
- Commits: `0296de2b6ab07a04439005364a1c7998bcc5c100`; `01e5a70b74ecd8eee84b728e7979b65c5e06faae`.
- Previous exact-head CI: Validate, MCP Bridge, Secret Scanning, Agent API Container, and Build/Deploy passed; Web E2E failed only at Lighthouse trace collection (`NO_NAVSTART`). Retry was initiated. New parser/test commits require fresh exact-head CI.
- Production branch unchanged. PR #102 remains Draft. No merge or deployment promotion performed.


## 2026-12-26 — Offline audio and mature OSS reference review

- Reviewed 10 mature reference repositories: FastNoiseLite (MIT), WaveFunctionCollapse (MIT text verified), Three.js (MIT), Phaser (MIT), PixiJS (MIT), Godot (MIT), ComfyUI (GPL-3.0), stable-diffusion.cpp (MIT), llama.cpp (MIT), and miniaudio (Public Domain/MIT dual). Current star counts and license decisions are recorded in `docs/DEVELOPMENT_LOG.md`.
- No new runtime package, engine, model or provider was added. Keep Phaser/PixiJS/Three.js as alternatives, not a bundle of competing runtimes. ComfyUI remains a separate optional tool due GPL-3.0 and heavyweight Python/PyTorch runtime. Model-weight and asset licenses must be checked independently from repository code licenses.
- Adapted the uploaded GenQ engine's seeded music synthesis approach into existing `buildOfflineAudioAsset`; output remains a 2-second 16 kHz mono PCM WAV using the existing BundledGameAsset contract. Added deterministic replay/variation and WAV-integrity tests.
- Source review caveat: GenQ's `paintSheet` currently couples run-cycle phase to direction-cell index; keep animation frame and yaw as separate dimensions before adapting that path.
- Commits: `6b4ff77a30c32567d700aa747e9545022b3344d9`, `814f101608a0ca57ef018e1896fdbe9eba745b81`.
- Exact-head CI on the code commit was still running at documentation time. Do not mark this checkpoint passed until Validate, Web E2E, MCP Bridge, Agent API Container, Secret Scanning and Build/Deploy finish on the final head.


## 2026-12-26 — Local diffusion adapter execution checkpoint

- **Branch:** `integration/mungil-genq-creative-intelligence`; **PR:** #102 Draft; no merge or deployment.
- **Issue:** #107 tracks zero-provider-cost local diffusion acceptance.
- **Files changed:** `src/lib/localDiffusion.ts`, `src/lib/localDiffusion.test.ts`, `src/components/AssetStudioView.tsx`, `package.json`, and local AI development/contract docs. No model weights or external runtime binaries added.
- **Security boundary:** endpoint allowlist rejects public hosts and URL credentials; no API key header; no public inference fallback.
- **Asset boundary:** one 512×512 WebP per action, imported through canonical asset parser, existing 350 KB cap retained.
- **Pending evidence:** exact-head CI, browser CORS/local-network acceptance, local model load and inference smoke test, asset preview/persistence, and physical low-end Android fallback check.


## 2026-12-26 — Local diffusion adapter hardening and role/camera conditioning

- **Branch:** `integration/mungil-genq-creative-intelligence`; **PR:** #102 Draft/unmerged; **issue:** #107 remains open.
- Reused the existing `src/lib/localDiffusion.ts` adapter and Asset Studio surface. No second diffusion adapter, runtime dependency, model-weight file, or duplicate asset pipeline was added.
- Capability handshake now rejects an HTTP-200 server response unless a non-empty model is loaded, `img_gen` is supported, and the mode advertises WebP output. This prevents the UI from reporting a model-less runtime as ready.
- Removed the universal hard-coded four-step override. Unless a user explicitly supplies steps, stable-diffusion.cpp applies the loaded model's own sampling defaults; this avoids forcing FLUX Schnell settings onto other model families.
- Added role-aware prompt conditioning for scene, character, prop, HUD and parallax assets. The selected role now changes the actual inference prompt rather than only changing the asset summary.
- Added 13 prompt-guided camera views: eight yaw directions (0°, 45°, 90°, 135°, 180°, 225°, 270°, 315°), eye-level/high-angle/low-angle perspective, top-down orthographic and isometric orthographic. The chosen view is recorded in the generated asset filename/summary.
- Camera values are model instructions, not a geometric guarantee. Separate diffusion generations do not guarantee identical character identity; a production turnaround still needs compatible reference-image/control conditioning and visual QA.
- Corrected the browser E2E status selector to target the exact `Terhubung` badge rather than matching an ambiguous text occurrence.
- Unit tests added for model readiness, supported mode, WebP capability, model-default sampling, role-conditioned prompts and all eight yaw/camera prompt variants.
- The current 512×512 WebP / 350 KB ceiling remains unchanged; generated output still enters through the canonical Asset Studio asset parser.
- **Pending:** exact-head CI; live local server/model inference; browser CORS/private-network validation; generated asset preview and persistence; low-memory Android fallback. No merge or production deployment.


## 2026-12-26 — Expanded local diffusion asset roles

- Added `sprite`, `spritesheet`, `tile`, `atlas`, and `vfx` prompt-conditioning roles to the existing local diffusion registry and Asset Studio selector; no new renderer or asset store.
- Added unit tests verifying role-specific constraints are materially different and retain the user's brief.
- Existing response contract remains one validated 512×512 WebP, max 350 KB, through the canonical parser. These are prompt instructions; exact grid, animation continuity, tile edge equality and production visual quality are not yet mechanically guaranteed.
- Native shader source, vertex/mesh geometry, rigging, audio and video remain separate capabilities and are not represented as completed by this image adapter.
- Validation: pending exact-head CI after the E2E filename/metadata correction and role expansion.


## 2026-12-26 — Capability-gated two-pass diffusion refinement

- Added native `hires` second-pass controls through the existing stable-diffusion.cpp prompt extension. Base sampling steps and refinement steps are separate; UI profiles are Balanced (6) and Detail (8).
- Refinement is offered only when capabilities advertise `features_by_mode.img_gen.hires=true` and a `Latent` upscaler. Otherwise base-only generation remains available and requesting refinement fails with an actionable message.
- Added unit and mocked browser E2E assertions for capability detection and native refinement payload. Output remains same-size 512×512 WebP under the existing 350 KB cap; no super-resolution claim.
- Exact-head CI and live model validation pending.


## 2026-12-26 — Open-source reference audit

- Added `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`: ten relevant repositories audited for technical fit, license boundary, activity and selective adoption across local diffusion, ControlNet, noise/WFC, terrain, atlas packing and procedural audio.
- No bulk-copy or dependency adoption from this research pass. Reuse only missing algorithms after checking canonical QEngine owners and tests.

### 2026-12-26 — Eight-direction local diffusion turnaround

- Scope: extend the existing local diffusion image path with a sequential eight-view character turnaround; retain the canonical asset parser, local-only runtime policy and eight-asset budget.
- Files added: `src/lib/localDiffusionTurnaround.ts`, `src/lib/localDiffusionTurnaround.test.ts`.
- Files updated: `src/components/AssetStudioView.tsx`, `package.json`, `docs/LOCAL_AI_GENERATION_CONTRACT.md`.
- Implementation: canonical 0°/45°/90°/135°/180°/225°/270°/315° orthographic yaw sequence; deterministic per-view seeds derived from one set seed; one request in flight; progress callback; abort between views; all completed frames imported using `parseBundledGameAssetBytes`; action is character-only and requires eight free slots so user attachments are not displaced.
- Quality boundary: this is text-conditioned, not reference-locked identity preservation. It does not guarantee matching face/costume/proportions across independently generated views. Reference conditioning and visual QA remain required before production use.
- Validation: new focused tests cover eight-view order, unique deterministic per-view seeds, same-seed replay, changed-seed variation, progress and abort. Exact-head CI has not yet run for this update; no test pass is claimed here.
- Branch: `integration/mungil-genq-creative-intelligence`; PR #102 remains Draft and unmerged. Preserve history and do not promote until exact-head checks and live local-runtime/visual/mobile gates pass.

### 2026-12-26 — Domain-native procedural refinement adapters

- Extended the shared bounded refinement contract with an SVG-specific pass pipeline (structure, active-content rejection, finite-value checks and normalized output) and an indexed-triangle mesh pipeline (coordinate bounds, duplicate-vertex welding, invalid-index checks and degenerate-face removal).
- Connected the SVG adapter to the canonical offline scene background and character/camera spritesheet generation before data-URL serialization.
- Connected the mesh adapter to the existing static low-poly GLB proxy before buffer packing; geometry remains a clearly labelled static proxy, not a rigged character.
- Added regression tests for SVG structure/security and mesh welding/degenerate-face removal, including invalid coordinate rejection.
- The existing native local diffusion second pass remains the image refinement owner; the existing edge-aware signal pipeline remains the audio refinement owner.
- Remaining unsupported/native-adapter gaps are explicitly listed in docs/LOCAL_AI_GENERATION_CONTRACT.md: shader compilation/reflection, advanced vertex/mesh refinement, VFX graph simulation, parallax decomposition, exact tile edge matching, PBR texture channel validation, video frame refinement and source-code AST refinement.
- Changes are committed on integration/mungil-genq-creative-intelligence; exact-head CI is required before treating these changes as validated. PR #102 remains Draft/unmerged; no mainline history is changed.

### 2026-12-26 — Frontier critic and shader/parallax generation stages

- Added a bounded, opt-in frontier model critic/repair pass to the existing authoritative `runGameGenerationPipeline`. It reuses the same allowed provider mode, response schema, request cancellation and retry policy; default is disabled through `QENGINE_AI_REFINE_PASSES=0`, with a maximum of one extra pass when explicitly set to `1`.
- The review stage receives the original prompt, creative variation direction, quality target and complete first candidate. It must preserve prompt constraints and avoid new dependencies/network/service claims. Candidate replacement requires canonical schema validation and HTML preflight; failures preserve the first valid result.
- Added helper tests for strict pass bounds, prompt preservation and oversized candidate rejection; registered the suite in `test:planning-adapter`.
- Added Godot shader preflight/refinement and wired it into the server's generated project output. This checks shader type, dimension match, duplicate type declarations, finite values, balanced delimiters, comments and strings; Godot compilation remains authoritative.
- Added deterministic parallax layer metadata refinement and applied four grouped layers to the offline scene SVG; tests verify ordering and replay.
- Environment, provider integration, local AI contract, ledger and development log documentation updated. Exact-head CI is required before validation claims.

### 2026-12-26 — Local asynchronous video diffusion adapter

- Added `src/lib/localVideoDiffusion.ts` reusing QEngine's local endpoint normalizer. It requires a loaded model, explicit `vid_gen` support and WebM output advertised by the mode-aware capabilities response.
- Added native `POST /sdcpp/v1/vid_gen` submission, safe server-issued job ID validation, bounded polling of `/sdcpp/v1/jobs/{id}`, abort-triggered `/cancel`, terminal failure handling and timeout cancellation.
- Added bounded video settings (256×256 default, 5–81 requested frames, 1–30 FPS input hint, 1–30 sampling steps) and validates actual returned frame count/FPS rather than assuming the requested timing was honored.
- Validates WebM signature, video codec track, metadata and the existing 350 KB mobile asset cap. Asset Studio imports only through the canonical asset parser and has a user-visible cancel/progress action.
- Added unit tests for local-host/model/mode negotiation, successful job lifecycle, request fields, cancellation, malformed job state, invalid options and oversized video output. Registered the new suite in `test:planning-adapter`.
- No hosted video provider, external runtime package, model weights or remote fallback was added. Live model inference/CORS and physical-device acceptance remain open.

- Added capability-gated native `high_noise_sample_params.sample_steps` to the video job when the loaded model advertises `features_by_mode.vid_gen.high_noise`; unsupported models omit that stage and use their runtime defaults. Result metadata records whether the additional stage was applied.

### 2026-12-26 — Reference-conditioned eight-direction local diffusion

- Added `supportsLocalDiffusionReferenceImages` and optional validated WebP `referenceImage` input to the existing local image adapter. It emits `ref_images` only when the caller has verified model capability.
- Updated the sequential eight-view turnaround to negotiate capabilities once, generate the first view, then use its WebP bytes as the reference anchor for the remaining seven yaw directions when `features_by_mode.img_gen.ref_images` is available.
- Added explicit `referenceConditioningApplied` result metadata. Asset Studio summaries and notifications distinguish reference-conditioned best effort from text-only fallback.
- Added tests for capability checks, reference payload serialization, reuse across later views, deterministic view seed order, fallback without support and cancellation.
- This is reference-conditioned image consistency assistance, not an identity or anatomy guarantee and not a rigged/animated 3D character. Live inference and visual turnaround inspection remain open.

### 2026-12-26 — Lighthouse cold-start LCP investigation and auth deferral

- Reviewed all three Lighthouse JSON reports from PR #102 head `b93af1c199059f83666e68fac164ad1a5c341808`. Performance scores were 97/97/92; LCP was 2,225/2,218/3,224 ms; CLS 0.0077 in all runs; TBT 0/0/11 ms. The E2E Lighthouse gate failed because it enforces the 2,500 ms LCP ceiling on every run, not just the median. Median LCP was 2,225 ms.
- The report shows Firebase Auth SDK chunks (~169 KB combined raw resource size) were requested at the first early idle callback, shortly after the root entry bundle, on the cold initial route. Auth is not needed for the public generator shell or offline generation.
- Changed the background auth bootstrap: fresh visitors now wait 4 seconds before scheduling the idle callback. Existing persisted sessions, redirects, auth modal, generation/auth-gated actions, menu, Arcade, Engine and workspace continue to trigger Auth immediately.
- Kept all Lighthouse thresholds unchanged. Do not weaken the maximum-LCP gate or infer success from the median.
- New exact-head CI is required to verify whether the delayed optional SDK work stabilizes cold-start LCP. Physical low-end Android testing remains separate.

### 2026-12-26 — Firebase Auth moved to strict on-demand loading

- The four-second delay still left a background timer on the guest Generator route. Replaced that compromise with **no automatic Auth bootstrap** for a fresh visitor.
- Firebase Auth now loads only when there is a persisted session, pending Google redirect, open auth modal, pending generation, open Studio menu, or Arcade/Engine tab. Those are explicit session/auth-gated workflows; guest generator and offline procedural use remain free of Firebase Auth SDK transfer.
- Updated the root browser E2E to assert no `firebaseAuth` entry chunk is requested on the initial guest route, and that the entry and its SDK dependency are requested once when the user opens the Studio menu. Updated Lighthouse enforcement to reject any Auth SDK traffic on the guest route while preserving all existing LCP/CLS/TBT and unused-JavaScript thresholds.
- Exact-head CI must verify the no-auth initial route, explicit workflow loading, all six workflows and three Lighthouse runs. This is not considered accepted until those checks pass.

### 2026-12-26 — Exact-head acceptance: on-demand Auth and all six CI workflows green

- Final integration head: `a454e69e4468f379f6df198dadd60317708d03ea` on `integration/mungil-genq-creative-intelligence`.
- All six exact-head workflows passed: Secret scanning, QEngine MCP Bridge, QEngine Agent API Container, Validate QEngine Web, Build and deploy QEngine Web (build verification; PR deployment skipped as expected), and QEngine Web E2E.
- Browser E2E passed the guest-first contract: no Firebase Auth requests on initial home, no Auth while using local game workspace, then exactly one Auth entry chunk and SDK dependency after opening Studio menu.
- All three Lighthouse audits passed with Performance 97/97/98; Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100; LCP 2,385/2,415/2,247 ms; CLS 0.00773/0.00773/0.00773; TBT 5/10/5 ms. No Firebase Auth chunk or SDK dependency request appeared on the guest route.
- Existing Lighthouse limits were unchanged: per-run LCP ≤2,500 ms, CLS ≤0.05, TBT ≤150 ms; median Performance ≥90 and each run ≥85; Accessibility/Best Practices/SEO ≥95; route unused JavaScript reduction ≥50%.
- Exact-head browser CI is accepted for this integration checkpoint. Live local image/video model inference, CORS against a real host, visual output/identity/seam quality review, rigged 3D animation, and physical low-entry Android acceptance remain open. PR #102 is still Draft/unmerged; mainline and Git history have not been changed.


## 2026-12-26 — PR #113 combined-tree reconciliation checkpoint

- Candidate branch: `integration/reconciled-genq-assets-mainline`; commit `98cab6b5d6bbf03a0951abae714057e5686cd33e`; Draft PR #113 targets current `main`.
- Three-parent ancestry preserves mainline, PR #102 GenQ/Local AI, and PR #99 Asset Workspace/compatibility-audit histories. Original branches remain untouched.
- Five overlapping paths were reconciled: the GenQ package/test matrix was retained and the offline-video test added; root browser tests retain GenQ local diffusion/guest Auth coverage plus SVG intake assertions; canonical logs and index now include the Asset Workspace audit evidence.
- SVG remains an extension of the existing Project Asset Library parser and ZIP validators. Sanitized bytes are the persisted representation; size/hash metadata is derived from those normalized bytes.
- CI on the exact combined head is queued/running. No test pass is claimed until the workflows complete. Live local inference, visual quality review, private-network CORS, and physical low-end Android acceptance remain open.


## 2026-12-26 — Prompt intelligence and Library source assimilation

- **Branch:** `integration/reconciled-genq-assets-mainline`
- **Scope:** canonical creative variation, offline prompt-to-palette conditioning, ChatGPT Library source archive audit.
- **Implemented:** semantic signal extraction in `server/creativeVariation.ts`; explicit positive color mapping in `src/lib/offlineGameGenerator.ts`; focused regression tests in their existing test files.
- **Source archives inspected:** `grok-workspace.zip`, `mungil-genq-merged.zip`, `QEngine-Repository.zip`, `QEngine-Prompt-Studio.zip`.
- **Reuse decisions:** adapted semantic prompt and asset-QA concepts; retained existing user-scoped `aiLearningMemory.ts`; rejected parallel prompt director/memory/generator modules and wholesale Grok/Vercel/Godot app imports. Deferred direct Mungil code vendoring pending license/provenance review and Three.js/runtime architecture.
- **File hygiene:** no new source files, no npm dependencies, no file deletions or renames. Existing canonical owners retained.
- **Verification:** regression tests added. Exact-head GitHub Actions checks are required before acceptance; live diffusion/video inference, visual asset inspection, rigged 3D and physical low-end Android tests remain separate acceptance gates.

## 2026-12-26 — Local diffusion character construction conditioning

- **Branch:** `integration/reconciled-genq-assets-mainline`
- **Code:** strengthened `src/lib/localDiffusion.ts` character prompt conditioning with Vilppu, Loomis, Bridgman, Reilly, Asaro and Hampton construction guidance; positive-only photorealism material/lighting guidance; preserved explicit stylized proportions and exclusions.
- **Tests:** appended focused regression coverage to `src/lib/localDiffusion.test.ts` for construction methods, chibi/stylized handling, and positive/negative photorealism detection.
- **Commits:** `3f351d994f23b0ce7763fed0ac7e80cb7f9bba4d`, `c3a25ef7a604f9cce3fd016f33e0d1cd5844ed7c`, `a86a9312b6b0b7b1942586556ebcf18dbc82e3c1`.
- **File hygiene:** no new file, dependency, model weight or provider; no deletion/rename.
- **CI:** queued on the code/test head at the time of inspection; final-head validation remains mandatory after documentation commits.
- **Open gates:** live local inference and CORS, visual photoreal/anatomy review, eight-view reference consistency, and physical low-entry Android acceptance.

## 2026-12-26 — Structured constructive-drawing metrics

- **Branch:** `integration/reconciled-genq-assets-mainline`
- **Code:** `server/creativeVariation.ts` now emits deterministic jaw-wedge, ribcage/pelvis counter-tilt, Notan, Golden-Ratio focal and recommended-method metrics as part of the character conditioning direction.
- **Tests:** `server/creativeVariation.test.ts` covers replay determinism, chibi/assassin/photoreal portrait variants, and left-facing Golden-Ratio focal placement.
- **Scope boundary:** prompt/construction planning only; not a geometry solver, live photorealistic renderer, skin-weighted rig or animation exporter.
- **File hygiene:** existing canonical modules only; no new files, dependencies or parallel engines.
- **Validation:** exact-head CI must pass after this commit; live local inference and visual/device gates remain open.

## 2026-12-26 — Exact-head CI acceptance checkpoint

- **Tested code head:** `8b6d2654f37ab2e014c5c62bf5da002ede8f5856` on `integration/reconciled-genq-assets-mainline` / PR #113.
- **CI:** seven successful checks; GitHub Pages deployment skipped by workflow policy. Chromium desktop/mobile E2E, production build, PWA, Prompt Studio, MCP/security, secret scan and headless API all passed.
- **Tests:** planning adapter 229/229; typed runtime 47/47; world docs 14/14; offline video 2/2; asset manifest/project identity 66/66 (358 passed, zero failed across these groups).
- **Lighthouse:** Performance 96/97/98; Accessibility, Best Practices and SEO each 100/100/100; LCP 2374.9/2373.7/2252.5 ms; CLS 0.00773455 each; TBT 0.5/8/8 ms.
- **Still unverified:** live local image/video model + CORS/private network, visual photorealism and 8-view identity, rigged/animated 3D, physical low-entry Android resource/performance.
- **Promotion:** PR #113 stays Draft and mergeable; mainline unchanged pending the remaining issue-level acceptance gates.

## 2026-12-26 — Extended connected repository audit

- Inspected additional connected generator candidates: Mungil-Engine-v (TypeScript rules engine, no root license), DevMber (Apache-2.0 Android Kotlin including Bytebeat DSP), SectIdle (MIT Android Java/Kotlin voxel/sprite/texture tools), and LiteMber (TypeScript asset/audio engine, no root license).
- Their code was not copied: it overlaps canonical QEngine generation/asset owners or is tied to Android/Compose/Bitmap/Canvas/AudioTrack runtime. QEngine already has offline WAV generation and a single canonical asset import/export path.
- Other inspected default-branch trees (`idleSect-Web`, `mungil-web`, `mobiDev`, `pocket-app-studio`) exposed no matching prompt/generator/local-AI/media-engine paths.
- Full decisions are recorded in `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`; no source/dependency/file was added.

## 2026-12-26 — Corrected humanoid source comparison

- MungilEngine's owner-provided TypeScript humanoid pipeline has a 29-bone skeleton, four-influence skinning, 61 named animation clips, eight-direction render helpers and GLB export; it is Three.js-bound and has no root LICENSE in the inspected tree.
- This is a strong optional high-quality 3D-tier candidate, but no dependency or rig module was copied yet. Lazy loading, third-party notices, bundle/memory limits and static mobile fallback must be planned.
- Corrected the MIT Mungil-engine-prompt- test description: it verifies bone metadata and static GLB round-trip; it does not explicitly assert zero animation tracks or validate skin-weighted GLB export.

## 2026-12-26 — Final connected-audit candidate verification

- **Exact head:** `81681e42ac96ea28e5ac63513523195d42f61b7c`; seven CI checks passed, Pages deployment skipped by policy; desktop/mobile Chromium E2E and headless Godot validation passed.
- **Tests:** planning 229/229, typed runtime 47/47, world documents 14/14, offline video 2/2, asset manifest/project identity 66/66 (358 passed, zero failed).
- **Lighthouse:** Performance 98/97/97; Accessibility/Best Practices/SEO 100/100/100 each; LCP 2196.6/2308.1/2206.2 ms; CLS 0.00773; TBT 0/1/2 ms.
- **Generator boundaries:** existing seeded offline WAV generation and offline video animator retained; current GLB remains a static proxy; MungilEngine's 29-bone/four-influence/61-clip Three.js rig is a candidate, not yet integrated.
- **Open gates:** live image/video model and CORS, visual 8-view identity review, rigged 3D/GLB animation integration, physical low-entry Android profiling.
- **Promotion:** PR #113 remains Draft; mainline unchanged.


## 2026-12-26 — Prompt negation repair and Library archive reconciliation

- **Code head validated:** `b1fde7a01a8df6d7c1f4f1ccefabb39431a8eb9c` on `integration/reconciled-genq-assets-mainline`, Draft PR #113.
- **Prompt planner change:** the canonical positive-signal matcher now treats `avoid` and `hindari` as negation cues alongside `no/not/without/exclude/tanpa/bukan/jangan`. The existing test file adds three cross-language cases for camera, rendering style and asset-role inference.
- **Automated CI on the code/test head:** 6/6 workflows completed successfully — Secret scanning; QEngine Agent API Container; Validate QEngine Web; QEngine MCP Bridge; Build and deploy QEngine Web; QEngine Web E2E. The later documentation-only commits require their own exact-head CI before this checkpoint can be treated as final.
- **Library/source reconciliation:** audited Grok Workspace, merged GenQ, nested GenQ-main, QEngine repository snapshot, two compressed Godot snapshots and the small Mungil archive. Three duplicated GenQ local-AI files were SHA-256-identical across two archives. Historical Godot snapshots overlap the repository's current vendored Godot tree. Neither group was copied or cleaned up.
- **Reuse/rejection decisions:** keep QEngine's canonical scoped Local AI Memory and current offline/local generator roles; do not import GenQ's global automatically-reinforced memory or duplicate local AI modules. The GenQ Loomis renderer remains a reference, not a drop-in engine or photoreal/PBR renderer. Grok Imagine generation is remote; its deterministic post-processing/QA rules may inform local workflows without importing a remote provider dependency.
- **Turnaround state corrected:** Asset Studio already wires the local sequential eight-view turnaround with progress, cancellation, deterministic per-view seeds and best-effort first-image reference conditioning. It currently stores eight individual sprite images rather than a single combined diffusion atlas; visual identity consistency and composite export remain open.
- **File/branch hygiene:** no new source files, modules, packages, providers or model weights; no deletion, rename, force-push, branch cleanup or merge. `main` remains unchanged. Existing canonical code, test and log files are retained.
- **Outstanding acceptance:** re-run CI after these documentation commits; verify live local image/video inference plus CORS/network access; inspect 8-view output, anatomy, materials, silhouettes and projection visually; complete rigged/animated GLB work; profile real memory, latency, thermal and responsive behavior on the physical itel A70. Do not mark PR #113 production-ready or merge until these gates are evidenced.


## 2026-12-26 — Local/offline generation capability contracts and E2E

- **Registry:** the existing Prompt Studio capability registry now explicitly declares offline procedural generation, scoped user-taught Local AI Memory, and conditional local diffusion/media generation. No new router, capability UI or duplicate generator was created.
- **Prompt contract:** default brief selection includes offline procedural fallback and explicit user memory; local diffusion remains opt-in. Compiled prompt states that procedural generation is not LLM/diffusion or photoreal output; memory is retrieval, not fine-tuning; local diffusion requires a compatible local runtime/downloaded model/network permissions and reference conditioning is best-effort.
- **E2E:** existing root app browser test asserts capability defaults and that the generated engineering brief includes the canonical evidence paths and runtime limitations.
- **Code-head evidence:** on `8dc4a9ea093663e80d81f3ac35c1b7d3c7b74962`, all 6/6 CI workflows passed, including Chromium desktop/mobile E2E, legacy PWA, project-scoped asset-store, headless Godot and 3-run Lighthouse threshold checks.
- **Latest documentation/source audit:** the OSS shortlist and archive review were updated in `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`; its follow-up exact-head CI must be read from the current PR head, not inferred from the earlier code-head pass.
- **No merge or cleanup:** no new file/dependency/model/provider; no deletion/rename/force-push; production `main` remains unchanged.
- **Still open:** live local image/video model and browser CORS, visual eight-view identity and output quality, composite sprite-atlas packaging (current UI retains eight individual views), rigged/animated GLB and physical itel A70 profiling.

## 2026-12-26 — Offline semantic scene conditioning acceptance slice

- **Candidate branch / PR:** `integration/reconciled-genq-assets-mainline` / Draft PR #113. `main` is unchanged.
- **Verified implementation commit:** `6cb7bfea09917e34751bae71c7b804e6fc72669b`.
- **Changed canonical code/test paths:** `src/lib/offlineGameGenerator.ts` and `src/lib/offlineGameGenerator.test.ts`. Existing docs updated in the follow-up commits `9f43c3c73380c05d9a257477a22fce22c2ba904f` and `33c5458aa8526759fd392c749e2fffa7cf48bf98`.
- **Behavior:** supported positive English/Indonesian semantic cues now add deterministic landmark, atmosphere, creature/object and material overlays to the existing procedural SVG scene. Negative clauses prevent the matching overlays from being selected. Existing seed replay, scene asset role, parallax composition, refinement and canonical asset import are retained.
- **TDD:** new tests first failed as intended on test-only commit `ff6d51373acc9a09309e0e2df89d93f96d5b0ef1` (missing cue markers); the implementation commit made both pass.
- **Exact implementation-head CI:** 6/6 succeeded — Validate `51946689971`, Web E2E `51946689730`, Agent API `51946689811`, MCP Bridge `51946689774`, Secret Scanning `51946689724`, Build/Deploy `51946689735`. Pages deployment was skipped by workflow policy.
- **Test groups:** planning adapter 232/232; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66 (all reported failures 0).
- **E2E/Lighthouse:** desktop/mobile root-app, legacy PWA, IndexedDB asset-store and headless Godot validation passed. Three Lighthouse runs: Performance 98/98/98; Accessibility/Best Practices/SEO 100/100/100; LCP 2208.5/2305.4/2306.8 ms; CLS 0.00773455 each; TBT 0 ms each; unused JS 44,016 bytes (69.32% reduction); guest-route Firebase Auth transfer 0 bytes.
- **Limitations still open:** finite rule-based vocabulary; SVG overlays are stylized, not photorealistic rendering or true spatial 3D. Live local image/video models, real browser-to-host CORS, reference-consistent eight-view visual QA, composite diffusion atlas, rigged/animated GLB and physical low-entry Android acceptance remain unverified.
- **Promotion rule:** documentation changed after the verified code commit. Re-run all six required workflows on the latest documentation-inclusive branch head before treating this slice as final. PR #113 remains Draft; do not merge the combined integration PR while broader acceptance gates remain open.

## 2026-12-26 — Eight-view identity-lock prompt acceptance slice

- **Code head:** `850e9eb0eb4797b71ef71b762c1b537d2f41e658`.
- **Canonical owner:** `src/lib/localDiffusionTurnaround.ts`; regression coverage in the existing `src/lib/localDiffusionTurnaround.test.ts`. No new source files or dependencies.
- **Added behavior:** every yaw prompt now contains a persistent identity ledger, anatomical left/right side mapping for all eight views, same-hand held-item grip requirements, original style preservation, strict side profiles at 90°/270° and a true rear view at 180°. Sequential one-request-at-a-time execution, per-view deterministic seeds, capability-gated first-view reference conditioning and cancellation behavior are preserved.
- **Exact code-head CI:** all 6/6 workflows passed — Validate `51950294583`, Web E2E `51950294591`, Agent API `51950294604`, MCP Bridge `51950294620`, Secret Scanning `51950294603`, Build/Deploy `51950294601`.
- **E2E/Lighthouse:** desktop/mobile root app, IndexedDB asset store, legacy PWA and headless Godot checks passed. Lighthouse Performance 98/98/98; Accessibility/Best Practices/SEO 100/100/100; LCP 2305.7/2206.0/2198.5 ms; CLS 0.00773455; TBT 0/0/3 ms.
- **Interpretation:** tests prove prompt directives and deterministic orchestration, not that a diffusion model renders identical anatomy or obeys every directional instruction. Actual image comparison, asymmetric marker/hand grip review, camera perspective studies and local-device inference remain unverified.
- **Documentation updates:** `docs/LOCAL_AI_GENERATION_CONTRACT.md`, `docs/DEVELOPMENT_LOG.md`, and this ledger. Re-run all workflows on the documentation-inclusive head before final acceptance.

## 2026-12-26 — Shared 3D humanoid geometry and camera projection acceptance slice

- **Verified code head:** `780365a9f67a41f227d74f0abcca2780caf26c57`.
- **Canonical files:** `src/lib/offlineGameGenerator.ts` and existing `src/lib/offlineGameGenerator.test.ts`. No new source files or npm dependencies. License and audit documentation are in `THIRD_PARTY_NOTICES.md` and `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`.
- **Behavior:** a single prompt-conditioned 7.5-head anatomical mesh now drives all eight 45° orthographic views, seven separate camera studies (3 orthographic, eye-level/high/low perspective, isometric), and one static GLB. Projection uses transformed mesh vertices and depth-sorted faces. GLB exposes POSITION, NORMAL and COLOR_0; face budget is capped at 800.
- **Mobile/security checks:** full projected mesh detail is retained; compact SVG path output passes the existing 512 KiB sanitizer. No external runtime or model is downloaded. No Three.js dependency. GLB is static and unskinned.
- **Exact code-head CI:** 6/6 workflows passed — Validate `51952588846`, Web E2E `51952588744`, Agent API `51952588740`, MCP Bridge `51952588750`, Secret Scanning `51952588762`, Build/Deploy `51952588786`.
- **Test groups:** 233/233 planning adapter, 47/47 typed runtime, 14/14 world documents, 2/2 offline video, 66/66 asset manifest/project identity.
- **E2E/Lighthouse:** browser desktop/mobile, IndexedDB, legacy PWA and headless Godot passed. Performance 97/98/96; Accessibility/Best Practices/SEO 100/100/100; LCP 2414.5/2223.8/2383.3 ms; CLS 0.00773455; TBT 13/3/6 ms.
- **Scope boundary:** no claim of photorealism, full Loomis solver, rigged/animated humanoid, diffusion consistency or physical device acceptance. The model is a static low-poly anatomical mesh. Re-run all workflows on the documentation-inclusive branch head before final acceptance.

## 2026-12-26 — 29-bone skinning and 19 animation clips acceptance slice

- **Verified code head:** `aa84cc270094f2b0fc292968e9bf8acfbd526df4`.
- **Canonical source/test:** existing `src/lib/offlineGameGenerator.ts` and `src/lib/offlineGameGenerator.test.ts`. No new source file, npm dependency or Three.js runtime.
- **GLB structure:** one 29-joint skin; 29 inverse bind matrices; JOINTS_0 unsigned-short VEC4; WEIGHTS_0 float VEC4; four nearest-segment influences per vertex, normalized to 1. Tests parse actual binary chunks and validate indices, weights and inverse-bind accessor.
- **Animations:** 19 named clips with five ordered key times, LINEAR samplers, normalized quaternion outputs, selected hip translation channels and loop/category extras.
- **Exact code-head CI:** 6/6 passed — Validate `51955516235`, Web E2E `51955516239`, Agent API `51955516252`, MCP Bridge `51955516232`, Secret Scanning `51955516247`, Build/Deploy `51955516269`.
- **Test groups:** planning adapter 233/233; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66.
- **E2E/Lighthouse:** desktop/mobile root-app, IndexedDB, legacy PWA and headless Godot checks passed. Performance 97/98/97; Accessibility/Best Practices/SEO 100/100/100; LCP 2218.2/2305.1/2215.9 ms; CLS 0.00773455; TBT 3/1/0 ms.
- **Scope boundary:** the GLB is now skinned and animated, but the 19 clips are procedural baselines. Visual deformation quality, Godot animation playback/round-trip, motion polish, retargeting and physical low-end Android profiling remain unverified. Re-run all workflows on the documentation-inclusive branch head before final acceptance.


## 2026-12-26 — Prompt-conditioned constructive generation and default-seed diversity

- **Changed existing files only:** canonical drawing planner integration, local diffusion prompt/turnaround conditioning, offline humanoid mesh metrics, offline audio input validation and existing regression tests. No new file, dependency or model weight.
- **Variation:** omitted seed now has an explicit regression proving two same-prompt generations receive different seeds and produce different scene data; explicit-seed replay remains stable.
- **Asset contract:** repaired the stale base asset count after the offline generator's existing tile and VFX outputs; tests now check both roles/formats.
- **Exact code head:** `5d2b123005882897bc3a4617f31c2e34520c0e4d`; all six workflows passed — Validate `51976689249`, Web E2E `51976689191`, Agent API `51976689225`, MCP Bridge `51976689260`, Secret Scanning `51976689187`, Build/Deploy `51976689216`.
- **Acceptance boundary:** browser desktop/mobile, IndexedDB, legacy PWA, headless Godot, root build/typecheck, deterministic planning tests, offline video and asset-contract tests passed. Build/deploy workflow's Pages deployment step was skipped by policy. This does not establish physical Android inference or photorealistic visual quality.
## 2026-12-27 — Seed-conditioned local diffusion art direction

- **Branch:** integration/reconciled-genq-assets-mainline (PR #113 Draft).
- **Exact source changes:** local diffusion prompt construction uses role + normalized variation key + set seed to select reproducible composition, lighting and finish guidance; explicit brief dimensions are not randomized. Texture/tile roles preserve non-directional light unless the user explicitly asks for directional light, in which case seam QA remains required.
- **Seed ownership:** Asset Studio allocates a fresh seed once, then reuses it for prompt direction, local model sampling and asset provenance. Explicit user seeds remain reproducible.
- **Eight-direction contract:** the turnaround passes the original brief as the shared variation key to all views; per-view camera yaw and inference seed remain separate. This prevents creative styling from drifting merely because the camera moved.
- **Tests added:** same-seed replay, seed-driven variation, explicit constraint precedence, shared turnaround art direction, distinct front/rear camera prompts, invalid seed rejection and tile lighting precedence.
- **Reference research:** added license/fit dispositions for DeBroglie, bevy_procedural_tilemaps, Tono, Kira, meshoptimizer, Ajian-Motion, Rigger and Asset-Assistant in the existing open-source audit. No external source implementation or package was bulk-imported.
- **No new QEngine source files or npm dependencies.** No model weights, secrets or paid inference route added. Main remains unchanged.
- **Exact-head CI:** pending for the final docs-inclusive SHA; do not promote PR #113 until all required checks and runtime/visual/mobile gates are evidenced.
- **Still open:** live stable-diffusion.cpp model smoke/CORS; inspect actual generated variants and the full eight-view identity/anatomy/grip/wardrobe; verify true model conditioning capabilities; physical low-end Android performance and memory profiling.


## Current repository state — 2026-12-27 (post-merge verification)

- **Authority:** GitHub repository state on `main`; this entry supersedes older statements that PR #113 is still Draft/open.
- **PR #113:** merged and closed. Integration branch: `integration/reconciled-genq-assets-mainline`; PR head `0a4376cf692859e9cdfdfdb7026b91a5b68e8d7b`; merge commit `b65faef83f6fa5c7b34943c7107c3260c14f2413`. The PR consolidates GenQ/Local AI and Asset Workspace work; it does not certify all live-inference, visual-quality or device gates.
- **Post-merge push workflows observed:** Validate QEngine Web — success; Build and deploy QEngine Web — success (workflow success does not imply a Pages publish step ran); Secret scanning — success; QEngine Web E2E — in progress at inspection time. Recheck the final E2E conclusion before release acceptance. Do not reuse pre-merge green checks as post-merge evidence.
- **Open issues:** 23 repository issues were returned by the current open-issue query. Relevant active work includes the GenQ ZIP eight-direction/camera/animation upgrade, local diffusion zero-provider-cost adapter, #109 local AI brain/memory/skills/safe self-repair, #110 2D assets/maps/sprites/animation, #111 3D/audio/video pipelines, #112 Grok workspace integration QA/security/mobile/cleanup, and the final GenQ integration acceptance issue. Their open state is intentional until their individual criteria pass.
- **Verified implementation boundary:** seed-conditioned prompt exploration and replay; fresh default seeds; role-aware offline procedural outputs; prompt-conditioned Loomis metrics; shared low-poly anatomical mesh for eight orthographic yaw views plus separate camera studies; 29-bone GLB skin and 19 procedural animation clips; local diffusion prompt-conditioning tests; offline audio/video and asset-contract test suites. These are code/contract/test results, not proof of photorealistic model output.
- **Current known gaps:** live stable-diffusion.cpp model inference and CORS/runtime smoke; visual review of actual eight generated views for identity/anatomy/costume/grip/lighting; photorealistic quality; model-specific pose/reference conditioning; GLB deformation and animation playback/retargeting; physical low-end Android/itel A70 profiling. Per-user Gemini BYOK is not implemented. Paid inference remains disabled by default; shared Gemini Free Tier remains blocked unless both explicit gates are set.
- **Documentation consistency finding:** the ledger previously said PR #113 Draft/open and pending exact-head CI after the merge had already occurred. This entry corrects the current-state authority while preserving the older entries as historical evidence. README provider wording also required alignment with the zero-fee defaults.
- **Next execution order:** (1) confirm final post-merge E2E result; (2) inspect exact current main and open issues for acceptance drift; (3) run/record real local diffusion smoke with a licensed model and local runtime; (4) evaluate actual image sets and eight-view consistency; (5) verify GLB playback/deformation; (6) profile memory/latency/bundle on a physical low-end Android device; (7) update issue checklists and roadmap evidence; (8) only then close accepted issues or declare production readiness.
- **Safety/cleanup:** no source modules, dependencies, model weights, duplicate generators or historical branches were deleted in this documentation reconciliation. Keep one canonical owner per generator and preserve source/license notices.


### Post-merge CI result correction — 2026-12-27

The earlier in-progress snapshot above was refreshed. All four push workflows for merge commit `b65faef83f6fa5c7b34943c7107c3260c14f2413` subsequently completed successfully:

- Validate QEngine Web: run `51982502320` — success.
- Build and deploy QEngine Web: run `51982502451` — success. This workflow conclusion alone does not prove the Pages deployment step published a new site; inspect its job/step result separately if publication is required.
- Secret scanning: run `51982502283` — success.
- QEngine Web E2E: run `51982502333` — success.

The documentation-only reconciliation added three commits after the merge commit (README, development log and execution ledger); comparison confirms these are 3 commits ahead and 0 behind main relative to the merge commit. A fresh push validation for the latest documentation head was still in progress when queried (Validate run `51982814863`); Secret scanning run `51982814897` passed. Treat merge-commit code CI as green and latest documentation-head CI as pending until its own run completes. No source code changed in the documentation-only commits.


## Current repository audit — 2026-12-27 (GitHub live state)

This entry supersedes older live-status snapshots below it or above it when they conflict. GitHub state at audit time is authoritative.

- **Repository / production baseline:** `bowoheru37-crypto/QEngine`; default branch `main`; observed main head `803a2c6764895661342de9f2561de9c45af121a8` (commit: build(docker): add local AI and API configuration build arguments).
- **Integration PR #113:** merged at `b65faef83f6fa5c7b34943c7107c3260c14f2413`. Its post-merge push workflows Validate, Web E2E, Secret Scanning and Build/Deploy all concluded success (runs `51982502320`, `51982502333`, `51982502283`, `51982502451`). Workflow success does not independently prove a Pages publish step executed.
- **Superseded PR #114:** closed unmerged after its unique acceptance protocol was carried forward. Its original branch and commits are preserved; no history was rewritten.
- **Current open PR at audit:** #115, `audit/reconcile-status-docs-2026-12-27`, based directly on main head `803a2c6764895661342de9f2561de9c45af121a8`; 12 commits ahead / 0 behind at the latest inventory, 8 changed files. Scope includes canonical local generation/Mungil handoff docs, execution ledger/development chronology, environment-only Firebase config cleanup, and the shared-Redis integration fixture correction. PR is Draft.
- **PR #115 exact-head CI:** earlier head checks are superseded by subsequent commits. A fresh exact-head run set must pass Validate, Web E2E, Secret Scanning and MCP Bridge; separately observe Build/Deploy on a push after merge. Do not use an earlier SHA's green checks as proof for the final head.
- **Open issue inventory:** 23 open issues at initial inventory time. Current active groups include #103–#106 (GenQ ZIP assimilation/visual acceptance), #107 (local diffusion), #108 and #112 (Grok source audit vs integration QA), #109–#111 (local AI memory, 2D assets, 3D/audio/video), #96 (Firebase session restoration), #98 (production API hosting), #36 (Asset Pipeline), and legacy Mungil #20–#30. Their open state is not itself evidence of incomplete implementation; each requires criterion-by-criterion review before closure.
- **Redundancy finding:** #108 (source inventory/provenance/selective assimilation) and #112 (integration QA/security/mobile/cleanup) are related but have distinct acceptance scopes; retain both, cross-link evidence, and avoid duplicating their checklists. #103–#106 are separate ZIP work packages, not duplicates of #107–#112. No issue was closed solely on title similarity.
- **Canonical documentation ownership:** `docs/WEB_EXECUTION_LEDGER.md` owns live status and evidence; `docs/DEVELOPMENT_LOG.md` owns chronology; `docs/LOCAL_AI_GENERATION_CONTRACT.md` owns local generation and its acceptance protocol; `docs/INDEX.md` remains the navigation map. No new status/checklist document was introduced.
- **Verified vs unverified boundary:** implementation and mocked CI coverage exist for local image/video adapters, seed-conditioned prompt variation, offline procedural assets, eight-direction camera prompts, shared humanoid geometry, 29-bone skinning and 19 procedural animation clips. The PR #114 protocol is documentation, not runtime proof. Live loaded-model inference/CORS, actual image quality and eight-view identity, GLB deformation/playback round-trip, and physical low-end Android/itel A70 profiling remain **NOT RUN / NOT VERIFIED** in this audit.
- **Cost/security boundary:** paid provider inference remains disabled by default; shared Gemini Free Tier remains explicitly gated; per-user Gemini BYOK is not implemented. Local diffusion must remain loopback/private-LAN only, with no silent remote fallback and model weights outside the repository/browser bundle.
- **Cleanup decision:** the only file removed on the audit branch is the generated, unreferenced root `firebase-applet-config.json`, after source search confirmed the app reads `VITE_FIREBASE_*` and the PWA guard explicitly forbids the file. The file remains in Git history; the generated copy is now ignored. No source modules, runtime dependencies, model weights, product assets, or historical branches were deleted. Exact duplicate-blob audit found only the expected PWA icon copies outside vendored Godot.
- **Next actions:** (1) complete exact-head PR #115 CI and refresh mergeability; (2) merge only after all required checks pass; (3) verify post-merge Validate, E2E, Secret Scanning and Build/Deploy; (4) continue issue-specific acceptance for live local diffusion, eight-view visual consistency, GLB playback and physical low-entry Android; (5) confirm Firebase API key referrer/API restrictions in Google Cloud; (6) close only issues whose own acceptance criteria have evidence.


### Current-main CI regression and repair checkpoint — 2026-12-27

- Main SHA `803a2c6764895661342de9f2561de9c45af121a8` produced: Validate **FAIL** (root PWA preflight detects the reintroduced `firebase-applet-config.json`); Secret Scanning **FAIL** (Gitleaks flags the Firebase web API key in that generated config); Web E2E **FAIL** (shared-rate-limit integration starts a production-mode server with an HTTP loopback Redis fixture, rejected by the correct production HTTPS guard); Build/Deploy workflow **SUCCESS**.
- The Firebase key is a public web-client identifier, not proof of a service-account credential leak. It still requires Google Cloud HTTP-referrer/API restrictions. Removing the file from the working tree does not remove its historical commit from Git.
- Audit branch remediation: delete the unreferenced root applet config, ignore future generated copies, correct `.env.example` to environment-only Firebase config, and run the shared-rate-limit integration fixture in `NODE_ENV=test` while retaining production HTTPS assertions in `server/envConfig.test.ts`.
- These are narrowly scoped corrections to a verified CI regression; no runtime dependency or duplicate Firebase configuration owner is introduced.
- **Status:** remediation committed to the audit branch; exact-head CI is required before merge. Preserve `main` until validation passes.


### Exact duplicate-blob audit — 2026-12-27

- Inspected the complete recursive Git tree for `main` (7,254 blob entries; GitHub reported `truncated=false`) and grouped files by identical Git blob SHA.
- Found 114 identical-blob groups. 111 groups are within the vendored `engine/godot/` tree (including repeated upstream build templates, editor assets and test fixtures); these are expected vendor/test reuse and are not deletion candidates.
- The only three groups outside `engine/godot/` are the identical `icon-192.png`, `icon-512.png` and `icon-maskable-512.png` files shared between `apps/qengine-prompt-studio/` and `public/`. These are intentionally retained while the legacy static fallback and root PWA are separate deployable apps.
- **Result:** no unexplained exact duplicate blobs were identified outside the vendored Godot tree. No files were deleted. This hash-based pass does not detect semantically duplicated functions/classes or near-identical assets; source-level symbol ownership and dependency audit remain separate checks.


### Branch inventory — 2026-12-27

- GitHub returned 52 repository branches in the branch inventory, including `main`, the current audit branch, several historical `integration/*` branches, legacy `dev/*`/feature branches, release branches and the superseded QA branch for PR #114.
- No branch was deleted or force-updated. Branch names alone do not establish whether a branch is stale, merged, or still contains unique work.
- Before branch cleanup, compare each branch head with current `main`, map it to merged/open/closed PRs, check unique commits and unmerged files, and preserve any branch referenced by an open issue or user workflow. The user's branch-history preservation requirement remains in force.
- Current PR inventory after superseding #114: PR #115 is the only open PR. PR #113 is merged; PR #114 is closed unmerged with its branch retained.


### PR #115 exact-head E2E diagnosis and focused remediation — 2026-12-27

- Head `26ea892185398740a51e38864a2282fe80b5fa3c`: Validate PASS; Secret Scanning PASS; MCP Bridge PASS; Web E2E FAIL.
- Web E2E root-mobile: 25 passed, 2 failed. Prompt Studio's default compiled brief was 12,196 chars, exceeding the API/UI hard limit of 12,000; the button was correctly disabled. Remediation compacts capability evidence into single lines and shortens repeated guard prose while retaining source paths and activation conditions.
- Local diffusion test expected the Local Diffusion Studio panel while the component was on the default 8-Arah tab. The test now explicitly selects the existing Local AI tab; product default behavior is unchanged.
- Lighthouse: performance 96/96/96; accessibility/best-practices/SEO 100; LCP 2,521.6/2,454.8/2,512.8 ms (two individual runs exceed the strict 2,500 ms gate); CLS 0.0077; TBT 3/0/0 ms; unused JS 44,739 bytes. LCP element is the initial generator H1. Network dependency tree shows the 50.6 KB prompt preset catalogue loading on initial route via quick-preset chips.
- Remediation defers the existing quick-preset component until explicit user intent and adds E2E coverage for no initial chunk request + on-demand loading. The 2,500 ms threshold remains unchanged.
- Fresh exact-head CI is required before PR readiness. Keep PR #115 Draft until all required workflows pass.


### PR #115 exact-head CI correction — head `8f33ae925bd17a2cc8286c9bc3a107833e508aee`

- Validate QEngine Web run `52024053666`: PASS (production build/Docker smoke, PWA and Prompt Studio static checks).
- Secret Scanning run `52024053788`: PASS.
- MCP Bridge run `52024053671`: PASS.
- Build and verify production site run `52024053665`: PASS; Pages deploy/smoke job SKIPPED because the run was triggered by a PR.
- QEngine Web E2E run `52024053698`: FAIL. Project IndexedDB and legacy PWA browser suites passed; root React mobile/game/offline suite had 26 passed and 1 failed. Lighthouse audit and strict three-run thresholds passed.
- Remaining root-mobile failure: mocked local diffusion test could not find the expected generated asset row after generation. Need inspect the trace, request/response, console and notification to isolate whether it is a fixture, parser/validation, or state/UI problem. Do not change the production pipeline or loosen the assertion without evidence.
- The Prompt Studio default brief-length failure and Local AI tab-selection failure from the preceding head no longer appear in the latest run. Preserve this as historical diagnosis; do not repeat the fixes.
- PR #115 remains Draft; no merge. Main remains unchanged. Live diffusion host, visual output review, GLB playback, physical Android, Firebase auth device acceptance and production Express API deployment remain unverified.


## 2026-12-27 — Root-mobile local diffusion E2E root cause and correction

- Latest failing head `e680ae53170f095d84c72b17117c62e4593f253d`: all 5 workflow families except Web E2E passed; root-mobile was 26 passed / 1 failed.
- Playwright trace confirms the private local-runtime fixture completed capability handshake (HTTP 200), then received `POST /v1/images/generations` (HTTP 200) with the requested WebP payload. The UI displayed the success notification and the inspector count incremented to `Inspektor (1)`. No generation/transport failure occurred.
- Root cause: the E2E asserted that the generated item was visible while still on the `Local AI` tab. Product behavior intentionally stages generated files in Asset Studio's `localImported`/inspector queue and keeps the Project Asset Library separate; the inspector list is rendered only after selecting `Inspektor`. The snapshot explicitly showed the Local AI tab active and the Inspector count of 1.
- Correction is test-only: assert the successful local-generation notification and request contract, then select `Inspektor (1)` and assert the staged filename + provenance summary. No production code, API contract, CORS policy, auth boundary, runtime URL policy, resource limit, Lighthouse threshold, or low-RAM setting changed.
- This validates staging in the UI queue, not permanent Project Asset Library persistence. A separate explicit user action / persistence test remains required before claiming durable project storage.
- New test commit: `114892e1ecf470ac7de2b52074348657b78e15e6`. Await exact-head CI before marking the E2E failure resolved.


## 2026-12-27 — P0 Inspector persistence and generation lifecycle hardening
- Closed the implementation gap between Inspector staging and durable Project Asset Library storage with an explicit user action. The existing import pipeline remains canonical; persisted generated records use `source: generated`.
- Single-image local diffusion now propagates AbortSignal to capability and generation requests, exposes a cancel control, and checks cancellation before any staged asset is appended.
- Added exact-head browser acceptance for runtime failure with no partial Inspector item, user cancellation with no late asset, Inspector → IndexedDB save, provenance, exact downloaded byte equality, full page reload, local project reopening, and preview/blob recovery.
- Added focused adapter unit tests for already-aborted and in-flight image requests. Existing Low-RAM policy remains 384px / 4 base steps / refinement off; three-run Lighthouse and desktop/mobile Chromium acceptance remain required on the exact resulting PR head.
- **Verification pending for this commit:** source/type checks, Secret Scanning, MCP Bridge, Web E2E and Build/Deploy must pass on the final exact commit SHA. Physical itel A70 RAM/thermal profiling and live loaded-model inference remain NOT RUN until actual host/device evidence is attached.

## 2026-12-27 — Follow-up Playwright diagnosis and Low-RAM coverage
- The first follow-up exact-head E2E run reached the new generated-Inspector flow; runtime failure and cancellation checks passed and the generated file was visible in the Inspector. The only failure was a test locator contract: it selected a new Project Asset Library save button by accessible name instead of the Inspector asset card, then expected Inspector provenance text on that button.
- Added stable `data-testid` hooks for the Inspector asset collection and each Inspector asset record; the test now scopes to the actual Inspector row and cannot collide with the separate explicit-save action.
- Extended the narrow mobile browser test to simulate `navigator.deviceMemory = 2` before app initialization and assert Low-RAM auto-detection, 4 base steps and refinement disabled. Existing Low-RAM sanitization tests enforce the 384px/4-step/off budget; Lighthouse continues to enforce three mobile performance samples.
- Fresh exact-head CI on the corrected commit is pending. The prior run's Lighthouse three-run thresholds passed; the root-app E2E suite had one locator-only assertion failure. No application runtime, security limit or API contract was relaxed.
- Physical itel A70 RAM/thermal/long-soak validation and live local-model inference remain NOT RUN / NOT VERIFIED.

## 2026-12-27 — Final automated acceptance result for PR #115 follow-up
- **Exact tested commit:** `c3198d8baf33d958be3937931c1b3067152b7b09` on `audit/reconcile-status-docs-2026-12-27`.
- **GitHub Actions:** Validate QEngine Web PASS (`52039053350`); Secret Scanning PASS (`52039053417`); MCP Bridge PASS (`52039053356`); Build and deploy workflow PASS (`52039053345`, Pages deployment job skipped on the pull-request event); QEngine Web E2E PASS (`52039053400`). Result: **5/5 workflow families PASS**.
- **Desktop/mobile E2E:** project-scoped IndexedDB asset-store tests, legacy PWA browser tests, root React mobile/game/offline tests, Inspector-to-library persistence/reload/Blob equality, runtime 503 negative path, image AbortSignal cancellation, low-RAM browser simulation and headless Godot validation all passed.
- **Mobile performance:** three Lighthouse runs passed thresholds. Performance `99/99/99`, accessibility `100/100/100`, best-practices `100/100/100`, SEO `100/100/100`; LCP `1890.9 / 1892.4 / 1909.3 ms`; CLS `0 / 0 / 0`; TBT `0 / 0 / 0 ms`; unused JS `50,304 B` (64.93% lower than the recorded `143,445 B` baseline).
- **Low-RAM/memory bounds:** browser simulation uses `navigator.deviceMemory=2`; Low-RAM auto-detection selected 4 base steps and refinement off. Existing sanitizer tests enforce the 384px image budget; storage validation enforces per-file/project bounds, quota failure rollback and URL revocation. These are synthetic/automated limits, not a physical RAM/thermal measurement.
- **Implementation result:** image-generation cancellation now aborts capability negotiation and generation fetch; Inspector assets can be explicitly persisted through the canonical Project Asset Library importer with `source: generated`; the browser E2E verifies downloaded bytes and recovery after full page reload and local project reopening.
- **Remaining external acceptance:** live stable-diffusion.cpp model inference/CORS and physical itel A70 memory/thermal/30-minute soak are still **NOT RUN / NOT VERIFIED** because the CI environment has no user-owned model host or attached target device. Do not infer hardware acceptance from Lighthouse or simulated device memory.
- **PR decision:** PR #115 remains **Draft** pending the owner-side physical device/live-host acceptance evidence. No merge or main-branch mutation was performed.

## Art Style Intelligence Foundation — 2026-12-27

- Scope: strengthen the existing canonical `server/creativeVariation.ts` art-direction layer; no parallel generator, renderer, asset manifest or provider was introduced.
- Added typed art-style families and structured profiles for photorealistic, semi-realistic, anime/cel, pixel art, watercolor, hand-painted, low-poly, stylized 3D, isometric, comic ink, dark fantasy, vector-flat and clay/toon.
- Each profile now carries rendering, form/anatomy, edge, material and visual quality guidance. Profile selection deterministically constrains palette, line language and surface treatment.
- Expanded prompt style inference so named styles can be recognized without a separately supplied `visualStyle` field.
- Added tests for style-family resolution, profile-specific prompt conditioning, quality gates and honest adaptive fallback for unknown styles.
- Updated `docs/LOCAL_AI_GENERATION_CONTRACT.md` with style ownership, constraint precedence and evidence boundaries.
- Branch: `feat/art-style-intelligence-foundation`.
- Verification status: source/test/docs changes committed to the feature branch; CI and type-check results are pending PR execution. No live diffusion render, 3D export, rigging or physical Android result is claimed.
- Next: run exact-head CI, repair any regression, then inspect the resulting diff and merge readiness before promotion.


## Zero-service-cost Local AI capability audit — 2026-12-27

- Audited the existing canonical modules before adding runtime abstractions: `conceptIntelligence.ts` (deterministic prompt analysis in the QEngine app process), `aiLearningMemory.ts` (bounded user-scoped lexical retrieval), `constructiveDrawing.ts` (client-side constructive art direction) and `creativeVariation.ts` (server/app-process style profile resolver), `offlineGameGenerator.ts` (procedural 2D/3D-proxy assets), `offlineMusicSynth.ts` (procedural WAV), and `offlineVideoAnimator.ts` (procedural animation).
- Confirmed the existing `localDiffusion.ts` adapter targets a separately running user-owned local service. It remains optional and is explicitly not classified as serverless/in-process.
- Added `src/lib/localAiCapabilities.ts` as the canonical capability inventory and fail-closed task resolver. Client in-process capabilities resolve without a server; app-process analysis is gated off in strict no-server mode; the diffusion companion is disabled unless explicitly allowed; unintegrated speech, vision and embedding tasks report unavailable.
- Added `src/lib/localAiCapabilities.test.ts` for capability classification, no-remote-fallback policy and truthful boundaries between lexical memory/heuristic analysis and neural models.
- Added the new focused test to `test:planning-adapter`; no new dependency, remote API, model download, package, server or credential was added.
- License policy: runtime source, model weights, tokenizer/voice assets and datasets require separate license/provenance review. No third-party model is claimed as integrated by this change.
- Verification: source and tests committed on `feat/art-style-intelligence-foundation`; exact-head CI and local execution are still pending. Do not claim the new test passes until it runs.
- Remaining gaps: in-process LLM, speech recognition/synthesis, full computer vision, embedding/vector retrieval, actual neural image/video inference without a companion server, and physical low-end Android profiling.


## Browser-local neural runtime admission policy — 2026-12-27

- Reviewed runtime candidates: Transformers.js + ONNX Runtime Web is the selected first candidate because it supports browser-side NLP, vision, audio and embeddings, WASM/CPU fallback, optional WebGPU and no Python inference server. WebLLM remains an alternative focused on WebGPU language models; it is not added alongside Transformers.js.
- No runtime package or model weights were added. The repository uses `bun install --frozen-lockfile`; the connected GitHub editing path cannot regenerate `bun.lock`. Avoided an incomplete dependency edit that would break CI.
- Added `src/lib/localAiRuntimePolicy.ts` and tests. It reads coarse browser hardware signals locally without telemetry, chooses WebGPU only when available and suitable, otherwise WASM/CPU; limits worker concurrency; uses conservative device-memory/model-size budgets; and blocks remote-only models, implicit downloads and network fallback.
- Added explicit `language-generation` capability as `not-integrated`. Deterministic prompt analysis is not represented as a neural LLM.
- Verification status: policy tests are included in `test:planning-adapter`; exact-head CI is pending. No neural model inference is claimed.
- Physical Android profiling remains required. Device-memory signals are approximate and the policy's size ceilings are initial guardrails, not proven memory-safety limits.

## User-owned source discovery and PR #116 verification — 2026-12-27

- Linked GitHub account discovery identified MungilEngine, Mungil-engine-prompt-, graphics-design-editor, asset-craft-studio and T3d-Engine as potentially relevant user-owned sources.
- README-level review found possible patterns for typed/WASM execution, prompt-driven audiovisual workflows, mobile graphics editing and sprite/tile/atlas tooling. T3d-Engine README was unavailable during this pass.
- No repository source code was copied in this pass. File-level provenance/license/dependency/overlap review is a prerequisite to selective assimilation.
- PR #116 commit bcc028a96d62507a7823d395a63e2a7db3c8a68d completed all six workflow families successfully: Secret scanning, MCP Bridge, Build/Deploy workflow, Agent API Container, Validate QEngine Web and Web E2E.
- Remaining gates: source-file adoption matrix; real local diffusion host/model/CORS smoke test; image perceptual-diversity and eight-view identity artifact review; production-rigged animation export validation; and physical low-memory Android profiling.
- No new package, model weights, service, credentials or duplicate subsystem introduced.


## 2026-12-27 — Mungil procedural source file audit and adoption decision

- Pinned and inspected `Mungil-engine-prompt-` source blobs: `generators.ts` 3c3215fea0792f1a310ab7a606867dce374115db; `characterParts.ts` 4a3681628b2dcd1b2eda168b9cc0065e7a39a9cd; MIT `LICENSE` 89b0b045fd8339210a552754dc760d88df3932b8.
- File-level comparison found substantial overlap with QEngine's canonical `offlineGameGenerator.ts`, `creativeVariation.ts`, `constructiveDrawing.ts`, `cameraDirections.ts`, `offlineMusicSynth.ts`, `offlineVideoAnimator.ts` and existing asset contracts.
- Existing QEngine baseline tests inspect actual SVG output differences/replay, eight-view yaw and common mesh identity, camera study projections, SVG sanitization, and skinned GLB structure (29 joints, 19 animation clips).
- Decision: no code copied from these files. The source generator depends on eight sibling modules and cannot safely be transplanted as a standalone file; the Canvas 2D renderer duplicates the role of the existing canonical character asset pipeline and is stylized rather than photorealistic.
- No file/package/dependency or parallel generator was added. This no-copy decision is documented, not a completed audit of all user-owned sources.
- Exact-head CI previously observed on PR #116 head 9a73d29f86f99010506743aecee4fab300191099: all six workflow families completed successfully. The documentation follow-up commit(s) created by this ledger update require a fresh exact-head run; no status is carried forward automatically.


## 2026-12-27 — Turnaround QA metric gap closure (PR #116)

- Previous exact head `d5f92a09a52397be6fe99f4b050a9f965dbfb07d` completed all six CI families successfully, including Chromium desktop/mobile E2E.
- Source audit found an existing QEngine owner: `src/lib/localDiffusionTurnaround.ts`. It already measures output bytes, dimension uniformity, seed/image uniqueness, coverage, silhouette height, baseline, horizontal centering and palette drift.
- MungilEngine's `multiViewConsistency.ts` (blob `80f0caa25837356c8aa6d0d6ddd462e3634cc783`) suggested additional checks, but MungilEngine's root LICENSE was not found. No code was copied; the gap was independently implemented in QEngine's existing owner.
- Added vertical centroid/top alignment, opposing-view silhouette width/height, height coefficient of variation, luminance and Notan light-ratio checks. Updated the existing unit test file to assert failure on injected drift.
- This keeps one canonical turnaround verifier and adds no files or runtime dependencies.
- New exact-head CI was triggered after code changes. Await all six workflows before treating the addition as verified. The metric checks require decoded RGBA output; mocked WebP fixture tests do not prove actual model-generated visual quality.


## 2026-12-27 — Humanoid rig symmetry gate added to canonical offline generator

- User authorized source reuse/adaptation from their connected GitHub-owned repositories; missing root LICENSE is not a blocker for those repositories alone.
- Integrated a fail-closed 29-bone rest-pose validation step into existing src/lib/offlineGameGenerator.ts: canonical order/count, unique names, finite positions, parent references, root count and seven bilateral mirrored pairs.
- Included bone names, parents and rest transforms in the mesh content hash.
- Added seven-pair GLB translation assertions to existing src/lib/offlineGameGenerator.test.ts.
- No new files or dependencies. The test validates generated GLB data, not artist-level anatomy or animation deformation.
- Commits: 19a0147a8248ede155d4e81463a0e07ea896eb22, 2fede9a9fc976cc4893733fc1f4185f603998cef.
- Exact-head workflows for 2fede9a9fc976cc4893733fc1f4185f603998cef are queued; pending completion.


### Verified code checkpoint — 2026-12-27

- Current code head 16b7ed6e5a527a4dfe382ef4f4f080aeb63136b3 passed all six PR workflow families, including Chromium desktop/mobile E2E.
- Humanoid rig QA cleanup: no unused report object retained on the mesh, parent validation uses a precomputed name Set, and bone hierarchy/rest transforms remain included in the mesh hash.
- Documentation commits following this checkpoint must be checked on their own exact head.


### Final exact-head acceptance snapshot — 2026-12-27

- PR #116 head 01701c1033bff8bc054fb008e6d50b02c394e0a2 passed all six workflow families, including Chromium desktop/mobile E2E and Lighthouse gates.
- This confirms the documentation-updated head. No changes were merged to main. Remaining acceptance is physical itel A70 profiling, real visual artifact review and local neural inference validation.

### Prompt-conditioned offline audio diversity — 2026-12-27

- Corrected BGM and SFX seed derivation to include OfflineGamePlan.fingerprint, not only theme/archetype and user seed.
- Added actual WAV-byte regression coverage for same-seed distinct briefs and exact replay of same-brief generation.
- Exact-head CI for the code/test commits is required before this ledger entry can be marked accepted. main remains unchanged; no PR merge performed.

### Semantic offline audio routing — 2026-12-27

- Updated the canonical offline game audio builder to condition music on the full brief and to use the canonical music-mode resolver. Mood/style inference now receives source prompt terms rather than only theme labels.
- Added SFX intent routing for coin/collectible, laser/energy, UI click/tap and impact/explosion; unsupported/unspecified intent retains the archetype fallback.
- Regression checks use actual WAV bytes, not filenames or metadata alone: same prompt+seed is byte-identical; distinct prompts with the same game theme/archetype/genre differ; summaries expose the inferred mode, style and mood.
- Exact code/test head 209085bed6c1502855f608e92ef5eccb92a0bb2e passed all six current-head workflow families, including desktop/mobile Chromium E2E and three Lighthouse/Web Vitals audits. The earlier test-fixture theme mismatch was fixed before this accepted head.
- No new files/dependencies/services/model weights/provider calls; main unchanged, PR #116 Draft and unmerged.

### Transparent sprite RGB edge cleanup — 2026-12-27

- Added bounded RGB-only de-fringing to the existing shared procedural refinement owner; alpha is preserved exactly and the operation is capped at one megapixel/radius six.
- Integrated into the existing local image post-process for transparent-capable character/prop/HUD/parallax/sprite/spritesheet/atlas/VFX roles; tile/texture seam blending is retained in the same decode/encode pass.
- Failure/unavailable Canvas/ImageBitmap returns original asset bytes without altering the established asset summary. No-op opaque/no-fringe images are not re-encoded.
- Existing `localDiffusion.test.ts` adds deterministic, bounded, alpha-invariant tests. Exact code head `2bc5ea758fc4383bf138fde70907a32bae679dc0` passed all six workflows, including the repaired desktop/mobile E2E and Lighthouse/Web Vitals gates.
- No new source/test file, package, dependency, model weight or provider service; main unchanged and PR #116 remains Draft.

## 2026-12-27 — Offline prompt-negation palette regression fix

- Found a mismatch between explicit-color extraction and palette-constraint detection: the former was negation-aware, while the latter treated negated color words as positive palette requests.
- Reused `hasPositivePromptMatch` from the existing prompt semantics module in `src/lib/offlineGameGenerator.ts`; added one regression to the existing `src/lib/offlineGameGenerator.test.ts`.
- Commits: `f749062619f26fc63bebdd8442b2a85d813cbdc0`, `d2fb01893fb6ca07b85b19e3f6d59a1dfd7918fa`.
- No new files, packages, dependencies, runtime, duplicate parser or generator. Await exact-head CI before acceptance.

## 2026-12-27 — MungilEngine skill-pack assimilation into QEngine local knowledge

- Reviewed MungilEngine Draft PR #765 (`f7c8a52d8da620ec46f2e0326608314c1cfd06a3`), focusing on its v1.2.0 curated production skills and deterministic `LocalAiCore` retrieval.
- Adapted ten relevant, compact skill references into existing `src/lib/aiLearningMemory.ts`: prompt/asset contracts, image QA, eight-direction identity/camera continuity, procedural scenes, audio, video, source-code generation, responsive HUD and evidence-based repair/local routing.
- Built-in records are immutable, retrieved only by lexical relevance, visibly labeled and never persisted into user-scoped learning memory. User-taught preferences remain separate and authoritative only as advisory context; explicit prompt constraints still win.
- Did not copy Kotlin persistence, ViewModel or second index implementation into the web app. Added regression coverage in the existing `src/lib/aiLearningMemory.test.ts`; no new file/dependency/runtime.
- Commits: `12e75f428552b5a315a15d37da547ebe2f8d97d6`, `93f674e547232de88184049b86acc0a3a286b8d9`. Await exact-head QEngine CI; MungilEngine PR #765 remains Draft. Its exact-head Android JVM/unit, debug/release APK, GLES3 instrumentation (API 36), API 21 compatibility, web unit/typecheck/build/security and CodeQL jobs passed; Cloud Run deployment was skipped by policy. Physical itel A70 and real GGUF inference remain unverified.

## 2026-12-27 — Exact-head CI evidence after local AI skill assimilation

- Verified PR #116 exact head `ee182f4b7304718190e2e13f45c546f437239845`: 7 successful check runs; the Pages deployment/smoke-test job was skipped by workflow policy (8/8 completed).
- Passed: production site build/artifact, root React TypeScript/build/PWA/lint/security, planning adapter, world contracts, offline video, asset manifest/project identity, Docker production smoke test, headless Agent API, MCP Bridge security/bundle, secret/history scan, and Chromium desktop/mobile E2E.
- E2E included IndexedDB asset-store tests, legacy PWA browser tests, root React mobile/game/offline flows, headless Godot 4 export validation, three Lighthouse audits and Web Vitals threshold enforcement.
- Physical itel A70, live local neural model inference, perceptual photorealism and eight-view pixel QA remain unverified. Keep PR #116 Draft; no direct mainline mutation or history rewrite.

## 2026-12-27 — Local diffusion variation and local neural video routing

- Existing local diffusion variation grew from three axes (composition/light/surface) to seven by adapting GenQ art-direction concepts inside `src/lib/localDiffusion.ts`: line language, art-director voice, silhouette strategy and detail density are now also seeded.
- All axis locks use canonical positive-prompt matching. User constraints are preserved; negated phrases cannot be mistaken for positive style instructions. Same explicit seed/variation key replays, changed/fresh seeds explore distinct direction. The 8-view turnaround holds set-level variation constant across all camera views.
- Added regression tests for the new variation dimensions and explicit constraints. CI exposed missing recognition of `sparse focal detail`; fixed the phrase rule. Latest exact code head `e41af79b9563af63e7af9f14fb83963b904028d9` has passed the Prompt Studio static job; planning-adapter test step has advanced past the prior failure. Remaining workflows are still running at log time.
- Added distinct `neural-video-generation` capability, opt-in and local-companion-only, with owner `src/lib/localVideoDiffusion.ts`. The existing `video` task still maps to offline procedural animation. Companion disabled by default, no remote fallback.
- Audited Library archives and added dispositions: GenQ creative variation ideas adapted into canonical code; Grok/Agent Sprite Forge skills remain workflow references; Wan2.2 Python/Torch runtime not copied, with local stable-diffusion.cpp `vid_gen` as the supported local video boundary; duplicated Godot source snapshots and full QEngine ZIP snapshot were not merged.
- No new source file or runtime package was added. Model weights remain external and need exact checkpoint/component license review. Live model inference and low-entry physical device tests remain unverified.



## 2026-12-27 — Local GGUF / Prompt Studio integration checkpoint

- Working branch: `feat/art-style-intelligence-foundation`; base `main`; PR #116 remains Draft/open/unmerged. No direct mainline write, force-push or history rewrite.
- Latest accepted code head: `68c077b0d06033accca2cb07798a368fb02c615c` (branch 122 commits ahead / 0 behind at this checkpoint).
- Changes: new loopback-only `src/lib/localLlmCompanion.ts` adapter + mocked tests; existing capability inventory and Local AI settings extended; Prompt Studio local model health/refinement panel; explicit local-only route to the existing procedural offline game generator; full composed-prompt secret scan; dedicated browser E2E for model health/chat, secret blocking and no hosted generation call.
- No new production npm dependency, model weight, runtime binary, duplicate prompt/memory/generator store, or second engine tree.
- Exact-head CI: all six workflow families passed. `Validate QEngine Web` passed both Prompt Studio static checks and root React production/PWA build/typecheck/tests; `QEngine Web E2E` passed Chromium desktop/mobile, root app flows, headless Godot and existing Lighthouse/Web Vitals gates; production site artifact, Agent API, MCP Bridge and Secret Scanning passed. GitHub Pages deploy/smoke subjob skipped by workflow policy.
- A TypeScript option mismatch on intermediate commit `dd397bd99eaa5252055dbd32622bc232a939765f` was caught by build and corrected in `68c077b0d06033accca2cb07798a368fb02c615c`; only the corrected head is the accepted code checkpoint.
- Acceptance status: adapter contract is mocked-test proven; UI flow is covered by browser E2E; actual GGUF loading, HTTPS Pages-to-loopback CORS/PNA, model prompt quality, live neural media generation and physical itel A70/other low-memory device performance are not verified. Keep PR #116 Draft until those are evidenced.


## 2026-12-27 — E2E and loopback permission hardening

- E2E failure on `cf62c4e` isolated to an incorrect test expectation: generated offline platformer rendered and was running, while test expected a start button. Screenshot evidence showed the actual canvas and restart state. Assertion changed to check the generated-game heading and canvas.
- Prompt Studio now reads Chrome's `loopback-network` permission state without network access on load; requests remain click-initiated. Permission prompt and denied remediation are visible; unsupported browsers retain normal explicit CORS flow.
- PNA-specific test header removed; the current browser model uses Local Network Access permission + standard CORS.
- Next exact-head CI must validate the corrected Playwright path; live hosted-origin loopback and physical mobile permission flow remain open.


## 2026-12-27 — Accepted local GGUF integration checkpoint

- Exact head: `6d5c00b8bd3dcd6bdea436f9f94a33c30c93b45e`; 125 commits ahead / 0 behind base `main`; PR #116 open, Draft, unmerged.
- All six workflow families passed. E2E Chromium desktop/mobile completed 25 steps; the corrected offline-generation E2E passed. Validate/build, Agent API, MCP, Secret Scanning and production site build passed; Pages deploy/smoke subjob skipped by policy.
- Lighthouse medians across three runs: Performance 98, Accessibility 100, Best Practices 100, SEO 100, LCP 1,976.24ms, CLS 0, TBT 0ms; unused JS 50,381 bytes vs 143,445 baseline (64.88% reduction).
- Chrome Local Network Access permission state is queried without initiating a request; loopback fetch starts only from explicit user action. The actual deployed HTTPS-origin permission prompt remains unverified.
- No runtime/model weights or production dependencies added. Real GGUF model, real HTTPS-origin CORS/permission, image/audio/video output quality and physical itel A70 acceptance remain open.


## 2026-12-27 — Exact-head additive-refinement acceptance

- Accepted code checkpoint: `39dca569fd0dfd397041ed4367505c4943ea71cd`; branch `feat/art-style-intelligence-foundation`, base `main`; 130 commits ahead / 0 behind. PR #116 remains Draft/open/unmerged; main was not modified.
- Local LLM output is now an additive <=1,600-character visual advisory, not a rewritten brief. The original prompt is passed unchanged, while `localRefinementContext` is consumed by the canonical offline generator.
- Explicit negative clauses in the source brief block conflicting model cues. User memory and explicit prompt colors retain priority over model palette suggestions. A separate visual seed permits visual-detail variation without changing gameplay difficulty, genre, theme/title, character requirements or construction plan.
- All six workflow families passed: Validate, Chromium desktop/mobile E2E, production site build, Agent API, MCP Bridge and Secret Scanning. Pages deploy/smoke subjob skipped by policy.
- Exact-head E2E covers the simulated local service, secret scan, no initial local request, user gesture, candidate advisory, no auth header and offline generation with zero hosted provider/assist calls.
- Lighthouse three-run medians: Performance 99, Accessibility/Best Practices/SEO 100, LCP 1,890.65ms, CLS 0, TBT 0ms, unused JS reduction 64.79%; guest auth JS 0 bytes.
- Remaining acceptance gates: real GGUF inference/weight licensing, GitHub Pages origin Local Network Access permission + llama-server CORS on actual browsers, visual quality review, and physical itel A70/low-memory profiling.


## 2026-12-27 — Local AI and generator acceptance checkpoint

| Area | Current evidence | Status / remaining gate |
|---|---|---|
| Prompt semantics and creative variation | Fresh seed by default; explicit-seed replay; semantic prompt features; visual/gameplay seed separation; negative-constraint priority; tests on current branch | CI-covered; human-rated corpus/perceptual diversity review still required |
| Local knowledge and skills | Bounded user-taught memory plus built-in skill notes; lexical retrieval and explicit user control | Implemented; not neural self-training or vector retrieval |
| Art construction | Loomis-informed proportions, gesture/construction guidance, art-style profiles, anatomy/negative-space/Notan checks | Planner and structural checks implemented; artist-quality pixel review pending |
| Character views | Shared 3D humanoid source projected into eight orthographic yaw views; separate perspective/elevation/isometric camera studies; rig validation | Structural tests pass; actual rendered identity/anatomy/occlusion review pending |
| Offline asset generation | Procedural SVG, WAV, atlas, tile, static GLB proxy and bounded refinement | CI-covered; outputs remain procedural/proxy quality, not photorealistic learned-model output |
| Local neural models | Optional loopback-only llama.cpp and stable-diffusion.cpp image/video adapters; external user-owned weights; no hosted fallback in strict local mode | Adapter/mock/E2E coverage only; live model + browser permission/CORS acceptance pending |
| Security and mobile | Private-host allowlisting, bounded payloads/output, lazy optional companion use, mobile asset budget | CI/security checks pass; physical low-entry Android resource/thermal testing pending |
| Repository hygiene | Existing canonical modules reused; no new files/packages/dependencies added in this audit | Preserve; no broad deduplication/deletion without symbol/reference proof |

- Branch: `feat/art-style-intelligence-foundation`; PR #116 Draft/open/unmerged; 131 commits ahead / 0 behind `main` at audited head `7982fc9e7f95f58bfc23c00c8399ae5867c1f5f8`.
- Six exact-head workflow families passed (Validate, Web E2E, Build/Deploy, Agent API, MCP Bridge, Secret Scanning). A documentation-only commit was subsequently added to the branch; fresh exact-head CI is required for the new head.
- Release decision: **not merge-ready** until live local model inference, perceptual eight-view/artifact review, deployed-origin loopback permissions/CORS, and physical low-memory Android tests are recorded.


## 2026-12-27 — Video conditioning contract update

- Added a bounded, capability-gated local video first/last-frame conditioning path to the existing localVideoDiffusion.ts adapter. It uses native init_image/end_image, not ref_images or VACE control_frames.
- Inputs are PNG/WebP data URLs with strict base64/signature checks and the existing mobile asset byte ceiling. Unsupported model features and malformed inputs fail closed before generation.
- Regression tests added to the existing local video test suite. Exact-head CI is pending; do not treat the tests as passed until the new commit SHA has green checks.
- Current branch comparison: 136 commits ahead / 0 behind main; PR #116 remains Draft/open/unmerged. main and its history are unchanged.
- Acceptance still requires live compatible Wan model inference, start/end frame visual adherence, temporal quality review and physical low-memory Android profiling.
undefined

## 2026-12-27 — Procedural character gear and hand-semantic verification

- Code/test checkpoint: `26463e667fa5632049eb575a940b287bd2c10ffb`; branch `feat/art-style-intelligence-foundation`; PR #116 Draft/open/unmerged; no direct update to `main`.
- Existing `offlineGameGenerator.ts` is still the sole owner. Added mesh-bearing semantic variants for lantern, torch, shield, book/spellbook, orb, spear/halberd/lance and compass, plus left/right hand selection. No new QEngine file, dependency or external runtime.
- Added a regression in the existing `offlineGameGenerator.test.ts`. It checks a single mesh identity is shared by all eight view groups within an atlas and distinct mesh hashes for eight variants (left/right torch and six held-gear types). Planning adapter: 315 tests passed, 0 failed.
- Exact-head CI (all PASS): Validate QEngine Web; QEngine Web E2E (Chromium desktop/mobile, Godot headless, Lighthouse); Build/Deploy QEngine Web; QEngine Agent API Container; QEngine MCP Bridge; Secret scanning.
- E2E/Lighthouse: three runs; Performance 99/99/98, Accessibility/Best Practices/SEO 100 each; median LCP 1,728.18ms, CLS 0, TBT 0ms; unused JS 50,501 bytes versus 143,445 baseline (64.79% reduction); guest-route auth JS 0 bytes.
- Source provenance: revisited user Library `mungil-genq-merged.zip` and `grok-workspace.zip`; used only compatible prompt vocabulary and model-neutral consistency/QA rules. No bulk archive import, provider router, Python stack, new renderer or second engine.
- Not yet accepted: live diffusion output and eight-view image identity, artist-perceptual anatomy/material/grip review, deployed-origin local inference permissions/CORS, and physical low-entry Android RAM/latency/thermal testing. The procedural GLB/atlas remains a stylized game-proxy tier, not photorealistic generation.

## 2026-12-27 — Geometry fingerprint exact-head acceptance

- Final code checkpoint for this tranche: `c23c5921d273334c967117dccfcd06fb1ea97142`; branch `feat/art-style-intelligence-foundation`; PR #116 remains Draft/open/unmerged; comparison `main..branch`: 156 ahead / 0 behind.
- Mesh fingerprint now excludes material color and includes vertex positions, skin weights/indices, triangle topology and bone transforms. Gear/hand variation tests therefore measure geometry changes rather than palette-only differences.
- Exact-head CI: all six workflow families PASS — Validate QEngine Web, QEngine Web E2E, Build/Deploy QEngine Web, QEngine Agent API Container, QEngine MCP Bridge and Secret scanning. Planning adapter 315/315; supporting suites 48/48, 14/14, 2/2 and 69/69; Chromium desktop/mobile, application mobile/game/offline E2E and Godot headless validation pass.
- Lighthouse (three runs): Performance 99/98/99, Accessibility/Best Practices/SEO 100 each; median LCP 1,930.33ms, CLS 0, TBT 0ms; unused JS 50,501 bytes against 143,445 baseline (64.79% reduction); guest-route auth JS 0 bytes.
- No additional QEngine files or packages in this tranche. Still open: live local diffusion/model reference adherence; human review of anatomy, grip, occlusion, materials and cross-view identity; deployed-origin local inference permission/CORS; physical low-entry Android RAM/latency/thermal and recovery tests. No claim of photorealism or device acceptance.

## 2026-12-27 — Humanoid seed-diversity regression gate

- Canonical owner changed: src/lib/offlineGameGenerator.ts; existing regression owner changed: src/lib/offlineGameGenerator.test.ts.
- Generated geometry now responds to the generation seed through bounded width, height, shoulder and head proportions, rather than only changing scene decoration, palette and lighting.
- Acceptance test checks exact replay for identical prompt+seed, different geometry hash across two seeds, and one shared source mesh fingerprint across all eight yaw projections.
- Separate camera projection studies remain separate from the eight direction atlas. No mirrored-sprite shortcut or per-view mesh identity drift is allowed.
- Code/test SHA: 60e7a0a4bfdf0d2395796dc5f3a0bcaa1802fe3b. Exact-head CI result is pending/requires inspection; do not copy any previous head's pass result.
- No new files/dependencies and no changes to main.
- Open evidence: visual perceptual review of identity/anatomy/occlusion/grip/materials; live locally installed neural model inference; physical Android RAM/latency/thermal profiling.

## 2026-12-27 — Primary-subject prompt routing validation

- Canonical source owners: `src/lib/constructiveDrawing.ts` and `src/lib/offlineGameGenerator.ts`; existing regression owners: `src/lib/constructiveDrawing.test.ts` and `src/lib/offlineGameGenerator.test.ts`.
- Semantic resolution now selects the earliest positive specific subject class through the shared negation parser; `character/karakter` only supplies a humanoid fallback if no specific class exists.
- Generator routing now prevents non-humanoid creature/animal prompts from being emitted as the existing 29-bone humanoid GLB and 8-direction humanoid atlas. Dedicated creature/animal mesh generation remains open.
- Exact source SHA `ea1122a735f5cd3f65de922d67333521c60609fd`: 318/318 planning-adapter, 48/48 typed Mungil, 14/14 world documents, 2/2 supplemental validation, and 69/69 asset-manifest tests passed. Production/PWA build, Prompt Studio static checks, MCP Bridge, Agent API container, Secret Scanning, and Chromium desktop/mobile E2E all passed on that SHA.
- Documentation now records this change in the existing local-AI contract and development log. No new source, test, documentation file, package, runtime dependency, model weight, server, or hosted-provider route was added.
- This ledger update advances the PR head after the recorded green SHA; the exact docs-inclusive head must be revalidated before closing this tranche. Main remains untouched; PR #116 remains Draft and unmerged.
- Remaining acceptance: visual comparison of anatomy/identity/occlusion/material response, non-humanoid species geometry, live local neural inference with user-owned weights/runtime, and physical low-entry Android performance/recovery tests.

## 2026-12-27 — Bounded camera coverage and activated construction regressions

- Branch: `feat/art-style-intelligence-foundation`; PR #116 remains Draft/open/unmerged. `main` was not modified.
- Existing owners updated: `src/lib/cameraDirections.ts` (descriptor-only 8-direction camera coverage), `src/lib/constructiveDrawing.test.ts` (four camera-matrix regressions), and `package.json` (include the existing constructive-drawing test file in `test:planning-adapter`). No new QEngine file or dependency.
- Matrix default: 8 subject yaws × 3 elevations (10°/25°/45°) × 2 projections × 2 camera-orbit modes = 96 bounded descriptors. Fixed orbit holds world-camera azimuth; per-direction orbit adds subject yaw. Perspective FOV and framing are calculated from lens/sensor/aspect/radius/padding; orthographic extents are separate. Descriptors do not start image rendering.
- Four new tests passed for unique coverage IDs/cardinality, orbit behavior, perspective FOV/framing, orthographic extents, validation and view budget. The previously unexecuted constructive-drawing test file is now part of the CI test script.
- Exact source/test SHA `8a710143324cb369ef43b1af769be78d4682dbf8`: planning adapter 332/332; typed Mungil 48/48; world documents 14/14; supplemental tests 2/2; asset-manifest tests 69/69. All six workflow families passed: Validate QEngine Web, Build and deploy verification, QEngine Web E2E, Agent API Container, MCP Bridge and Secret Scanning. GitHub Pages deployment was skipped by workflow policy.
- E2E: root app mobile/game/offline tests and Godot headless validation passed. Three Lighthouse runs: Performance 99/99/99, Accessibility/Best Practices/SEO 100 each; median LCP 1,767.582ms, CLS 0, TBT 0ms; unused JavaScript 50,501 bytes (64.79% below 143,445-byte baseline); guest-route auth JS 0 bytes. Lighthouse artifact ID `17982429208` (run `52127509750`).
- The matrix adapts only the camera-coverage descriptor/math concept from user Library `mungil-genq-merged.zip`; no Three.js renderer, rig, animation system, GLTFExporter, Python service, new model weights or new engine was imported.
- The exact source/test head above is green. These documentation commits advance the branch; validate the final docs-inclusive SHA before closing this tranche.
- Still open: render/perceptual acceptance for all camera studies, species-specific non-humanoid geometry/rigs, real model-weight inference and physical low-entry Android resource/thermal/recovery tests. A passing CI run is not device certification or proof of photorealism.



## 2026-12-27 — Camera, local knowledge and archive integration gate

- Existing camera owner: `src/lib/cameraDirections.ts`; regression owner: `src/lib/constructiveDrawing.test.ts`. Portrait orthographic framing preserves full subject width; coverage IDs include normalized orbit azimuth; extreme aspect ratios are rejected. No second camera module exists.
- Existing local skill/memory owner: `src/lib/aiLearningMemory.ts`; test: `src/lib/aiLearningMemory.test.ts`. Added compact QA retrieval for sprite safe area/pivots/feet, action-sheet separation, 2×2 tile seams, viewer-relative asymmetry, and held-item grip/hand continuity.
- Offline humanoid geometry variation uses resolved geometry profile + Loomis metrics + explicit seed. Prompt wording alone no longer changes the mesh when resolved geometry profile is identical; seed variation remains bounded. No new generator.
- Provenance decisions: selected MIT sprite-QA concepts adapted from the user Library's documented agent-sprite-forge source; no generator code imported. Mungil/GenQ archive had no inspected root license/provenance and duplicates current Three.js/server/provider pipeline, so no bulk import. Wan2.2 remains an optional heavy local video companion; no weights/Python/Torch copied. Older QEngine snapshot not merged.
- No new QEngine files, npm dependencies, runtime servers, model weights or connector dependencies.
- Previous baseline head `8a710143324cb369ef43b1af769be78d4682dbf8` completed all cloud test groups. Rerun all gates on the new docs-and-code commit before acceptance.
- Open evidence: actual renderer output for camera matrix, human review of identity/anatomy/weapon grip/seams, non-humanoid species-specific generators, user-run neural image/video outputs and physical itel A70 resource profiling.


## 2026-12-27 — Development continuity checkpoint (PR #116)

### Repository and review state
- Canonical workstream: `feat/art-style-intelligence-foundation` → `main`; PR #116 remains OPEN / DRAFT / UNMERGED. Do not promote to main until all exact-head gates pass and human review is complete.
- Last inspected PR head before this documentation checkpoint: `f56e25f13bf176a250a63ebc501dd075a741049e`.
- Exact-head checks at inspection: production build/PWA PASS; Prompt Studio static checks PASS; headless API PASS; MCP bridge/security/bundle PASS; repository/history scan PASS; Chromium desktop/mobile E2E IN PROGRESS; Pages deploy SKIPPED by workflow policy. This is a mixed/pending result, not a green release.
- Main was not modified. Preserve all commit history and continue on the existing feature branch.

### Delivered capabilities already present on the branch
- Canonical prompt and offline game generation; semantic prompt routing and seed-aware creative variation.
- Structured art-style profiles integrated into the existing constructive drawing and offline generator owners.
- Loomis/constructive anatomy guidance and bounded eight-direction character turnaround; separate 96-entry camera descriptor matrix (8 yaw × 3 elevations × 2 projections × 2 orbit modes). Descriptors do not themselves render images.
- Humanoid rig validation (29-bone contract, bilateral checks), multi-view consistency diagnostics and bounded asset refinement.
- Prompt-conditioned procedural BGM/SFX variation with same-input/seed replay and prompt-sensitive output tests.
- Existing local learning memory is user-taught bounded retrieval, not autonomous neural training. Local diffusion remains an optional adapter requiring user-owned local runtime and model weights.
- Existing docs record selective source/license review; no blanket copying of third-party code, models, datasets or assets.

### Visual Lexicon v2 — source handoff and integration gate
The user supplied the specification for a 170-term / 15-category visual lexicon, including prompt tokens, GPU cost, impact score, tier mode, scene tags and fake/baked/native implementation modes. The specification is now recorded as a user-provided requirement, but the three named source artifacts (`QEngine-Visual-Lexicon-v2.md`, `visual-lexicon-v2.json`, `visualLexicon.ts`) were not present in the connected Library search or repository tree inspected for this checkpoint. Do not claim their source code was imported or fabricate the 170 complete records from category summaries.
- Next: ingest the exact artifacts when available; validate 170 unique IDs, 15 category counts (sum 170), 147 prompt-eligible vs 23 runtime-only entries, token budget ≤900 chars, conflict groups, tier budgets (28/55/110), ten scene presets and fallback declarations.
- Integrate into the existing canonical prompt/art-style resolver and runtime policy; do not create a competing registry or duplicate generator.
- Add the real seeded texture bake path (albedo, normal, ORM, curvature, weathering masks) only after profiling the existing asset pipeline and choosing its canonical owner. Verify color spaces, deterministic seed replay, output dimensions, memory budget and Godot material compatibility.
- Godot fallback contract: Forward+ effects must map to baked/probe/fog alternatives for Mobile/Compatibility/Web; no silent loss of critical appearance.

### Current open issues — keep OPEN / PARTIAL
- #104 eight-direction visual generator/camera/animation: camera descriptors and humanoid turnaround foundations exist; rendered multi-view identity/perceptual review and non-humanoid rigs remain open.
- #105 procedural asset/audio quality and variation: prompt-conditioned deterministic variation exists; perceptual diversity/fidelity corpus and further asset/audio coverage remain open.
- #106 integration cleanup/security/mobile QA/production acceptance: cloud checks are not physical-device certification; Android low-memory/thermal/recovery profiling and full acceptance remain open.
- #109 local AI brain/memory/skills/self-repair: bounded user-taught retrieval and safe capability policies exist; autonomous learning/self-repair is not claimed; model/runtime/evaluation gates remain.
- #110 2D maps/sprites/animation: existing offline generation and sprite pipeline remain canonical; broader rendered asset validation remains.
- #111 3D scene/constructive drawing/audio/video: constructive drawing, rig and audio foundations exist; real 3D scene rendering, video model inference and perceptual acceptance remain.
Issues #104–#106 and #109–#111 must not be closed until their own acceptance criteria have evidence.

### Work ownership and no-repeat handoff
1. Start from this branch, latest PR head, this log, `docs/WEB_EXECUTION_LEDGER.md`, `docs/LOCAL_AI_GENERATION_CONTRACT.md`, and `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`; do not repeat broad source discovery unless a gap or changed upstream revision is recorded.
2. Before changing code, inspect the current canonical owner and its tests; reuse existing files and APIs. Record exact file paths, commit SHAs, source revisions, license/provenance decisions and test evidence.
3. Separate prompt-only concepts from runtime features. Separate deterministic replay (same prompt/version/seed) from creative diversity (changed seed or explicit variation index). Never promise different output for identical deterministic inputs.
4. Track each acceptance gate as PASS / FAIL / PARTIAL / NOT RUN, tied to exact commit SHA. Never transfer a prior SHA's green result to a newer docs or code commit.
5. No new files, packages, model weights, servers or paid-provider dependencies unless the canonical-owner audit proves they are necessary and records why.
6. Next sequence: ingest lexicon artifacts → validate/schema/map to canonical resolver → texture bake + Godot material fallback → prompt/seed perceptual corpus → camera/8-view visual review → low-end Android profiling → exact-head CI → update issues/PR.

### Honest capability boundary
Offline procedural generation, CPU-friendly deterministic transforms and browser-local workflows can be free of provider service fees. Neural image/video/audio quality still depends on compatible model weights, runtime, RAM/compute and licensing. No claim of premium-provider parity, photorealistic artist-level output, autonomous model training, or physical itel A70 performance is accepted without measured evidence.


## Continuity checkpoint — 2026-12-27 (exact head 4c7118499086346f02245df3e8a298d57ba750e1)

- PR #116 remains Draft/open/unmerged on `feat/art-style-intelligence-foundation`; no change was made to `main`. GitHub reports the PR mergeable and the branch is 45 commits ahead / 0 behind at the latest compare snapshot.
- Exact-head CI at `4c7118499086346f02245df3e8a298d57ba750e1`: Prompt Studio static checks, production site build, root React/PWA build, headless API smoke test, Chromium desktop/mobile E2E, MCP Bridge/security/Worker bundle, and repository/history scan all completed successfully (7 successful checks). GitHub Pages deploy/smoke test was skipped by workflow policy; it is not counted as a pass.
- Re-audited the canonical Prompt Studio local GGUF integration. `src/components/PromptStudioView.tsx` already uses `src/lib/localLlmCompanion.ts`, persists the loopback endpoint through `src/lib/localAiSettings.ts`, checks llama-server health, supports cancellation, blocks detected credential patterns, and treats model output as bounded additive context while keeping the original brief authoritative. Do not create a second local-LLM client, settings store, or Prompt Studio panel.
- Existing adapter tests cover loopback-only URL validation, health readiness, bounded OpenAI-compatible completion requests, malformed/oversized responses, cancellation, and timeout behavior. Mocked tests do not prove live GGUF inference, model quality, browser loopback permission on every target, or thermal/memory suitability on a physical Android device.
- Searched the connected ChatGPT Library for `QEngine-Visual-Lexicon-v2.md`, `visual-lexicon-v2.json`, `visualLexicon.ts`, and `bakeTextures.ts`; no matching source artifact was returned. The only Library search hit was an unrelated image. The branch tree also contains no Visual Lexicon implementation/source files. Do not fabricate the 170 term records or claim the texture baker is implemented.
- Next implementation gates: (1) obtain the actual three Visual Lexicon source artifacts and validate all 170 records, category counts, conflict groups, prompt eligibility, tiers and presets; (2) integrate into one canonical prompt optimizer/runtime material path with schema and regression tests; (3) implement seeded texture baking only after source schema validation; (4) run live llama.cpp / local diffusion tests with user-owned compatible models; (5) profile real low-entry Android hardware. No paid inference, silent remote fallback, or unreviewed model weights are permitted.
- No production source code was changed in this checkpoint; it records the fresh exact-head evidence and prevents duplicate implementation. Existing green checks are tied only to `4c7118499086346f02245df3e8a298d57ba750e1`.


## Exact-head continuity update — 2026-12-27 23:00 WIB

- Repository: `bowoheru37-crypto/QEngine`; active PR #116, branch `feat/art-style-intelligence-foundation`, base `main`.
- Verified PR head at start of this checkpoint: `0ccdb69708de4eb5fe398b956a44fc9f6deec690`; base SHA: `9d8fe2f275306fdbaff129774606dc056685e6d9`; GitHub reports mergeable=true, Draft=true, open=true, 207 commits ahead, 0 behind, 38 changed files. No merge performed.
- Exact-head CI for `0ccdb69708de4eb5fe398b956a44fc9f6deec690`: 7 successful checks (Build/Deploy production build, root React/PWA, Chromium desktop/mobile E2E, headless API smoke, repository/history scan, Prompt Studio static checks, MCP bridge/security/Worker bundle). GitHub Pages deploy/smoke job was skipped on the PR event and is not counted as a pass.
- Main branch current SHA at inspection: `9d8fe2f275306fdbaff129774606dc056685e6d9`. Main check-runs also show successful production build, PWA, Chromium desktop/mobile E2E, repository scan and Prompt Studio static checks; this does not replace PR-head evidence.
- Confirmed existing canonical owners on the active branch: Prompt Studio `src/components/PromptStudioView.tsx`; local GGUF companion `src/lib/localLlmCompanion.ts`; user-taught memory `src/lib/aiLearningMemory.ts`; creative variation/art-style profile `server/creativeVariation.ts` with shared style contracts in `src/lib/constructiveDrawing.ts`; offline playable/procedural generator `src/lib/offlineGameGenerator.ts`; camera descriptors `src/lib/cameraDirections.ts`; procedural pixel refinement `src/lib/proceduralRefinement.ts`; local capability inventory/policy `src/lib/localAiCapabilities.ts` and `src/lib/localAiRuntimePolicy.ts`.
- Eight yaw directions and separate camera studies already exist. The eight views are fixed-elevation orthographic yaw descriptors; perspective/high/low/top-down/isometric studies are separate. This is not a claim that all perspective/elevation combinations have been rendered or visually accepted.
- Verified current PR tree contains no `QEngine-Visual-Lexicon-v2.md`, `visual-lexicon-v2.json`, `visualLexicon.ts`, or `bakeTextures.ts`. Prior Library searches returned no matching source artifacts. User's chat specification describes the lexicon structure/counts but does not provide the complete 170 records. Do not fabricate term records or mark the lexicon imported.
- Current procedural refinement includes RGBA alpha-edge de-fringing and tile-border seam refinement; these are not semantic PBR map synthesis. No verified seeded albedo/normal/ORM/curvature/weathering texture baker or Godot material template generator exists in the branch tree. Do not claim it is implemented.
- Issues #104, #105, #107, #109, #110, #111 and #112 remain OPEN/PARTIAL pending their own acceptance evidence. Do not close them based only on green CI. In particular: real asset visual review, GLB playback/round-trip in Godot, live user-owned local model inference, perceptual prompt/seed corpus, physical low-entry Android RAM/thermal profiling and external workspace/mobile QA remain outstanding.
- No new QEngine source file, package, model weights, server or paid-provider dependency was introduced in this audit. No files were deleted, no history rewritten, and main was not modified.
- Next order: (1) obtain/attach the three actual Visual Lexicon source artifacts; (2) validate exactly 170 records, 15 category totals, 147 prompt-eligible/23 runtime-only partition, conflict groups, budgets and 10 presets; (3) map into the existing creative/style/runtime owners with schema + tests; (4) add seeded CPU-bounded texture synthesis only after schema validation, reusing the canonical procedural refinement/material contracts; (5) emit Godot material resources only where supported and add Compatibility fallbacks; (6) run semantic/perceptual prompt-seed corpus and actual 8-view artifact review; (7) live local GGUF/diffusion smoke test and physical Android profiling; (8) exact-head CI and only then update issue acceptance/PR readiness.
- Capability boundary: free/offline procedural generation is feasible; high-end neural photorealism without suitable local model weights and compute is not guaranteed. Same prompt + same explicit seed/version remains deterministic; use a fresh seed or explicit variation index for alternatives. Identical deterministic inputs should not be forced to produce different output.


## Visual Lexicon v2 integration checkpoint — 2026-12-27

- Corrected the earlier handoff finding: the three user-supplied Visual Lexicon artifacts were located in conversation uploads/Library. Full sources were retrieved; the TypeScript optimizer attachment was available as a mounted conversation file.
- Validated the JSON source programmatically: version 2; exactly 170 terms; category totals match all 15 declared categories; 147 promptable and 23 runtime-only; 170 unique IDs; 10 scene presets; 5 conflict groups; tier budgets potato 28, balanced 55, cinematic 110. All term cost/impact values and mode codes were within their declared ranges; no missing required term fields or duplicate IDs were found.
- Integrated the canonical source and implementation on `feat/art-style-intelligence-foundation`:
  - `docs/QENGINE_VISUAL_LEXICON_V2.md` — human-readable source reference.
  - `src/data/visual-lexicon-v2.json` — canonical runtime data.
  - `src/lib/visualLexicon.ts` — zero-dependency schema validation, prompt-term selection, independent GPU-budget runtime planning, conflict exclusion, negative prompts, scene preset resolution and Godot renderer fallback metadata.
  - `server/creativeVariation.ts` — creative variation now resolves visual tags/presets, selects prompt tokens within 900 characters, emits tag-specific negative constraints and attaches an independently budgeted runtime plan. Default tier is balanced; callers can choose potato/balanced/cinematic.
  - `server/creativeVariation.test.ts` — added schema, category/partition, budget, conflict, preset, negative prompt and end-to-end variation-plan assertions.
  - `docs/INDEX.md` — added the canonical reference to the documentation map.
- No new package, provider, server, model weight or GPU dependency was added. The three new repository files are intentional source/data/reference artifacts; no duplicate generator, memory store or asset pipeline was introduced. Existing creativeVariation remains the canonical variation owner.
- Important distinction: the Visual Lexicon is now integrated into prompt orchestration and runtime planning. It does not yet implement the full seeded PBR texture baker or Godot `.tres` material exporter. Those remain the next implementation work package, not completed functionality.
- CI must be evaluated against the final exact branch head after these changes. Earlier green runs on prior SHAs are not transferable. PR #116 remains Draft until exact-head checks, visual/perceptual tests, real asset review and remaining acceptance evidence pass.


## Visual Lexicon + PBR baker progress — 2026-12-27

- Source artifact discovery corrected the previous checkpoint: full user-supplied Markdown and JSON were found and imported; the TypeScript optimizer source was available in the current conversation mount and adapted into the canonical module.
- Visual Lexicon v2 validation: 170 terms / 15 categories / 147 promptable / 23 runtime-only / 10 presets / 5 conflict groups; potato, balanced and cinematic runtime budgets are 28, 55 and 110.
- Prompt optimizer is integrated into the existing `server/creativeVariation.ts`; runtime GPU selection is returned as a separate object and is not injected into image prompt text. Negative prompt guardrails and preset/tag inference are included. Deterministic same-seed behavior is preserved.
- New CPU-only `src/lib/bakeTextures.ts` creates albedo, tangent normal, ORM, curvature, weathering and height RGBA buffers; uses preset-aware baked-mode selection; includes cancellation, bounded dimensions and a Godot 4 StandardMaterial3D .tres template builder. No GPU, new package, hosted provider or model weights are required.
- New intentional files in this checkpoint: `docs/QENGINE_VISUAL_LEXICON_V2.md`, `src/data/visual-lexicon-v2.json`, `src/lib/visualLexicon.ts`, `src/lib/bakeTextures.ts`. Existing creativeVariation and test files were extended; no duplicate generator or memory subsystem added.
- Exact-head CI previously caught and diagnosed: (a) an over-specific visual-term test fixture that did not guarantee a selected candidate, (b) a stale property name after prompt/runtime separation, and (c) one unused blend variable. The test fixture was made explicit; the interface and implementation were aligned; the unused variable was removed. The newest code head `40907d89f8513da1432843bd60520b951de902d6` started a fresh CI run; this result is not final and the next source/doc commits require their own exact-head checks.
- The current PBR baker returns raw pixel buffers and .tres text only. PNG/WebP encoding, GeneratedGame asset packaging, Godot folder/export integration, Godot import validation and visual/perceptual acceptance remain open.
- External reference audit is recorded in `docs/LOCAL_AI_GENERATION_CONTRACT.md`: Material Maker (MIT), Infinigen (BSD-3-Clause), THREE.Terrain (MIT), ZzFXM (MIT), ComfyUI (GPL-3.0), Hugging Face Diffusers (Apache-2.0), Open-Sora (Apache-2.0), FastVideo (Apache-2.0), ACE Music V1 Flash (Apache-2.0), HeartMuLa/heartlib (Apache-2.0). No external code/package was copied in this pass; model weights and assets need separate license review.
- PR #116 remains Draft/open/unmerged. Do not promote to main until final exact-head CI, texture export integration, real Godot validation, visual quality review and device profiling pass.


## Exact-head failure diagnosis and container runtime repair — 2026-12-27 23:23 WIB

- Repository main at inspection: 9d8fe2f275306fdbaff129774606dc056685e6d9; active PR #116 branch feat/art-style-intelligence-foundation, inspected head f46c01f386c625d13a3c6954e4a6c881d466eda0.
- Exact-head CI snapshot for that head: MCP Bridge PASS, Secret Scanning PASS, Build/Deploy PASS, Chromium desktop/mobile E2E PASS; Validate QEngine Web FAIL and Agent API Container FAIL.
- Both failing Docker smoke tests reached successful build/typecheck/lint/planning/world/asset checks, then their runtime containers exited before /api/health became available.
- Root cause identified by tracing the runtime import graph: server/creativeVariation.ts imports src/lib/visualLexicon.ts, which imports src/data/visual-lexicon-v2.json. Both runtime stages in Dockerfile and Dockerfile.agent copied src/lib and src/types but omitted src/data. The JSON-backed visual lexicon was therefore unavailable in production containers.
- Repair prepared on the existing PR branch: copy src/data into both runtime images. Agent API smoke workflow diagnostics are hardened to retain the stopped container until logs and state are captured, and detect early process exit instead of waiting through repeated connection failures.
- This is a verified source-level packaging defect; the repair is not accepted until a fresh exact-head Docker smoke run passes.
- Uploaded-source audit: Wan2.2-main.zip contains Apache-2.0 code and PyTorch/torchvision/diffusers/transformers/accelerate/OpenCV/flash-attn dependencies. It is a high-compute workstation video model path, not a no-GPU Android/browser runtime; do not add these dependencies or weights to QEngine. Model checkpoint license/terms remain separately reviewable.
- grok-workspace.zip contains useful game-asset doctrine and specialist workflows (identity anchors, frame extraction/chroma cleanup, tile/map decomposition, camera lock and sprite-sheet QA). The archive has no root license file; some individual skills carry MIT notices. Its runtime instructions depend on Grok Imagine/xAI API and app-builder environment, so only platform-neutral workflow ideas are candidates; it is not an offline QEngine generator or a free inference backend.
- mungil-genq-merged.zip contains useful humanoid, prompt routing, PBR, asset intake, variation and QA references. The archive has no root LICENSE file. Its modules substantially overlap QEngine canonical owners; selective comparison/adaptation only, not wholesale copy or duplicate panels/registries/generators.
- Full supplied Visual Lexicon JSON was independently revalidated: 170 unique terms, 15 category totals matching source, 147 promptable, 23 runtime-only, 10 presets and 5 conflict groups.
- No main-branch changes, merges, force pushes, file deletions, new dependencies or model downloads were made. PR remains Draft until exact-head CI and outstanding asset export, Godot, perceptual, live-local-inference and physical Android gates pass.

## Exact-head verification result — 2026-12-27 23:30 WIB

- Commit `75c549ca3a58dbb8d90af2341db90e890ca397db` passed all six required workflow families: Validate QEngine Web, QEngine Agent API Container, QEngine Web E2E, Build/Deploy, MCP Bridge and Secret Scanning.
- Validate Web included production Docker image smoke test and passed after the runtime image included `src/data`.
- Agent API Container passed public health, unauthorized 401 and authenticated health checks after the runtime image included `src/data`.
- Desktop/mobile E2E passed IndexedDB asset-store tests, legacy PWA tests, root mobile/game/offline browser tests, headless Godot validation and all three Lighthouse/Web Vitals audits/threshold gates.
- This evidence is tied only to the exact code/docs head above. The following documentation-only checkpoint, if committed, requires fresh exact-head checks.
- PR #116 remains Draft/open/unmerged. Main remains unchanged. Remaining non-CI acceptance includes texture PNG/WebP export and asset package wiring, real Godot import/material/animation round-trip, visual/perceptual eight-view review, live local neural model inference and physical low-entry Android RAM/thermal profiling.


## Local knowledge retrieval enhancement — 2026-12-27

- Adapted BM25 from the connected MungilEngine LocalAiCore into the canonical QEngine aiLearningMemory retrieval path; blended score is 55% cosine lexical similarity and 45% normalized BM25.
- Added term-frequency saturation, inverse document frequency and document-length normalization with bounded token/document sizes. Existing user-scoped store and global preference/prompt relevance budgets are preserved.
- Added regression coverage for multi-term relevant knowledge ranking above repeated-term stuffing. No new file, package, service or model dependency.
- This is deterministic lexical retrieval only; it is not neural embeddings, model training or autonomous preference learning. Generation events remain neutral; explicit feedback must drive any future preference adaptation.


## Exact-head local AI retrieval and local GGUF repair — 2026-12-27 23:55 WIB

- Exact code head `5a47e42744cd9caa19ebe1f99e98cf9c009cbed1` passed all six required workflow families: Validate QEngine Web, QEngine Agent API Container, QEngine Web E2E, Build/Deploy, MCP Bridge and Secret Scanning.
- Adapted BM25 from the connected MungilEngine LocalAiCore into the existing canonical aiLearningMemory retrieval function. Ranking blends 55% cosine lexical similarity with 45% normalized BM25, including term-frequency saturation, inverse document frequency and document-length normalization. No new memory store, package or service.
- Planning-adapter test log recorded 344/344 tests passing, including the new BM25 repeated-term-stuffing regression; additional typed test groups also passed. Exact Validate workflow passed.
- E2E regression diagnosis: local llama-server health GETs returned HTTP 200 but completion POST was not sent. The user brief plus up to 2,000 characters of advisory memory context exceeded the previous 12,000-character per-message validation cap. Raising the bounded per-message cap to 16,000 (total input remains 24,000) and adding a regression test restored the local GGUF refinement path. Prompt Studio now reports an explicit length-limit message instead of a generic failure.
- The browser E2E fixture grants `local-network-access` only to the test origin, matching Chrome 160's Loopback Network Access permission model; deployed users still grant the permission explicitly from their browser.
- Latest E2E passed local GGUF refinement, reviewed-result routing to offline generation, IndexedDB, PWA, mobile/game/offline browser coverage, headless Godot and all three Lighthouse/Web Vitals gates.
- Connected repository discovery returned 17 repositories. Capability searches found relevant source candidates in MungilEngine, SectIdle, LiteMber, DevMber, Mungil-engine-prompt-, T3d-Engine, graphics-design-editor and asset-craft-studio. Only the BM25 retrieval method was newly ported in this increment; existing QEngine owners already cover the other matching responsibilities.
- MungilEngine's multi-view verifier overlaps the existing QEngine localDiffusionTurnaround coverage; its Three.js PBR and illustration engines overlap the QEngine CPU baker and offline generator. SectIdle's Android Canvas procedural texture/voxel/atlas tools remain reference-only; LiteMber's AutoTileEngine lacks a root license and was not copied. No second generator or dependency was added.
- Two supplied Visual Lexicon Markdown uploads were byte-identical and treated as one source. Wan2.2 remains an optional high-compute workstation reference (documented 80GB VRAM 14B path / 24GB VRAM 5B path), not a mobile dependency.
- PR #116 remains Draft/open/unmerged. Main is unchanged. Remaining non-CI gates: seamless tileable texture noise and edge-continuity validation; PNG/WebP encoding and canonical asset-store/package wiring; real Godot material/animation round-trip; perceptual 8-view and photorealism review; live local neural inference; physical low-entry Android RAM/thermal profiling.

## ChatGPT Library source search — 2026-12-27

- Searched the user's ChatGPT Library for QEngine source code, local AI/generator modules, procedural assets, Loomis/eight-direction/camera code and offline image/audio/video/3D generators.
- The relevant Library search surfaced the Visual Lexicon JSON and the two Visual Lexicon Markdown copies; it did not surface additional source-code archives in the searched results. The two Markdown files are byte-identical and treated as one canonical source. Current source archives used for this increment were the six files attached to this conversation and the connected GitHub repositories.
- Do not claim that all historical Library source code has been exhaustively inventoried; this was a targeted semantic search. If additional named Library files are supplied or found, compare them against the canonical QEngine owners before importing.

## Visual Lexicon v2 — live repository reconciliation (2026-12-28)

| Area | Current verified state | Remaining acceptance |
|---|---|---|
| Visual lexicon | 170 terms / 15 categories; 147 promptable and 23 runtime-only; 10 presets; conflict groups and tier-aware budget selection are integrated on PR #116 | Confirm end-to-end behavior with actual generated outputs and user-owned model inference |
| Prompt variation | Shared prompt intelligence, semantic extraction, negative constraints, scene tags and deterministic seed/version contract are present | Perceptual diversity evaluation across same-prompt/different-seed and different-prompt cases; identity/style preservation |
| Local AI | Local GGUF companion, bounded lexical/BM25 memory retrieval, local diffusion/video capability routing and explicit no-remote-fallback policy are present | Live model smoke with user-installed models; resource measurement on target Android device |
| Procedural art | CPU PBR bake maps and Godot material text; constructive drawing/Loomis helpers and camera direction metadata are present | PNG/WebP encoding, asset registry/package wiring, Godot import/round-trip and visual QA |
| Eight-view assets | Eight-direction camera/turnaround contract and automated checks exist | Human/perceptual review for anatomy, silhouette, scale, identity, perspective and view consistency |
| Delivery | PR #116 remains Draft/open/unmerged; no mainline change | Keep Draft until all release gates are evidenced |

### Exact-head CI record

- Code head: `aaf5bc3c4598e11d576db0dab28cc1d2a6493626`.
- Passed: QEngine MCP Bridge (#804), Secret Scanning (#1823), Build and deploy QEngine Web (#859), QEngine Agent API Container (#1117), Validate QEngine Web (#1990), QEngine Web E2E (#1749).
- GitHub Pages deploy/smoke job was skipped by workflow policy. This is recorded as skipped, not passed.
- This evidence applies only to the code head above. Documentation commits made after it require fresh exact-head checks.
- PR #116: 45 changed files, 9,561 additions, 222 deletions; Draft/open/unmerged and mergeable at reconciliation time.
- Preserve the single active implementation branch `feat/art-style-intelligence-foundation`; do not create parallel feature branches or duplicate panels/stores/generators.

### Next execution order (resume here; do not repeat discovery)

1. Add deterministic PNG/WebP encoding with bounded dimensions, cancellation, metadata and memory limits; reuse `bakeTextures.ts` output and the existing asset registry/store.
2. Connect encoded maps and the generated Godot material to the existing GeneratedGame/bundledAssets and Godot export path; avoid a second asset manifest or registry.
3. Run Godot headless import/validation and material round-trip tests; add only missing tests to existing suites.
4. Run a perceptual eight-view acceptance set: fixed identity anchors, neutral pose, orthographic turntable, documented perspective variants, consistent framing/scale/pivot and silhouette checks.
5. Run actual local GGUF/diffusion/audio/video model smoke using user-installed weights; label procedural fallback distinctly from neural inference and never silently route to a paid provider.
6. Profile the low-entry Android target for peak RAM, CPU time, thermal behavior, cancellation and app responsiveness; tune output dimensions/quality by device tier.
7. Update this ledger and development log with exact commit SHA, commands, results and unresolved limitations; promote PR only after all required checks and acceptance evidence pass.

## 2026-12-28 — Visual Lexicon v2 local integration and PBR seam QA

| Work unit | Change | Verification state |
|---|---|---|
| Prompt optimization | Replaced ratio-greedy selection with bounded 0/1 knapsack under exact character budget; mutually exclusive terms are resolved before optimization | New tests included in existing planning-adapter workflow; exact-head CI pending reconciliation |
| Local diffusion | Added preset/tag-aware Visual Lexicon positive tokens with a hard 900-character token budget and full prompt-length guard | Regression test added; local inference quality not claimed |
| Offline generator | Added preset, positive/negative guidance, selected term IDs and independent runtime cost/budget to the offline game plan and engineering handoff | Determinism/conflict/budget test added; Canvas runtime does not execute every planned effect |
| CPU PBR bake | Replaced non-periodic sampling with periodic multi-octave material noise and wrapped derivative sampling for seamless map borders | Added edge-equality coverage for albedo, normal, ORM, curvature, weathering and height maps across seven material families |
| Godot material | Existing StandardMaterial3D template retains explicit ORM channel mapping and Compatibility-safe feature scope | String-contract tests added; real Godot import/round-trip remains open |

### Code checkpoint and exact-head discipline

- Latest code head before documentation: 4d4579c0bcc8239a84c1e56c59ff236fbd5081d4.
- Exact-head workflow results were not fully available at checkpoint time. Wait for all required workflow families on the final documentation-updated SHA before claiming green.
- Added one required test file, src/lib/bakeTextures.test.ts; no new production runtime file, package, model weights, server or duplicate registry.
- PR #116 remains Draft/open/unmerged. main unchanged.

### Resume from this point

1. Reconcile exact-head CI on the final docs SHA; repair only observed regressions.
2. Implement bounded browser PNG encoding for the CPU-baked maps and validate per-file/project budgets.
3. Route encoded maps through the existing canonical project asset store and export bundle; avoid a second manifest or store.
4. Package the existing .tres builder output with correctly resolved res:// texture paths.
5. Run headless Godot import and material round-trip tests.
6. Continue perceptual prompt/seed corpus review, eight-view identity review and physical low-end Android RAM/CPU/thermal profiling.
- Local diffusion now uses the shared Visual Lexicon for positive prompt tokens and tag-specific negative constraints. The local video job builder uses the same preset/tag resolver, infers scene versus character role from the prompt, and preserves the user negative prompt first. Tests cover local image/video conditioning; live model fidelity and temporal consistency remain unverified without user-owned model inference.


## 2026-12-28 — PBR seam regression repair

| Item | Evidence / result |
|---|---|
| Failed exact-head check | PR #116 head `1c445f7f8253c8ead2f61efd7cbe5ba3ebd1a6d3`; Validate QEngine Web failed in the deterministic planning-adapter job. |
| Failing tests | `src/lib/bakeTextures.test.ts`: exact edge seam test across material families and preset-bake seam test. The job reported 352 pass / 2 fail. |
| Repair | Existing `src/lib/bakeTextures.ts` `makeMap` now explicitly duplicates first-column texels into the last column and first-row texels into the last row before checksumming every output map. |
| Commit | `1848bf0773f00c10d8fae67bb1690a05642a3131` |
| Files added | None. Dependencies added: none. New parallel owners: none. |
| Exact-head CI | Not yet visible immediately after push; pending. No previous-head result is transferred to this SHA. |
| Remaining | Bounded PNG/WebP encoding; existing asset-store and project-bundle integration; real Godot import/material round-trip; perceptual image/eight-view review; live local model inference; physical low-end Android resource profiling. |

Resume rule: poll CI for the commit above first. Do not soften seam assertions. If the test passes, continue using the existing `assetManifest`, `assetStore`, `projectAssetBundle`, and GeneratedGame/export owners. Do not add another asset manifest, registry, store, or generator.

## 2026-12-28 — PBR seam correction and exact-head CI

- CI exposed a non-periodic weathering noise field despite the periodic height/noise functions. Fixed the production weathering sampler to wrap on the texture's `width - 1` / `height - 1` periods; kept the strict equality tests.
- Code head `da182eb06ef14a7b4d243e16221ef45c61321fc7` — deterministic planning adapter PASS; root build/typecheck PASS; Validate PASS; Build/Deploy PASS; Secret Scanning PASS; MCP Bridge PASS; Agent API Container PASS.
- Chromium desktop/mobile E2E was cancelled before the test job initialized its container and before any test step ran. A job-only retry was also cancelled before execution. Treat E2E as PENDING/UNVERIFIED, not passed or failed by application behavior.
- The documentation update will trigger a fresh exact-head run. Keep PR #116 Draft until the new E2E and all other required checks finish green.


## 2026-12-28 — Exact-head verification after PBR seam repair

Tested SHA: `fea489bd9924f2cc9844317fd18a0810d722913c` (includes PBR repair commit `1848bf0773f00c10d8fae67bb1690a05642a3131`).

| Workflow family | Result | Run |
|---|---|---|
| Validate QEngine Web | PASS; planning adapter incl. strict PBR seam suite, production build/typecheck, lint, world/asset contracts and Docker smoke | 52150487905 |
| QEngine Agent API Container | PASS | 52150487885 |
| Build and deploy QEngine Web | PASS | 52150487845 |
| QEngine MCP Bridge | PASS | 52150487856 |
| Secret scanning | PASS | 52150487843 |
| QEngine Web E2E | CANCELLED during container initialization before checkout/tests; targeted rerun also cancelled | 52150487861 |

This is 5 workflow families passed, 1 unverified due infrastructure cancellation. Do not count E2E as passed. The subsequent documentation-only update has a new SHA and requires fresh exact-head CI. PR #116 remains Draft/open/unmerged; main unchanged.

Next: secure a non-cancelled desktop/mobile E2E run. Then implement bounded PNG/WebP encoding and connect encoded PBR maps to existing canonical asset records/store/bundle and GeneratedGame/export paths; validate actual Godot import/material round-trip. Keep issues #22/#36 open until their own acceptance evidence passes.

 
## 2026-12-28 — Baked PBR texture encoding and persistence
 
| Work unit | Implementation | Guardrails / status |
|---|---|---|
| Browser encoding | Existing bakeTextures.ts now encodes six RGBA maps sequentially through Canvas to PNG; optional WebP is allowed for albedo only | No concurrent six-canvas allocation; strict MIME, byte-length, dimensions, per-map 3 MiB and aggregate 12 MiB checks; abort checks and canvas release |
| Numeric PBR integrity | Normal, ORM, curvature, weathering and height maps remain PNG | Avoid lossy WebP compression artifacts in data channels |
| Media validation | Encoded bytes are inspected by the existing projectAssetImport parser before persistence | Signature and dimensions must match baked set |
| Storage | Uses existing assetStore.listStoredAssets / saveStoredAssets and existing SHA-256 helper | Stable content-derived IDs, reuse same-checksum assets, atomic batch/quota enforcement |
| Tests | Added to existing bakeTextures.test.ts | Canvas encoding MIME routing, WebP restriction and abort/budget failure tests added; full CI pending on final head |
 
- Code commits: 3d45c73d441dd28705212f3a035f9d27c4f0fe45, b9967c0470b936ee758faa28a386837466431b86.
- Exact head for this ledger checkpoint: b9967c0470b936ee758faa28a386837466431b86. Six workflows were queued when this update was authored. Wait for this exact SHA; prior results are not transferable.
- No new source/test file, package, runtime dependency, parallel asset store, manifest or registry was created.
- Still open: wire persisted PBR records into GeneratedGame/scene asset references and existing Godot export bundle; resolve .tres res:// paths; run real headless Godot import/material round-trip; perform visual map review; profile physical low-entry Android peak RAM/CPU/thermal/cancellation; review eight-view perceptual consistency and live local neural model output.
- PR #116 remains Draft/open/unmerged; main unchanged. Issue #36 remains open pending full asset/export acceptance. Issue #22 remains open because neural semantic embedding and model-quality gates are separate.

 
## 2026-12-28 — Encoder cancellation-order fix
 
- First encoder CI run found one failing test: a pre-aborted job in Node reported Canvas unavailable before AbortError.
- Corrected the production order to honor an already-aborted signal before checking browser Canvas availability. This makes cancellation deterministic in both browser and non-browser callers and does not weaken assertions.
- Commit: 9d4af87763196eca6a79c1fe1a8122b780167110.
- Fresh exact-head CI required; no pass carried from prior SHA. Recheck Validate and E2E first.


## 2026-12-28 — PBR encoding and canonical asset persistence

- Existing baker path now sequentially encodes all six PBR maps through browser Canvas. Data maps are PNG/lossless; only albedo may opt into WebP. Per-map and total encoded-byte budgets are enforced, dimensions and RGBA buffer lengths are checked, and canvases are released between maps.
- Existing asset pipeline integration: `persistBakedTextureSet` validates encoded bytes through `inspectProjectAssetFile`, derives stable SHA-256 asset IDs, reuses existing matching content, rejects lossy data maps, and persists through `saveStoredAssets` / canonical IndexedDB store and manifest. Project ZIP bundle remains the canonical transfer mechanism.
- Cancellation-order regression fixed in commit `c6d83244ca1c295f39ce231568217666a0401d1c`: already-aborted jobs now reject with AbortError before browser Canvas availability is checked. Encoder cancellation and budget tests passed in the planning-adapter step.

### Exact-head workflow snapshot for `c6d83244ca1c295f39ce231568217666a0401d1c`

| Workflow | Result | Run |
|---|---|---|
| Build and deploy | PASS | 52150916107 |
| MCP Bridge | PASS | 52150915938 |
| Secret scanning | PASS | 52150915966 |
| Agent API Container | PASS | 52150915953 |
| Validate | IN PROGRESS at snapshot; planning adapter passed; production Docker smoke still running | 52150915944 |
| Web E2E | CANCELLED at checkout after container initialization; no browser tests ran | 52150915947 |

Do not claim the E2E suite passed. Current work still requires a non-cancelled browser E2E, GeneratedGame/Godot export binding for the persisted PBR maps, actual Godot import/material round-trip, perceptual multi-view review, live local model inference and physical low-end Android profiling. The next docs-only head must receive its own exact-head CI.

## 2026-12-28 — Visual Lexicon / local AI execution ledger checkpoint

| Area | Verified implementation | Remaining acceptance |
|---|---|---|
| Visual Lexicon | 170 terms / 15 categories; 147 promptable, 23 runtime-only; 10 presets; 900-character knapsack; conflict handling; tier budgets | Perceptual prompt/output review and runtime effect coverage |
| Variation | Prompt semantics, seed/version replay contract, scene/style/palette conditioning and procedural audio variation | Corpus-based semantic adherence and perceptual diversity; same seed must replay, fresh seed should explore |
| PBR | Six CPU maps, periodic noise, duplicated seam borders, sequential PNG encoding (WebP albedo optional), validation and existing asset-store persistence | GeneratedGame binding, Godot res:// paths, real import/material round-trip |
| Character / camera | Loomis/Vilppu/Bridgman/Hogarth/Reilly/Asaro planning; eight 45° yaw views; five extra view presets; 96 camera coverage descriptors; 29-bone rig and 19 procedural clips | Actual rendered eight-view identity/anatomy QA, joint deformation and Godot playback |
| Local AI | Strict local-only routing, optional loopback GGUF/diffusion companions, bounded lexical/BM25 memory | Live user-owned model smoke, inference quality and physical low-end device measurements |
| CI | Four workflow families passed at head 546bfbaaae2932819245d4ef0ed86f4240a240a5; Validate in progress; E2E cancelled before checkout/tests | Obtain a non-cancelled exact-head E2E run |

PR #116 remains Draft/open/unmerged; main is unchanged. E2E cancellation occurred during container initialization before any browser test started; it is infrastructure-unverified, not an application pass or test failure. Issue checkpoints were appended to #22/#36/#104/#105/#106/#107/#109/#110/#111; all remain open.

## 2026-12-28 — Asset Studio PBR pipeline completion checkpoint

| Stage | Current implementation | Verification / remaining gate |
|---|---|---|
| Procedural bake | CPU, seeded, multi-material, seamless six-map output | Strict opposite-edge regression tests pass in planning adapter |
| Encode | Sequential browser canvas encoding; albedo may use WebP, all data maps stay lossless PNG; total-byte cap and cancellation | Encoder tests pass; real-device memory/thermal profiling remains open |
| Persist | Content-addressed records in the existing project-scoped IndexedDB asset store | Existing asset-store regression suite passes; no duplicate registry |
| Godot package | Six textures + StandardMaterial3D .tres + JSON manifest + README in one ZIP; safe res:// paths and SHA revalidation | Package-entry tests pass; Godot editor import/round-trip of this exact ZIP remains open |
| Studio UI | Bake/save action and separate package-download action | Root build/typecheck passes; user-driven physical device acceptance remains open |

### Exact-head CI — 74fcda5b7b8c760bb6fc6d512c109f620d525a68
- PASS: Validate QEngine Web, including deterministic planning adapter and root build/typecheck.
- PASS: QEngine Agent API Container.
- PASS: QEngine MCP Bridge.
- PASS: Secret Scanning.
- PASS: Build and deploy QEngine Web workflow; GitHub Pages deploy/smoke sub-job skipped by repository policy.
- CANCELLED before browser job initialization: QEngine Web E2E. Do not count this as pass or application test failure.
- Earlier code head 454a60098c7da3823289d5c0144825c75fcc758b did execute root mobile/game/offline E2E, headless Godot and Lighthouse successfully, but its legacy PWA browser test step was cancelled. Keep this as partial historical evidence only.

### Next acceptance gates
1. Obtain a complete latest-head Chromium E2E run, including the legacy PWA browser test.
2. Import the generated ZIP into Godot 4 and verify all three material texture references plus optional maps.
3. Bind the material to a generated game asset/scene through the existing canonical project asset graph.
4. Profile the full bake/encode/store/download path on a physical low-entry Android device, including peak memory and thermal behavior.
5. Run perceptual corpus tests for material realism, character identity, eight-direction consistency and camera-angle separation.

 
## 2026-12-28 — Exact-head PBR persistence and package E2E
 
| Gate | Result on 8089b92287b409909d4a11f5fbb94420789d8428 | Evidence / boundary |
|---|---|---|
| Validate QEngine Web | PASS | Prompt Studio static checks, production build and PWA checks |
| Build and deploy QEngine Web | PASS | Production site build and verification; Pages deploy/smoke sub-job skipped by repository policy |
| QEngine Agent API Container | PASS | Exact-head workflow success |
| QEngine MCP Bridge | PASS | Exact-head workflow success |
| Secret Scanning | PASS | Exact-head workflow success |
| QEngine Web E2E | PASS | IndexedDB, legacy PWA, root mobile/game/offline, PBR bake/save/ZIP/reload recovery, headless Godot, three Lighthouse audits and Web Vitals thresholds |
 
### PBR end-to-end coverage
- Asset Studio invokes the existing CPU baker and shared Visual Lexicon resolver; low-RAM mode selects potato tier, otherwise balanced.
- Six maps are encoded sequentially; data maps remain PNG and optional WebP is restricted to albedo. Bounds, cancellation, MIME, dimensions and file signatures are checked.
- The canonical asset store holds content-addressed maps plus qengine.assets/v1 project JSON manifest with role references scoped to the active game.
- Project Asset Library displays the manifest as Data; no second registry/store was created.
- Godot PBR ZIP contains all six maps, StandardMaterial3D .tres, metadata and import README. The E2E checks the ZIP signature and persistence after reload.
 
### Still open
1. Godot editor import/material round-trip of this exact standalone PBR ZIP.
2. Automatic binding from the PBR manifest into GeneratedGame and scene/map/level graph plus main Godot ZIP.
3. Physical low-entry Android peak RAM, CPU, thermal, cancellation and recovery profiling.
4. Perceptual material realism and eight-direction identity/camera corpus review.
5. Live local neural image/video/audio model smoke and semantic-memory/embedding quality gates.
 
PR #116 remains Draft/open/unmerged and mergeable. main unchanged. Issues #22 and #36 remain open for their remaining acceptance criteria.

## 2026-12-28 — Canonical PBR graph linkage and acceptance ledger

| Work unit | Implemented / verified | Remaining gate |
|---|---|---|
| PBR persistence | Six maps plus internal PBR-set JSON persisted through canonical assetStore/content hashes | Add automatic material-to-scene/world-node assignment |
| Project graph | Six pbr.<material>.<preset>.<seed>.<map> roles synchronized with CAS and bounded retries | Test conflict/retry on concurrent multi-tab physical browser scenario |
| Multiple variants | Material, preset and seed define set identity; another set for same game does not overwrite this set | Review practical authoring UX for selecting multiple material sets |
| Asset ZIP | Validated project/json PBR record included; embedded six map roles and map-id closure checked | Real engine import from asset bundle |
| Graph ZIP | Same strict PBR metadata validation and closure used in project graph export/import | Main Godot ZIP scene binding / .tres path integration |
| E2E / CI | Six workflow families pass at exact head 60614bc4e8a73826f74697867e213e55f78a9cd0; PBR Asset Studio bake/persist/reload/package download assertions included | Real Godot editor round-trip, visual QA and target-device profiling |

### Exact-head results — 2026-12-28

- Validate QEngine Web — PASS.
- QEngine Web E2E — PASS (project-scoped IndexedDB, legacy PWA, root desktop/mobile/game/offline, PBR bake/persist/reload/package download, Godot 4 headless export validation, three Lighthouse audits and enforced thresholds).
- QEngine Agent API Container — PASS.
- QEngine MCP Bridge — PASS.
- Secret Scanning — PASS.
- Build and verify production site — PASS; GitHub Pages deploy/smoke job — SKIPPED by workflow policy.
- Lighthouse root app metrics: Performance 99/99/98; Accessibility, Best Practices and SEO each 100/100/100; LCP 1,883.0/1,877.7/2,051.6 ms; CLS 0/0/0; TBT 0/0/0 ms. Median unused root-route JavaScript 50,719 bytes (baseline 143,445); guest route loads zero Firebase Auth bytes/chunks.

PR #116 remains Draft/open/unmerged and mergeable; main unchanged. Physical low-entry Android profiling, actual Godot editor .tres import and scene assignment, and perceptual realism/8-direction consistency are not proven by CI.

 
## 2026-12-28 — Prompt / Generator / Local AI continuation ledger

| Workstream | Existing canonical implementation | Verified state | Remaining acceptance |
|---|---|---|---|
| Visual Lexicon | visual-lexicon-v2.json, visualLexicon.ts and canonical lexicon docs | 170 terms / 15 categories; prompt/runtime separation; 10 presets; conflict and tier budgets | Semantic retrieval and multilingual ambiguity QA |
| Prompt intelligence | PromptStudioView.tsx, promptSemantics.ts, creativeVariation.ts | Prompt intent, negation-aware cues, style/composition/palette/lighting/silhouette/camera plans | Golden fixtures for semantic distinction, hard-constraint preservation and prompt-output diversity |
| Local AI | localAiCapabilities.ts, localAiRuntimePolicy.ts, localLlmCompanion.ts, aiLearningMemory.ts | Explicit capability and local-only boundaries; optional loopback GGUF companion; bounded user-scoped lexical memory | Live user-owned model smoke, measured resource budgets, retrieval quality; no hidden remote fallback |
| Procedural game generation | offlineGameGenerator.ts, proceduralRefinement.ts, constructiveDrawing.ts | Seeded CPU generation, semantic features, art-style and construction planning | Perceptual quality review; improve scene/asset grammar using measured prompt fixtures |
| Eight-direction/camera | cameraDirections.ts and server creative variation camera-study contract | Eight canonical yaw directions and additional camera/elevation/projection study descriptors | Validate actual rendered artifacts for identity, anatomy, silhouette, occlusion, framing and view consistency |
| PBR material bake | bakeTextures.ts, existing asset store and project graph | Six maps; deterministic CPU bake; content-addressed persistence; scoped graph roles and validated ZIP metadata | Automatic scene/map/level binding and main Godot ZIP inclusion; Godot editor round-trip |
| Audio/video | Existing offline audio and local diffusion adapters | CPU audio path and optional local model adapters present | Perceptual audio/video evaluation, live local model smoke and performance measurements |
| Mobile/performance | Existing CI mobile E2E and Lighthouse gates | Exact PR head fe49ee3eab1d942bb810f519619e817e152e2653: six workflow families passed | Physical low-end Android RAM/CPU/thermal/cancellation/recovery; do not infer device results from CI |

### Exact-head CI checkpoint
All six workflow families completed successfully for PR #116 head fe49ee3eab1d942bb810f519619e817e152e2653: Validate QEngine Web; QEngine MCP Bridge; Secret Scanning; QEngine Agent API Container; Build and deploy QEngine Web; QEngine Web E2E. A prior run for another head had a cancelled E2E job; it is superseded by this fully successful exact-head run.

### Release discipline
PR #116 remains Draft/open/mergeable and unmerged. main remains unchanged. Keep work in the existing branch and canonical modules; no duplicate registries, generator engines, stores or packages. Do not close #22/#36 or #104/#105/#107/#109 until their acceptance evidence is attached.

 
## 2026-12-28 — Main Godot ZIP PBR binding and exact-head verification

| Work item | Implementation / evidence | Remaining manual gate |
|---|---|---|
| PBR scene binding | Existing `exportTargets.ts` binds the StandardMaterial3D resource to unassigned MeshInstance3D/MultiMeshInstance3D TSCN nodes; preserves explicit per-node overrides; updates load_steps; safe IDs/paths; idempotent | Real Godot editor import and visual inspection |
| Main Godot ZIP | Existing `godotZip.ts` accepts existing PBR package, validates all six SHA-256 values, adds maps/.tres/manifest/README, scene binding and collision checks | Godot editor save/reopen round-trip |
| Asset Studio flow | Existing `AssetStudioView.tsx` passes the current baked package to main Godot export; separate PBR download retains the package for reuse | Verify interaction on physical low-end Android |
| PBR regression tests | `exportTargets.test.ts` exercises binding, override preservation, idempotence, ID collision and malformed input | Add visual assertion only when a rendered artifact/editor harness is available |
| Prompt diversity tests | `creativeVariation.test.ts` checks seed-based changes to actual plan dimensions without violating hard constraints and checks semantic conditioning for changed prompt intent | Perceptual image output diversity and quality assessment |

### Final exact-head CI checkpoint — PR #116
- Tested head: `02866127e76a61682038bffc8a6fe51f6fc997fd`.
- All six workflow families: PASS (Validate Web, Agent API Container, MCP Bridge, Secret Scanning, Build/Deploy, Web E2E).
- Browser E2E steps: IndexedDB asset-store PASS; legacy PWA PASS; root React desktop/mobile/game/offline PASS; Godot 4 headless validation PASS; three Lighthouse audits PASS; Lighthouse/Web Vitals threshold enforcement PASS.
- Build and Deploy: production build PASS; Pages deploy/smoke SKIPPED by repository policy.
- Branch compare at checkpoint: 361 ahead / 0 behind; 55 changed files. No source edits on main; no history rewrite.

### Remaining tracked acceptance
- #36: real Godot editor PBR material import/round-trip and asset workspace/device recovery.
- #104: perceptual eight-view character identity/anatomy/camera review.
- #105: perceptual generated asset/audio variety and quality.
- #107/#109: live user-owned local neural model smoke, local memory retrieval quality and safe repair workflow.
- #22: semantic retrieval/embedding and multilingual ambiguity quality.
- #112: physical device/resource/security acceptance.

PR #116 is merged to main; continue from main as the canonical integration path. Preserve the existing canonical stores, schemas and module owners. Post-merge manual acceptance remains tracked in the issues above.

 
## 2026-12-28 — PR #116 merged to main / post-merge CI receipt

- Merged PR #116 at `ce2f90000311b090d0bc280105c6b2d86b3af580` (two-parent merge commit; history preserved).
- Mainline push workflows all passed on that exact merge commit:
  - Validate QEngine Web — PASS (Prompt Studio static checks and root React production build/PWA).
  - QEngine Web E2E — PASS (IndexedDB asset store, legacy PWA, root mobile/game/offline, Godot 4 headless, three Lighthouse audits and Web Vitals thresholds).
  - Secret Scanning — PASS.
  - Build and deploy QEngine Web — PASS; GitHub Pages production build and deploy/smoke-test both PASS on main.
- Exact pre-merge PR head `6947d562723e1671eb31a2f076a834687f3b2eb2` had all six PR workflow families green.
- Main is now the source of truth. PR #116 is Closed/Merged. The nine/related issue threads received completion notes; outstanding manual/perceptual/local-model work remains OPEN in #22/#36/#104/#105/#107/#109/#112 (plus broader #103/#108/#110/#111/#106).
- The successful CI validates code/browser/headless paths, not physical Android behavior or human-perceived photorealistic quality. Keep those acceptance gates separate and evidence-based.

## 2026-12-28 — Offline GGUF handoff E2E diagnosis and frontend copy cleanup

- Rechecked PR #119 exact-head CI. Four workflow families passed; Chromium desktop/mobile E2E failed only in the Local GGUF → offline-generation test at the canvas assertion.
- Root cause: the test fixture's reviewed local candidate explicitly requested a `forest platformer`, while the current offline preflight correctly treats platformer as unsupported and requires the user to choose a supported playable genre. The old test expected immediate game creation and therefore no longer represented the intended product behavior. This is a test-flow mismatch, not evidence that the clarification gate should be bypassed.
- Updated the existing Playwright test to assert the unsupported-genre clarification, explicitly select `Top-down shooter`, confirm, then assert a Canvas game and shooter HUD. It continues to assert that the local GGUF request has no Authorization header and no hosted generation/assist request occurs.
- Updated the offline generation progress detail to user-facing language and replaced raw exception-message display with a safe, actionable message. Internal exception identifiers must not leak into ordinary UI notifications.
- Changes are on the existing PR #119 branch; no parallel generator, dependency, branch or store was introduced. Exact-head CI must rerun after these commits; no test result is inferred from the code edit.
- Remaining: inspect any new CI failure at source, verify actual shooter behavior beyond the HUD, continue semantic coverage and output acceptance work in #118, audit all user-facing technical copy/error paths, and complete low-end Android/device profiling. Main remains unchanged.


### PR #119 semantic-fidelity exact-head checkpoint — 2026-12-28
- Pre-documentation code/test head `a13c13c2d96b5785dea10083a723d6b4f7596535`: all six PR workflow families PASS (Validate, Chromium desktop/mobile E2E, Agent API Container, MCP Bridge, Secret Scanning, Build/Deploy).
- Chromium E2E passed root production build/bundle analysis, Redis cross-instance rate-limit verification, IndexedDB asset-store, legacy PWA, root mobile/game/offline browser tests, Godot 4 headless export, three Lighthouse audits and Web Vitals gates.
- Branch comparison: 53 ahead / 0 behind main. Main unchanged.
- Documentation updates below create a new head; exact-head CI must rerun for that SHA. Prior CI is not transferable.
- #118 remains OPEN: runtime behavior and semantic coverage beyond source/HUD assertions, additional genre-specific contracts/unsupported reports, human visual review and physical low-end Android profiling remain release gates. PR #119 remains Draft.


### PR #119 exact-head acceptance — \`3a7f065182d57eb1c25ce3e428a2383e51544002\` (2026-12-28)
- **PASS all six PR workflow families:** Validate #2147; Chromium desktop/mobile E2E #1901; Agent API Container #1249; MCP Bridge #914; Secret Scanning #1980; Build/Deploy #1011.
- **Tests/build:** planning adapter 382/382; world documents 48/48; Mungil offline-video 14/14; additional contracts 2/2; asset manifest/project identity 71/71; root build/typecheck, lint/security, PORT smoke and production Docker smoke all pass.
- **Browser E2E:** Redis cross-instance rate limiting, IndexedDB asset store, legacy PWA, root React mobile/game/offline, Godot 4 headless export, three Lighthouse runs and Web Vitals gates pass.
- **Lighthouse:** Performance median 99; LCP 1,882.1 / 2,011.9 / 1,895.1 ms (median 1,895.1); CLS 0 / 0 / 0; TBT 0 / 0 / 0 ms; unused JS 51,697 B (63.96% below 143,445 B baseline); guest-route Firebase Auth bytes/chunks 0 in all runs. Artifact \`qengine-lighthouse-report\` ID \`18002093828\`.
- **Implementation verified in branch:** original prompt/genre/summary/controls are sent to refinement; shared intent resolver retains original gameplay unless explicit English/Indonesian genre change; same gameplay validator is applied to refined HTML; user-facing AI/provider errors and progress no longer expose internal provider exception text; boss defeat no longer increments wave kills artificially.
- Compared with main \`d86052716b06577143fcc22fda04293c2aae2529\`: 71 ahead / 0 behind; 11 changed files; main unchanged; no new dependency or parallel module.
- **Remaining manual/release gates:** physical low-entry Android QA, human behavioral playtesting and perceptual output review, genre coverage/unsupported reports beyond the shooter slice, live user-owned neural-model smoke, and real Godot editor PBR import/save/reopen. PR #119 stays Draft; #118 stays OPEN.


### Connected infrastructure inventory — 2026-12-28 (read-only)
- **Render:** accessible workspace selected from unique workspace discovery; no projects, services, Postgres instances or Key Value resources found.
- **Vercel:** repository-filtered project discovery for \`bowoheru37-crypto/QEngine\` returned zero projects. The separate MungilEngine project is not in scope.
- **Cloudflare:** connected account returned zero Pages projects and zero Worker scripts.
- No infrastructure, secret, credential, DNS, provider configuration or deployment was created or modified. The result covers only the linked accounts visible to this session.
- **Operational consequence:** #98 remains OPEN. QEngine has no verified production Express API origin in these connected accounts. Require an explicitly approved host and server-only secret configuration before public deployment; preserve \`server.ts\`, API contracts, Firebase auth, provider router and shared rate limiting.
- **CI context:** code/test SHA \`3a7f065182d57eb1c25ce3e428a2383e51544002\` and documentation SHA \`f4466af12c16b0387656034583cef2656a978d21\` each passed all six PR workflow families. Infrastructure inspection is not evidence of live API acceptance.


### Frontend safe-error mapping — exact code/test head \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\`
- Added canonical pure mapper \`src/lib/userFacingErrors.ts\`; no new runtime dependency. Four tests added to the existing planning-adapter suite. TDD RED at \`3d0634ba6e85257afa48ca1b10607d3c073f2860\` (382 pass / 4 expected new failures); GREEN at \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\` (386/386).
- App toasts/modal errors from asset parsing/import, game runtime, API key, generation/SSE, refinement, audio, Cloud save/delete/visibility, profile sync and exporters now pass through the safe mapper. Structured Firebase/Firestore payloads, technical codes, file/API paths, stack traces, provider internals and UID/email metadata are not rendered in ordinary UI messages.
- All six exact-head workflows PASS: Validate #2154 / run 52178631805; E2E #1908 / 52178631813; Agent API #1256 / 52178631835; MCP #921 / 52178631852; Secret scanning #1987 / 52178631800; Build/Deploy #1018 / 52178631808.
- Test groups: planning adapter 386/386; world docs 48/48; Mungil offline-video 14/14; extra contracts 2/2; asset/project identity 71/71; root build/typecheck, lint/security, PORT/Docker smoke and browser E2E pass.
- Lighthouse: Performance 99/99/98 (median 99); LCP 1,905.39 / 1,917.6023 / 2,124.1354 ms; CLS 0/0/0; TBT 0/0/0 ms; unused JS 54,288 B (62.15% below 143,445 B baseline); guest-route Firebase Auth bytes/chunks 0. Artifact \`qengine-lighthouse-report\` ID \`18002859858\`.
- Main \`d86052716b06577143fcc22fda04293c2aae2529\` unchanged; branch at code/test receipt 81 ahead / 0 behind with 14 changed files.
- Still open: PII redaction in internal \`firestoreErrors.ts\` diagnostics; physical low-end Android acceptance; human gameplay/perceptual QA; genre coverage beyond shooter; local neural-model smoke; Godot editor PBR round-trip; production API host approval/configuration (#98). Do not conflate sanitized UI toasts with complete diagnostic PII redaction.


### Firestore diagnostic PII redaction — exact code/test head \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`
- Added \`firestoreDiagnostics.ts\` pure builder and three tests. \`firestoreErrors.ts\` now logs/throws only allowlisted error code, allowlisted operation, bounded collection name and signed-in boolean. No raw message, full path/document ID, UID, email, tenant ID or provider data.
- TDD RED: test-only head \`a9621c05afe8046996ca0f2af7de47fcda850980\` had 386 old tests passing and 3 new diagnostic tests failing. GREEN code/test head \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`: 389/389 planning adapter.
- All six exact-head PR workflow families PASS: Validate #2158, E2E #1912, Agent API #1260, MCP #925, Secret Scanning #1991, Build/Deploy #1022.
- Additional tests: world docs 48/48; Mungil offline-video 14/14; contracts 2/2; asset/project identity 71/71. Root build/typecheck, lint/security, PORT/Docker smoke and full desktop/mobile E2E pass.
- Lighthouse: Performance 98/99/98 (median 98); LCP 1,973.23 / 1,928.68 / 2,035.53 ms; CLS 0; TBT 1 / 1.5 / 5 ms; unused JS 54,288 B (62.15% reduction); guest Firebase Auth 0 bytes/chunks. Artifact ID \`18003198060\`.
- Main \`d86052716b06577143fcc22fda04293c2aae2529\` unchanged; branch at this code/test receipt 89 ahead / 0 behind, 17 changed files.
- Manual release gates remain: physical low-end Android profiling; human gameplay/perceptual/genre coverage; approved production API host (#98); user-owned local neural model smoke; Godot editor PBR round-trip. Keep PR #119 Draft and #118/#98/#106 open as relevant.


### Documentation-head acceptance receipt — \`f373e22793a0c74d4e11f770991f10612510b302\`
- The documentation-updated head itself passed all six PR workflow families: Validate #2160 / run 52180201704; E2E #1914 / run 52180201689; Agent API #1262 / run 52180201675; MCP #927 / run 52180201703; Secret scanning #1993 / run 52180201702; Build/Deploy #1024 / run 52180201759.
- Browser E2E passed IndexedDB, legacy PWA, React desktop/mobile/game/offline, Godot 4 headless, three Lighthouse audits and Web Vitals thresholds.
- Lighthouse: Performance 99/98/99 (median 99); Accessibility/Best Practices/SEO 100/100/100 all runs; LCP 1,886.8333 / 2,122.1139 / 1,891.3769 ms; CLS 0 all runs; TBT 0 all runs; unused JS 54,288 bytes (62.15% below 143,445 baseline); guest Firebase Auth 0 bytes/chunks.
- Artifact \`qengine-lighthouse-report\` ID \`18003343098\`, expires 2027-01-10.
- This receipt is exact for the docs head above. The next one-line correction creates a new branch head and requires a fresh exact-head workflow run.

### Confirmed-genre preflight regression repair — `1c533d072e5ca5f0caf78491b5c038dd642ee084`

- Fixed the mismatch where the canonical archetype classifier respected `Primary game genre:` but offline preflight still scanned superseded genre words in the original prompt.
- Preflight now shares the override extraction and evaluates only the confirmed primary intent for supported/unsupported/conflict checks. Unsupported and unknown explicit genres are clarified, not coerced to arena.
- Added two focused regression tests. The planning-adapter step completed successfully with those tests included.
- Exact code/test head is 97 ahead / 0 behind main. Main unchanged; PR #119 remains Draft.
- Exact-head CI: E2E #1917, Build/Deploy #1027, Agent API #1265, MCP #930 and Secret Scanning #1996 PASS. Validate #2163 passed build/typecheck, lint/security, planning adapter, world documents, Mungil offline-video, asset/project identity and PORT smoke. Docker image build/smoke remained IN PROGRESS at this checkpoint; no full six-family pass is claimed here.
- Lighthouse artifact `18004906981`; browser E2E and three Lighthouse/Web Vitals audits succeeded. Browser results are not physical-device acceptance.
- Do not close #118: broad genre/runtime coverage, human gameplay and perceptual review, and physical low-resource Android input/performance/recovery remain open. Keep #98, #106, #107, #109 and #36 open for their independent release gates.



## 2026-12-28 — Mungil Workbench user-facing status cleanup

- On PR #119 branch, updated the existing `src/components/MungilWorkbenchView.tsx` status channel to use concise Indonesian user-facing success, mode, import/export and failure messages. Internal bytecode/WASM/IR identifiers, compiler codes and raw exception strings are no longer emitted in the ordinary live-status message.
- Detailed compiler/runtime inspection remains available in the existing developer-oriented workbench areas and artifact views; no compiler, diagnostics engine, or second error mapper was added.
- Source change: `2a2ae2f7df232697cc0b423267456a5764e2957e`. Fresh exact-head CI has been queued; do not treat prior PR #119 green runs as acceptance for this new SHA.
- Scope is intentionally copy/status only. No compiler/runtime/API contract, import format, bytecode, sandbox, or execution behavior was changed. Check desktop/mobile E2E and accessibility of the status region before acceptance.


## 2026-12-28 — Mungil UI cleanup: TypeScript regression caught and corrected

- First UI-copy commit `2a2ae2f7df232697cc0b423267456a5764e2957e` simplified status messages but left unused exception bindings in catch handlers. Exact-head Validate failed with TypeScript TS6133 at `src/components/MungilWorkbenchView.tsx:803`.
- Corrected all affected unused catch bindings in `10240dc42af09656e6d0aada97637c930a87dfa7`; no runtime/compiler behavior changed. Fresh CI is required on the final documentation head before acceptance.
- This is recorded as a caught-and-fixed regression, not a passing test. Preserve the concise user-facing status copy while retaining detailed compiler inspection in developer views.

## 2026-12-28 — Visual Lexicon ecosystem continuation (active branch)

- Dedicated branch: `feat/visual-lexicon-ecosystem-v1`, created from main SHA `d86052716b06577143fcc22fda04293c2aae2529`.
- Plan: [Visual Lexicon Ecosystem v1 execution plan](superpowers/plans/2026-12-28-visual-lexicon-ecosystem-v1.md).
- Baseline: existing v2 JSON contains 170 terms / 15 categories / 147 promptable + 23 runtime-only entries / five conflict groups / ten presets / tier runtime budgets 28, 55, 110. Existing canonical modules already cover server creative variation, offline generation, local diffusion prompt building, CPU PBR baking and asset persistence.
- Current audit findings: strengthen deep schema validation; make preset/tag matching boundary-aware and negation-aware; map product quality profiles consistently to Visual Lexicon tiers in online and offline paths; provide bounded explainable plan provenance; improve role-specific regression coverage and perceptual QA evidence.
- This is a continuation of merged PR #116, not a recreation. No duplicate lexicon, asset store, generator, runtime dependency or renderer is planned.
- Current phase: Phase 1 — schema integrity and deterministic semantic matching. Production code has not yet changed at this documentation checkpoint. Exact-head tests and CI will be recorded after each source/test commit; historical PR #116 CI is not transferred to this branch.
- Manual acceptance remains open: real local diffusion model output, human review of eight-view identity/anatomy/silhouette/camera, Godot editor PBR save/reopen, and physical low-entry Android profiling.



## 2026-12-28 — Visual Lexicon implementation progress (PR #120)

- Branch: `feat/visual-lexicon-ecosystem-v1`; PR #120 remains Draft; main is unchanged.
- Implemented in canonical `src/lib/visualLexicon.ts`: deeper v2 record validation, token-boundary matching, negation-aware preset selection and Indonesian aliases; no second lexicon or NLP dependency.
- Implemented tier mapping in `visualTierForQualityPreset`: low-entry Android → potato, mid-mobile → balanced, desktop-ultra → cinematic. Server creative variation and offline generation receive the same mapped tier; explicit offline tier override remains authoritative.
- Online/offline plans now expose bounded lexicon receipts (version, selected implementation modes, prompt character count, runtime cost/budget) and explicitly distinguish prompt-only/fake modes from runtime features.
- Tests added for invalid schema records, conflict references, negated and substring matches, tier mapping and plan receipts.
- Earlier exact-head CI failures were analyzed from logs and corrected in later commits; no earlier result is treated as a pass for the current head. See PR #120 and its current exact-head run for status.
- Remaining: role-aware feature routing across visual asset types, perceptual QA manifests, Godot editor/PBR round-trip, live user-owned model quality, physical low-entry Android profiling and complete exact-head CI.



## 2026-12-28 — Visual Lexicon Asset Studio tier integration

- Extended the existing quality-profile mapping to Asset Studio local image diffusion, local video diffusion, eight-view turnaround/regeneration and PBR baking.
- Low-RAM detection can conservatively lower PBR baking to potato; it cannot raise quality above the selected QEngine profile.
- Local diffusion tag inference now reuses the canonical token-boundary matcher and filters negated preset defaults.
- Added regression coverage for local diffusion tier, explicit negative exclusions and video tier propagation.
- Canonical contracts updated in `LOCAL_AI_GENERATION_CONTRACT.md` and `QENGINE_VISUAL_LEXICON_V2.md`. Exact-head CI still required.



## 2026-12-28 — Online/offline semantic tag alignment

- Extended canonical token-boundary and negation-aware tag inference to `server/creativeVariation.ts` and `src/lib/offlineGameGenerator.ts`, in addition to local diffusion.
- Explicit negative clauses now override earlier positive mentions for a given tag and prevent contradicted preset defaults from entering the plan.
- Added focused online/offline regression tests verifying excluded neon/wet features do not leak into visual negative guardrails.
- Remaining Phase 4: full asset-role matrix and role-specific inclusion/exclusion tests. Exact-head CI is required for the current branch head.



## 2026-12-28 — Role-aware Visual Lexicon selection

- Added canonical role-to-tag mappings using the existing Visual Lexicon vocabulary for prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web roles.
- Applied role mappings consistently to online creative variation, offline game generation and local diffusion.
- Explicit character intent is required before sprite/spritesheet/atlas receives character anatomy terms. This prevents coins/icons/props from inheriting humanoid anatomy instructions.
- Added role-matrix tests for prop material wear, HUD negative space, VFX particles and non-humanoid coin sprites. Latest role-matrix exact-head CI is pending.
- Previous head `6b73ef4` passed Validate QEngine Web, Agent API Container, MCP Bridge, Secret Scanning and production site build. Desktop/mobile E2E was cancelled during container initialization before its test steps; no E2E pass is claimed.



## 2026-12-28 — Role-matrix test refinement

- Role-matrix test identified an over-specific expectation: a valid conflict-resolved VFX alternative may be selected instead of `softParticles`. The fixture now accepts the eligible VFX term family and continues to assert that character anatomy does not leak into VFX/prop/HUD roles.
- Current exact-head CI must be rerun after this test correction.



## 2026-12-28 — Prompt Studio Visual Lexicon knowledge integration

- Added an immutable built-in Visual Lexicon v2 skill note to the existing `aiLearningMemory.ts` built-in reference list. It is retrieved by relevance and never written into user memory storage.
- The note reinforces canonical ownership, tier mapping, negation/role semantics and truthful distinction between promptable/runtime-only and fake/baked/real/prompt-only capabilities.
- Added a retrieval regression test. Exact-head CI pending.



## 2026-12-28 — Prompt Studio retrieval precision refinement

- The built-in Visual Lexicon note initially matched an unrelated coastal puzzle map prompt because of the generic word “Map” in its profile-tier sentence. Reworded it to remove the collision and keep retrieval specific to lexicon/tier/role terms. Current exact-head tests must be rerun.



## 2026-12-28 — Full visual-role vocabulary coverage

- Added table-driven role-map coverage for all currently supported visual asset roles and a negative assertion that audio receives no visual role defaults.
- Added explicit subject-vs-format checks: a coin sprite does not receive character anatomy; a character spritesheet does.
- Exact-head CI is required for the new role contract test.



## 2026-12-28 — Audio modality isolation

- Online creative variation now skips Visual Lexicon preset, prompt-term, negative-guardrail and runtime-feature planning for audio-only asset roles. This prevents visual terms from leaking into music/SFX prompts while preserving the existing response shape with empty receipt fields.
- Added a regression test for audio-only isolation; exact-head CI pending.



## 2026-12-28 — Audio-only empty-plan typing correction

- Exact-head build caught TypeScript's structural-cast warning for the intentionally empty Visual Lexicon selection used by audio-only tasks. Added the explicit safe cast bridge; no runtime behavior changed. Current head requires a fresh full CI run.



## 2026-12-28 — Exact-head Visual Lexicon CI acceptance

- Branch/PR: `feat/visual-lexicon-ecosystem-v1` / PR #120 (Draft).
- Exact verified head: `9cb1e87bd5353e286c2ea5584e559dc02f6b4b66`; branch is ahead of main with zero behind at the comparison checkpoint.
- Validate QEngine Web run `52190908590`: PASS.
- Agent API Container run `52190908605`: PASS.
- MCP Bridge run `52190908632`: PASS.
- Secret Scanning run `52190908580`: PASS.
- Build and deploy QEngine Web run `52190908706`: production site build PASS; PR deploy step SKIPPED (expected).
- QEngine Web E2E run `52190908670`: PASS, including mobile/game/offline E2E, Redis, IndexedDB, PWA, Godot 4 headless export, three Lighthouse audits and three-run Web Vitals thresholds.
- The test suite includes deep lexicon validation, negation/Indonesian aliases, online/offline tier mapping, bounded receipts, local diffusion exclusions, role vocabulary/selection, audio-only isolation and built-in skill retrieval precision.
- Automated acceptance is complete for this branch head. Manual acceptance remains open: real model inference/visual review, eight-view identity/anatomy quality, Godot editor PBR save/reopen, and physical low-entry Android performance/thermal/memory profiling. Do not mark these complete based on headless CI.
- Main remains unchanged; PR remains Draft and is not merged.



## 2026-12-28 — Latest documentation head verification

- Latest branch head at this checkpoint: `81355e2597048dc66eb379ad84c9178474e2c677` (documentation/status-only follow-up after implementation head `9cb1e87bd5353e286c2ea5584e559dc02f6b4b66`).
- All six workflows passed again on the documentation head: Validate `52191253980`; Agent API `52191254015`; MCP `52191254004`; Secret Scanning `52191254050`; site build `52191253985`; E2E `52191253965`.
- E2E included Redis, IndexedDB, PWA, mobile/game/offline browser tests, Godot 4 headless export, three Lighthouse audits and Web Vitals thresholds. All passed.
- Manual perceptual/model/device/editor acceptance remains open; PR #120 remains Draft and main remains unchanged.


## 2026-12-28 — Exact current-head continuation verification

- Rechecked PR #120 current head `70729e45b9ebd3d8635d2660aa4968837632c67b` on `feat/visual-lexicon-ecosystem-v1` against `main`; all six workflow families completed successfully on this exact SHA.
- Validate QEngine Web: `52191587163` PASS; QEngine Web E2E: `52191587153` PASS; Agent API Container: `52191587168` PASS; MCP Bridge: `52191587183` PASS; Secret scanning: `52191587198` PASS; Build/deploy: `52191587189` PASS.
- This supersedes the earlier note that exact-head CI was being refreshed. Automated CI is green; it does not close manual acceptance.
- Remaining P0 acceptance: run a compatible user-owned local image/video model and inspect actual output; review all eight yaw views for identity/anatomy/silhouette/occlusion/camera continuity; verify Godot editor PBR material save/reopen/export; profile physical low-entry Android RAM, frame time, thermal behavior, cancellation and recovery.
- Keep PR #120 Draft and main unchanged. Do not close #22/#36/#104/#105/#107/#109/#112 based on CI alone.

## 2026-12-28 — Deterministic single-view turnaround regeneration fix

- Fixed regenerateLocalDiffusionTurnaroundView: when viewSeed is omitted, derive it from the shared turnaround set seed and canonical yaw index using the same deriveViewSeed schedule as full 8-view generation.
- Explicit viewSeed remains an intentional override for a deliberate reroll; reference conditioning and shared creative-art-direction seed are unchanged.
- Added regression coverage proving that the same set seed + view produces the same derived view seed, a changed set seed changes it, and the existing explicit-seed override path remains covered.
- This is a deterministic seed-contract fix, not proof of identity-consistent neural outputs. Live-model image review and measured pixel metrics remain required.

## 2026-12-28 — Turnaround regeneration test fixture correction

- The first validation run for the deterministic single-view regeneration change caught an over-escaped regular expression in the newly added test fixture at TypeScript typecheck; the production seed change was not the failure.
- Corrected the fixture to use the same valid extra-args envelope matcher as existing turnaround tests. All prior implementation and regression assertions are retained.
- Fresh exact-head CI is required; no result from the preceding SHA is carried forward.

## 2026-12-28 — Visual Lexicon term-level negative constraint enforcement

- Added a shared term-level exclusion check to the canonical Visual Lexicon selector and runtime planner. Explicit negative clauses can now exclude a named term (including its label words and role tags) even when another positive/shared tag, such as outdoor, would otherwise select it.
- The online creative-variation path, offline game planner and local diffusion selector pass the original user prompt as the exclusion source. Runtime plans apply the same exclusion rule as prompt-term plans.
- Added online and offline regression coverage for 'no volumetric fog' and 'no ambient occlusion' while retaining valid outdoor lighting terms.
- No schema version, registry, asset store or runtime dependency was added.
- Previous exact-head verification on 716d0dade88b53f061d293697cf0499808c2b66d: Validate `52211824874` PASS; E2E `52211824865` PASS; Build/Deploy `52211824851` PASS; Agent API `52211824999` PASS; MCP `52211824886` PASS; Secret Scanning `52211824904` PASS.
- New term-level negative implementation is committed separately and requires a fresh exact-head CI run. Preserve manual live-model, perceptual, Godot editor and physical low-entry Android acceptance gates.

## 2026-12-28 — Exact-head acceptance: Visual Lexicon term-level negative constraints

- Code/test head: `3fc251bdd03feb65a832a7e8fce23a9e35a1e126` on `feat/visual-lexicon-ecosystem-v1` / PR #120.
- Validate QEngine Web — run `52212452142`: PASS (production build/typecheck, deterministic planning adapter and repository checks).
- QEngine Web E2E — run `52212452202`: PASS (Redis, IndexedDB, legacy PWA, React mobile/game/offline browser tests, Godot 4 headless validation, three Lighthouse audits and Web Vitals thresholds).
- Build and deploy QEngine Web — run `52212452225`: production build PASS; Pages deploy/smoke step SKIPPED by the workflow's expected PR policy.
- QEngine Agent API Container — run `52212452167`: PASS.
- QEngine MCP Bridge — run `52212452140`: PASS.
- Secret scanning — run `52212452155`: PASS.
- This exact head verifies deterministic single-view seed replay and term-level Visual Lexicon exclusions across online, offline and local diffusion planning. Negative term constraints do not remove unrelated positive role tags such as `outdoor`.
- The automated gates are complete for this head. Manual acceptance remains open: real user-owned local image/video model inference and visual review; actual eight-view identity/anatomy/silhouette/occlusion/camera inspection; Godot editor PBR save/reopen/export; physical low-entry Android RAM/frame-time/thermal/cancellation/recovery profiling.
- Main remains unchanged; PR #120 remains Draft. Do not close linked issues or claim frontier-model/photorealistic parity from CI.


## 2026-12-28 — Bilingual local AI skill retrieval

- Added a bounded Indonesian-to-English alias normalization layer to the existing lexical retrieval path in `src/lib/aiLearningMemory.ts`; the canonical memory store and BM25/cosine ranking remain unchanged.
- Covered production vocabulary for eight-direction/camera/perspective/handedness, silhouette, lighting, texture/tile/sprite-sheet/seam, environment, music, sound and animation.
- Added regression tests for Indonesian prompts retrieving the correct built-in character-turnaround, image/texture QA and audio-production skills while excluding unrelated audio guidance from the turnaround query.
- Alias mapping affects retrieval terms only; it does not rewrite the user's brief, override explicit constraints, modify model weights or introduce an embedding/network dependency.
- Exact-head CI and documentation updates are pending; keep PR #120 Draft and `main` unchanged until the full branch and cross-PR acceptance gates pass.


## 2026-12-28 — Current-head CI and local-AI retrieval checkpoint

- PR #120 / branch `feat/visual-lexicon-ecosystem-v1`; verified implementation head before this documentation checkpoint: `fe46f58264aa0204ee1017f70986e60340cb9f31`; base `main`: `d86052716b06577143fcc22fda04293c2aae2529`.
- All six workflow families passed on that exact implementation head: Validate `52219419123`; E2E `52219418998`; Agent API Container `52219419004`; MCP Bridge `52219419210`; Secret Scanning `52219419266`; Build/Deploy `52219419078`.
- This includes the bilingual Indonesian-to-English lexical retrieval alias changes in the existing AI learning-memory path. Automated tests do not establish embedding/retrieval quality on real user prompts or real neural image/video output.
- PR #120 remains Draft and unmerged. Main was not modified. A verification comment with run IDs and remaining acceptance gates was added to PR #120.
- Remaining P0/manual acceptance: user-owned local model inference and output review; measured bilingual semantic retrieval precision/recall; human eight-view identity/anatomy/silhouette/occlusion/framing/camera review; Godot editor PBR import/save/reopen/export; physical low-entry Android RAM/frame-time/thermal/cancellation/recovery profiling.
- Cross-PR coordination remains required with PR #119 (gameplay intent, user-facing error sanitization and diagnostic PII redaction). Do not transfer #119 CI receipts to a later SHA or merge either PR based on unrelated passing workflows.
- Next action: use a representative Indonesian/English prompt evaluation set and the actual configured local model; record model/runtime/device identity, seeds, outputs, resource measurements and reviewer findings without storing credentials or raw diagnostic PII. Keep strict local-only routing fail-closed; no silent remote fallback.


## 2026-12-28 — Mungil Language / Web IDE integration audit checkpoint

- Audited the current canonical ownership map in `docs/MUNGIL_LANGUAGE_HANDOFF.md`, Web IDE entry point `src/components/WebIdeView.tsx`, typed parser/compiler/runtime owners, local AI capability registry and learning-memory owner. No parallel compiler, VM, typed IR, IDE or memory store is justified; keep `mungilToolchain.ts`, `mungilTypedIR.ts`, `mungilTypedParser.ts`, `mungilTypedFunctions.ts`, `mungilTypedCompiler.ts`, `mungilTypedRuntime.ts`, `WebIdeView.tsx` and `MungilWorkbenchView.tsx` as their existing owners.
- Mungil browser workbench and Web IDE integration are already delivered through merged PR #79. Typed lowering and the v0.4 audiovisual/toolchain capabilities are documented as existing implementation; historical local test/bundle receipts are not substitutes for current exact-head evidence.
- Scope guard: the current QEngine web-first completion checklist defers broad compiler/runtime/engine expansion. Continue only with existing browser-product integration and demonstrable web acceptance gaps; issue #30 remains open for staged module/import resolution, source-map debugging and external host capability ABI work. Do not revive closed-unmerged PR #38 or copy an alternate Mungil implementation.
- Web IDE review confirms that Mungil source, QASM, workspace files, bounded compile/run, artifact exports and diagnostics are already integrated in the existing view. This pass found no independently verified defect sufficient to justify a speculative code change. Follow-up must be test-led: file persistence/reopen, switching projects/tabs, compile cancellation/failure recovery, bounded diagnostics, mobile ergonomics, and UI separation of concise user messages from technical compiler diagnostics.
- Local AI owner remains `src/lib/aiLearningMemory.ts`; capability truth remains `src/lib/localAiCapabilities.ts`. Current memory is bounded lexical/BM25 retrieval and explicit user-taught notes, not vector embedding, model fine-tuning or autonomous self-repair. Optional local GGUF/image/video companions require user-owned runtime/model weights and real inference smoke tests; strict local-only must fail closed without remote fallback.
- PR #120 exact head before this documentation update: `06c87d67336d67925e572b6d2f6915d5a90b507d`, base `main` `d86052716b06577143fcc22fda04293c2aae2529`; all six workflow families PASS: Validate `52220826280`, E2E `52220826307`, Agent API `52220826286`, MCP `52220826278`, Secret Scanning `52220826312`, Build/Deploy `52220826290`.
- PR #120 remains Draft/unmerged. PR #119 remains Draft/unmerged and its latest documented head passed all six workflow families. Main unchanged. Documentation update requires a fresh exact-head CI run; do not transfer the preceding run IDs to the new SHA.
- Next acceptance sequence: (1) add or run tests for Web IDE project/source persistence and file-switch lifecycle; (2) run Mungil parser/compiler/runtime adversarial and MGB1/MGB2/WASM32/C99 parity suites on exact head; (3) verify no technical diagnostics leak into ordinary frontend notices while preserving accessible detailed diagnostics in developer context; (4) run mobile E2E and physical low-entry Android profiling; (5) stage issue #30 only after these web gates, with module resolution/source maps/host ABI separated into independently reviewable units.


## 2026-12-28 — PR #120 current-head CI and cross-PR coordination

- Exact PR #120 head: `e42a1c160a92b7291b9d32e886d12e7d45f0c92b`; base: `d86052716b06577143fcc22fda04293c2aae2529`; PR remains Draft, mergeable, and unmerged.
- All six workflows completed successfully on this exact head: Validate QEngine Web (`52221348243`), QEngine Web E2E (`52221348174`), QEngine Agent API Container (`52221348178`), QEngine MCP Bridge (`52221348231`), Secret scanning (`52221348189`), and Build/deploy QEngine Web (`52221348157`).
- PR #119 exact head `c0b3035370ad005af22b5855292f5d86e68917c9` also has all six workflow families PASS: Validate (`52182554685`), E2E (`52182554693`), Agent API (`52182554742`), MCP (`52182554718`), Secret scanning (`52182554696`), Build/deploy (`52182554683`). PR #119 remains Draft and unmerged.
- Cross-PR sequencing gate: PR #119 and #120 both modify shared canonical integration surfaces, including `server.ts`, `src/App.tsx`, `src/lib/offlineGameGenerator.ts` and its tests, `docs/DEVELOPMENT_LOG.md`, and `docs/WEB_EXECUTION_LEDGER.md`. Each PR's independent green CI does not establish that the combined tree is conflict-free or passes after both sets of changes. Before merging either, reconcile the shared files on one integration branch, preserve both feature sets, rerun all six workflows on the combined exact head, and inspect the final diff for duplicated logic/contracts.
- The PR file review confirms Visual Lexicon integration now carries negative constraints, role-aware tags, tier selection from existing quality profiles, and explicit implementation-mode metadata. This remains planning/conditioning metadata unless the actual renderer/runtime supports the effect; do not surface prompt-only/fake modes as real capabilities.
- Automated CI is not acceptance for live local diffusion/video inference, perceptual output quality, 8-view identity/anatomy/camera consistency, Godot editor PBR save/reopen/export, or physical low-entry Android RAM/frame-time/thermal profiling. These remain open acceptance gates under issues #104, #105, #107 and #36. Mungil issue #30 remains open for staged Web IDE lifecycle and toolchain gaps.
- Main remains unchanged. No PR or issue is closed by this checkpoint.


## 2026-12-28 — Combined PR #119 / #120 integration branch

- Integration branch: `integration/qengine-pr119-pr120-reconcile`, based on PR #119's gameplay-intent work and now carrying PR #120's Visual Lexicon changes.
- Reconciled shared source contracts: `server.ts` now retains safe gameplay-refinement validation and uses the same engine quality profile to select online Visual Lexicon tier; `src/App.tsx` retains offline genre clarification and safe user-facing errors while passing the quality profile into offline generation and Asset Studio; `offlineGameGenerator.ts` retains manual shooter/boss-shooter mechanics while integrating negation-aware role tags, quality-tier mapping and bounded Visual Lexicon receipts.
- Preserved both test suites in `src/lib/offlineGameGenerator.test.ts`; copied the PR #120 non-overlapping canonical modules, tests, Asset Studio integration and documentation into the integration branch.
- PR #121 was a mergeability probe with PR #120 as head and the integration branch as base; GitHub reported conflicts. It is closed without merge. The reconciled combined tree is tracked by Draft PR #122 against `main`; keep #119/#120 unmerged and do not merge parent PRs independently.
- Main remains unchanged. The combined branch must pass all six workflow families on its exact head before it can be considered for promotion. Manual gates remain open for real model output, perceptual 8-view quality, Godot PBR round-trip and physical low-entry Android profiling.


## 2026-12-28 — PR #122 Mungil UI/E2E and asset capability reconciliation

- Combined integration delivery remains Draft PR #122 on `integration/qengine-pr119-pr120-reconcile`; `main` remains unchanged. PR #121 was only a conflict probe and is closed without merge.
- On the previous exact head `533b828c2c6b05ccc42c631b363beb715c36df04`, five workflow families passed and Chromium desktop/mobile E2E failed only because the Mungil test still expected verbose internal bytecode status text. The runtime result assertions (38 and 6) had already passed. Updated the compile assertions to the concise UI message; then removed technical implementation details from ordinary Mungil status copy for source, bytecode, WASM, typed JSON import and minification. Compiler/runtime behavior is unchanged; developer inspection remains available separately.
- Added regression assertions for the concise status contract. Exact-head CI must be read from the latest PR #122 head after all source, test and documentation updates; prior SHA results must not be carried forward.
- Asset capability audit found a cross-layer gap. Legacy game attachments recognize PNG/WebP/GIF/SVG, atlas formats, GLB/glTF/FBX, OGG/WebM/MP4/MP3/AAC/MIDI/WAV. Project Asset Library import currently allows only PNG/WebP/GIF/SVG/MP3/OGG/WAV. Project ZIP bundle currently allows PNG/WebP/GIF/SVG/MP3/OGG/WAV/JSON. The typed asset contract includes JPEG/MP4/WebM/GLB/glTF/FBX but omits AAC/MIDI. `.tscn` is generated in the Godot export path, not a Project Asset Library import format; ZIP is a transport container, not a media format.
- Detailed matrix and staged acceptance requirements are recorded in `docs/QENGINE_ASSET_FORMAT_ACCEPTANCE_MATRIX.md` and issue #36. Do not widen picker or bundle allowlists until each format has matching signature/parser, safe preview, persistence, dependency and export/round-trip tests. In particular, preserve MIDI as distinct from encoded audio; inspect WebM tracks rather than treating every WebM as audio; package or deterministically reject glTF external dependencies; do not claim FBX/TSCN end-to-end support from extension recognition alone.
- Next gates: exact-head six-workflow CI; review the updated Mungil status tests; then stage asset intake/ZIP support by format family with bounded sizes, parser security and mobile memory budgets. Live local model inference, eight-view perceptual review, Godot editor PBR save/reopen/export, Web IDE lifecycle/persistence and physical low-entry Android profiling remain manual acceptance gates.


## 2026-12-28 — Current AAC integration status (PR #122)

- Branch: `integration/qengine-pr119-pr120-reconcile`; current implementation/test checkpoint before this ledger update: `28c80a1e6e79d4c8f4e45c848ab30be76f4f65cb`; PR #122 remains Draft/open; `main` unchanged.
- AAC ADTS support is implemented across the existing typed asset contract, Project Asset Library intake, structural validation and project ZIP export/import. No new dependency or parallel subsystem.
- Targeted import/manifest/ZIP tests passed in the Validate workflow on preceding code/test head `717ae6269b8543584c39bc98ac40500352333282`. Root build/typecheck and production Docker/API/MCP/security checks also passed on that head.
- Initial Chromium E2E exposed two stale `accept` attribute assertions in `tests/root-app.spec.js` (expected old list without `.aac`; actual picker correctly exposed `.aac`). Updated both assertions exactly; no tests or checks were weakened. Fresh six-workflow CI on the updated exact head and this documentation head is pending.
- Lighthouse on the preceding code/test head passed all three runs: Performance 99/99/99; Accessibility/Best Practices/SEO 100 each; LCP 1,894.8/1,880.4/1,901.6 ms; CLS/TBT 0; unused JS 54,318 B (62.13% below baseline); Firebase Auth guest-route transfer 0 B. These results are historical for that SHA and are not a substitute for the pending exact-head rerun.
- AAC scope is raw ADTS `.aac`; MP4/M4A AAC is not included. Browser/device codec playback remains unverified. MIDI remains separate and is not yet supported by Project Asset Library or project ZIP.
- Do not close issue #36 or claim universal asset support. Continue with exact-head CI, update issue #36 with evidence, then implement MIDI as a separate bounded format slice using the canonical SMF parser/validator.


## 2026-12-28 — AAC ADTS exact code/test head verified

- Exact code/test/documentation head tested: `1f01afd9bc760595e6b1162a64b1426cde88d24f` (PR #122, branch `integration/qengine-pr119-pr120-reconcile`). All six GitHub Actions workflows passed on this same SHA: Validate QEngine Web `52278320412`; Chromium desktop/mobile E2E `52278320380`; Build and deploy QEngine Web `52278320400`; Agent API Container `52278320406`; MCP Bridge `52278320408`; Secret Scanning `52278320425`.
- Chromium E2E: 29 passed; project-scoped IndexedDB asset-store tests passed; root React mobile/game/offline E2E passed; Godot 4.8 headless export validation passed.
- Three-run Lighthouse acceptance passed: Performance 98/97/99 (median 98); Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100; LCP 2,052.3/2,131.9/1,896.9 ms (median 2,052.3 ms); CLS 0/0/0; TBT 0/102/0 ms; unused JS 54,318 B (62.13% below 143,445 B baseline); guest-route Firebase Auth transfer 0 B.
- Production site build succeeded. GitHub Pages deployment step was skipped by the PR workflow; no production deployment is claimed.
- AAC ADTS Project Asset Library import, manifest MIME/kind and ZIP byte-for-byte round-trip regression tests passed as part of the canonical asset-manifest validation. The two stale mobile E2E picker assertions were updated to the canonical `.aac` allowlist; all 29 E2E tests now pass.
- Remaining AAC acceptance gap: real playback compatibility on browser/device codec combinations, especially low-end Android, is not established by header/ZIP tests. MIDI SMF remains a separate future slice; do not mark it supported by Project Asset Library until structural validation and round-trip tests exist.
- PR #122 remains Draft/open and mergeable; branch is 151 commits ahead of `main`, 0 behind. `main` unchanged; issue #36 remains open. No merge or promotion performed.
- This ledger/log update is documentation-only; it will trigger a fresh PR workflow set. Treat the new documentation head as the current exact-head checkpoint and verify its checks before any merge decision.

---

## 2026-12-28 — Space Boss Shooter browser fallback regression

- **Scope:** Issue #118, provider-free offline generation path. Existing classifier and shooter runtime are retained; this slice adds browser-level coverage rather than introducing a second generator or runtime.
- **Commit:** `a343b5f8efe7ef01b92e6578b100f8660637e428` on `integration/qengine-pr119-pr120-reconcile`; PR #122 remains the sole Draft integration PR. Branch comparison at this checkpoint: 189 commits ahead / 0 behind `main`; `main` remains `d86052716b06577143fcc22fda04293c2aae2529`.
- **New E2E case:** forces the API-unavailable fallback with a Space Boss Shooter brief containing incidental HUD tile wording; checks generated iframe genre `Arena Shooter`, touch/keyboard firing guidance, multi-phase boss guidance, canvas mount, touch pointer input, and absence of matching-tile controls.
- **Exact-head workflows:** Validate QEngine Web PASS (`52295754827`); Build and deploy QEngine Web production build/artifact PASS (`52295754927`, Pages deploy/smoke skipped by PR policy); Secret Scanning PASS (`52295754926`); MCP Bridge PASS (`52295754890`); Agent API Container PASS (`52295754913`).
- **Chromium E2E:** run `52295754882` was cancelled twice during runner/container initialization before the test suite started. A third attempt is queued as job `161731354757`; no E2E pass is claimed yet. Retry after runner initialization is required.
- **Remaining #118 gates:** full behavioral proof of enemy-wave progression and boss defeat/phase transitions, gameplay acceptance across supported/unsupported genre fixtures, capability/coverage reporting, human playtesting, and physical low-entry Android input/performance/thermal/recovery.
- **Tracking:** PR #122 and issue #118 received progress comments. Issue #118 remains OPEN. No issue closure, merge, deployment, branch deletion or history rewrite. Treat the queued E2E result as pending and rerun all six workflows after any subsequent commit.


## 2026-12-28 — Project Asset Library MIDI guidance correction

- Scope: small frontend correctness/accessibility slice; reused the existing canonical SMF inspector, preview player, asset manifest, persistence and ZIP paths. No new media subsystem or duplicate parser introduced.
- Source commit: `5a41b90c39451a209011152c9a0c89c0d1d2548c` updates the Project Asset Library helper copy. The old copy incorrectly stated that MIDI playback was unavailable even though the existing bounded oscillator preview and Play/Stop controls were implemented.
- Regression test commit: `97e9f77c0b79636e956450caef4b783df0530e15` adds a Chromium E2E assertion for the corrected user-facing helper text while preserving the existing MIDI import, preview Play/Stop, ZIP manifest and byte-for-byte round-trip assertions.
- The new text is concise and user-oriented: it describes adding image/audio/MIDI assets and accurately indicates that a simple MIDI preview is available. It avoids exposing parser/format implementation details.
- Verification status: implementation and E2E assertion committed; fresh exact-head CI has not yet been inspected. Do not claim this slice tested/passed until all relevant exact-head workflows finish.
- Capability boundary unchanged: MIDI preview is a bounded simple oscillator preview (not General MIDI/soundfont playback); MIDI remains event data, not recorded audio. No new format acceptance is implied.
- PR #122 remains the sole Draft integration PR; issue #36 remains OPEN. No merge, issue closure, production deployment, branch deletion or history rewrite.


## 2026-12-28 — Firebase SDK session restore after first paint (Issue #96)

- Scope: close the startup gap where a valid Firebase SDK-persisted Google session could remain undiscovered when the non-secret local UI session mirror was absent. No new auth store or parallel session mechanism was introduced.
- Source commit: `5e52a8008af879709891bbcc1e52f2287cef866e` updates `src/App.tsx`. When Firebase public configuration is present, the dynamically imported Auth bootstrap now runs after a short 1.8-second post-render delay if no immediate auth workflow is active. Redirects, a known persisted UI session, login modal, pending protected generation, and explicit cloud/account tabs still initialize immediately.
- Test commit: `853181f909ee1572ac7f1a0baaf91017da647fea` updates the auth lazy-loading E2E contract; follow-up test commit `6d07a6ced434c2ec191cfc42e69176ed522eed99` removes an obsolete assertion that Firebase must remain unloaded throughout guest gameplay. The guest shell remains independent of the Auth chunk; preset loading remains intent-driven.
- Verification: Build/Deploy `52315726840`, MCP Bridge `52315726927`, and Secret Scanning `52315726810` passed on earlier source/test head `853181f909ee1572ac7f1a0baaf91017da647fea`. Validate `52315726875` and Agent API `52315726898` were still running at last inspection; E2E `52315726876` was cancelled during runner setup. The final docs-inclusive head will require its own complete six-workflow run; no exact-head pass is claimed here.
- Remaining #96 acceptance: verify configured Firebase startup with a real persisted SDK session, Android OAuth redirect completion, signed-in generation and Guest gating; physical-device behavior remains unverified. Keep issue #96 open until evidence is recorded.
- Current source/test head before this documentation update: `6d07a6ced434c2ec191cfc42e69176ed522eed99`. PR #122 remains Draft/open; `main` unchanged. No merge or production deployment.


## 2026-12-29 — Boss Shooter acceptance-driver correction (Issue #118)

- Previous exact head `f88e7b75c65e6df14d3b7b1dc3867f1c9d058c5b`, run `52340928778`: 5/6 workflow families passed; the single failure was the root-mobile Space Boss Shooter acceptance. IndexedDB, PWA, security, build, MCP bridge, agent API, validation and three-run Lighthouse gates passed in that run.
- Playwright telemetry recorded `kills=8`, `bossPhases=[1,2,3]`, `bossDefeats=0`, `lives=0`, `enemyDamage=0`, `hostileDamage=3`, `difficulty=1`. Screenshot showed the test driver at the arena edge, outside the boss hitbox.
- Corrective test commit `54ed166754ac6b965fcdff3d1767b795b48b9a1a`: move test actor to 45% arena height and preserve the boss firing lane whenever a candidate stays outside the 20px collision envelope; only use an out-of-lane dodge when all boss lanes are unsafe. No victory requirement changed and no production damage tuning was made.
- Current status: this new head must complete its own exact-head six-workflow CI. Keep PR #122 Draft/open; leave `main` untouched; issue #118 OPEN until boss defeat, wave 2, remaining lives and no game-over are all observed.


## 2026-12-29 — Boss Shooter E2E acceptance and asset matrix update

- Verified code/test head: `5595be6e48ee3e0e4e75e93567a92e58fbc784d6`.
- All six exact-head workflows passed: Build/Deploy artifact `52358701365`; Validate `52358701381`; Secret Scanning `52358701497`; MCP Bridge `52358701350`; Agent API Container `52358701432`; Chromium E2E `52358701579`.
- Browser acceptance: root React desktop/mobile/game/offline suite 32/32; IndexedDB asset-store and PWA browser test steps passed; Godot 4.8 headless fixture smoke passed without script/runtime error. Space Boss Shooter phase 1/2/3, boss defeat, wave advance, remaining lives and no-game-over now pass with the original acceptance assertions preserved.
- Lighthouse (three runs): Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100; LCP median 1,879.22 ms (runs 1,984.96/1,878.97/1,879.22 ms); CLS/TBT 0; unused JS 54,265 B (62.17% below baseline); guest-route Auth 0 B.
- Test-driver correction commit: `54ed166754ac6b965fcdff3d1767b795b48b9a1a`. Failure telemetry previously showed the player outside the boss hitbox; the driver now keeps the firing lane unless every candidate is within the actual 20px collision envelope. No production difficulty/health/damage tuning or test waiver.
- Updated `docs/QENGINE_ASSET_FORMAT_ACCEPTANCE_MATRIX.md` in commit `88d713a97a384ff0157ce508c05012ecbdbb2f42`. It now records exact-head evidence and retains the truthful intake limits: PNG/WebP/GIF/SVG/MP3/OGG/WAV/ADTS AAC/MIDI; JSON project bundle metadata only; no JPEG/video/3D/TSCN end-to-end Project Asset Library claim.
- **Next exact-head gate:** the matrix, development log and this ledger update create a new docs-inclusive branch tip. Re-run six workflows on that final tip. Do not carry prior CI forward.
- Keep PR #122 Draft/open and `main` unchanged. Issue #118 remains OPEN for physical Android testing; #36 remains OPEN for incomplete import/preview/round-trip formats. No production deployment or issue closure.


## 2026-12-29 — P0 Prompt-to-Game exact-head verification checkpoint

- **Verified source head:** `3cac4ef0cfda9c15964e6014016a72252ac62d7e` on `integration/qengine-pr119-pr120-reconcile`; PR #122 targets `main` at `d86052716b06577143fcc22fda04293c2aae2529`. PR remains Draft/open and mergeable. No merge, deployment, branch deletion, or history rewrite.
- **Exact-head CI:** all six workflow families completed successfully: Build/Deploy artifact `52372651410` (Pages deploy/smoke correctly skipped by PR policy); Validate `52372651450`; Secret Scanning `52372651423`; MCP Bridge `52372651534`; Agent API Container `52372651440`; Chromium desktop/mobile E2E `52372651413`.
- **Browser evidence:** E2E job `161992577621` completed; legacy PWA suite 38/38; root React mobile/game/offline Playwright suite 32/32; Godot 4.8 headless fixture smoke and three-run Lighthouse threshold step passed. Lighthouse values on this exact head: Performance 98/99/98 (median 98), Accessibility/Best Practices/SEO 100 each, LCP 1,999.66/1,896.19/1,971.84 ms (median 1,971.84 ms), CLS 0, TBT 0, unused JS 54,265 bytes (62.17% below 143,445-byte baseline), guest-route Firebase Auth transfer 0 bytes.
- **P0 gameplay contract inspected:** genre preflight rejects missing/unsupported/conflicting primary genres instead of silently substituting; explicit primary genre wins over incidental HUD/tile mentions; negated genre mentions are ignored. Space Boss Shooter contract includes mobile touch-drag movement + hold-to-fire, desktop WASD/arrows + Space, player projectiles, bounded projectile collections, enemy wave progression, boss health and phases 1/2/3, boss defeat and wave advance. Browser acceptance asserts the real generated iframe runtime state, not only plan/title metadata; the test driver preserves a valid boss firing lane and does not weaken production combat settings.
- **Issue #118 status:** automated code/browser/CI acceptance is green on the verified head, but issue remains OPEN because physical low-entry Android (including itel A70) input, memory, frame pacing, thermal and resume/recovery validation cannot be truthfully certified by hosted Chromium. Also retain human gameplay/UX acceptance before closure. No claim of physical-device verification.
- **Release gate:** do not merge #122 or close #118 until physical Android evidence is recorded and a final exact-head CI is green after any follow-up changes. Keep `main` unchanged.


## 2026-12-29 — Prompt-to-Game semantic contract expansion

- **Verified source head:** `32aa394166d2555aaef0570123f6b9c3e33bc7eb` on `integration/qengine-pr119-pr120-reconcile` (PR #122).
- Expanded deterministic prompt evidence across genre, objectives, mechanics, scenes, game/scene/model dimensions, visual style, audio, camera, physics, NPC/AI, HUD, UI and input/output.
- Added broad hybrid-genre vocabulary. The offline fallback still generates only its existing supported archetypes; newly recognized unsupported genres now receive an explicit `unsupported-primary-genre` clarification instead of silently becoming a generic game.
- Split game dimension from scene and model dimensions. A 2D game can request 3D character models or scenes without the entire runtime being silently changed to 3D. Ambiguous primary game dimensions return HTTP 422 and require clarification.
- Extended Universal Game DNA with scene profiles, scene transition references, model-dimension intent, camera behaviors, input-device bindings and multimodal output channels; validators now check those contracts.
- The canonical DNA compiler now feeds both AI Assist and the main browser/Godot generation prompt. The generation brief includes domain-specific requirements and unresolved decisions; it explicitly distinguishes schema validation from runtime proof.
- **Exact-head CI:** 6/6 workflow families passed: Validate, Build/Deploy artifact, Secret Scanning, MCP Bridge, Agent API Container and Chromium desktop/mobile E2E. Production deployment remains skipped under PR policy.
- Browser evidence: IndexedDB 10/10; legacy PWA 38/38; root React mobile/game/offline 32/32; Godot 4.8 headless fixture passed. Three-run Lighthouse: Performance 99/99/99; Accessibility, Best Practices and SEO 100/100/100; median LCP 1,907.53 ms; CLS 0; TBT 0; unused JS 54,265 B (62.17% below baseline).
- **Remaining acceptance gates:** the offline runtime is not yet a universal runtime for every recognized genre; 3D/Godot and cross-dimensional asset generation still need per-genre generated-artifact acceptance; NPC AI, physics, scene transitions, HUD/UI and audio must be verified in actual generated games rather than only semantic DNA; physical low-entry Android and human gameplay acceptance remain outstanding. Keep PR #122 Draft/open, issue #118 open, and `main` unchanged until those gates are proven.
 

### Follow-up — explicit primary-genre fidelity validation (source head `3f29bfabcf44d9cf9083b597244b7df1b280302d`)

- Added a primary-genre contract to generated payload validation for explicit requests across shooter, puzzle, runner, tower defense, survival arena, platformer, racing, sports, fighting, stealth, horror, adventure, strategy, city builder, card battler, visual novel, rhythm, MOBA, battle royale, party, idle and simulation.
- The contract selects the earliest explicit genre phrase and rejects a generated payload whose declared genre contradicts it. A horror *theme* does not override an explicitly requested shooter; puzzle-like UI decoration does not override an explicit racing game.
- Existing shooter runtime checks remain stricter: manual firing/projectiles and boss/wave behavior still require their runtime evidence. Other genres currently receive primary-label fidelity checks, not complete mechanics/runtime proof; per-genre behavioral validators remain a release gate.
- Exact-head CI for `3f29bfabcf44d9cf9083b597244b7df1b280302d`: 6/6 workflows PASS; IndexedDB 10/10; PWA 38/38; root React E2E 32/32; Godot 4.8 headless PASS. Lighthouse three-run scores: Performance 98/99/99 (median 99), Accessibility/Best Practices/SEO 100 each; median LCP 1,898.19 ms; CLS 0; TBT approximately 0 ms; unused JS 54,265 B (62.17% below baseline).
- Remaining gaps are unchanged: complete genre-specific runtime behavior, full offline genre coverage, actual generated 3D/Godot and asset acceptance, NPC AI/physics/audio/camera/HUD/UI/IO runtime proof, and physical low-end Android/human gameplay acceptance.


### Follow-up — genre-specific gameplay evidence and boss acceptance stability (source head `5b5eac0ccacee002e6b4e5824e633dd0f619d721`)

- Added genre-specific runtime evidence and control checks for the recognized primary-genre contracts (puzzle, runner, tower defense, survival arena, platformer, racing, sports, fighting, stealth, horror, adventure, strategy, city builder, card battler, visual novel, rhythm, MOBA, battle royale, party, idle, simulation, action RPG, roguelike, metroidvania, sandbox, MMO, co-op and educational). Payloads that merely declare the right genre but omit minimum genre-specific runtime markers or controls are rejected.
- Shooter keeps its stricter manual-fire/projectile/boss-wave contract. Secondary theme/UI mentions do not override the primary genre (e.g. horror game with shooter mechanics; puzzle-themed racing HUD).
- Added tests for mismatched genre labels, missing puzzle loop, missing racing controls, tower defense runtime evidence, horror-vs-shooter priority, and RPG/roguelike/sandbox/co-op contracts.
- Fixed the Space Boss Shooter browser acceptance driver: dodge candidates remain within the boss hitbox, the center firing lane is considered, and the player is positioned to preserve reaction time. Production combat difficulty/health/damage settings were not weakened.
- Exact-head CI: 6/6 workflow families PASS; IndexedDB 10/10; PWA 38/38; root React mobile/game/offline E2E 32/32; Godot 4.8 headless PASS. Lighthouse median Performance 99; Accessibility/Best Practices/SEO 100; median LCP 1,899.12 ms; CLS 0; TBT 0; unused JS 54,265 B (62.17% below baseline).
- **Acceptance boundary:** marker-based runtime checks are stronger than genre-label checks but are not proof of correct gameplay behavior. Full deterministic gameplay simulation, per-genre interaction/goal completion, generated 3D artifact quality, audio playback, NPC decision execution, physics/camera/HUD/UI and physical Android testing remain open.
