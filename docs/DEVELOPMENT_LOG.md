## 2026-12-29 — Low-RAM local AI worker concurrency hardening

- Audit scope: `src/lib/localAiRuntimePolicy.ts` and its focused unit tests, targeting Android devices with constrained physical RAM.
- Finding: worker concurrency previously depended only on logical CPU count. A browser reporting more than four cores could receive two concurrent workers even when its reported memory was 4 GiB or less, or when explicit low-RAM mode was enabled. Logical CPU count must not override the memory safety profile.
- Fix: force one worker when low-RAM mode is enabled or reported device memory is at most 4 GiB; retain two workers only for higher-memory devices with more than four reported cores. Existing model-size budgets, local-only restrictions, WebGPU opt-in and rules-only fallback remain unchanged.
- Regression tests: assert one worker for 2-GiB and 4-GiB class profiles and low-RAM mode even with 16 logical cores; preserve two-worker behavior for supported higher-memory devices; preserve one-worker behavior for unknown hardware.
- Commits: source `dd785c7a6cbcebfe6f17951eb0d408a37f702a61`; tests `583131646e186bacf540004c6bd4b29fbb0d17f6`; test expectation correction `b0217f0ffec0b3c476e44fd9dfd2bf8acc27bf84`.
- Validation: source and test files re-fetched from the integration branch and inspected. Full exact-head CI has not yet been confirmed for the final commit `b0217f0ffec0b3c476e44fd9dfd2bf8acc27bf84`; do not mark this change CI-verified until the workflow runs are inspected.
- Device acceptance: no physical itel A70 run was performed in this pass. This policy change reduces concurrency risk but does not prove absence of OOM, ANR, thermal throttling or frame drops on hardware.
- Governance: PR #122 remains Draft/open; `main` unchanged; no merge, branch deletion or history rewrite.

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

## 2026-12-28 — Prompt genre preflight false-conflict hardening

- Updated the canonical offline prompt preflight so a secondary puzzle-like HUD/UI mention cannot be mistaken for a second primary game genre because of a distant conjunction.
- Preserved clarification for genuinely coordinated primary alternatives such as “shooter and puzzle game”.
- Added regression coverage for both cases in `src/lib/offlineGameGenerator.test.ts`; source and tests committed on the existing integration branch. No duplicate generator, parser, dependency or provider was introduced.
- Exact head: `028d6dade911f43a28032150daeb4579e5ba9d81`.
- Validate PASS (`52295725224`): planning adapter 410/410, world documents 48/48, offline-video kernel 14/14, Gemini client 2/2, canonical asset/identity/import/bundle/graph/references 78/78. New tests pass (subtests 381–382).
- Build/Pages artifact PASS (`52295725078`); Secret Scanning PASS (`52295725106`); MCP Bridge PASS (`52295725124`); Agent API Container PASS (`52295725196`). Pages deploy/smoke skipped by PR policy.
- Chromium desktop/mobile E2E (`52295725127`) was cancelled before any test step started, including after retry. Do not count as passed; browser-level evidence for this head remains pending.
- PR #122 stays OPEN/DRAFT; main unchanged. Issue #118 remains OPEN. No production deploy, physical-device acceptance, issue closure or merge.
- Next: investigate E2E cancellation, secure successful exact-head browser validation, then continue Firebase session restoration (#96) and media/3D/TSCN acceptance.

---

## 2026-12-28 — MIDI preview integration and exact-head CI

- Added Project Asset Library MIDI preview using existing parser/Web Audio helper; bounded to 30 seconds and 128 note events; user-gesture AudioContext resume; cleanup on asset change/unmount.
- Added canonical `midi` preview mode in asset type/manifest validator, preserved it in ZIP bundle, and added parser, manifest, bundle and browser E2E coverage. Kept MIDI event-data distinct from native audio and General MIDI/soundfont playback.
- Replaced raw unknown asset error-code fallback with user-facing text.
- Source/test head: `8e347595c0cf62ae7dd3918cbd2ccac3ce5511d4`; PR #122 remains Draft/open, 184 commits ahead / 0 behind `main`; main unchanged.
- Six exact-head workflows passed: Validate `52291002978`, Build/Deploy artifact `52291002813`, Secret Scanning `52291002827`, MCP `52291003069`, Agent API `52291002973`, Chromium E2E `52291002958`.
- Tests: 408 planning adapter, 48 world documents, 14 offline-video kernel, 2 Gemini client, 78 asset-manifest/identity/import/bundle/graph/references; IndexedDB 10/10; PWA 38/38; root React E2E 30/30; Godot headless; shared Redis; all Lighthouse/Web Vitals thresholds.
- Lighthouse: Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100; LCP median 1,932.839 ms; CLS/TBT 0; unused JS 54,318 B (62.13% below baseline).
- Pages artifact built; deployment/smoke skipped by PR policy. No production deployment, physical device acceptance, or all-issues completion claimed.
- Docs synchronization is a new head and needs exact-head CI before promotion. All 24 non-PR issues remain open pending acceptance.

---

## 2026-12-28 — Exact-head CI verification and release-gate reconciliation

- Verified pre-documentation integration head: `d89d8e7c0c66d566f97d4c73ac257a4f457f1623` on `integration/qengine-pr119-pr120-reconcile`; PR #122 remains Draft/open, 168 ahead / 0 behind `main`, mergeable. Main remains `d86052716b06577143fcc22fda04293c2aae2529`.
- All six exact-head workflows passed: Validate `52287334008`; Build/Deploy artifact `52287334052`; Secret Scanning `52287333978`; MCP Bridge `52287333958`; Agent API Container `52287334005`; Chromium E2E `52287333860`.
- Browser and runtime checks: IndexedDB 10/10, legacy PWA 38/38, root React 30/30, Godot 4.8 headless validation; shared Redis rate-limit integration across two app instances passed.
- Lighthouse (three runs): Performance 99/98/99 (median 99); Accessibility, Best Practices and SEO 100; LCP median 1,873.17 ms; CLS/TBT 0; unused JS 54,318 B, 62.13% below baseline.
- Build and GitHub Pages artifact succeeded; deploy/smoke stage was skipped by PR policy. This does not establish live deployment or production API availability.
- Issue state: 24 non-PR issues remain open pending their own acceptance; PRs #119/#120 are closed unmerged as superseded; #122 remains the only open PR and stays Draft. No merge, issue closure, branch deletion, or physical-device acceptance.
- Remaining manual/functionality gates are enumerated in `docs/WEB_EXECUTION_LEDGER.md` and `docs/QENGINE_ASSET_FORMAT_ACCEPTANCE_MATRIX.md`; the matrix explicitly distinguishes MIDI event-data import from playback and format recognition from supported Project Library intake.
- This is a documentation-only continuation. It does not add runtime code. The resulting documentation commit must receive its own exact-head CI before merge consideration.

---

## 2026-12-28 — Reconcile stale completion-checklist authority

- Scope: documentation consistency only; align the completion checklist with current PR #122 governance.
- Files changed: `docs/QENGINE_WEB_COMPLETION_CHECKLIST.md`.
- Commit: `bc29d34787a6f4462db3b26e7969569b439f4e86`.
- Tests: documentation-only change; final exact-head CI must be rechecked after all documentation writes.
- Runtime/source implementation: unchanged in this session.
- Production deployment/device acceptance: not performed or claimed.
- Next: verify final PR head and all six workflows; continue unresolved format, gameplay, local-model, Firebase/API and physical low-RAM Android acceptance gates.

---

# QEngine Web Development Log

This file is the persistent handoff record for future QEngine work. Update it after every meaningful repository change, test, deployment attempt, or decision. Read this file before starting a new development session to avoid repeating completed work.

## Current integration checkpoint — 2026-12-28 11:31 UTC

- **Repository:** `bowoheru37-crypto/QEngine`; default branch `main` unchanged.
- **Single active PR:** [#122](../pull/122), Draft/open, branch `integration/qengine-pr119-pr120-reconcile`; verified code/test head `9e91c2e4aafdfd671637c679ac4ac6d96960f089`. Branch is 162 commits ahead / 0 behind `main`; mergeable; no merge performed.
- **PR consolidation:** #119 and #120 closed as superseded; their branches and histories preserved. PR #122 is the only open PR.
- **Issue tracking:** all 24 open non-PR issues received issue-specific status comments; #36 body includes the updated format matrix and MIDI scope. Issues remain open where acceptance is incomplete.
- **MIDI SMF:** distinct `kind=midi`, `format=midi`, `audio/midi`; accepts `.mid` and `.midi`. Bounded SMF 0/1 + PPQN validation; ZIP byte-preserving round-trip; no false browser-playback claim. Chromium test covers import, preview state and ZIP export.
- **Exact-head CI:** all six passed on `9e91c2e4aafdfd671637c679ac4ac6d96960f089`: Validate `52284689506`, Build/Deploy `52284689365`, Secret Scanning `52284689352`, MCP `52284689299`, Agent API `52284689291`, E2E `52284689287`.
- **Browser tests:** IndexedDB 10/10; legacy PWA 38/38; root React 30/30; Godot 4.8 headless export validation passed.
- **Lighthouse:** Performance 99/99/98; Accessibility/Best Practices/SEO all 100; LCP 1,900.5/1,932.8/2,094.9 ms; CLS 0; TBT 0.5/3/0 ms; unused JS 54,318 B (62.13% reduction); guest-route Auth bytes 0.
- **Documentation-head CI:** all six workflows also passed on documentation head `c90da2fb7509040aac9d8cbb2769b5c9c2f0ab45`: Validate `52285445679`; Build/Deploy `52285445693`; Secret Scanning `52285445716`; MCP `52285445650`; Agent API `52285445740`; E2E `52285445783`.
- **Documentation-head browser evidence:** IndexedDB 10/10; legacy PWA 38/38; root React 30/30; Godot 4.8 headless validation passed. Lighthouse: Performance 98/99/98 (median 98); Accessibility/Best Practices/SEO 100; LCP 2,051.3/1,896.2/1,983.1 ms (median 1,983.1 ms); CLS 0; TBT 0/0/0 ms; unused JS 54,318 B (62.13% below 143,445 B baseline); guest-route Auth bytes 0.
- **Production boundary:** build succeeded; Pages deploy step skipped by PR policy. No production deployment or live Express API is claimed.
- **Remaining acceptance:** AAC real playback; MIDI player/synthesis; GLB/glTF/FBX Project Library preview/dependency packaging; WebM/MP4 import; safe TSCN parser; physical itel A70 low-RAM/thermal/recovery; local diffusion live model/perceptual quality; Godot editor PBR save/reopen; Firebase physical Android session recovery; production API hosting/monitoring/rollback.
- **Next:** keep PR #122 Draft; implement only evidence-backed missing asset capabilities; add adversarial and mobile recovery tests; do not merge, deploy, delete branches or remove history.

---

## Project focus and working rules

- Active scope (2026-12-14): QEngine Web Asset Pipeline / Project Asset Library in the root Vite/React application, including project graph persistence and transfer. Keep Prompt Studio and PWA regression coverage intact.
- Defer Godot native, Android, desktop, and engine compilation work unless the owner changes scope.
- Primary repository: https://github.com/bowoheru37-crypto/QEngine
- Active application: root Vite/React application (`src/`) with Express API (`server.ts`).
- Legacy fallback only: `apps/qengine-prompt-studio/`; retain until migration and release gates are complete.
- Default branch: `main`
- Prefer the GitHub connector for repository inspection and changes; use the connected browser for real UI verification when available.
- Never report tests, browser checks, Pages publication, or deployment as successful unless the corresponding run or live site has been verified.
- After each work session, append date, scope, files/commits changed, exact checks and results, blockers, and next actions here.

## Product summary

QEngine is a browser-first game creation studio built as a root Vite/React PWA with an Express API, Gemini generation/refinement, Firebase-backed optional saves, Arcade, Prompt Studio, and an optional Godot Web project/export path. The active UI is maintained in `src/`; the static app under `apps/qengine-prompt-studio/` is a legacy fallback retained until feature parity and production migration gates pass. Native Android/desktop engine builds remain deferred.

## Repository history and verified milestones

### Earlier repository work (from the project handoff)

- PR #1, titled "File terapan ke repository main", was squash-merged into `main`; merge commit: `bd1a4af7ddb43d11b7d4b520534a7ee14c008531`.
- Godot source extraction workflow was added; recorded successful Actions run: `48999766735`. This is historical only; Godot is out of current scope.
- Web/source validation workflow was added; recorded successful run: `48999912483`, with both Prompt Studio static checks and Godot source Python syntax job passing at that time. Godot job is not a current web acceptance criterion.
- Later web hardening and Pages deployment workflow changes were recorded at commit `78dae95a47affbbc01c021e71e1df1fd92f94f05` (see current audit below).

### Historical static-app audit — 2026-12-13 (superseded by root React app)

Repository files inspected through GitHub connector on `main`:

- `README.md`
- `apps/qengine-prompt-studio/index.html`
- `apps/qengine-prompt-studio/app.js`
- `apps/qengine-prompt-studio/styles.css`
- `apps/qengine-prompt-studio/sw.js`
- `apps/qengine-prompt-studio/manifest.webmanifest`
- `.github/workflows/validate-qengine.yml`
- `.github/workflows/deploy-qengine-web.yml`

Findings:

- Current app is a no-build static site; no server/API is required for prompt generation.
- Existing JS handles defaults, live prompt generation, localStorage exceptions, copy fallback, TXT export, theme persistence, install prompt, and service-worker registration.
- Existing service worker precaches the app shell, deletes old caches on activation, claims clients, uses network-first navigation with cached index fallback, and avoids cross-origin requests.
- Existing CSS includes responsive breakpoints, visible focus styling, reduced-motion handling, and narrow-screen refinements.
- Manifest currently declares one SVG icon. Add and validate conventional 192x192 and 512x512 PNG icons (and maskable variants where appropriate) before claiming broad installability.
- Static validation checks syntax, manifest, icon/local references, CSS font-import policy, and service-worker offline policy.
- The deployment workflow calls `actions/configure-pages@v5` with `enablement: true`, then uploads `apps/qengine-prompt-studio` and deploys Pages.
- Pages deployment attempt run `49000272336` failed at "Configure GitHub Pages"; job log explicitly reports: `Create Pages site failed. Error: Resource not accessible by integration`. The upload and deploy steps were skipped. This is a GitHub permission/site-enablement blocker, not a passing deployment.
- Earlier reported web validation on commit `78dae95a47affbbc01c021e71e1df1fd92f94f05` passed. Re-run validation after future changes.
- No real browser E2E test, Lighthouse run, assistive technology test, or live Pages URL has been verified in this session.
- No open PR was found in the previous repository check; PR #1 is already merged. Continue to check current PR status before opening/merging new PRs.

## Research baseline

Use official primary references as the default implementation standard; re-check them when beginning related work.

- MDN PWA best practices: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices
- MDN PWA caching: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching
- web.dev PWA getting started: https://web.dev/learn/pwa/getting-started
- web.dev caching: https://web.dev/learn/pwa/caching
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C WCAG 2.2 quick reference: https://www.w3.org/WAI/WCAG22/quickref/
- web.dev Core Web Vitals thresholds: https://web.dev/articles/defining-core-web-vitals-thresholds
- Core Web Vitals "good" targets at the 75th percentile: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1.

Apply these standards pragmatically:
- Responsive/reflow at 320 CSS px and 200% zoom; keyboard access and visible focus; semantic labels and live status; contrast; touch target minimums per WCAG 2.2 AA.
- PWA installability: valid manifest, suitable icon sizes, HTTPS, service worker, sensible start URL/scope, install experience.
- Offline behavior: precache only essential same-origin app-shell assets; explicit versioning and stale-cache cleanup; avoid caching non-GET, cross-origin, or sensitive responses; provide meaningful offline fallback.
- Performance: measure rather than guess; aim for Core Web Vitals good thresholds (LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75).

## Known blockers / risks

1. **GitHub Pages enablement:** Actions token could not create the Pages site. Repository owner/admin may need to enable Pages and select "GitHub Actions" in Settings → Pages, or grant the necessary workflow permissions. Re-run deployment after enablement and verify the actual published URL.
2. **Install icon coverage:** manifest currently uses SVG only; add conventional PNG icons for wider install support.
3. **Testing gap:** static CI is not a substitute for browser testing on Android Chrome and desktop browsers. Add automated browser smoke/E2E checks and manually verify touch, keyboard, offline, install, copy, download, theme, and storage.
4. **Accessibility/performance evidence:** run Lighthouse or equivalent and record scores/field data; do not infer compliance from CSS alone.
5. **Privacy:** drafts are stored in browser localStorage. Explain local-only behavior and handle quota/unavailable storage gracefully.

## Prioritized next steps

1. Resolve GitHub Pages enablement with repository owner/admin; re-run `Deploy QEngine Prompt Studio`; confirm the actual site URL and HTTP response.
2. Add 192x192 and 512x512 PNG PWA icons, update manifest, and validate icon files and maskable purpose.
3. Add browser-based smoke/E2E tests (prefer Playwright in GitHub Actions) for generation, checkbox/select changes, reset, copy fallback, TXT export, theme persistence, local draft restore, and offline navigation.
4. Verify on narrow viewport (320/360 CSS px), Android Chrome, and desktop browser; test keyboard navigation and zoom/reflow.
5. Run Lighthouse and capture performance/accessibility/PWA results; optimize only based on findings.
6. Review PWA cache strategy, update UX, and offline messaging; ensure updates do not leave users on stale assets.
7. Keep README and this log synchronized with actual behavior and verified deployment state.

## Session entry template

```md
### YYYY-MM-DD — short task title

- Scope:
- Files changed:
- Commit / PR:
- Tests run and exact result:
- Browser/device verification:
- Deployment status / URL:
- Blockers:
- Next action:
```

## 2026-12-13 — Repository handoff and web quality audit

- Scope: establish durable project history and research baseline; inspect current web project and CI/deployment status.
- Files changed: `docs/DEVELOPMENT_LOG.md` (this file).
- Repository inspection: completed for the files listed in "Current audit".
- Tests run in this session: no new tests; historical static validation result noted above. Deployment failure logs inspected.
- Browser/device verification: not performed.
- Deployment status: blocked at GitHub Pages site creation due integration permissions; no verified live URL.
- Blockers: Pages site enablement/permission, icon coverage, browser E2E and Lighthouse evidence.
- Next action: resolve Pages configuration, then add PNG icons and automated browser smoke tests.


### 2026-12-13 — Make development history discoverable

- Scope: make the persistent handoff log easy to find from the repository landing page.
- Files changed: `README.md` now links to `docs/DEVELOPMENT_LOG.md`.
- Commit: `41c374542fca37fca81be0fe84d412fd5cf25db2`.
- Tests run: documentation-only change; no app tests were triggered by this README edit.
- Browser/device verification: not performed.
- Deployment status: unchanged; GitHub Pages remains blocked pending site enablement/permissions.
- Next action: continue from the prioritized next steps above; update this log with every further code/test/deploy action.


### 2026-12-13 — PWA hardening, browser E2E automation, and first successful Pages publication

- Scope: continue web/PWA only; do not resume Godot native/Android work.
- Files added:
  - `apps/qengine-prompt-studio/icon-maskable.svg`: opaque full-bleed icon designed with central safe area for maskable use.
  - `package.json`, `playwright.config.js`, `tests/prompt-studio.spec.js`: Playwright test setup and browser tests.
  - `.github/workflows/e2e-qengine-web.yml`: Chromium desktop + Pixel 7 emulation test workflow.
- Files updated:
  - `apps/qengine-prompt-studio/manifest.webmanifest`: explicit app id/scope/categories; SVG standard and maskable icon declarations.
  - `apps/qengine-prompt-studio/sw.js`: cache bumped to v3, includes maskable icon, deletes only old QEngine-owned caches (does not delete unrelated origin caches), awaits cache writes.
  - `package.json`: Playwright pinned to compatible stable range `^1.66.0`.
  - E2E workflow: removed npm cache configuration because no lockfile is committed yet.
- Commits:
  - Manifest: `c647bdbb2cec2f72325ea12971ab8eebde049203`
  - Maskable icon: `1a3d3264f60172137b00926622130e70066dfc19`
  - Playwright package: `0f2ff813dd2d675df7342ebbd39854c77a565a82`
  - Browser config: `2a05907517b5b620d6ed196cc042703fc41aa2f2`
  - E2E tests: `8214781cb122d229ee7e148ab102085d7a061ac5`
  - E2E workflow: `f504dc9f9c492863507af11bd66ed789f7f87ed4`
  - Service worker: `b2053690c522ab20df56dd393caf83117b1fb43d`
  - Playwright stable version + CI cache correction: `bd888a1fbb2c14da367a8afc0de0f9e60176892f`, `628542d627d3759a0ad4a602ce2a2779428b2315`
- Validation: GitHub Actions static validation passed for commit `628542d627d3759a0ad4a602ce2a2779428b2315`, run `49001192643`.
- E2E: workflow run `49001192642` was running; Chromium install was in progress at last check. Earlier E2E attempts were cancelled by subsequent rapid commits, not test failures. Check final run status and repair any real failures.
- Deployment: GitHub Pages deployment run `49001164479` completed successfully. Both package and publish jobs succeeded. Job log reports the published URL: https://bowoheru37-crypto.github.io/QEngine/
- Browser verification: connected browser extension could not be accessed from this chat context. Web open and container network probe were also unavailable; deployment success is verified from GitHub Actions job log, but live HTTP content was not independently fetched.
- Research: Playwright official docs support Chromium/WebKit/Firefox and mobile device emulation; MDN documents manifest icon sizes/purpose and maskable safe-zone guidance; GitHub docs confirm Pages source must be set to GitHub Actions. See links in the assistant response for citations.
- Known remaining work: verify final Playwright run; add raster 192x192/512x512 icons if needed for broader platform coverage; add true live-site smoke and Lighthouse audit once browser/network access is available; improve offline test coverage.
- Next action: inspect run `49001192642`; if successful, record result. Then independently verify the published site in a connected browser and run Lighthouse.


### 2026-12-13 — Playwright E2E and static validation passed

- Scope: verify the browser automation added in the previous entry and document how to run it.
- Browser E2E: GitHub Actions run `49001192642` completed successfully. Desktop Chromium and Pixel 7 emulation executed 18 tests total; all 18 passed in 6.2 seconds.
- Static validation: run `49001192643` completed successfully on commit `628542d627d3759a0ad4a602ce2a2779428b2315`.
- Deployment: Pages run `49001164479` succeeded and published `https://bowoheru37-crypto.github.io/QEngine/`; deployment log recorded "Reported success!" and the evaluated environment URL.
- Files changed: README now includes Playwright local test instructions and describes desktop/mobile browser CI.
- README commit: `1f6f6be71ac7aa04afde903cff753a61b890d7d0`.
- Live browser check: still not independently performed; connected browser extension context is unavailable in this chat. Treat Actions deployment success and E2E CI as verified, but do not claim direct manual inspection of the public page.
- Next action: verify the live Pages site in a connected browser; run Lighthouse/accessibility audit; consider conventional PNG 192/512 icons if Android install diagnostics show they are needed.

 
### 2026-12-13 — PWA, offline UX, and accessibility optimization (CI pending)

- Scope: web/PWA only. Read this log and inspected current app, CSS, service worker, manifest, test suite and deployment workflow before editing.
- Changes in this commit series:
  - Add 192x192 and 512x512 PNG icons plus a 512x512 maskable PNG; retain SVG fallbacks.
  - Add Apple touch icon, app metadata, Open Graph description/title, canonical URL and safer external-link rel attributes.
  - Add keyboard skip link and semantic fieldset/legend groups for device and quality checkboxes.
  - Respect operating-system color preference unless a user-selected theme is saved.
  - Fix overlapping toast timeouts and improve PWA install feedback/error handling.
  - Add custom Indonesian offline fallback; service worker cache v4 precaches fallback and raster icons, preserves unrelated caches, and distinguishes uncached routes from app-root navigation.
  - Extend Playwright tests for offline fallback, icon dimensions and axe-core WCAG A/AA checks.
  - Add Lighthouse audit execution and report artifact upload to the E2E workflow; scores remain unmeasured until CI runs.
- Code commits: `8bc2d80`, `0acc7ae`, `7c8b924`, `e513040`, `b029e0a` (full SHAs available in GitHub history).
- Validation: pending Actions after all files are committed. Do not claim tests or audit passed until verified.
- Browser/device verification: automated CI only; manual real Android/desktop verification remains pending.
- Deployment: pending Pages workflow after commit.
- References: MDN PWA best practices (https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices), web.dev PWA checklist (https://web.dev/articles/pwa-checklist), and web.dev performance audit (https://web.dev/articles/performance-audit).
- Next: inspect Actions, fix actual failures, review Lighthouse JSON and artifact; then verify live deployment.


### 2026-12-13 — Accessibility fixes and Lighthouse baseline verified

- Final app commit tested: `9289b579563624ad8ea2c3e8d61766dc4645c23e`.
- CI run `49002607402`: **success**. Playwright executed 22 tests across desktop Chromium and Pixel 7 emulation; all 22 passed in 7.2 seconds. Coverage includes generation, persistence, selections, reset, theme behavior under system preferences, TXT download, manifest/icon requests, 320px reflow, service worker/offline fallback, and axe accessibility scan.
- Accessibility findings fixed during this pass:
  - System color scheme made the theme test assumption invalid; test now verifies both light/dark starting states and persistence.
  - Light theme muted text and the quality card needed stronger foreground/background contrast.
  - Prompt preview is a scrollable region and now has keyboard focus plus an accessible region label.
  - Final axe-core WCAG A/AA scan passed on desktop and mobile projects.
- Lighthouse CI completed successfully in run `49002607402`. Lab scores on the local static CI server:
  - Performance: **100**
  - Accessibility: **100**
  - Best Practices: **100**
  - SEO: **100**
  - FCP: 0.9s; LCP: 0.9s; TBT: 0ms; CLS: 0.004.
  - These are Lighthouse lab results from CI's localhost environment, not real-user field metrics or a measurement on a physical Android device.
- Lighthouse HTML/JSON report artifact: `qengine-lighthouse-report`, artifact ID `16629275072`, available until 2026-12-26.
- Static validation run `49002607353`: **success**.
- GitHub Pages deployment run `49002607396`: **success**; published URL https://bowoheru37-crypto.github.io/QEngine/
- README updated with test, axe, and Lighthouse commands.
- Manual physical-device/browser inspection: not performed. The public Pages URL could not be independently fetched by the available browser/search surface in this session. Playwright CI emulation is verified, but is not a substitute for a real Android phone check.
- Next actions: verify install prompt and offline launch on a physical Android Chrome device; check install icon appearance on launcher; monitor real-user performance if analytics/CrUX becomes available; consider Firefox/WebKit E2E matrix after Chromium baseline is stable.


### 2026-12-13 — Final PNG asset integrity verification

- Added Playwright assertions for PNG signature bytes and declared width/height in the manifest, not merely successful HTTP responses.
- Final E2E run `49002806416`: **success**, 22/22 tests passed in 8.8 seconds across desktop Chromium and Pixel 7 emulation. Lighthouse audit and report upload also succeeded in the same job.
- Final static validation run `49002806428`: **success**.
- Latest Lighthouse artifact: `qengine-lighthouse-report`, artifact ID `16628732267`; scores remain as recorded above (Performance 100, Accessibility 100, Best Practices 100, SEO 100) from the immediately preceding application-code audit. This test-only commit did not alter deployed app assets.
- App deployment remains the successful Pages deployment of application commit `9289b579563624ad8ea2c3e8d61766dc4645c23e`; later changes are test/docs only.
- Next: physical Android Chrome install/offline verification and real-user metrics; do not overstate emulated CI as physical-device certification.


### 2026-12-13 — Repository-aware prompt orchestration (implementation in review)

- Scope: web/PWA only. Audit the existing Prompt Studio and evolve its generator from a generic engineering prompt into an evidence-driven repository-aware workflow.
- Audit evidence:
  - Confirmed static, no-build browser application at `apps/qengine-prompt-studio/`; prompt generation is local and does not call a QEngine backend.
  - Inspected `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `offline.html`, root `package.json`, `playwright.config.js`, `tests/prompt-studio.spec.js`, and the static validation, E2E, and Pages deployment workflows.
  - Confirmed previous CI baseline: run `49002806416` (Playwright + Lighthouse) successful; run `49002806428` (static checks) successful; run `49002607396` (Pages build and deployment) successful. These are historical baseline results, not tests of this feature branch.
  - Confirmed no open PRs at the start of this work. PR #1 remains merged.
  - Key architectural limitation: static PWA cannot autonomously inspect a private repository, execute tools, or activate remote capabilities. It can collect user-provided context and generate a workflow for an authorized coding agent/developer. The UI and generated prompt now state this boundary explicitly.
- Implementation on branch `feat/repository-aware-prompt-workflow`:
  - `apps/qengine-prompt-studio/index.html`: add optional repository URL and repository context fields; warn users not to paste secrets.
  - `apps/qengine-prompt-studio/app.js`: persist/reset the new fields and include evidence-first repository discovery, capability inventory, architecture understanding, compatibility assessment, task mapping, implementation, verification, review, and handoff rules in generated prompts. When no context is supplied, the prompt requires direct repository inspection and prohibits fabricated inspection claims.
  - `apps/qengine-prompt-studio/styles.css`: style the repository intelligence section and light theme.
  - `tests/prompt-studio.spec.js`: add E2E coverage for repository context inclusion/persistence and no-context inspection safeguards.
  - `docs/REPOSITORY_AWARE_PROMPT_WORKFLOW.md`: document the workflow, capability activation contract, compatibility gates, security boundaries, and definition of done.
  - `README.md`: advertise repository-aware prompt generation.
- Test status: new branch changes have not yet been executed in CI at the time of this log entry. Do not claim the new tests pass until the PR workflow completes.
- Browser/device verification: pending CI; no new physical-device verification.
- Deployment: not deployed from this feature branch; merge to main is required.
- Known risks/next actions:
  1. Run GitHub Actions E2E and static validation for this PR; fix any real failures.
  2. Review generated prompt output and form persistence/reset behavior from the browser tests.
  3. Inspect PR diff and merge only after checks pass.
  4. Verify deployment and update this log with exact commit, run IDs, and outcome.
  5. Keep repository-aware workflow honest: actual repository inspection and capability activation depend on the connected coding agent's access and permissions; the PWA itself remains a local prompt generator.


- Additional PWA audit/fix on this branch:
  - Found that the service worker used global \`caches.match(request)\`, which can return a same-origin cache entry owned by another application on the same origin.
  - Bumped the QEngine cache namespace from v4 to v5 and scoped cache reads/writes to QEngine's own cache. Existing activation cleanup continues to delete only QEngine-prefixed old caches.
  - Added a Playwright regression test that seeds an unrelated cache and verifies the QEngine service worker does not serve that unrelated response while offline.
  - This additional E2E test is pending CI; no pass is claimed yet.


- PR review checkpoint:
  - Opened PR #2: https://github.com/bowoheru37-crypto/QEngine/pull/2 (\`Make Prompt Studio repository-aware\`).
  - Feature branch comparison: 16 commits ahead of \`main\`, 0 behind; 8 changed files. The branch includes all repository-aware prompt, documentation, test, and service-worker cache-isolation changes.
  - Latest inspected head: \`96b059715b91eb7014a55950b1e0d32967f88fb7\`.
  - GitHub Actions lookup for the PR head returned no workflow runs and the combined commit status returned no checks. This is not a passing result. Do not merge until CI is actually triggered and verified.
  - Connected browser access is unavailable in this ChatGPT context; no manual live-site inspection was performed.


- Local/connector-based pre-CI validation checkpoint:
  - JavaScript syntax parsing via V8 succeeded for \`apps/qengine-prompt-studio/app.js\`, \`apps/qengine-prompt-studio/sw.js\`, and \`tests/prompt-studio.spec.js\`.
  - \`manifest.webmanifest\` parsed as valid JSON and declared five icons.
  - All local HTML asset references and all five manifest icon files were confirmed present on the feature branch; PNG files were fetched as base64 to avoid text decoding.
  - Attempted a direct Git clone for full local Playwright execution, but the execution environment could not resolve \`github.com\` (DNS/network unavailable). No local E2E or Lighthouse execution is claimed.
  - GitHub Actions still reports no workflow runs or commit statuses for the current PR head. Browser E2E, Lighthouse, and deployment remain pending.


### 2026-12-13 — Final handoff checkpoint for PR #2

- Latest feature branch head before this log update: \`f555ec95234ebfa63a1ee35025e527d4186652dd\`.
- PR #2 remains open and mergeable; branch is 18 commits ahead of \`main\` and 0 behind. Eight files are changed.
- Verified in this session: JavaScript syntax parsing for app, service worker, and Playwright spec; manifest JSON parsing; existence of local HTML references and all manifest icons.
- Not verified: Playwright browser tests, Lighthouse run on this feature branch, live Pages fetch, and physical-device behavior. GitHub Actions currently returns no PR workflow runs/status checks, and direct network clone/live-page access failed in this execution context.
- Do not merge or claim production-ready until CI/browser validation is available and passes. Main branch and currently deployed site have not been changed by this PR.


### 2026-12-13 — Web Game Architect implementation

- Scope: web/PWA and browser-playable game prompt generation. Godot is included only as an optional HTML5/Web export engine; native Android/iOS and APK/AAB work remains deferred.
- Branch: `feat/web-game-prompt-studio-app` (based on current `main`).
- Application changes:
  - Replaced the mobile-app brief with a game brief covering genre, dimension, camera, player model, core loop/mechanics, input, orientation, browsers, art direction, performance and network/save.
  - Added deterministic technology advisor paths for Canvas, Phaser, Three.js/Babylon.js, DOM and explicit engine preference.
  - Added the Game Architect prompt compiler with game design, repository evidence, architecture, milestones, role-specific prompts, QA, performance, browser compatibility, release and handoff contracts.
  - Added conditional Godot Web workflow: source readiness, version/template checks, GDScript/Web export constraints, WASM/WebGL2, single-thread default, COOP/COEP for threaded exports, MIME/hosting and mobile-browser gates.
  - Updated PWA identity and cache version; replaced E2E tests with web-game workflows.
- Files changed: `apps/qengine-prompt-studio/index.html`, `app.js`, `sw.js`, `manifest.webmanifest`, `tests/prompt-studio.spec.js`, `README.md`; added `docs/WEB_GAME_PROMPT_STUDIO.md`.
- References checked: official Godot 4.8 Web export and Web compilation docs; official Phaser docs; official Babylon.js WebGPU support docs. Godot docs confirm WebAssembly/WebGL 2.0, Godot 4 C# web limitation, single-thread default recommendation and COOP/COEP requirements for threaded exports.
- Tests: updated Playwright suite is committed on the feature branch; not yet run in this session. No test pass is claimed until Actions reports the exact head as successful.
- Deployment: not deployed; changes are on feature branch.
- Important boundary: embedded Godot source is not a prebuilt editor or export template. No Godot build, web export, or game build has been run.
- Next: run CI, fix failures, review PR #4 (its current diff contains an obsolete native/mobile direction and must not be merged as-is), open implementation PR, then merge only after checks pass.


### 2026-12-13 — Repair E2E workflow package boundary

- Scope: fix the CI failure after the web-game PR was rebased against a newer main package manifest.
- Root cause: the E2E workflow ran `npm run test:e2e` from the repository root. The PR branch's historical root package manifest had that script, but the current main branch has a different application package manifest without it. The pull-request merge commit therefore correctly used main's root package, and E2E failed with `npm error Missing script: "test:e2e"` before any browser test executed.
- Changes: isolate browser-test dependencies in `tests/package.json`; install and invoke Playwright/Lighthouse from `tests/node_modules`; use `NODE_PATH` so the root Playwright config and test files can resolve the isolated test dependencies; update README commands; emit an HTML Playwright report alongside the GitHub Actions reporter.
- No app files or source archives were deleted. The existing app assets remain required by the manifest/service worker; the Godot ZIP remains the documented source archive for `engine/godot/`.
- Verification: pending GitHub Actions on this commit. Do not claim E2E or Lighthouse success until the new run finishes.
- References: Playwright official install, CLI, and webServer documentation; see https://playwright.dev/docs/intro, https://playwright.dev/docs/test-cli, and https://playwright.dev/docs/test-webserver.
- Next: verify both E2E and static validation, inspect Lighthouse artifact, then perform a fresh dependency/file usage audit before merging PR #5.


### 2026-12-13 — Align Playwright with main ESM package

- Follow-up audit found that the current `main` package declares `"type": "module"`, while the old Playwright config and test spec used CommonJS `require()`. This would have caused the next CI failure after isolating dependencies.
- Changes: move the runner config to `playwright.config.cjs` (CommonJS with explicit extension), convert the spec to ESM imports (resolved from `tests/node_modules`), update workflow path filters, and delete the obsolete `playwright.config.js`.
- Also corrected the multiplayer architecture recommendation wording and removed a duplicate repository-aware feature bullet in README.
- Verification: new CI run pending on the latest branch head. The prior E2E run was cancelled by subsequent commits and is not counted as a pass.


### 2026-12-13 — PR #5 merged, browser quality gates and Pages deployment verified

- Scope: complete the Web Game Architect Prompt Studio update on `apps/qengine-prompt-studio/`; retain the separate root Vite/React/Express/Firebase/Gemini application and all Godot source/archive material.
- PR: #5 merged by squash into `main`; merge commit `ce74cfe7dbf3f4b2d919e8a2a61e72b500126de4`.
- Root cause repaired: generated Godot guidance contained an unescaped JavaScript template-literal backtick, which prevented prompt generation. Corrected it and fixed the multiplayer recommendation wording.
- CI boundary repaired: E2E dependencies now live in `tests/package.json`, not the root app manifest. Playwright uses `playwright.config.cjs` plus ESM test imports compatible with the root package's `type: module`; the obsolete `playwright.config.js` was removed. Lighthouse runs even if browser tests fail (provided test dependencies installed), and HTML/JSON reports are uploaded.
- Final PR checks on head `d1c4a08940ece8a47e6bc1afcd9a3e2b4a7e637d`: static validation passed; Playwright desktop Chromium + Pixel 7 emulation passed **38/38**; Lighthouse passed with Performance 100, Accessibility 100, Best Practices 100, SEO 100. Lab metrics: FCP 1.1 s, LCP 1.2 s, TBT 0 ms, CLS 0.005; no Lighthouse run warnings. Artifact: `qengine-lighthouse-report`, ID `16636723009`.
- Post-merge verification on `main`, commit `ce74cfe7dbf3f4b2d919e8a2a61e72b500126de4`: static validation passed; Playwright passed **38/38**; Lighthouse passed with all four categories at 100. Post-merge lab metrics: FCP 1.1 s, LCP 1.1 s, TBT 0 ms, CLS 0.005; no run warnings. Artifact: `qengine-lighthouse-report`, ID `16636509458`.
- Deployment: GitHub Pages workflow run `49021363462` completed successfully. Deployment log reported `https://bowoheru37-crypto.github.io/QEngine/`. A direct HTTP fetch was not available from the inspection browser, so deployment success is verified from the GitHub Pages Actions result rather than a separate manual page inspection.
- Cleanup audit: all 11 files in `apps/qengine-prompt-studio/` remain referenced by the HTML shell, manifest, or service worker. Standard and maskable SVG/PNG icons have different contents and purposes; they are not duplicate files. Added ignore rules for Playwright reports, test results, Lighthouse artifacts, coverage and local audit output. Removed only the obsolete Playwright config. Retained `Compressedfile.zip` and `engine/godot/` because `SOURCE_ARCHIVES.md` and the import workflow identify them as the original and extracted source; they are not deployed with the PWA.
- Architecture boundary: the root Vite/React/Express/Firebase/Gemini application is a separate web surface and is not built or published by the current GitHub Pages workflow. README now documents this explicitly. No integration, replacement, or retirement decision was made in this task.
- Remaining verification boundary: Playwright uses Chromium desktop and Pixel 7 emulation; a physical Android/iOS device check and independent public URL fetch were not performed. Lighthouse numbers are local CI lab measurements, not field Core Web Vitals.
- Next: separately audit the root full-stack web application and decide whether/when to consolidate the two web surfaces. Do not delete either until that architecture decision is explicit.


### 2026-12-13 — SRC-first web/PWA consolidation authorized and started

- Owner direction: audit the complete repository, but make `src/` the single source of truth for the active web application. Consolidate the useful offline/PWA capability into the root Vite/React application; do not keep two independently maintained web products.
- Scope remains web/PWA and browser-playable game generation. Godot native compilation, Android, desktop, APK/AAB and native runner work remain deferred.
- Working branch: `feat/src-pwa-offline-godot3d-quality`, created from `main` at `d13598fd6c183da972e9cb76252a927bf378c361`. No application implementation or deletion is claimed at this checkpoint.
- Existing architecture evidence: root `src/main.tsx` mounts React but does not register a service worker; root `index.html` currently unregisters service workers and clears Cache Storage; `.github/workflows/deploy-qengine-web.yml` publishes only `apps/qengine-prompt-studio/`. The root app is Vite + React + Express and needs a compatible backend deployment; simply publishing `dist/` to GitHub Pages would break server-backed generation routes.
- Existing acceptance gap: current Playwright workflow targets the legacy static PWA, not the root React application. Root production build, root-app E2E, deterministic 360x740 game iframe interaction, runtime score progression, and Godot ZIP integrity are not yet verified.
- Godot packaging constraints already found: server subsystem matching can provide up to 16 module references, but persistence/ZIP paths have 12-module caps or omit Godot asset fields. A list of references/snippets must not be misrepresented as 16 complete Godot source modules.
- PR #6 (`security/firebase-api-key-hardening`) remains open and separate. The exposed Firebase browser key remains in historical Git commits; the repository owner must restrict/replace it and verify the new environment configuration. Do not put credentials in this log.
- Consolidation plan recorded in `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md`. Implementation will proceed in small reversible changes, with the old static PWA retained until React parity, offline behavior, build, E2E and deployment migration have been verified. Delete only proven-unused assets after reference and workflow checks.
- Required game acceptance fixture: deterministic generated Godot 4 3D project with `project.godot` configured for `gl_compatibility` and `msaa_3d=0`; scene containing `Node3D`, `Camera3D`, `WorldEnvironment`, and `DirectionalLight3D`; `shaders/mobile_fx.gdshader`; 16 correctly resolved engine module entries; ZIP round-trip validation; and browser test at portrait 360x740 with touch/keyboard controls, score exactly 0 → 135, and zero console/page/runtime errors. AI live-generation variability must not replace the deterministic regression fixture.
- Verification at this checkpoint: repository metadata and source files inspected through GitHub connector; no root build, root-app browser test, Godot runtime test, deployment, or game score test run is claimed.
- Next actions: (1) inspect React app routes/components, server API contracts, Firebase persistence and Godot ZIP builder end-to-end; (2) port required PWA behavior into root app/public and remove root SW-unregister/cache-clear code; (3) fix Godot 16-module persistence and complete ZIP contents; (4) add root build, deterministic fixture and 360x740 Playwright gates; (5) decide backend hosting and deployment only after API/security review; (6) retire legacy PWA only after all gates pass.


### 2026-12-13 — First root PWA integration slice

- Implemented on `feat/src-pwa-offline-godot3d-quality`: added root `public/manifest.webmanifest`, scoped `public/sw.js`, `public/offline.html`, SVG icons and 192/512/maskable PNG icons; linked the manifest and touch icon in root `index.html`; registered the root service worker from `src/main.tsx` in production only.
- Service-worker policy: app-owned versioned cache namespace; only same-origin GET navigation/build/PWA assets are eligible; `/api/*` and cross-origin requests are deliberately excluded; activation removes only older QEngine React shell caches, not unrelated origin caches. Navigation is network-first with cached app shell/offline fallback; build assets are cache-first.
- CI change: added a root React job to install the locked Bun dependencies, statically validate the root manifest/icon references and service-worker exclusions, then run `bun run build` (Vite production build + TypeScript check). Legacy PWA tests remain separate during migration.
- Validation status: source changes are committed on the feature branch; GitHub Actions has not yet run for this consolidation branch. Do not treat the CI job as passing until the PR head reports success. Offline browser behavior and React E2E are still pending.
- No legacy PWA files, engine sources, archives or workflows were deleted. No deployment target was switched.


### 2026-12-13 — React surface integration, complete source-module packaging and deterministic E2E added

- React integration: the root app now exposes Generator, Prompt Studio, Arcade and Godot Explorer through one navigation surface. Previously isolated PromptStudioView, ArcadeView and GodotExplorerView are lazy-loaded from the root app. The iframe score bridge now accepts messages only from the active game iframe, clamps numeric scores, and displays the current score.
- Cloud round-trip: game records now preserve dimension, Godot asset factory script, shader, export preset and up to 16 unique module paths. Firestore rules and `firebase-blueprint.json` were aligned; optional new fields remain backward-compatible with older documents.
- Godot 3D ZIP contract: export now rejects incomplete 3D bundles unless project.godot selects `gl_compatibility` with `msaa_3d=0`, the scene includes Node3D/Camera3D/WorldEnvironment/DirectionalLight3D, asset script and spatial shader are present, and 16 unique safe module paths are available.
- Full engine source packaging: added `POST /api/godot/modules`, restricted to the known indexed candidate paths, exactly 16 unique files, per-file size limit 1 MiB and total response limit 2 MiB. ZIP export now retrieves and copies the full contents of those 16 files under their original `engine/godot/` paths, preserving file headers, and writes an explicit module manifest. The selected baseline 16 source files total approximately 350 KB in the current repository tree. The endpoint and ZIP behavior still require the deterministic E2E run to pass.
- Deterministic browser regression: added `playwright.root.config.cjs` and `tests/root-app.spec.js` for production app tests at portrait 360x740. The fixture mocks game generation, exercises keyboard and touch score events (0 → 135), validates Godot 4 project settings/scene nodes, and inspects ZIP contents for 16 full source files. A second test checks service-worker-controlled offline reload. The existing legacy PWA tests remain active during migration.
- CI evidence: on PR #7 head `8e6d02923a8aaf5fbbc746df90e5cd9d7a8d2e0a`, the root production Vite build, TypeScript check, manifest/icon validation and root service-worker static policy job passed (Actions run `49027659756`). The expanded E2E run `49027659760` was still in progress at this checkpoint; do not claim Playwright, offline, ZIP, Lighthouse or 0-error acceptance until its final result is inspected.
- Build optimization: secondary views and ZIP tools were changed to lazy/dynamic imports in response to the initial large-bundle warning. Confirm final chunk sizes from the latest build logs.
- Deployment and cleanup: GitHub Pages workflow remains unchanged and still targets the legacy static app. No legacy files, Godot engine sources or source archives have been deleted. Backend hosting/security review remains a prerequisite to moving deployment.
- Next: inspect the expanded E2E result and fix all failures; verify complete module ZIP and actual Godot 4 project import/runtime; then complete backend security/deployment architecture review and only later retire the legacy PWA.


### 2026-12-13 — Firebase config consolidation on SRC-first branch

- Scope: remove the committed populated Firebase web config from the active consolidation branch and align it with environment-based Firebase initialization.
- Updated `src/firebase.ts`: reads Firebase browser configuration from `VITE_FIREBASE_*` variables, validates required values, and supports the configured Firestore database ID.
- Updated `.env.example`: documents public Firebase build variables and keeps `GEMINI_API_KEY` explicitly server-only.
- Deleted tracked `firebase-applet-config.json` from the consolidation branch.
- Commits: `51322b44efcbfafe12e50b1ee92e178234b859e9`, `a930fc67e0b99f0e5c7d6e214770fc1597650b9d`, `0d957bed68ec88bd0d1d4bbe1330974861df17d0`.
- Security boundary: Firebase browser API keys are public client configuration, not secrets. Repository owner must replace/restrict the historically exposed key in Google Cloud, configure production build variables, verify Firebase rules and auth domains, then disable the old key. Deleting the latest file does not erase Git history or third-party copies.
- Tests: commits just pushed; CI for the updated head must complete before marking the change verified. No claim of runtime Firebase connectivity.
- Remaining: verify all Firebase call sites and build/test environment; port/confirm Gitleaks workflow and security runbook; keep PR #7 Draft until all required CI and 360x740 real game/offline tests pass.


### 2026-12-13 — Consolidation acceptance checkpoint (PR #7 head 2608ca88)

- Root React is now the primary web application surface. Generator, Prompt Studio, Arcade and Godot Explorer are connected through root navigation; secondary views and Firebase/Cloud functionality are loaded on demand. The root PWA shell, offline fallback, manifest, service worker and install icons are in public/, with service-worker registration from src/main.tsx.
- Root page startup no longer performs background Firestore connectivity/public-Arcade reads. Firebase is loaded only when account or Arcade features are opened. The browser bundle's main entry is approximately 279.8 KB raw / 87.8 KB gzip; Firebase auth/Cloud is a separate deferred chunk.
- Firebase browser configuration is now read from VITE_FIREBASE_* build variables; firebase-applet-config.json is removed from the working tree and .env.example documents required variables. This does not erase the old key from Git history: project owner must restrict/replace it and verify HTTP-referrer/API restrictions. PR #6 overlaps on Firebase config files and must be reconciled before either PR is merged.
- Godot 3D ZIP validation now checks project.godot renderer=gl_compatibility and msaa_3d=0, Node3D/Camera3D/WorldEnvironment/DirectionalLight3D, assets script, spatial shader, 16 unique safe module paths and a complete Web export preset. The Web preset is generated by the server and includes the required preset.0.options section.
- POST /api/godot/modules only serves 1–16 unique paths from the indexed Godot candidate allowlist, rejects traversal/unindexed paths, caps each file at 1 MiB and total content at 2 MiB. The 3D ZIP now includes 16 complete source files under their original engine/godot/ paths and a manifest with sizes. The tested fixture includes all 16 actual source files; they are not merely path references.
- Deterministic Playwright coverage uses portrait 360x740 and a mocked generation stream. It validates the iframe score sequence 0 → 135 through keyboard and touch, zero captured console/page errors, ZIP contents, the real module-source endpoint, traversal rejection and offline service-worker reload. The live Gemini provider is not called in this deterministic test.
- Godot 4.8 stable headless runtime validation imports and runs the generated fixture project for 10 frames. The fixture loads a Node3D scene with Camera3D, WorldEnvironment, DirectionalLight3D, MeshInstance3D and the spatial shader. Runtime log contains only the Godot version banner; no ERROR or SCRIPT ERROR.
- Latest CI evidence: Validate QEngine Web run 49029696171 passed; QEngine Web E2E run 49029696407 passed. Legacy PWA Playwright 38/38; root React E2E 3/3. Root-app Lighthouse: Performance 91, Accessibility 100, Best Practices 100, SEO 100; LCP 2856 ms, TBT 0 ms, CLS 0.004. CI enforces performance >=85, accessibility/best-practices/SEO >=95, LCP <=3500 ms, TBT <=200 ms and CLS <=0.1.
- Remaining production blockers: public generation routes still require robust rate limiting and DNS/IP-based SSRF hardening; deployment needs a host that supports the Express API (GitHub Pages cannot host it); historical Firebase key must be restricted/replaced; live Gemini smoke tests require a repository secret and cost controls. Legacy PWA files/deploy workflow remain until feature parity and deployment migration are proven. No broad cleanup or Godot source deletion was performed. Native Android/desktop builds remain deferred.


### 2026-12-13 — API abuse and reference-URL hardening checkpoint

- Added in-memory per-client-IP request limits: generation (shared bucket across standard and streaming endpoints) 8 requests/10 minutes; refinement 12/10 minutes; TTS 12/10 minutes; Godot source retrieval 30/10 minutes. Responses include RateLimit headers and Retry-After on HTTP 429. Buckets expire and are bounded to avoid unbounded process memory growth.
- Added TRUST_PROXY_HOPS (default 0) so req.ip only trusts explicitly configured reverse-proxy hops. Operators must set the exact trusted hop count for their hosting topology; do not blindly trust arbitrary X-Forwarded-For headers.
- Replaced the previous string-prefix URL checks with asynchronous validation: only HTTP/HTTPS, no credentials, maximum URL length 2048, block local/internal hostnames, reject non-global IPv4/IPv6 and reserved ranges, resolve DNS and reject the hostname if any returned address is not globally routable.
- Added deterministic E2E coverage for private IPv4/IPv6/metadata targets and rate-limit exhaustion (12 accepted invalid refinement requests followed by HTTP 429).
- Latest CI on head 05c6d519452a1600ec3cb71c813e7b73622dca9f: Validate QEngine Web run 49030598900 passed; QEngine Web E2E run 49030598902 passed. Legacy Playwright 38/38; root React/API/PWA/Godot tests 5/5; Godot 4.8 headless passed. Lighthouse: Performance 92, Accessibility 100, Best Practices 100, SEO 100; LCP 2700 ms, TBT 0 ms, CLS 0.003.
- Security limitation: rate limiting is process-local and resets on restart; multi-instance production needs a shared store or edge/WAF rate limiting. URL DNS validation is defense-in-depth because the upstream Gemini URL-context provider resolves the hostname independently; it cannot fully pin the provider's DNS resolution. Strict production should use a domain allowlist or a controlled fetch proxy that resolves and pins public addresses.

### 2026-12-13 — PR #6 security integration and roadmap continuation

- Scope: continue the authorized SRC-first browser/PWA consolidation. No native Android/desktop work and no destructive archive or engine-source cleanup.
- PR #6 (security/firebase-api-key-hardening) was reviewed and squash-merged after its validation, E2E and Gitleaks workflows completed successfully. Merge commit: a6cd187ef97486feaf3c0b616aabef6d59c8acd3.
- Security changes integrated: populated Firebase config removed from the current tree; src/firebase.ts reads Firebase web configuration from VITE_FIREBASE_* variables; .env.example and docs/SECURITY_FIREBASE.md describe browser visibility, key restriction/replacement, Auth domains, rules validation and historical exposure; .github/workflows/secret-scan.yml scans full Git history.
- PR #7 branch feat/src-pwa-offline-godot3d-quality was synchronized with the security merge using a two-parent merge commit 39cdccdd66f906402bf36cccf9ae2a737db70e38. This preserves the app work and incorporates PR #6 ancestry/files without discarding either side.
- Documentation was brought into line with the consolidated architecture: README now identifies root src/ and server.ts as the active full-stack application, describes the retained Pages fallback, local build/test commands and deployment limits. The roadmap now records P0–P4 as implemented/CI-verified, P5 as partially implemented and P6 as intentionally gated.
- CI quality gate expanded: .github/workflows/validate-qengine.yml now runs bun run lint after the production build/typecheck, in addition to static PWA checks.
- PR #7 baseline acceptance before the new documentation/CI commits: Validate run 49030821153 success; E2E run 49030821161 success. E2E completed the legacy and root browser suites, Godot 4.8 stable headless fixture check and Lighthouse threshold job. Recorded baseline Lighthouse: Performance 91, Accessibility 100, Best Practices 100, SEO 100; LCP approximately 2.9 s, TBT 0 ms, CLS 0.004. The exact latest PR head must be revalidated after the commits recorded above; do not reuse the baseline as proof for the new head.
- PR #8 (refactor/unify-web-pwa-src) was not merged. It is based on the old main and deletes PromptStudioView, ArcadeView and GodotExplorerView, which are imported by the consolidated src/App.tsx using React.lazy. Those files are live dependencies in this architecture, not unused files. Its large replacement of this development log also removes useful handoff history. Keep PR #8 in draft and port only independently re-proven safe changes.
- Deployment inventory: the connected Render workspace has no services; the connected Vercel team has no project linked to this repository. GitHub Pages still targets apps/qengine-prompt-studio/ and must not be pointed at the root static dist because the Express API is required.
- Production blockers still requiring external owner action: restrict/replace the historically exposed Firebase browser key in Google Cloud; configure and test production Firebase values/Auth domains/rules; provide server-only GEMINI_API_KEY and authorize a cost-limited live smoke test; select/provision an Express-capable host and configure secrets/CORS/health checks/rollback; add shared rate limiting or edge WAF for multi-instance hosting; close Gemini URL-context DNS TOCTOU with an allowlist or controlled DNS-pinned fetch; complete physical-device browser checks.
- Cleanup decision: keep legacy PWA assets/workflow, Compressedfile.zip, SOURCE_ARCHIVES.md, engine/godot/, third-party notices, tests and all currently imported React views. Delete only after reference, build, CI and deployment evidence establishes that the content is no longer required.
- Next: inspect the latest PR #7 head and its triggered CI results; fix failures if any. Keep it draft until release gates that depend on production hosting and owner-controlled credentials are addressed.

### 2026-12-13 — main consolidation and production server hardening

- PR #7 (root React application, Express API and integrated PWA) merged to main in squash commit 9160341b262726bf521182f2d8dd59ad80b8d51e. GitHub Pages remains on apps/qengine-prompt-studio/; the new root app was not accidentally published as static-only content.
- Post-merge main checks passed: Validate run 49032342730, Secret scanning run 49032342780, and QEngine Web E2E run 49032342930. E2E completed 38 legacy tests, 5 root tests, Godot 4.8 stable headless validation and Lighthouse: Performance 94, Accessibility 100, Best Practices 100, SEO 100; LCP 2556 ms, CLS 0.004, TBT 0 ms.
- PR #8 was closed as superseded. Its component deletions were unsafe because src/App.tsx imports PromptStudioView, ArcadeView and GodotExplorerView. Its safe lint step had already been ported into the merged validation workflow. No components were deleted.
- A further deployment-readiness audit found that the Express server hard-coded port 3000, which would prevent managed hosts from injecting their assigned PORT. It also found that /api/godot/source lacked the route limit applied to the bulk module endpoint.
- PR #9 merged as squash commit d136742344573edc2cac6d41b7d8f2069174ca2f. server.ts now reads and validates PORT (default 3000), and /api/godot/source is limited to 30 requests per IP per 10 minutes.
- Added acceptance tests: Validate workflow starts production Express on PORT=4175 and verifies /api/health; root Playwright sends 30 source reads then verifies the next receives HTTP 429.
- PR #9 latest-head validation passed: Validate run 49032486490 (build/typecheck, lint, static PWA checks and PORT smoke), Secret scan run 49032486387, E2E run 49032488227. Browser tests: 38 legacy + 6 root passed; Godot 4.8 stable headless passed; Lighthouse Performance 92, Accessibility 100, Best Practices 100, SEO 100; LCP 2706 ms, CLS 0.004, TBT 0 ms.
- Production gates remain unchanged: no Express-capable host configured; Pages remains legacy static; owner must restrict/replace historic Firebase key and set production Firebase values; Gemini key/live smoke require owner secret and cost limit; process-local limits need shared enforcement for multiple instances; arbitrary URL-context SSRF requires DNS-pinned controlled fetch or allowlist; physical-device testing remains required before release.
- Keep PR #8's deleted components, legacy Pages app, archive, Godot source and license notices. No destructive cleanup is justified until production parity is verified.

### 2026-12-13 — P5 shared rate limiting and reference URL restrictions

- Added optional Upstash Redis REST-backed atomic rate limiting using a Lua INCR/PEXPIRE script. When configured, every app instance shares the same per-IP/per-route window; Redis failures return 503 rather than silently falling back to local counters.
- Added REQUIRE_SHARED_RATE_LIMIT=true startup enforcement for production, paired-credential validation, and strict TRUST_PROXY_HOPS validation (integer 0–10).
- Production Gemini URL-context now rejects all reference URLs unless the exact normalized hostname is present in REFERENCE_URL_ALLOWED_HOSTS. IP-literal hosts are rejected, and public DNS resolution must still return only globally routable addresses. This reduces exposure but does not pin Gemini provider-side DNS; keep the allowlist short/trusted or disable URL-context until a controlled fetch proxy is available.
- Added a CI integration test that starts two independent QEngine server processes against a mocked Redis REST endpoint, alternates 8 allowed generation requests between instances, then verifies the ninth request is rejected with HTTP 429. Added production unapproved-host rejection to root E2E.
- Production is still not deployable until the owner provisions real Upstash credentials, a trusted reference hostname allowlist, Firebase/Gemini configuration and an Express-capable host. No live production credentials were added to the repository.

### 2026-12-13 — Render Docker staging preparation

- Added a multi-stage Bun Dockerfile. The build stage compiles the root React PWA with public VITE_FIREBASE_* build arguments; the runtime stage includes Express, built assets, and the required 81 MB engine/godot source tree. Gemini and Upstash credentials are runtime-only and are not Docker build args.
- Added .dockerignore to exclude Git history, tests, docs, the legacy static app, node_modules, artifacts and the large repository ZIP from the build context while preserving the engine source required at runtime.
- Added render.yaml for a free Singapore staging web service with autoDeployTrigger=off and /api/health health checks. All Firebase/Gemini/Upstash values are manual; no secrets or service provisioning are included.
- Added docs/DEPLOYMENT_RENDER.md with the staging sequence, environment variable contract, trusted proxy caveat, Firebase key restriction requirement, and explicit instruction not to promote free staging as production.
- Added CI Docker build and container health smoke test. No Render resources have been created or approved; the connected workspace currently has no web services or Key Value stores.

### 2026-12-13 — Firebase Firestore rules validation

- Audited firestore.rules and found isValidModuleList only validated the first list element. Replaced it with per-index validation for all 16 permitted entries; every module must be a bounded engine/godot path, contain only allowed path characters, and reject consecutive-dot traversal.
- Added maxItems=16 and an engine path prefix constraint to the Firebase data blueprint schema.
- Added firebase.json emulator configuration and tests/firestore.rules.spec.js using @firebase/rules-unit-testing 6 with Firebase SDK 13. Coverage includes default-deny, verified/unverified users, owner-only private game writes, public reads, score ownership, and malicious/non-string/wrong-root module entries.
- Added a dedicated GitHub Actions workflow with Java 21 and Node 24.12 for the Firestore Emulator Suite. The test uses a demo project and no production credentials.
- Production Firebase key rotation/restriction, authorized domains, live auth verification and any enabled Storage rules still require owner-side project access.

### 2026-12-13 — P5 merged and main revalidated

- PR #11 merged as 20bc65d627914712a23f587ce3e991cb08a6c02a. Shared Redis rate limiting uses an atomic Lua counter; configured Redis outages fail closed. Production reference URLs require exact host allowlisting.
- PR #12 merged as c9481bd6116c68d6d05b94679a2b043bf59007ec. Added production Bun Docker image, .dockerignore, Render free Singapore staging Blueprint (auto-sync off) and deployment runbook. Docker container health and Godot source tree passed CI.
- Render Blueprint exs-dcf0qtt6e07s73b5rl7g is registered, but its first plan returned need_payment_info. No Render web service or Key Value resource was provisioned or approved.
- PR #13 was closed as superseded; PR #14 merged as 7f9f11d7d1563fb6d66d1f76ca8d1fa718c07ba0. Firestore rules now validate every Godot module entry and the Emulator suite passes 4/4.
- Main post-merge CI on 7f9f11d7d1563fb6d66d1f76ca8d1fa718c07ba0 passed: Validate 49061257222, Secret scan 49061257266, Firebase Rules 49061257250 and E2E 49061257271. Browser coverage: 38 legacy + 6 root tests; Godot 4.8 headless passed; Lighthouse 94/100/100/100; LCP 2556 ms, CLS 0.004, TBT 0 ms.
- Production release remains blocked by owner-managed Firebase key restriction/rotation and authorized domains, live Gemini key/cost budget, Upstash credentials, Render billing/plan approval, real-device verification and a controlled SSRF-safe URL fetch strategy. P6 legacy cleanup remains deferred until production parity and rollback are proven.

### 2026-12-13 — Prompt Studio brief orchestration repair (PR #16)

- Scope: align Prompt Studio with the active browser-first product and prevent loss of user requirements between brief compilation and game generation.
- Repository baseline: `main` at `7cf50903650f6dbe3834745ca79aece36d07a248`; active source is `src/`, not the legacy static app.
- Findings: the Prompt Studio handoff previously sent only project, goal and features, silently dropping repository URL/context, technology, target devices, design and quality priorities. Its defaults and technology options also emphasized native/mobile stacks outside the current phase.
- Changes in PR #16: browser-first defaults; self-contained Canvas 2D / vanilla WebGL JavaScript stack choices aligned with installed dependencies; optional Godot Web technology choice; complete structured engineering brief; editable repository context; migration of saved native-stack selections; semantic labels associated with inputs; explicit Godot export intent; separate browser-only response schema and generation path that skips Godot embeddings/source indexing unless requested; browser-only refinement with its own response schema; Godot ZIP export disabled when no Godot artifacts exist; browser target defaults in both API routes; complete self-contained HTML document and inline-script validation; 12,000-character prompt limit; robust SSE chunk/CRLF/final-frame parsing; deterministic Playwright regression coverage.
- Files changed: `src/components/PromptStudioView.tsx`, `src/App.tsx`, `server.ts`, `tests/root-app.spec.js`, `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md`, and this handoff log.
- Commit/PR: https://github.com/bowoheru37-crypto/QEngine/pull/16; squash-merged to `main` as `b088d38e8d2984dc8d782ec1f89910559bf26b23`.
- PR-head validation before merge: all four checks passed (Chromium desktop/mobile E2E, Prompt Studio static checks, root React production build/PWA checks, and repository/commit-history secret scan). No live AI/provider call is claimed.
- Remaining broader algorithm work: strengthen browser runtime/gameplay semantic validation; add real provider cancellation on SSE disconnect and coordinated request deadlines; validate optional Godot 2D/3D bundles and ZIP round-trip; verify mobile/desktop runtime behavior and performance; reconcile the roadmap's authoritative commit/branch references.
- Scope guardrail: do not remove `apps/qengine-prompt-studio/`, engine source, source archives, licenses or historical assets until reference and migration evidence supports retirement.


### 2026-12-13 — PR #16 merged and post-merge validation

- Scope: finish the approved browser-first Prompt Studio orchestration work and integrate it into `main`.
- PR #16: squash-merged successfully; merge commit `b088d38e8d2984dc8d782ec1f89910559bf26b23`.
- Pre-merge checks on the exact PR head `7811ff5e425f2c6981a37b703218038cf97716cf`: all four required checks passed — Chromium desktop/mobile E2E, Prompt Studio static checks, root React production build/PWA checks, and repository/commit-history secret scan. No PR review comments were present.
- Post-merge main checks: static checks passed; secret scan and Chromium desktop/mobile E2E were still in progress at the last poll; production build/PWA check was queued. Recheck exact merge-commit checks before declaring post-merge validation complete.
- Open PR inventory after merge: none.
- Deployment: not triggered or claimed. Existing hosting and production-secret blockers remain unchanged.
- Next: verify all post-merge checks; then continue runtime/gameplay semantic validation and coordinated generation cancellation/deadlines. Do not start native Android/desktop work or destructive cleanup.


### 2026-12-13 — MungilEngine headless integration boundary

- Scope: establish the requested UI-preservation rule and safe integration boundary; web/PWA only.
- User requirement: retain QEngine's existing visual presentation. Do not add Mungil tabs, navigation, panels, dashboards, toolbars, inspectors, settings or other permanent UI. Surface contextual UI only when a task cannot proceed safely without it.
- Repositories inspected: `bowoheru37-crypto/QEngine` and `bowoheru37-crypto/MungilEngine`.
- Findings: QEngine is the React/TypeScript/Vite + Express application with existing prompt, progress, preview/workspace, refinement and export flows. MungilEngine is a separate multi-platform project with its own React/TypeScript/Vite Studio, Android/Kotlin host, portable C99 and WebAssembly boundaries. It has overlapping prompt/planning/runtime/asset domain owners; wholesale merging would risk duplicate owners and duplicate UI.
- MungilEngine's `docs/ROADMAP_AND_STATUS.md` reports release disposition HOLD and incomplete production acceptance. Its repository did not expose `LICENSE`, `LICENSE.md` or `COPYING` at the inspected main branch. No source/assets/binaries have been copied or vendored.
- Added `docs/MUNGIL_ENGINE_INTEGRATION.md`: headless-only integration contract, canonical-owner mapping requirements, server-side adapter boundary, web-only scope, fallback, validation/security gates and explicit acceptance criteria.
- Branch: `feat/mungil-engine-headless-integration`.
- Commits: integration contract `d58c383e053baa42fe6651ca068e34ec0381e0cc`; development-log update `043d70e167eab09e7d918fef88479ebe7c3c7adb` is superseded by this history-preserving update.
- Tests: documentation-only change; no application tests run yet.
- UI/source changes: none. No Mungil runtime integration, remote service connection, deployment or UI modification is claimed.
- Blockers: confirm source-use rights/license; perform a focused source/test comparison for one Mungil capability against QEngine's current canonical owner; define a versioned adapter contract before runtime wiring.
- Next: select the smallest web capability that improves the existing QEngine prompt-to-playable-game flow, then implement it behind the existing UI and verify exact-head build/lint/E2E plus visual regression.

### 2026-12-13 — MungilEngine Stage 1 capability and canonical-owner audit

- Audited QEngine's active root web application: `src/App.tsx`, `src/components/PromptStudioView.tsx`, `server.ts`, browser generation/refinement/TTS routes and HTML artifact validation. QEngine remains the UI, browser generation and playable HTML execution owner.
- Mapped MungilEngine's ConceptIntelligence, AdaptiveGamePlan, versioned provider-neutral generation contract, GameProductionCompiler, canonical asset contract/live bridge, and multi-agent/provider/media subsystems to their current QEngine counterparts.
- Confirmed the production compiler is a planning/task-graph component; its source explicitly does not own asset bytes, provider execution, scene runtime or simulation. Its focused tests validate task graph and canonical binding behavior, not a complete provider-to-playable workflow.
- Upstream `docs/ROADMAP_AND_STATUS.md` reports release HOLD; external art/audio/model asset nodes and arbitrary 3D blueprint event execution remain incomplete. Upstream Issue #382 remains open for provider execution, byte-level artifact acceptance, repair and end-to-end playable verification.
- Dependency baselines differ materially; no package manifest or lockfile merge is justified. Native Android/Kotlin, C99/WASM and desktop remain outside the current web/PWA phase.
- Rights gate remains blocking: no root LICENSE/LICENSE.md/COPYING was found on the inspected MungilEngine main branch. No upstream code, assets or binaries were copied or vendored.
- Recommended first slice is a deterministic, bounded, server-side planning/normalization adapter only; QEngine's existing browser generator remains the execution and playable-HTML owner. This is a candidate pending rights clearance, exact source/test review, schema, capability mapping and fallback/security tests.
- No QEngine UI/source/dependency/runtime changes; no tests/build/E2E/visual regression run. This stage is an evidence-based architecture mapping only.

### 2026-12-13 — MungilEngine Stage 2 headless adapter contract

- Added the QEngine-owned docs/MUNGIL_ENGINE_ADAPTER_CONTRACT.md design contract, versioned as qengine.mungil-adapter/v1.
- Defined a narrow server-side planning boundary for concept analysis, adaptive browser planning and planning-only task graphs. QEngine remains the sole owner of UI, generation execution, playable HTML validation, preview, refinement and export.
- Specified immutable prompt handling, browser/2D/2.5D target policy, strict request/response validation, provenance, graph bounds, output/deadline limits, diagnostics sanitization, cancellation expectations, security restrictions and deterministic fallback to the existing QEngine path.
- Contract is documentation only. No route, feature flag, dependency, React component or runtime adapter was added. No upstream source/assets/binaries were copied. Rights clearance and exact upstream source/test review remain blocking gates.
- No tests/build/E2E/visual regression were run; no runtime integration is claimed.

### 2026-12-13 — exact-head CI and rights-gate recheck

- Rechecked PR #17 exact head `dc612a3267a01f96142a401d109f3d92ddccdadb`: GitHub Actions reports success for Validate QEngine Web, Secret scanning and QEngine Web E2E. These workflows validate the documentation-only state, not a runtime adapter.
- Confirmed both repositories are owned by the same GitHub account and the connected account has admin permissions. This access/ownership context does not automatically establish rights for all third-party contributions, dependencies or assets; source adoption remains gated on explicit rights/provenance review.
- No application source, UI, dependency or runtime changes were made. No source/assets/binaries were copied. PR #17 remains Draft; Stage 3 is not started.


## 2026-12-13 — Mungil planning adapter, first runtime slice

- Added an independently authored, deterministic QEngine server-side browser-planning helper with bounded prompt handling, genre/mechanic signal extraction, explicit constraint conflicts, and SHA-256 prompt provenance.
- Integrated it into the existing browser generation prompt behind `QENGINE_MUNGIL_PLANNING_ENABLED=true`; disabled by default. It does not alter QEngine's UI, route response, selected platform, Godot path, or HTML acceptance.
- Added focused Node regression tests and registered them in the QEngine validation workflow.
- No upstream Mungil source/assets/binaries or third-party dependencies were copied or vendored. The helper is an original QEngine implementation informed by the documented capability review.
- Exact-head CI has not yet reported results. Adapter-on/off/failure integration coverage, generation E2E, visual regression, and release review remain pending.


### 2026-12-13 — planning eligibility and abort-aware generation lifecycle

- Restricted planning hints to an explicitly stated, unambiguous 2D or 2.5D browser request. 3D, unknown and conflicting dimension prompts now bypass the adapter and retain the established QEngine prompt-generation path.
- Centralized the optional adapter gate in `getOptionalBrowserPlanningGuidance`; disabled flag, Godot requests and malformed prompts fail open without changing the user's prompt or target.
- Extracted bounded transient retry, abort-aware retry delay and abort normalization into `server/requestLifecycle.ts`; added tests for success-after-retry, no retry for non-transient failures, cancellation during retry backoff, pre-aborted requests and deadline normalization.
- Added a 180-second end-to-end generation pipeline deadline and a 75-second per-stream attempt deadline. SDK `abortSignal` is now wired to streamed generation, optional research, and both Godot embedding requests.
- Bound response close events to pipeline cancellation for both JSON and SSE generation routes. Disconnected clients no longer receive events, keepalive writes or additional retry work.
- The Gen AI SDK documents abort signals as client-side request cancellation; provider-side processing/billing may continue. This optimization is not described as a guarantee of billing cancellation.
- Planning and request lifecycle regression tests are registered in the existing CI test script. No UI, route response schema, dependency version, lockfile or upstream Mungil source was changed.
- Next release gate: verify all CI workflows at the final PR head; keep the feature flag disabled until live Gemini behavior, authorization and monitoring are explicitly validated.


### 2026-12-13 — planner capability narrowed to the canonical browser renderer

- Cross-checked the browser generation pipeline's canonical dimension handling (`2D`/`3D`) against the planner's dimension detection.
- Removed 2.5D from planner eligibility because QEngine has no distinct 2.5D generation mode. 2.5D prompts now bypass planning hints and use the established QEngine generator path without reinterpretation.
- Added a regression assertion for the explicit 2.5D fallback. No user interface or output contract changed.


### 2026-12-13 — adapt user-authored concept intelligence into QEngine server planning

- Adapted MungilEngine's user-authored `src/engine/conceptIntelligence.ts` and its concept regression suite into QEngine's `server/` boundary.
- Replaced its Mungil bytecode checksum dependency with Node SHA-256; no bytecode, runtime, compiler, provider, asset pipeline, UI or binary was imported.
- Replaced the narrow keyword-only planner mapping with structured analysis of game/character/hybrid intent, genres, mechanics, visual styles, platforms, dimensions, offline/FPS constraints, conflicts, missing information and heuristic completeness/quality scores.
- Advisory hints now require the feature flag, browser request, an untruncated prompt within 4,000 codepoints, game/hybrid intent, exactly one explicit 2D dimension and no detected conflicts. 2.5D/3D/unknown/character-only/truncated/conflicting/Godot/malformed/disabled requests retain the established QEngine path.
- The feature flag remains disabled by default; original user prompt and target remain canonical. Hints are bounded to 2,400 characters and never represent generated assets or executed tasks.
- Provenance review: visible concept module commit history is authored by the user's GitHub account, and the user previously confirmed permission to adapt code they own. The inspected upstream root has no LICENSE/LICENSE.md/COPYING; no third-party source, dependencies or assets were adopted.
- Registered the adapted concept regression suite in QEngine's existing planning CI script. Exact-head verification is required for this adaptation.


### 2026-12-13 — repository-only completion boundary

- User confirmed that hosting/deployment is not required for this phase; server-side configuration and any future provider/server adaptation will be handled separately by the owner through Google AI Studio.
- No deployment was attempted, no new service or production secret was created, and the unrelated MungilEngine Vercel project was not reused.
- Updated provider/MCP documentation to distinguish implemented and CI-tested code from unhosted integrations. The Render instructions are now explicitly marked as an optional future reference, not an active task or release prerequisite.
- Final exact PR head `75689ca6f43c55004fad060193a9767a07f95457` passed five workflow types: Validate QEngine Web, QEngine Web E2E, QEngine Agent API Container, QEngine MCP Bridge, and Secret Scanning. The deterministic planning/provider/auth/artifact suite passed 44/44.
- Real Express route tests cover agent authentication/health, prompt validation, eligible 2D planner guidance, 3D fallback, agent generation and provider abort on client disconnect using a deterministic mocked Responses API.
- Remaining owner-side checks (live provider credentials/output quality, public hosting, private ChatGPT app connection and physical-device behavior) are not represented as completed and are not blockers for this repository-only scope.
- Planning remains opt-in and disabled by default. Existing QEngine UI and canonical generator behavior remain the fallback; native Android/desktop work remains deferred.


## 2026-12-13 — Prompt Studio capability orchestration follow-up

- Audited the current `main` after PR #17. The root React/Vite app is the maintained product surface; `apps/qengine-prompt-studio/` remains a separate legacy static PWA and is retained pending explicit parity/retirement checks.
- Confirmed the React Prompt Studio compiles a browser-first brief and hands it to the existing `/api/games/generate-stream` flow. It does not scan arbitrary repository URLs or execute repository commands.
- Added `src/data/promptCapabilities.ts` as a source-grounded capability registry covering browser generation/refinement, HTML artifact preflight, Gemini/OpenAI routing, local drafts, root PWA/offline, optional Firebase cloud library, opt-in Mungil concept planning, and optional Godot Web source/project support.
- Extended the React Prompt Studio with deterministic capability-module selection. Selected modules include their status, evidence paths, and activation/boundary requirements in the generated brief; provider secrets remain server-side and opt-in features are not silently enabled.
- Added a Playwright handoff regression that selects the Mungil planning module, verifies the feature flag and source evidence in the preview, and confirms the compiled brief reaches the existing generator endpoint.
- Updated `docs/REPOSITORY_AWARE_PROMPT_WORKFLOW.md` and the active roadmap section to distinguish the React Prompt Studio from the legacy static PWA and document honest repository-access boundaries.
- The first E2E attempt exposed a test-fixture-only SSE escaping defect; the mock event delimiters were corrected and the exact final PR head passed all checks. PR #19 was squash-merged into `main` as `3d836c52ca16362c36697db7ad04ef62865c43c8`.
- Final CI evidence on PR head `dcf20e9d4a6700a7bf03076af82eaa14c89a87d2`: Validate QEngine Web, QEngine Web E2E, and Secret Scanning all passed. Production build/typecheck/lint, deterministic planner tests, Docker production smoke test, legacy PWA tests (38), root React E2E tests (8), Godot 4.8 headless validation, and Lighthouse thresholds passed. Lighthouse: Performance 94, Accessibility 100, Best Practices 100, SEO 100; LCP 2558 ms, CLS 0.004, TBT 0 ms.
- No hosting, deployment migration, production provider configuration, or native Android/desktop build was performed.


## 2026-12-13 — Category branches and single release integration gate

- Established `integration/ready-for-main` from `main` as the sole staging branch for the eventual one-PR release to `main`.
- Created eight permanent category branches: `dev/mungil-language`, `dev/game-intelligence`, `dev/asset-pipeline`, `dev/physics-runtime`, `dev/gameplay-runtime`, `dev/editor-workspace`, `dev/web-runtime`, and `dev/quality-engineering`. These are long-lived work branches, not per-task branches.
- Retargeted PR #32 from `main` to `integration/ready-for-main`. Exact head `288bdb860f40f2440159fdc27e2eed41e7e0fa93` passed Secret scanning (49110675493), Agent API Container (49110675576), Validate QEngine Web (49110675525), and QEngine Web E2E (49110675501). The first E2E attempt failed only the Lighthouse Performance threshold (82 vs required 85); the targeted rerun passed. The earlier failure is retained as historical evidence.
- Squash-merged PR #32 into the integration branch only: merge commit `657d646d2a532eec7f14a9ab101ade07eb9f62ad`. It has not been promoted to `main`.
- PR #29 remains draft and unmerged. Its acceptance audit explicitly marks P0 rights clearance and several P2–P8 provider/runtime gates partial or open. Its broad branch overlaps already extracted work; do not merge wholesale. Continue by extracting only complete, independently validated category batches.
- Added `docs/INTEGRATION_GOVERNANCE.md` as the canonical branch, promotion, acceptance-evidence and anti-duplication policy. The final integration PR is intentionally not opened until the category work that qualifies for release has been collected and the exact integration head passes all required checks.

## 2026-12-13 — Web runtime startup payload split (issue #34)

- Rebased the permanent category branches and `integration/ready-for-main` onto the newly merged `main` release commit `5f273278a00f44ed250d642bff2bee1682fd2690`; no category branch was discarded.
- Removed the eager `STARTER_GAME` import from the root React entry path. The large starter HTML/game payload is now loaded with a dynamic import only after the user selects **Orbital Core Defender**.
- Moved the four small prompt presets to `src/data/promptPresets.ts`, so the initial generator retains its preset controls without importing the starter-game payload.
- Added a Playwright regression test that checks the starter chunk is not requested on initial navigation and is requested only after explicit selection; it also verifies the starter game iframe boots.
- This is a measured optimization hypothesis pending CI bundle and Lighthouse evidence. Do not mark issue #34 acceptance targets complete until the exact-head build, browser tests and repeated Lighthouse runs demonstrate the required deltas.
- Current optimization commit: `6fe5479ad61f36276849bc37990eab2300ba8055`.

### Follow-up evidence — first optimization CI attempt

- Exact integration head 65358848d9164d325d4a9bc70a2099ea0a74c0d0 passed production build/typecheck, lint, planning/toolchain tests, PORT smoke test and Docker smoke test.
- Build output: initial index chunk 260.89 kB (81.76 kB gzip); starter payload emitted separately as starterGame 19.41 kB (6.67 kB gzip).
- Lighthouse run 49113299977: Performance 92, Accessibility 100, Best Practices 100, SEO 100; LCP 2,706 ms, CLS 0.0037, TBT 0 ms. Unused JavaScript was 143,666 bytes, so the byte-reduction acceptance criterion was not met despite the improved Performance score and LCP.
- The first new Playwright assertion failed because its test URL matcher was over-escaped; the other eight root-app tests passed. The matcher was corrected to test the emitted chunk URL by stable filename substring and .js suffix.
- A subsequent attempt to lazy-load the Studio drawer and proof gallery caught a JSX boundary error in CI before release; the closing JSX was corrected in the next commit. Keep this failed run in the evidence trail.
- Latest candidate after these corrections: 033105e15d79083f79c53debef8741d42f29a95d; exact-head CI is running. No claim of acceptance or merge readiness yet.

### Follow-up evidence — lazy secondary UI and exact-head validation

- Exact head 033105e15d79083f79c53debef8741d42f29a95d passed all three required workflows: Secret scanning, Validate QEngine Web, and QEngine Web E2E.
- The corrected Playwright suite passed, including the on-demand starter chunk test; legacy PWA, root React mobile/game/offline, exported Godot ZIP and Godot 4.8 headless checks also passed.
- The Studio drawer and proof/media gallery were moved behind separate React lazy boundaries. Production build output now includes StudioDrawer 8.63 kB (2.62 kB gzip), ProofGallery 2.12 kB (1.00 kB gzip), and starterGame 19.41 kB (6.67 kB gzip) as independent chunks. Initial JS chunk fell to 251.01 kB (79.34 kB gzip).
- Lighthouse run 49114254697: Performance 93, Accessibility 100, Best Practices 100, SEO 100; LCP 2,557 ms, CLS 0.0037, TBT 0 ms. Unused JS fell to 143,014 bytes, a reduction of only 431 bytes from baseline. The required 50% reduction and LCP <= 2,500 ms are still not met.
- Next profiling task: enable source maps only in an explicit CI bundle-analysis mode, summarize the initial entry chunk's source composition, and enforce that non-critical feature modules remain outside the initial chunk. This is diagnostic instrumentation, not a production source-map exposure.

### Bundle composition diagnosis and runtime experiment

- Source-map bundle report from exact head d56344c489e6ccd3f1d2b9bf00148b8e8ac953a5 showed the initial entry chunk contains 34 modules / 251,058 generated bytes. ReactDOM client accounted for 121,235 of the 143,014 unused bytes; App.tsx accounted for 8,978 unused bytes. This establishes the main source of unused JS rather than guessing at more component splits.
- Began a controlled runtime experiment on the same permanent branch: add Preact 10.29.8, alias React compatibility imports to preact/compat and preact/jsx-runtime, and use Preact's render entry point. Existing React type packages remain for TypeScript compatibility; Firebase, game repository, Godot ZIP, and feature modules remain separately loaded.
- Added an exact-head bundle guard that requires Preact in the entry bundle, rejects React/ReactDOM runtime modules from that bundle, and verifies secondary feature modules remain split.
- This runtime swap is experimental until production build, PWA, desktop/mobile, game, offline, accessibility and Godot tests pass. Revert the runtime experiment if any behavioral or compatibility regression appears; do not merge on bundle size alone.

### Preact runtime experiment — first full pass

- Preact 10.29.8 compatibility runtime is now used for the browser root. React source imports resolve to Preact compatibility modules; React/ReactDOM are absent from the initial entry bundle. Type packages remain for compile-time JSX compatibility.
- Exact head a0001b201dd70d50cc67a69804f9dda1d89efdbe passed Secret scanning, Validate QEngine Web, QEngine Agent API Container, and QEngine Web E2E. The first Preact attempt exposed a TypeScript JSX incompatibility for the Preact StrictMode wrapper; the wrapper was removed (StrictMode is a development-only no-op in this production entry), then the corrected head passed.
- Production entry JS is now 54.60 kB (20.07 kB gzip), down from the previous 251.01 kB (79.34 kB gzip) and baseline 279.85 kB. The Preact source-map report confirms the entry contains Preact, with no React or ReactDOM runtime.
- Lighthouse run 49115325282: Performance 100, Accessibility 100, Best Practices 100, SEO 100; LCP 1,370 ms, CLS 0.0037, TBT 0 ms; unused JavaScript 22,363 bytes. This is an 84.4% reduction from the 143,445-byte baseline and exceeds the 50% unused-JS target.
- The E2E suite and headless Godot export validation passed on this exact head. One Lighthouse run is not sufficient for final acceptance.
- CI now runs three separate production Lighthouse audits, retains each HTML/JSON report, writes a median summary, and enforces performance median >=90, individual performance >=85, LCP <=2,500 ms, CLS <=0.05, TBT <=150 ms, category scores >=95, and unused-JS median <=71,722 bytes.

### Final acceptance — three independent production Lighthouse runs

- Exact release candidate before this log-only checkpoint: `bfd0b716c9d8b560ed36600ed6d5196427e85d52`.
- Workflow run: `49115598005`; Lighthouse artifact: `16676997423`. All three independent Lighthouse HTML/JSON reports and `lighthouse-summary.json` were retained.
- Performance scores: **100 / 100 / 100** (median 100). Accessibility, Best Practices and SEO: **100 / 100 / 100** in every run.
- LCP: **1,526 / 1,518 / 1,519 ms** (median 1,519 ms; all below 2,500 ms).
- CLS: **0.00368 / 0.00308 / 0.00368** (all below 0.05). TBT: **0 / 0 / 0 ms** (all below 150 ms).
- Unused JavaScript: **22,363 bytes in all three runs**, down from 143,445 bytes (84.41% reduction; acceptance requires >=50%).
- Initial entry bundle: **54,643 bytes** (about 54.60 kB; 20.07 kB gzip). Bundle-source guard confirms Preact runtime and no React/ReactDOM runtime in the initial entry; non-critical features remain lazy-loaded.
- Exact-head workflows all passed: Secret scanning, Validate QEngine Web, QEngine Agent API Container, and QEngine Web E2E. PWA, desktop/mobile, game/offline, starter lazy-load regression, Godot ZIP export and headless Godot checks passed.
- All measurable acceptance criteria for issue #34 are satisfied. Preserve the three individual Lighthouse reports and summary as the before/after evidence.

## 2026-12-14 — Google AI Studio mainline sync audit and repair

- Audited the Google AI Studio changes already pushed to `main` (baseline `18b174e0c330225857bfc652492c0a48983450a9`) rather than treating the external push as an automatically accepted integration.
- The first exact-main CI run failed at frozen Bun installation: `package.json` declared Preact 10.29.8 while `bun.lock` omitted its package graph. The repair restores the lock entries.
- The AI Studio sync added `firebase-applet-config.json` and imported it from `src/firebase.ts`. The file is removed and the source returns to the existing `VITE_FIREBASE_*` contract while preserving the newer Firebase health diagnostics and optional database ID.
- Fresh strict typecheck exposed an optional FBX version assertion in `server/assetPipeline.test.ts`; the test now asserts the version exists before matching it.
- Docker smoke tests exposed the same production image omission in both the web and agent images: new server-side asset and engine modules import shared code from `src/lib`, but the runtime stages copied only `server`, `engine/godot` and (for web) `dist`. Both `Dockerfile` and `Dockerfile.agent` now include `src/lib` and `src/types`.
- Three-run Lighthouse evidence exposed a performance regression after the AI Studio sync: median LCP 2,740 ms and median unused JavaScript 434,083 bytes, compared with the prior issue #34 acceptance evidence (LCP median 1,519 ms and unused JS 22,363 bytes). The cause was eager-after-idle Firebase Auth loading. Auth is now deferred until an explicit account/cloud interaction or a cloud-backed view; an E2E regression test asserts that the Firebase chunk is absent on initial navigation and loads after opening the account menu.
- The first and second repair attempts and their failures remain in GitHub Actions history; no failed result was overwritten or used as acceptance evidence.
- PR #40 is the narrow emergency mainline repair because the external sync had already landed directly on `main`. It includes the dependency lock, Firebase import/config, strict test, Docker runtime, and deferred-auth performance fixes. The exact final PR head must pass all four required workflows before merge.
- Asset Studio acceptance remains partial: uploaded 3D files are summarized but not rendered as real model geometry; the canvas uses a procedural mesh. GIF/JPEG/MP4 support, strict format/signature rejection, persistent asset workspace, and complete import/export round trips remain open under issue #36 / PR #37.
- The permanent category/integration branches are behind `main` by two commits; the asset/integration branches also have overlapping changes across `App.tsx`, `ArcadeView.tsx`, `gameRepository.ts`, `game.ts`, workflow, package and documentation paths. Do not merge the stale integration batch wholesale. Rebase and resolve these overlaps on the governed integration path before release.

- On the subsequent PR head `749572b4d9827b883d91da3c9a063ac5132a7603`, all browser/game/offline E2E passed and the three-run Lighthouse gate recovered: Performance 99/99/99; Accessibility/Best Practices/SEO 100 in all runs; LCP 1,676/1,674/1,834 ms (median 1,676 ms); CLS 0.0041/0.0032/0.0041; TBT 0 ms; unused JS 29,474 bytes (79.45% below baseline). The separate agent container workflow exposed the missing `src/lib` / `src/types` copy in `Dockerfile.agent`; both images are now repaired and all four required workflows are being rerun on the new final head.


### 2026-12-14 — Owner scope lock: web project to production first

- Scope decision: the project owner explicitly narrowed all active development to completing the QEngine web project through production readiness. No parallel Android/iOS/desktop native apps, native Godot engine compilation, APK/AAB, ARM64 assembly, native binary toolchain or unrelated engine work.
- Canonical active product remains root `src/` + `server.ts`/`server/` + root `public/` and web build/test/deploy configuration. `apps/qengine-prompt-studio/` remains a fallback only until parity and retirement gates are met; do not create a second maintained product implementation.
- Godot Web features remain in scope only as browser-facing product capabilities already required by the web app. Native engine work is deferred.
- Updated `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md` with authoritative W0–W7 sequential production phases, a web Definition of Done, status vocabulary, evidence requirements, anti-duplication protocol and post-release follow-on roadmap. This update supersedes ambiguous older wording about concurrent platform work; historical checkpoints remain intact.
- Work-clearance rule: before every task, read the roadmap, development log, integration governance, relevant issue checklist and exact branch/PR state; inspect existing code/tests; define acceptance criteria; reuse one canonical implementation; record per-criterion evidence; update issue, PR, roadmap and log together. Only ACCEPTED criteria count as complete.
- Release policy: implementation, tests, exact-SHA CI, security, accessibility, performance, real browser/live integration, production hosting, operational readiness and rollback evidence are all required as applicable. A green CI run or draft PR alone is not production sign-off.
- Non-web items are documented as post-web workstreams and are not current blockers unless a concrete web acceptance criterion depends on them.
- Files updated in this documentation batch: `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md`, `docs/DEVELOPMENT_LOG.md`, `docs/INTEGRATION_GOVERNANCE.md`.
- Branch: `docs/web-first-production-roadmap` (based on current `main`). No application source, workflow, deployment, or engine code changed. No tests or deployment were run because this is a documentation/policy change.
- Next: review and merge this documentation PR; then execute W0 web-only inventory and reconcile all open web issues into one acceptance dashboard without reimplementing completed work.


### 2026-12-14 — Current web-first audit and integration reconciliation checkpoint

- Scope reaffirmed: QEngine root web/PWA/API only until production acceptance. Native Godot, native Android/iOS/desktop, ARM64 and broader Mungil compiler/runtime work remain deferred.
- Mainline baseline: `4631ca71bffdbfcd383db572dc72e0e634355f82` (PR #43 merge). Post-merge workflow run `49161109001` (Validate QEngine Web) completed successfully; its Root React production build/PWA job and Prompt Studio static checks completed successfully. Secret scanning run `49161109003` also completed successfully. This confirms the documentation release baseline only; it does not certify all product acceptance gates or production readiness.
- PR #37 remains OPEN + DRAFT and is not safe to merge wholesale. Current head `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; base branch `main`; compare against current main reports 86 commits ahead, 5 behind, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and 24 changed paths. GitHub reports `mergeable=false`. Previous CI evidence for older PR heads is not reusable for this head.
- Current PR #37 overlap is 9 paths (workflow files, development/governance docs, package scripts, bundle report, App, ArcadeView, StudioDrawer, gameRepository, game types and browser tests); integration also introduces the Asset Workspace, asset bundle/pipeline/store, world-document schemas/tests and asset types. Treat the path list from the current compare API as the authoritative 24-path inventory; do not rely on older checklist counts.
- Mainline Asset Studio / generator attachment flow and PR #37 general persistent project asset library are separate capabilities. Preserve both. Do not replace the current main App or drawer wholesale with the older integration versions: the integration App predates current mainline tabs, auth lifecycle, attached generator assets and other Google AI Studio reconciliation work.
- Issue #36 remains OPEN. Verified partial implementation on the integration branch includes typed manifest, IndexedDB, lazy workspace, bounded ZIP import/export, signature/schema checks, duplicate checksum check, cooperative cancellation for file batches and canonical world-document validation. Acceptance remains incomplete: real 3D preview/loaders and dependency packaging, actual decode validation, ZIP cancellation/transactional behavior under adversarial cases, complete browser coverage, exact-head CI and production-grade capability proof.
- Security review items remain explicitly open: SVG sanitizer uses regex and needs adversarial parser-oriented tests; ZIP preflight relies on JSZip internal `_data.uncompressedSize` and needs version-resilient verification; no claim of ZIP-bomb resistance until adversarial tests prove limits; IndexedDB multi-tab quota behavior and object-URL cleanup need tests. Current UI cancellation for ordinary file batches is cooperative and preserves already-saved assets; it is not ZIP cancellation or atomic rollback.
- Roadmap/checklist correction: the exact current main SHA is `4631ca71bffdbfcd383db572dc72e0e634355f82`. Earlier snapshot values that named `e21b696...` as main and said 4 behind are superseded by this checkpoint.
- No production deployment, live provider smoke, physical-device acceptance, or complete W0–W7 sign-off was performed in this batch.
- Next action: build a fresh integration branch from current main and transplant only the asset-specific modules plus narrowly reviewed wiring. Preserve mainline App/Auth/Asset Studio behavior. Resolve each of the 24 PR #37 paths with explicit keep/adapt/reject decisions; run focused tests, then full exact-head CI. Keep PR #37 draft until acceptance evidence is complete.

### Post-audit documentation release — 2026-12-14

- PR #44 (current web-first audit, integration status and issue #36 acceptance gaps) was squash-merged to `main`: `66c77674dd2a6bd46e0671e46705d3484f97015a`.
- Current main baseline is now `66c77674dd2a6bd46e0671e46705d3484f97015a`; this is a documentation-only merge after the previously recorded PR #43 baseline.
- No push-triggered workflows were returned for this documentation-only merge; no application test or deployment is claimed from this commit.
- PR #37 remains open/draft at `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; compare now reports 86 ahead / 6 behind, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and `mergeable=false`. Keep it out of main until a fresh-main selective integration and exact-head acceptance are complete.


---

## Authoritative correction — 2026-12-14

The live branch/PR/status authority is now `docs/WEB_EXECUTION_LEDGER.md`. Earlier snapshots below are preserved as historical records, not current branch instructions. Current main is `70129c3572738895812a901c0da77ff7310c8c0d`; the only active web branch/PR is `integration/asset-workspace-mainline` / PR #46, exact tested head `7f4907b85e834f0af637c0e3783b7f43fe2579e5`. PR #37 is CLOSED without merge. All five exact-head checks for PR #46 passed (runs `49161755720`, `49161755740`, `49161755721`, `49161755746`). This acceptance covers the world-document contract foundation only; issue #36 and production readiness remain open.


## 2026-12-14 — Asset workspace mainline re-audit

The active mainline already contains `AssetStudioView` and `gameAssets.ts` for bounded game-generator attachments. This path is distinct from a persistent per-project asset registry. Preserve it and extend it only through an adapter rather than introducing a competing attachment pipeline.

The retired asset-pipeline candidate is not accepted for direct merge: its ZIP import depends on JSZip private entry metadata (`_data.uncompressedSize`) and sets `checkCRC32: false`. Treat ZIP expansion accounting, CRC/integrity checks, rollback atomicity, and SVG parser-grade sanitization as open security gates. Do not advertise ZIP-bundle import or GLB/glTF/FBX preview as production capabilities until independently tested.

The current work batch establishes the versioned `qengine.assets/v1` metadata contract and runtime validation first. It retains legacy `assetManifest: string[]` entries without fabricating binary asset records. Storage, importer UI, binary checksums, ZIP round trips, and real model rendering remain separate acceptance stages.


## 2026-12-14 — Exact-head asset contract acceptance and Asset Studio clarity correction

The asset-manifest metadata contract batch passed exact-head CI on `17a309636e43c596abd01a59b42eede6e8142a70`: Validate QEngine Web `49174681749`, QEngine Web E2E `49174681682`, Secret scanning `49174681674`, and QEngine Agent API Container `49174681689` all succeeded. The root validation job ran and passed the new `test:asset-manifest` test; E2E included desktop/mobile browser flows, Godot headless validation and three Lighthouse audits/threshold enforcement.

Asset Studio's 3D canvas is a hard-coded procedural demo rather than an imported-model renderer. Its prior heading and “GLB mobile budget validation” success copy were corrected to communicate that model import currently reads only some metadata. Real GLB/glTF/FBX geometry loading/rendering remains incomplete. This UI refinement requires fresh exact-head CI on its resulting commit.


### 2026-12-14 — World-map aggregate allocation guard

The canonical world-document validator now enforces a 4,000,000-cell aggregate ceiling across all map layers, rather than allowing every layer to independently consume the full per-map dimension budget. It rejects over-budget documents before scanning/cloning the offending layer. A regression test covers multiple individually valid layers whose combined allocation exceeds the ceiling. Implementation and test commits are recorded in `docs/WEB_EXECUTION_LEDGER.md`; this change remains pending exact-head CI and is not yet marked accepted.


### 2026-12-14 — Exact-head CI reconciliation and asset-pipeline candidate security review

- Scope: QEngine Web only; continue on `integration/asset-workspace-mainline` and PR #46.
- Current main: `70129c3572738895812a901c0da77ff7310c8c0d`.
- Audited PR head: `13d7610bc838d8f4b875764f5deb688e3135e67e`; compare is 18 ahead / 0 behind, 14 changed paths.
- Exact-head Actions: Validate QEngine Web `49175722128` PASS; QEngine Web E2E `49175722175` PASS; QEngine Agent API Container `49175722199` PASS; Secret scanning `49175722146` PASS. Inspected jobs and key steps: build/typecheck/lint, world and asset-manifest tests, Docker/PORT smoke, Chromium desktop/mobile E2E, Redis shared-rate-limit test, three Lighthouse audits/thresholds and repository/history secret scan.
- Aggregate map layer-cell guard (4,000,000 cells) and regression test passed on this exact head; acceptance is limited to this criterion.
- Inspected retired `dev/asset-pipeline` candidate files. No files were ported.
- Findings: ZIP import disables CRC checking and reads private JSZip `_data.uncompressedSize`; SVG sanitizer is regex-only; store/bundle tests are absent; ZIP cancellation and real 3D preview are absent. These are explicit hold/rejection reasons.
- Decision: preserve current generator attachment pipeline and Godot export. Reimplement the project asset library selectively with storage/manifest tests first, a real bounded archive strategy, parser-grade SVG sanitization and lazy preview loaders.
- Documentation updated: execution ledger, completion checklist, consolidation roadmap and this development log.
- No application code changed in this documentation batch. This new documentation commit invalidates the preceding exact-head CI evidence for release purposes; rerun required workflows on the new SHA.
- Issue #36 remains OPEN; W1–W7 and production readiness remain incomplete. No merge to main and no deployment claimed.
- Next action: design canonical IndexedDB/store invariants and adversarial tests, then implement the smallest tested storage slice on this branch.


### 2026-12-14 — World-reference performance and upload-signature hardening

- Scope: QEngine Web only; one active branch `integration/asset-workspace-mainline`, PR #46.
- Application/test head: `f179d365ba9855e237e0bf946067b0a2b6c655b1`; 28 commits ahead / 0 behind main; 16 changed paths.
- World-document optimization: scene and level asset-reference lookup now precomputes a Set rather than scanning the manifest array once per node/entity. Added a high-cardinality regression case with 10,000 IDs, 5,000 nodes and 5,000 entities.
- Existing generator/game attachment validation: added content-signature/type checks before data URL construction for supported formats. Added 14 malformed/signature-mismatch fixtures plus positive format fixtures in `server/assetPipeline.test.ts`.
- Scope caution: signature checks do not decode full media, sanitize SVG, validate archive CRC/decompression, resolve glTF dependencies, or render geometry. These remain explicit acceptance gaps.
- Exact-head workflows all passed on the same SHA: Validate `49177888265`, Web E2E `49177888302`, Agent API Container `49177888263`, Secret scanning `49177888294`.
- E2E completed desktop/mobile Chromium, PWA, root game/offline journeys, Redis rate-limit integration, Godot Web headless export, three Lighthouse audits and threshold enforcement. Lighthouse artifact `16702781923`.
- No changes to generator attachment architecture or APIs beyond stricter malformed-file rejection. No persistent project asset store, ZIP transfer, SVG sanitizer or real model renderer is claimed.
- Issue #36 remains OPEN. No merge or production deployment performed.
- Next action: implement/test a project-scoped IndexedDB storage contract with compound keys, transaction-safe quota enforcement and explicit QuotaExceeded/cross-tab behavior before workspace UI wiring.
- Documentation synchronization after this entry creates a new head; verify fresh CI on that final documentation head.


### 2026-12-14 — Standard binary FBX header compatibility fix

- Scope: QEngine Web attachment ingestion and metadata parsing; same branch `integration/asset-workspace-mainline`, PR #46.
- Finding: both the content-signature gate and model-summary parser checked a lowercase/non-canonical FBX binary magic prefix. Standard binary FBX uses the 21-byte `Kaydara FBX Binary  \\0` magic followed by marker bytes `0x1A 0x00` and a little-endian version at offset 23.
- Fix: use the exact 21-byte magic and validate marker bytes before accepting binary FBX; share the format expectation in parser and upload validation.
- Tests: updated the binary FBX parser fixture to canonical capitalization; added a positive binary FBX attachment fixture and a negative fixture with invalid marker bytes.
- Intermediate failure transparently tracked: commit `4cc94bc3cc38fb4a9c9b66cab88399d4bb5e5550` failed TypeScript build because `invalidBinaryFbx` was referenced before declaration. Moved the fixture before its consumer and corrected the byte escape sequence. Final head below is green.
- Final application/test SHA: `48cb0125f952744dc7fff0b6903c35c39c87b2ec`.
- Exact-head CI: Validate `49178592581` PASS; Web E2E `49178592527` PASS; API Container `49178592629` PASS; Secret Scanning `49178592586` PASS.
- E2E included desktop/mobile Chromium, PWA and game/offline journeys, shared Redis rate limit, Godot Web headless validation and three Lighthouse audits/thresholds. Artifact `16702819863`.
- Scope remains deliberately bounded: no full FBX binary parser, 3D geometry renderer, format conversion or lossless round trip is claimed.
- Issue #36 and W0–W7 production acceptance remain open; no merge or production deployment performed.
- Next priority remains a tested project-scoped IndexedDB store contract with compound keys, transaction-safe count/byte limits, quota failure handling, metadata/blob integrity and cross-tab concurrency tests before workspace UI integration.


### 2026-12-14 — Project-scoped IndexedDB asset-store foundation and abort-race correction

- Scope: QEngine Web only; existing single branch `integration/asset-workspace-mainline` and PR #46.
- Application/test SHA: `693bb0d30d7dfcd4fd16cb3b47f12fa040cc85e5`.
- Added `src/lib/assetStore.ts`: IndexedDB database `qengine-project-assets`, compound key `[projectId, assetId]`, project index, atomic metadata+Blob writes, manifest validation, actual SHA-256 verification, per-file/project count/project aggregate byte limits and read/list/totals/delete/clear helpers.
- Capacity is checked while the `readwrite` transaction is active, so writes from separate tabs use IndexedDB transaction serialization rather than a racy preflight check.
- Mapped `QuotaExceededError` and supported AbortSignal cancellation. A final review found a race where abort could occur after preflight but before abort listener registration. Fixed by checking `signal.aborted` immediately after the listener is attached and before cursor/write operations.
- Added `tests/asset-store-harness.html`, `playwright.asset-store.config.cjs`, `tests/asset-store.spec.js`, and a dedicated E2E workflow step. Browser coverage verifies project isolation, bytes/metadata, checksum/MIME/size rejection, delete/clear, 200-of-201 cross-tab count enforcement, already-aborted and registration-race cancellation.
- Initial run `49179463200` surfaced runner overlap: generic legacy PWA runner also picked up the new asset-store test file, whose harness is served by a different Vite server. Corrected by adding `asset-store.spec.js` to `testIgnore` in `playwright.config.cjs`; no tests were disabled or thresholds weakened.
- Final exact-head SHA `693bb0d30d7dfcd4fd16cb3b47f12fa040cc85e5` passed all four workflows: Validate `49180189187`, Web E2E `49180189104`, API Container `49180189107`, Secret Scanning `49180189112`.
- E2E included dedicated IndexedDB suite, legacy PWA, root app desktop/mobile game/offline journeys, Godot Web headless export and three Lighthouse audits/thresholds.
- Lighthouse lab medians: Performance 99, Accessibility 100, Best Practices 100, SEO 100; LCP 1,678 ms, CLS 0.0032, TBT 0 ms; unused JS reduction 79.45%. Artifact `16703509273`, retained to 2026-12-27.
- Status: storage foundation TESTED, not full feature accepted. Actual QuotaExceeded failure under constrained browser quota remains untested; UI integration, secure ZIP, parser-grade SVG, media decoding/model preview/dependency resolution and full asset journeys remain open. Issue #36 remains OPEN; no merge/deployment.
- Next implementation slice: wire the tested store into a project-aware Asset Workspace with upload/list/preview/download/delete, keeping the generator attachment system distinct, then add quota-exhaustion and failure-recovery tests before ZIP work.


### 2026-12-14 — Current PR #46 exact-head CI and work-clearance reconciliation

- Scope: QEngine Web only; single active branch `integration/asset-workspace-mainline`, sole active Web integration PR #46.
- Re-read the issue #36 acceptance criteria, current PR diff, branch list, W0–W7 ledger, checklist and current code/tests. Preserved PR #37 as closed historical evidence; did not reopen it or create a parallel branch/PR.
- Current exact PR HEAD: `4279ef8bcbe2bb9123ab485e4f39ae7ea988ba10`; main baseline `70129c3572738895812a901c0da77ff7310c8c0d`; compare 55 commits ahead / 0 behind, 22 changed paths. PR #46 is open, non-draft, unmerged and mergeable.
- Verified exact-head workflow runs: Validate QEngine Web `49181192132` PASS; QEngine Web E2E `49181192123` PASS; QEngine Agent API Container `49181192120` PASS; Secret scanning `49181192125` PASS. Each workflow's reported job(s) completed successfully.
- Reconciled ledger, checklist and roadmap so that the tested `qengine.assets/v1` manifest and project-scoped IndexedDB store are recorded as a tested foundation, not confused with a completed Asset Workspace. Generator attachment handling remains separate.
- Remaining issue #36 criteria: project identity and Workspace UI/navigation; upload/list/preview/download/delete journeys; real quota-exhaustion recovery and object URL cleanup; secure ZIP validation/CRC/bounded decompression/path/cancellation/rollback; parser-grade SVG sanitization; real media/model decoding and safe glTF dependency resolution; complete desktop/mobile asset journeys; production hosting/provider/config/monitoring/backup/restore/rollback.
- No application code changed in this documentation reconciliation. No merge to main, production deployment or production-readiness claim is made. Issue #36 remains OPEN.
- Next implementation batch: project-aware Asset Workspace integration over the existing tested store, preserving Generator attachments and saved-game persistence; then targeted quota/lifecycle tests and secure transfer/preview work.
- This documentation commit creates a new PR head and invalidates prior exact-head evidence; rerun all four mandatory workflows on its resulting SHA before promoting any status.


### 2026-12-14 — Stable project identity + Project Asset Studio import journey (verified code SHA c01501a2f6265fc9783dcc233b8059b7f050eb9d)

- Continued on the sole QEngine Web branch `integration/asset-workspace-mainline` and existing PR #46; no parallel branch/PR was created. Current PR comparison at code checkpoint: 76 ahead / 0 behind main, 33 changed paths. PR remains open, non-draft, unmerged and mergeable.
- Project identity integration: generated/starter games receive an opaque project ID; legacy local drafts migrate and persist it; cloud games receive a deterministic stable namespace when missing; new cloud saves carry the ID. Firestore rules permit owners to set a missing ID once and lock it thereafter. Existing Generator attachments and saved-game payload remain separate from the project asset library.
- Project importer no longer goes through the Generator's 350 KB Base64 parser. Dedicated file intake accepts only PNG/WebP/MP3/OGG/WAV with a 10 MB/file UI ceiling, sanitized name, allowlist, signature verification, bounded image dimensions, SHA-256 over the original ArrayBuffer and direct Blob persistence. Import remains marked partial; SVG/ZIP/3D stay disabled.
- Added `src/lib/projectAssetImport.ts` and tests for allowed format/signature, misleading extension, sanitized name, image dimensions, size ceiling and intentionally unsupported SVG/ZIP/3D. Exported signature matcher for re-use from the common asset inspection library.
- Added browser E2E for project creation, returning to home without losing active project, opening Asset Studio, uploading a PNG, verifying a real 1x1 image render, downloading and deleting. The test required three targeted repairs: stale `bytes` identifier after Base64 removal; missing tab because generation opens workspace; page-wide Download ambiguity (three buttons), corrected by scoping Download/Delete to a dedicated selected-preview panel.
- Exact code SHA `c01501a2f6265fc9783dcc233b8059b7f050eb9d` passed all five workflows: Validate `49194169678`; Web E2E `49194169693`; API Container `49194169719`; Firebase Firestore Rules `49194169707`; Secret Scanning `49194169701`.
- Web E2E included IndexedDB storage tests, legacy PWA, root React desktop/mobile/game/offline E2E, project asset upload/preview/download/delete, Godot 4 headless export, three Lighthouse audits and Web Vitals thresholds. Production Docker build/smoke, PORT smoke, API secured/health smoke, Firebase emulator and secret history scan all passed.
- No application code changed in the following documentation reconciliation. No merge to main, production deployment, provider live smoke or production-readiness claim is made. Issue #36 remains OPEN.
- Remaining work: genuine QuotaExceeded recovery, object URL cleanup on delete/unmount/project switch, deeper malformed/decoder fixtures and multi-file cancel/rollback, secure ZIP import/export, parser-grade SVG sanitizer, real model/audio/video decoding and safe glTF dependency resolution, full mobile asset workflows, production hosting/monitoring/backup/rollback.
- Next actions are dependency ordered in the Web ledger and roadmap. Any subsequent commit invalidates this exact code SHA evidence and must be tested across all five workflows.

 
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


### 2026-12-14 — Quota recovery browser E2E stabilized; exact-head CI passed

- Scope: QEngine Web only on integration/asset-workspace-mainline and PR #46; no second branch or PR.
- Final application/test commit: 6dbdd644f21a4c904e9eacd3d5490d89e53f67f8. Main baseline: 70129c3572738895812a901c0da77ff7310c8c0d.
- Root cause: setting a 1-byte origin quota before the lazy-loaded Asset Studio chunk had been fetched caused Chromium to reject the dynamic import. That test failed before reaching IndexedDB. The earlier test setup also did not reliably force quota exhaustion after the origin had already been used.
- Corrected order: preload the Asset Studio tab with no active project; assert its no-project guidance (which returns before opening IndexedDB); return to Generator; create the project fixture; constrain the origin quota; then mount the already-loaded project library and attempt a 64 KiB PNG write.
- The test checks the real storage-full alert, no partial asset row, successful retry after quota restoration, preview/download/delete and revocation of preview and outstanding download Object URLs. This is a controlled Chromium origin-quota test, not proof of every physical disk-full or cross-tab condition.
- All five workflows passed on the exact SHA: Validate 49200440831; Web E2E 49200440823; Agent API Container 49200440829; Firebase Firestore Rules 49200440862; Secret scanning 49200440827.
- E2E: IndexedDB 7/7; PWA 38/38; root React mobile/game/offline 11/11; Godot 4.8 stable headless PASS.
- Lighthouse artifact 16712795272: Performance 100/99/100; Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100. Medians: P100/A100/BP100/SEO100, LCP 1,674.8 ms, CLS 0.0041, TBT 0 ms. Unused JS 30,739 bytes versus 143,445-byte baseline (78.57% reduction).
- Project Asset Studio supports the tested PNG/WebP/MP3/OGG/WAV slice (10 MB/file UI cap), project-scoped storage, list, image/audio preview, download, delete, quota error/retry and URL cleanup. SVG, ZIP, video, GLB/glTF and FBX remain disabled/not accepted. No accepted secure project asset bundle module or actual imported-model geometry renderer exists.
- Render workspace inspection found no QEngine service, project or Blueprint. No production deployment/resources were created. Hosting, Firebase, Upstash, approved Gemini live smoke/cost, observability, backup/restore and rollback remain open.
- Issue #36 remains OPEN. W0 is accepted for branch governance only; W1, W2-B, W3, W4, W5 and W6 remain in progress or blocked; W7 is not started. PR #46 is mergeable at Git level but is not eligible for release merge until gates and owner authorization are complete.
- Next: finish inventory/traceability, archive/SVG/decoder and full asset journey security work, then verify owner-approved production topology. Any further commit creates a new exact head and requires all five workflows to rerun.


---

## Incremental merge-policy update — 2026-12-14

- Owner direction: promote a single independently completed web work unit as soon as its scoped acceptance tests, security/performance checks and exact-head CI pass; do not wait for all W0–W7.
- Keep one long-lived branch, `integration/asset-workspace-mainline`, and one Web PR open at a time. Batch minor activities and avoid creating a branch or PR per small task.
- A merged PR closes normally in GitHub; synchronize the same integration branch to the updated `main`, then open another PR only when a substantial tested acceptance unit is ready.
- Accepted current unit: project-local Asset Studio MVP for PNG/WebP/MP3/OGG/WAV with project identity, IndexedDB storage, SHA-256 and quotas, upload/list/preview/download/delete, controlled quota failure/retry and Object URL cleanup, plus canonical world-document/asset contracts.
- PR #46 exact head `ee7fe38c2c58e00e7f82a92a058046ee93c876e2` passed all five required workflows on that same SHA. Issue #36 remains open for ZIP/SVG/video/3D preview and production operations.


---

## 2026-12-14 — Incremental asset ZIP bundle work (PR #48, pending exact-head CI)

- Continued on `integration/asset-workspace-mainline`; no new branch was created. PR #48 is the only active Web PR after PR #47 merged.
- Main baseline `e612241ce7a4d81436458b1f3da1a4fb59efd53a`; pre-documentation head `fa69aeea65d891cc56e2a4e04ecaf7364e02d923`. The docs commit creates a new head and requires fresh exact-head CI.
- Implemented `src/lib/projectAssetBundle.ts`: standard ZIP preflight, archive/entry/expansion bounds, ZIP64/encryption/multidisk rejection, safe paths, duplicate/header/overlap checks, CRC32/SHA-256 and supported-media validation. Bounded STORE and DEFLATE paths.
- Implemented `saveStoredAssets` as one IndexedDB readwrite batch after per-record and checksum validation; failures abort the entire batch.
- Added project-local “Impor aset ZIP” and “Ekspor aset ZIP”; import targets the selected project and rejects references, dependencies and legacy entries.
- Added adversarial ZIP tests, CRC/SHA mismatch cases, STORE/DEFLATE import, atomic batch failure tests and browser export-delete-import round-trip.
- Asset-only backup/restore only, not full game/scene/project graph. SVG/GIF/video/GLB/glTF/FBX remain disabled.
- No exact-head success is recorded for PR #48 yet. Full Validate, Web E2E, API container, Firestore and Secret Scanning must pass on final head before merge.
- Issue #36 remains OPEN; no production-readiness claim is made.


## 2026-12-14 — Project/world asset reference reconciliation

- Reconfirmed `main` and `integration/asset-workspace-mainline` at `c8879ed29cf8c7217d6ed90b2170f78053e2b88a`; no Web PR was open, and no new branch was needed.
- Added a pure, bounded reference layer for canonical scene/map/level documents. It validates world documents, checks each asset ID against the verified project manifest, derives stable owner/role references, rejects duplicate world owner IDs and reconciles stale references while retaining game-owned references.
- Added conservative legacy game asset-manifest migration: only a unique exact filename match is converted to a typed reference; missing and ambiguous names remain unresolved for explicit repair. No file bytes or IDs are synthesized.
- Added regression tests for world reference extraction, missing assets, duplicate owners, stale reference cleanup, exact migration and ambiguity handling.
- Scope is deliberately limited to reference-contract foundation. Full project graph ZIP persistence/import/export, live game persistence, scene editor/runtime binding and unsupported media formats remain open.
- Exact-head CI is required before this batch can be treated as accepted. Update this entry with commit SHA and actual workflow outcomes after the run.


### CI repair note — 2026-12-14
- First PR #49 exact-head validation completed the production build/typecheck and canonical world-document tests successfully, but the asset-manifest suite failed six new reference tests because the OGG test asset fixture inherited `preview.mode: 'image'` instead of `audio`.
- Corrected the OGG fixture metadata to the canonical audio preview mode. This is a test-fixture correction; the next commit must rerun all required workflows and re-establish exact-head evidence.


### Second CI repair note — 2026-12-14
- The OGG preview fixture correction passed the build/typecheck and allowed all new tests to execute. Two remaining test expectations were incorrect: a scene fixture violated its own canonical assetIds contract before reaching project-registry validation, and the unique-migration test included a duplicate filename that correctly made the match ambiguous.
- Updated the missing-registry fixture to be internally valid but absent from the project registry, and removed the duplicate filename from the unique-match case; the separate ambiguity test remains.
- No production code change was needed for these two failures. Re-run full applicable exact-head CI and inspect the new result.


## 2026-12-14 — Versioned project graph envelope and revision-safe persistence

- Added `qengine.project-graph/v1` with strict validation, project identity consistency, canonical world-document validation, duplicate document rejection, asset reference closure, deterministic serialization and a 5 MiB envelope bound.
- Added project graph contract tests and included them in the world-document test command.
- Added a separate IndexedDB graph metadata store with SHA-256 integrity checks and compare-and-swap revisions to prevent stale tabs overwriting newer graph snapshots.
- Binary Blobs remain in the existing project-scoped asset store. Cross-database atomicity, UI integration, world-editor binding, graph-plus-binary archive transfer, legacy project migration and full browser round-trip are not yet implemented.
- First exact-head Web E2E attempt caught TS1160 in a test fixture. Corrected the unterminated template literal; the earlier failed run is superseded and must not be counted as a pass.
- Current branch head after code correction: `c9bef4059c191c9fab0eb5214d1984db92b74f05`. Re-run all applicable CI on the final PR head after docs are updated.


### 2026-12-14 — Project Asset Library graph snapshot journey

- Integrated the versioned graph store with Project Asset Library. Refresh reads the saved revision and the user can persist a graph metadata snapshot of the current project asset manifest.
- Added a browser E2E path that saves a graph snapshot, navigates away, reopens the project asset workspace and confirms the saved revision is restored.
- The current workspace does not yet author scene/map/level documents, so snapshots currently persist the graph envelope and asset manifest with the available world-document set (empty unless populated by a future editor integration).
- Graph metadata and binary Blobs remain in separate IndexedDB databases; cross-database atomic commit/rollback is explicitly not claimed.
- Asset deletion is rejected if a persisted world document still references that asset.
- Candidate code SHA: `9300f406bdf20cefa4679f4d670939063d912d03`; exact-head Validate, Web E2E, Agent API Container and Secret Scanning must pass after documentation synchronization.


### 2026-12-14 — Project graph size, integrity and deletion-reference hardening

- Added a 5 MiB serialized-object preflight before graph schema traversal and sorted asset dependency paths for reproducible serialization.
- Graph IndexedDB reads now await transaction completion before returning a verified record.
- Asset deletion now checks both canonical world-document references and typed manifest references before removing bytes.
- The Project Asset Library E2E now verifies snapshot save, workspace unmount/remount and revision recovery.
- Latest code head before documentation-only changes: `eaebfdfaacf97e98582421f1254e25d4dbe597a2`. Exact-head CI remains pending for the final documentation-synchronized PR head.
- Firebase Firestore Rules is path-filtered and does not apply to this PR's changed file set; no Firestore pass is claimed.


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


## 2026-12-14 — PR #50 merge and PR #51 graph archive round-trip

- PR #50 merged as `d7b72292a59a346ecd6b4848841215bd1a9c78f8`. Post-merge Validate (49233753308), Web E2E (49233753246) and Secret Scanning (49233753243) passed. Integration branch synchronized exactly to main.
- PR #51 adds graph archive transfer in `src/lib/projectGraphBundle.ts`, reusing the hardened ZIP parser and preserving canonical graph documents, references, asset metadata and bytes.
- The archive carries both `qengine-assets.json` and `qengine-project.json`; parsing requires exact manifest/graph agreement, bounded entries, path safety, CRC32, SHA-256 and actual supported-media structure.
- Project Asset Library graph ZIP import/export is wired. Import requires matching project identity, rejects ID/content collisions, uses atomic asset batch persistence and graph revision compare-and-swap with compensating cleanup on failure. Delete updates graph metadata and compensates if binary deletion fails. No cross-database atomicity claim.
- Unit tests cover graph archive round-trip, missing/corrupt payloads, manifest tampering, asset-only archive rejection and cancellation. Browser E2E covers graph export, removal, reimport, preview/bytes and revision recovery.
- Exact tested code SHA `6b62a7cf12378a83464680ba808bbb71e8427cc1`: Validate `49234698600` PASS; Web E2E `49234698828` PASS; Agent API Container `49234698665` PASS; Secret Scanning `49234698681` PASS.
- Lighthouse three-run scores 100 in Performance, Accessibility, Best Practices and SEO; median LCP 1,675.08 ms, CLS 0.00406, TBT 0 ms; unused JS 30,779 bytes (78.54% reduction). Artifact `16725264887`.
- Current PR #51 is draft. Documentation synchronization changes its head; rerun all applicable workflows on the final docs-synchronized head before merge.
- Remaining Issue #36: full scene/map/level editor binding and round-trip, complete legacy migration, media expansion/capability matrix, mobile asset workflow coverage, low-resource device and production operations evidence.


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


## 2026-12-14 — Schema-based Scene / Map / Level authoring UI

- Implementation commit: `c7104b73acbf09ea793294a949085f55c0c34294` added `src/components/ProjectWorldDocumentsEditor.tsx`.
- Integration commit: `1391cb18d70f1ec61f1cfe15fcc12c0f97045454` wired the editor into `src/components/ProjectAssetLibrary.tsx`.
- Browser E2E commit: `b2fc9e277ab4f030199aa66ec8bb1c6c86eaaf7c` added creation, persistence and reload coverage for all three canonical world-document kinds.
- Revision assertion correction: `494a8d02fecee7ca2a38667b69de19a088cb46b2`.
- UI capabilities: create schema-valid starter Scene/Map/Level documents, edit JSON, validate canonical schema and project asset references, save with graph revision compare-and-swap, delete with confirmation, reload persisted documents and display actionable conflict/validation errors.
- The editor is intentionally data/schema-driven. It does not claim visual scene hierarchy manipulation, tile painting, physics, runtime binding or live game simulation.
- The code SHA's production build and TypeScript check passed; secret scanning passed. The E2E attempt was cancelled during rapid commits, and remaining workflow jobs had not completed at the time of the implementation checkpoint. No acceptance claim is made until all required checks pass on the final docs-synchronized PR head.
- Issue #36 remains OPEN. Next work after exact-head CI: fix any test failures, then continue visual authoring/runtime binding, legacy migration, broader preview/media support, mobile/low-resource validation and production operations evidence.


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


### 2026-12-14 — PR #58 merged: legacy project asset-reference repair

- PR: [#58](https://github.com/bowoheru37-crypto/QEngine/pull/58), merged to `main` by squash.
- Final tested PR head: `35f6906745fade2c1bf28df6d2a89e8e4db7c5ea`.
- Merge commit and resulting `main` SHA: `9d166a42b413d37334e992f4a87a834e826017f1`.
- The PR implements explicit mapping of unresolved legacy game asset names to verified project assets, persists the repaired graph reference under revision compare-and-swap, refreshes the repair panel and active local game draft, and preserves first-time legacy migration when the graph already exists due to Scene/Map/Level documents.
- Regression coverage includes manual repair + ZIP export, unique legacy auto-migration, and documents-first migration. It also scopes accessible-name selectors so the same filename in separate panels cannot make Playwright strict mode ambiguous.
- Exact-head PR CI on `35f6906745fade2c1bf28df6d2a89e8e4db7c5ea`: Validate QEngine Web run [49270757383](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49270757383) — PASS; QEngine Web E2E run [49270757357](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49270757357) — PASS; Secret Scanning run [49270757421](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49270757421) — PASS.
- Post-merge push CI on `9d166a42b413d37334e992f4a87a834e826017f1`: Validate run [49271398778](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49271398778) — PASS; QEngine Web E2E run [49271398467](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49271398467) — PASS; Secret Scanning run [49271398652](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49271398652) — PASS. GitHub Pages workflow [49271395867](https://github.com/bowoheru37-crypto/QEngine/actions/runs/49271395867) — PASS; that workflow still publishes only `apps/qengine-prompt-studio/`, not the root full-stack application.
- Post-merge Lighthouse (three runs): Performance 100/100/100, Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; median LCP 1,672.50 ms, CLS 0.004061, TBT 0 ms; unused JavaScript 30,928 bytes versus 143,445-byte baseline (78.44% reduction). Artifact `qengine-lighthouse-report`, ID `16742791766`.
- Scope disposition: the manual legacy-reference repair slice is accepted and merged. Issue #36 remains OPEN for broader media/decoder support, visual authoring/runtime binding, expanded mobile/low-resource validation, and production operations. No full-stack production release is claimed.


### 2026-12-14 — Prompt Studio brief completeness improvement

- Branch: `feat/prompt-studio-brief-controls`, based on current `main`.
- Updated `src/components/PromptStudioView.tsx` to expose previously fixed/default-only brief properties as user-editable controls: product type, target audience, minimum OS/browser, device/resource tier, constraints/priorities, and deliverable depth.
- The new controls feed the existing deterministic prompt compiler; the existing generator handoff, API contract, provider routing, asset flow, and browser-first scope remain unchanged.
- Extended the existing root-app Playwright regression in `tests/root-app.spec.js` to set all six values and assert that each appears in the exact prompt payload sent to `/api/games/generate-stream`.
- Validation status at commit preparation: source and test changes committed; CI is required for typecheck/build, root browser E2E, security and performance gates. No passing result is claimed before exact-head workflow completion.


## 2026-12-15 — Restore Web integration continuity and consolidate AI Studio roadmap

- Scope: QEngine Web only; Mungil Language remains separate and was not modified.
- Verified main: `17d75d052b4b90639c84c40595c9e8b6c345bffe`.
- Confirmed PR #48 and PR #51 are merged; Issue #36 remains open with remaining media decoder/preview, legacy migration, GLB/glTF/FBX capability/dependency, full desktop/mobile/cancellation, visual editor/runtime binding, low-resource-device and production-operations acceptance.
- Found the canonical `integration/asset-workspace-mainline` branch absent from GitHub despite governance requiring it. Restored that exact branch name from current main; did not create a competing branch and did not modify main.
- PR #62 remains closed without merge. The roadmap content is consolidated as `docs/GOOGLE_AI_STUDIO_WEB_DEVELOPMENT_ROADMAP.md` on the governed branch rather than reopening a parallel PR.
- Exact-main push workflows for the baseline SHA: Validate `49276512897` PASS; QEngine Web E2E `49276512889` PASS; Secret Scanning `49276512892` PASS. These are baseline-only and do not validate subsequent integration commits.
- Current work performed: documentation/governance reconciliation only. No application source code or runtime behavior changed; no feature-completion claim is made.
- Next: inspect and test one unmet Issue #36 criterion at a time on this branch; open one Web PR only after the bounded batch and exact-head CI are ready.


## 2026-12-15 — PR #63 merged and canonical branch restored

- PR #63 merged successfully by squash as `3de0e037a50139aa1422b5014ded5d2c92d32d4c` after all three exact-head checks passed at `133d3ec85a66a256aad624cec53b141461dcb89f`.
- GitHub auto-deleted `integration/asset-workspace-mainline` on merge. Recreated the canonical branch at the exact post-merge main SHA; no competing branch was introduced.
- Post-merge push checks: Secret Scanning PASS; Validate was still running at the last poll. Recheck before treating all post-merge checks as complete.
- Re-inspected SVG trust boundary and dependencies. No maintained XML parser is present in package dependencies or bun lockfile. A parser-grade sanitizer must not be approximated with regex; dependency/lockfile integration is a prerequisite.
- No application source changes were made. Issue #36 remains OPEN. Next bounded implementation unit is parser-backed SVG sanitization, followed by adversarial tests and explicit SVG capability gates for browser preview/server ingestion.


## 2026-12-15 — itel A70 screenshot-driven regression batch

- User-provided physical-device screenshots exposed: proof media path failures, static-hosting mismatch in Godot Explorer, Google sign-in failure with generic error handling, misleading default 60 FPS, and fast early-game death / touch-aim concerns in Orbital Core Defender.
- Source inspection confirmed proof assets exist in `public/proof/`, but ProofGallery used origin-root URLs incompatible with the `/QEngine/` project-site base.
- Godot Explorer depended on Express `/api/godot/*` routes that are unavailable on GitHub Pages. Added a build-time static metadata index generated from the real `engine/godot/` tree and direct raw-source reads for selected files.
- Starter game adjusted for low-entry mobile: five HP, wider shield, slower first wave and speed ramp, damage grace, touch pointer movement; Godot sample FPS aligned to 30.
- Quality Center no longer reports an unmeasured 60 FPS and now labels browser cadence separately from game FPS. Godot source count comes from the generated static index.
- Google sign-in now uses redirect on mobile, restores lazy auth bootstrap after redirect, and surfaces actionable Firebase error messages. Firebase Console Authorized Domains/provider settings remain owner-side verification items.
- Added browser regressions for mobile starter gameplay, proof image loading, static Godot index, and honest FPS state. Exact-head CI and live Pages verification are pending; do not mark this batch accepted until those checks pass.
- Full evidence and limitations: `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`.


## 2026-12-15 — PR #68 merged and Pages deployment verified

- Merged PR #68 as `f8877e3c5fb2833f2bddd72b9e497e724eb4005f`.
- Exact-head CI passed: root build/typecheck, Pages artifact verification, browser E2E (including new mobile gameplay, proof gallery, Godot index and FPS tests), headless Godot export validation, Agent API container, and secret scanning.
- Pages artifact verification confirmed 6,871 Godot source files in the generated static index and all six proof assets.
- Deployment run #49365587397 passed live smoke tests for compiled bundles, manifest, service worker, Godot static index and all six proof media assets. Independent live fetches also confirmed HTTP 200 for the site, static JSON and proof PNG.
- Lighthouse: three runs at Performance 99, Accessibility/Best Practices/SEO 100; median LCP 1,670 ms, CLS 0, TBT 0 ms; unused JS 30,557 bytes (78.7% reduction vs baseline).
- Physical itel A70 retest remains open. Google login still requires user-device verification; Firebase Console authorized-domain/provider settings are outside repository access.
- Full evidence: `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`.


## 2026-12-15 — Latest main audit, CI recovery and low-resource production track

- Audited main SHA `0a66dab0ebbb48fc8105384098adc4ff5158248c` (parent `06563e45ed9cf9b44e02d00e49edfdc880e1c89b`; unsigned). The commit changes 26 files (+5,532/-385).
- Exact-head CI evidence: Chromium desktop/mobile E2E PASS; GitHub Pages build/deploy smoke PASS; Root Validate FAIL at PWA preflight because `firebase-applet-config.json` existed at repository root; full-history Gitleaks FAIL. Downstream build/typecheck/lint/asset suites were skipped after the preflight assertion. The scan artifact exists but the precise SARIF finding has not yet been inspected.
- Confirmed `src/firebase.ts` is already environment-driven and `.env.example` defines public `VITE_FIREBASE_*` settings. Removed the redundant root applet config on `integration/asset-workspace-mainline`; this does not remove the historical blob from Git history and does not by itself resolve the Gitleaks failure.
- Restored the canonical integration branch from the audited main SHA because it was absent. Recovery commit `733ab5e56273a378635fac7887160f1f3bd5d62c`; documentation reconciliation commits `dedd9c2119e0290d0dc5099bebd83265c7c6be3c` and `0c91942f2de23f178bd9353a525379e307e47763`.
- Reconciled `docs/WEB_EXECUTION_LEDGER.md` and `docs/QENGINE_WEB_COMPLETION_CHECKLIST.md` with exact main SHA, CI failures, current branch, implementation-vs-acceptance distinction and remaining gates.
- No feature is marked production-complete based solely on implementation presence. Required next work: inspect SARIF and credential hygiene; run complete build/typecheck/lint/test suites on final PR head; adversarial SVG/GIF/GLB/glTF validation; MGB1 backward-compatibility and MGB2/WASM32 parity/fuel tests; prompt-to-playable browser E2E; constrained-device and physical itel A70 retest; production hosting, monitoring, backup/restore and rollback evidence.
- Architecture and scope: preserve QDAS-001 directories; browser-first low-entry Android target; no unsupported claims for FBX, native platforms, multiplayer/streaming, CAD/EDA or other not-yet-proven domains.



## 2026-12-15 — Reuse compiled Mungil runtime for workflow simulation

- Found a low-resource performance issue in `WorkflowEditorView`: every simulation tick called `compileAndRunMungilWasm`, which reparsed source, reran optimization, re-emitted MGB2/WASM and instantiated a fresh WebAssembly instance.
- Added `prepareMungilWasmRunner` to compile and instantiate once, then reuse the same validated MGB2 program and WASM instance for repeated parameterized ticks. The existing one-shot `compileAndRunMungilWasm` API now delegates to the prepared runner to preserve behavior.
- Updated Workflow Editor to prepare the runtime once, reuse it for manual/automatic ticks, avoid async compilation in the tick loop, and disable manual stepping until initialization completes.
- Added regression coverage for repeated changing parameters and VM/WASM result parity in `server/workspaceAdapter.test.ts`.
- Exact-head typecheck, planning-adapter test, browser E2E and performance validation are pending for the final PR head. This is a code-level optimization; no physical itel A70 performance claim is made until retested on-device.



## 2026-12-15 — Promote SVG sanitizer regression suite into required CI

- Found that `src/lib/svgSanitizer.test.ts` existed and had prior manual test evidence but was not included in the repository's required `test:planning-adapter` CI command.
- Added the four DOMPurify/linkedom sanitizer regression tests to the required planning-adapter suite. This ensures clean SVG preservation, script/event/foreignObject/unsafe URI removal, sanitized asset data URL generation and invalid-input rejection are exercised in the automated gate.
- No dependency or lockfile changes were required. Exact-head CI is pending.



## 2026-12-15 — Harden GLB/glTF preview accessor bounds

- Audited the embedded GLB/glTF geometry decoder and found that it checked reads against the underlying byte array but did not enforce the declared `bufferView.byteLength` and declared `buffer.byteLength`. A malformed accessor could therefore read bytes outside its declared view while still remaining inside the file buffer.
- Added safe accessor-range validation for non-negative safe-integer offsets/counts/lengths, component alignment, valid stride bounds, full accessor extent and declared buffer/view limits before reading vertex/index data.
- Restricted index accessor interpretation to glTF scalar unsigned index component types (U8/U16/U32); invalid accessors are skipped with explicit warnings rather than throwing during preview.
- Added a malformed embedded-glTF fixture proving that a POSITION accessor extending beyond its declared bufferView is rejected and does not produce real geometry.
- Exact-head CI and broader malformed/truncated GLB fixture coverage remain pending; this does not claim full glTF conformance or external dependency resolution.



## 2026-12-15 — Unused-symbol gate and exact-head validation checkpoint

- Enabled TypeScript `noUnusedLocals` and `noUnusedParameters` in `tsconfig.json`. The first check identified five unused symbols: `MAX_CONCEPT_PROMPT_LENGTH` import, `CheckCircle2` import, default `React` imports in `ProofGallery` and `StudioDrawer`, and unused `simTick` state in Workflow Editor. Removed all five while retaining the tick ref used by the simulation loop.
- Exact source head `a3ebcd751c2f60003ca88ab2aaad3effd80fa318` passed Root Validate run `49381131925`: PWA preflight, production build/typecheck with unused-symbol checks, lint, planning-adapter tests (prepared Mungil runner, SVG sanitizer and malformed glTF accessor regressions), world-document tests, asset-manifest tests, production PORT smoke and Docker image smoke.
- Headless QEngine Agent API run `49381131601`: PASS.
- Secret Scanning run `49381132079`: PASS.
- GitHub Pages project-site build/artifact verification run `49381132082`: PASS; deployment step was skipped because this is a pull-request validation, not a main deployment.
- Chromium desktop/mobile E2E run `49381131691`: IN PROGRESS at this checkpoint. It had passed app build, shared Redis integration, dependency install, Playwright Chromium install and project-scoped IndexedDB tests; legacy PWA/root mobile-game-offline E2E, Godot headless and Lighthouse remained queued/running.
- This evidence is exact to the recorded source SHA. The documentation synchronization commit that follows requires a final exact-head CI rerun; no stale result is carried forward.



## 2026-12-15 — Repository-wide audit and documentation reconciliation

- Performed a live GitHub inventory of repository metadata, all branch refs returned (43), all PRs returned (61), open non-PR issues (12), recent commits, workflow runs, workflow definitions, package scripts/dependencies, and the recursive main Git tree (7,693 entries; not truncated).
- Baseline at audit start: main `495c90942a0a934638d7a4b9db6159b13b4531fd`; `integration/asset-workspace-mainline` `d74f506c4fb4efc72d7c22d321186bf56b51960d`; 94 commits ahead / 0 behind.
- Live PR inventory: #74 is the governed Draft Web integration PR to main; #75 is a Draft stacked DNA PR targeting the integration branch; #73 is an independent Mungil browser-regression PR; #38 and #29 are separate Draft Mungil roadmap workstreams. No PR was merged and no issue was closed.
- Diagnosed PR #74 E2E run `49431391363`: Project Asset Studio browser test failed to locate the `Tambah aset` label/file input at `tests/root-app.spec.js:233`; 21 passed, one failed. Other inspected Validate, Agent API, MCP, Secret Scanning and Pages build checks passed on that recorded SHA.
- Diagnosed PR #73 E2E run `49390264953`: Web IDE browser test failed to locate button `Compile MGB2 + WASM` at `tests/root-app.spec.js:955`; 22 passed, one failed. Validate and Secret Scanning passed on that recorded SHA.
- PR #75 current inspected head `91831b8a9a6d033611c0dec1709f0e693146f8c9` passed Validate `49457114964`, E2E `49457114976`, and Secret Scanning `49457115086`. This does not authorize independent promotion of the stacked PR.
- Found five `dev/*` branch refs sharing the same full commit SHA `13200e3725db4c6ddc6fec792238c7e0557db79e`; they remain untouched pending reference/automation review. All 43 branch list entries report unprotected; rulesets endpoint is empty. Direct branch-protection details were unavailable to the integration (HTTP 403), so owner/admin configuration and verification is still required.
- Confirmed Issue #71 remains open for Firebase public web configuration and Google provider/authorized-domain setup. Issues #20–#30 and #36 remain open roadmap/acceptance work.
- Added `docs/REPOSITORY_AUDIT_2026-12-15.md` with the complete branch inventory, PR and issue disposition, workflow list, exact CI diagnostics, security/governance findings and release gates (commit `b316b1d0b3920f1f1727b9bbbfda288c584e27f2`).
- Reconciled the live header in `docs/INTEGRATION_GOVERNANCE.md` without deleting historical checkpoint sections (commit `2298352b5f397e59cb325159be166d2aca998100`).
- Added the latest authoritative snapshot and exact-head evidence to `docs/WEB_EXECUTION_LEDGER.md` (commit `e03520a51fc22ac3d80759de66fd4a9c4b02c647`).
- Documentation-only changes: no application source, runtime, schema, dependency, lockfile, Firebase secret/config value, deployment resource or production behavior changed. No branch was deleted, no history was rewritten, no force-push was used, and main was not modified.
- These documentation commits change the integration PR head; all applicable CI must be rerun on the final head. No earlier check result is inherited. The two E2E locator failures, branch protection, Firebase owner setup, physical itel A70 acceptance and remaining product/operational gates remain open.


## 2026-12-15 — Consolidate shared asset MIME metadata

- Audited asset format and MIME ownership across `src/types/assets.ts`, `src/types/game.ts`, `src/lib/projectAssetImport.ts` and `src/lib/gameAssets.ts`.
- Confirmed `src/types/assets.ts` already provides the canonical `ASSET_FORMAT_TO_MIME` / `getAssetMimeType` mapping for the versioned project asset contract.
- Removed the duplicated six-entry intake MIME table from `projectAssetImport.ts`; it now calls `getAssetMimeType` after the existing intake allowlist and format detection checks.
- Removed the repeated common-format MIME entries from `gameAssets.ts`; shared formats delegate to `getAssetMimeType`, while atlas JSON/text, audio-only WebM, AAC and MIDI remain explicit format-specific overrides because they are not equivalent to the project asset MIME contract (notably WebM media semantics).
- Kept the generator attachment and project asset library allowlists, schemas, file-size limits and workflows separate; they have different purposes and trust/resource boundaries.
- Updated integration governance and execution ledger with the canonical ownership rule and exact source commits `57a54db5f3e9df363a4fdf68e98098d5e04b740b` and `a671a1044d3d5ad01dc9877f7cfecfd75e60e058`.
- Exact-head validation is pending for the resulting documentation/source head. No test pass or merge is claimed until GitHub Actions reports on that exact SHA.


## 2026-12-15 — Documentation consolidation and ownership index

- Added `docs/INDEX.md` to define one canonical owner for live execution state, governance, architecture, roadmap, acceptance criteria, dated audits, development history, product/workflow contracts, integrations, security and device evidence. Linked the index from the root README.
- Merged the historical PR #66 white-screen recovery and the separate low-entry Android runtime-fallback follow-up into `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`. The consolidated sections preserve provenance, exact limitations, branch references, validation status and outstanding physical itel A70 checks.
- Verified the consolidated document contains all key sections, then removed the two superseded mobile recovery files. Scanned all remaining docs and README for references to the retired paths; none remain.
- Repository-tree hash/name audit found no confirmed removable exact duplicates in QEngine source. Identical app icons across `apps/qengine-prompt-studio/` and `public/` are retained because they serve distinct app surfaces. Identical files in vendored Godot source are not treated as redundant.
- Kept the checklist, roadmap, ledger, development log and dated audit separate because they have different owners: acceptance criteria, work sequencing, live status, chronology and immutable point-in-time evidence respectively.
- Existing Universal Game DNA source consolidation remains in PR #75; no competing schema or implementation was introduced.
- No application/runtime/dependency/deployment files changed. PR #74 remains Draft and unmerged. Exact-head CI must validate the final docs-only commit sequence; previous green checks are not carried forward automatically. No deployment or physical-device acceptance is claimed.



## 2026-12-15 — Cross-PR implementation overlap audit

- Compared changed-path inventories for PR #38 and PR #76. They overlap on 10 paths in the typed Mungil implementation and tests, including parser, IR, compiler and runtime modules.
- Compared the current parser, IR, compiler and runtime blob identities/sizes on both branches. They are not byte-identical; PR #76 contains materially evolved implementations for bounded typed functions. Treat this as shared lineage and integration conflict risk, not a removable exact duplicate.
- Recorded a no-wholesale-merge rule in the execution ledger. Before promotion, reconcile ancestry and behavior, choose one canonical implementation lineage, preserve all unique accepted functionality, and run exact-head tests.
- Confirmed PR #75 independently owns the Universal Game DNA canonicalization and is already structured around a single server schema plus workspace compatibility aliases. Do not repeat this work elsewhere.
- These findings do not authorize merging or deleting files from PR #38, #75 or #76. Keep their Draft/review gates and branch history intact until governed integration is complete.



## 2026-12-15 — Documentation ownership and live-state reconciliation

- Re-read the canonical documentation index, integration governance, execution ledger, web roadmap, completion checklist, dated repository audit, mobile audit, and chronological development log before changing documentation.
- Confirmed the documentation roles are distinct rather than redundant: index/navigation, live status, governance, architecture, roadmap, acceptance criteria, immutable audit evidence, and chronological history. Keep these files separate; consolidate only when subject ownership and purpose are genuinely identical.
- Rechecked PR #74 at exact head `e578dec1b2055ef1fa853e5cea677c24465bae7e`. Root build/PWA, Prompt Studio static checks, Agent API, MCP, secret scanning and production artifact build passed. Chromium desktop/mobile E2E failed at `tests/root-app.spec.js:233` because the Project Asset Studio test could not locate the accessible `Tambah aset` file-input label. Lighthouse thresholds passed independently. Exact evidence and remediation guardrails are recorded in `docs/WEB_EXECUTION_LEDGER.md`.
- Reconfirmed PR #75 is Draft/open and currently reports non-mergeable against its integration base; PR #38/#76 share 10 typed-Mungil paths with different implementation blobs. These are integration-lineage conflicts, not safe duplicate deletions.
- Updated the execution ledger with the current live baseline, exact SHA, per-workflow outcomes, E2E failure locator, Lighthouse metrics, and cross-PR safeguards. Historical audit snapshots and earlier chronology were not rewritten.
- Documentation-only commit: `a496413d054b7869de76517c66d33810ec19ed14` (ledger synchronization). This development-log entry is a further documentation commit and must itself receive exact-head CI; no earlier workflow result transfers automatically.
- No source/runtime/dependency/schema/provider/deployment changes, PR merge, production deployment, or physical-device acceptance are claimed.
- Next gated work: inspect the actual Project Asset Studio component and test semantics, fix the accessible locator/control contract without weakening coverage, then run the complete required exact-head workflow matrix. Only after that should the integration PR and stacked dependencies be reconsidered.


## 2026-12-15 — Typed Mungil functions ported onto post-integration mainline

- After PR #74 and PR #73 were merged, the original typed-functions PR #76 could no longer merge cleanly because its base had advanced and GitHub reported merge conflicts.
- Created `integration/mungil-typed-functions-mainline` from the then-current `main` and selectively ported the 13 typed frontend source, test, and documentation files from PR #76. Existing production Mungil toolchain files and MGB1/MGB2/WASM32 backends were not replaced.
- Preserved the current mainline package scripts and Gemini test coverage, added a dedicated `test:mungil-typed` command, and included that suite in `test:planning-adapter`.
- This is a conflict-avoidance port, not yet an accepted merge. The new branch requires exact-head CI, review of the combined code, and post-merge verification. The frontend remains interpreter-only; typed native/WASM lowering is not claimed.


## 2026-12-15 — Universal Game DNA hardening reconciled into the canonical integration PR

- Ported the non-conflicting Universal Game DNA changes from Draft PR #75 onto the current integration branch: iterative O(V+E) world-system cycle detection; dependency, mechanic-port/edge and AI-profile validation; bounded canonical JSON depth/node traversal and sparse-array rejection; recursive deep-freeze API; and compatibility type aliases so `server/universalGameDNA.ts` remains the canonical schema owner.
- Added/ported focused regression tests for cycles, long dependency chains, malformed dependencies, duplicate mechanic edges, AI bounds, sparse/deep serialization and deep immutability.
- Preserved the current Asset Studio and prompt-pipeline implementations already merged through PR #74; did not overwrite the overlapping browser test file from the stale PR #75 branch.
- PR #75 remains a source/history branch only; these selected changes are now carried by PR #77 and require fresh exact-head validation before merge.


## 2026-12-15 — Mungil Workbench selectively reconciled onto current mainline

- Audited PR #38 against current main. Its branch is substantially diverged; wholesale merge remains prohibited.
- Confirmed current main already owns the newer Mungil v0.3.0 production toolchain (MGB1/MGB2/WASM32), typed IR/parser/compiler/runtime/functions and associated test suites. These were not copied from the older branch.
- Confirmed current main already owns canonical asset contracts, asset storage, project asset import/export and world-document validation. The older PR #38 AssetWorkspace/assetPipeline/assetBundle path remains under separate behavior-level audit; it was not blindly ported.
- Created integration/mungil-workbench-mainline from main baseline aef4490d151dd5e9e52b3e740900df401ea71a11 and opened PR #79.
- Ported src/components/MungilWorkbenchView.tsx, added lazy navigation in src/App.tsx, and added a Chromium E2E test in tests/root-app.spec.js. The UI uses the current canonical compileMungil, runMungilBytecode and inspectMungilBytecode APIs. No duplicate compiler/runtime or package dependency was introduced.
- Updated the Workbench to display the actual MGB1/MGB2 bytecode version. Browser coverage exercises MGB1 arithmetic, MGB2 loops/mutable locals, source and bytecode import/export, and validation-only imported WASM (not instantiated or executed).
- Code head b814a26f199694d22136c5d2ec15f42d4189d019 passed exact-head CI: Secret Scanning 49575884806; Build 49575884834; Validate 49575884667; QEngine Web E2E 49575884653. E2E included IndexedDB, legacy PWA, root React desktop/mobile/game/offline tests, Godot 4 headless, three Lighthouse audits and enforced Lighthouse/Web Vitals thresholds. Lighthouse artifact: qengine-lighthouse-report 16896284782.
- PR #79 is a bounded selective integration, not full Mungil issue acceptance. PR #38 remains Draft/open as historical source pending separate asset-workspace and documentation reconciliation. Issue #30 remains open.
- Added/updated the current Mungil handoff, documentation index, execution ledger and README to reflect the verified code head and prevent stale branch instructions from being reused. Documentation commit(s) require fresh exact-head CI before PR #79 can merge.


## 2026-12-15 — E2E container validation and compatibility correction

- Baseline E2E run `49577088273`: successful, approximately 16m 48s total; approximately 14m 44s was spent in `playwright install --with-deps chromium`, while IndexedDB, legacy PWA and root app browser suites took approximately 5s, 10s and 24s.
- The Playwright container optimization uses the official `mcr.microsoft.com/playwright:v1.66.0-noble` image matching the pinned test version, preinstalled Chromium/OS browser libraries and a cache keyed by `tests/package.json`. Lighthouse remains sequential and all suites/thresholds are retained.
- First container attempt failed during Bun bootstrap because `unzip` was missing; a minimal utility install was added instead of restoring Playwright's large `install --with-deps` step.
- Exact PR head `3475f474cd1539ad58b4c89f13ccd9ace11a062a`, E2E run `49582092955`: browser installation and Chromium verification passed; root React E2E passed 25/25; legacy PWA could not start because `python3` was absent; three Lighthouse audits ran but threshold-summary execution failed because `python` was absent; Godot validation was skipped after the earlier legacy PWA failure. E2E therefore FAILED; no runtime speedup or complete coverage pass is claimed.
- Corrective change on a fresh main-based branch: install the minimal `python3` runtime alongside `unzip` and invoke `python3` explicitly for the Godot fixture check and Lighthouse summary. This preserves the official browser image, avoids reinstalling browser system dependencies, and retains all existing assertions and test suites.
- The correction is awaiting exact-head CI. Issue #80 remains open until the full workflow passes, all three Lighthouse thresholds pass, Godot headless validation runs, and measured duration is compared against the 16m 48s baseline.


## 2026-12-15 — Mungil browser workbench merged to main

- PR #79 merged by squash at `40ed88edeb5dbfe4e67d992856449f8e4df5a150` from exact head `0c9e0bbe4960cbc41debe11f3c84c049babd883e`.
- Integrated the isolated lazy-loaded browser Mungil Workbench against canonical `src/lib/mungilToolchain.ts` v0.3.0, with a dedicated navigation entry and Chromium coverage for source compile/run, source/bytecode import-export and WASM validation-only import.
- Compatibility boundary preserved: no legacy compiler/runtime/typed-IR replacement; no dependency changes; arbitrary imported WASM is compiled for validation only and is not instantiated or executed.
- Exact PR-head workflows: Validate 49577088547 PASS; Secret Scanning 49577088333 PASS; Build/artifact 49577088266 PASS (deployment skipped on PR event); MCP Bridge 49577088221 PASS; Web E2E 49577088273 PASS. No review submissions or unresolved review threads were present.
- Post-merge push workflow lookup and combined status had not yet reported checks at the time of this record. Recheck main SHA `40ed88edeb5dbfe4e67d992856449f8e4df5a150`; do not claim post-merge verification until runs complete.
- Issue #30 updated: this accepts only the workbench integration slice. Native typed bytecode lowering, modules/imports, closures, host ABI, sandboxed runtime and engine integration remain open.


## 2026-12-15 — E2E setup latency remediation merged and post-merge verified

- Root cause: PR #79 baseline E2E run `49577088273` spent approximately 14m 44s in `playwright install --with-deps chromium`, including APT downloads of 36.3 MB at ~42.3 kB/s. The browser suites themselves were short (IndexedDB ~5s, legacy PWA ~10s, root React ~24s).
- Merged PR #84 to `main` at `a3b7ecfc9df6076402690bbc5c3f611a6f74a5b9` (PR head `66ced1c3c782bcc83b8a4241a5091ff19afb504c`). The workflow uses the pinned official Playwright `v1.66.0-noble` image with Chromium/browser OS dependencies preinstalled, a cache for `tests/node_modules`, explicit browser verification, minimal `unzip`/Python bootstrap for existing tooling, and a shared pinned Chromium path for Lighthouse. Godot runs independently when its own root-app prerequisite passes.
- Exact timestamp comparison from full job logs: baseline `15:31:59.6456000Z`–`15:48:50.2154498Z` = 16m 50.57s; optimized `15:59:20.2288235Z`–`16:02:32.8620719Z` = 3m 12.63s. Improvement: 13m 37.94s saved, 80.94% shorter. This is full job duration from runner startup to cleanup.
- Exact PR-head checks all passed: Secret Scanning `49583128000`, MCP Bridge `49583128074`, Validate `49583128219`, E2E `49583128165`. IndexedDB 8/8, legacy PWA 38/38, root React desktop/mobile/game/offline 26/26, Godot 4 headless, three Lighthouse runs and thresholds all passed.
- Lighthouse: Performance 98/100 all runs; Accessibility/Best Practices/SEO 100/100 all runs; median LCP 1,967.139 ms; CLS 0; TBT 0 ms; unused JS 35,037 bytes (75.57% below 143,445-byte baseline). Report artifact ID `16900052561`.
- Post-merge main checks all passed on `a3b7ecfc9df6076402690bbc5c3f611a6f74a5b9`: Secret Scanning `49584019490`, Web E2E `49584019552`, Validate `49584019711`. Main push E2E repeated the browser, Godot and Lighthouse gates successfully.
- Closed tracking issue #80 after the full exact-head and post-merge acceptance. No test suite or threshold was removed or weakened; Lighthouse remains sequential to avoid CPU contention.
- Separate product work remains: PR #38 selective Mungil/asset reconciliation and PR #29 P8 completion are not safe wholesale merges and remain open/draft. Issues #28 and #30 were updated to distinguish the merged workbench slice from unfinished P8/toolchain milestones.


## 2026-12-15 — Final open Mungil PR topology refresh

- Rechecked the two remaining open product PR branches against current main `e9747de1354c1bfa9ada19f6da3fee22683dd091` after the final E2E documentation commits.
- PR #38 branch `dev/mungil-language`: 159 commits ahead / 187 behind; keep Draft and historical. The typed frontend and browser workbench slices have already been integrated through PR #77 and #79. Preserve Mungil language compatibility and do not wholesale merge.
- PR #29 branch `feat/mungil-engine-2-universal-game-intelligence`: 196 commits ahead / 190 behind; keep Draft. It remains a large divergent program branch with outstanding runtime/provider/device acceptance; reconcile only unique approved work onto current main.
- Updated issue #30/#28 and PR #38/#29 comments with these current topology figures. No source-code or language changes were made in this refresh.


## 2026-12-15 — Atomic project-asset content deduplication

- Reconciled the governed `integration/asset-workspace-mainline` branch with current `main` using merge commit `c11d6f61a7b0e0f1a14d791c8400986aa85c8c8f`. The merge tree is the exact current-main tree; stale E2E and documentation-only deltas were superseded while both histories were retained as parents.
- Audited PR #38 against current main. Its old `AssetWorkspace`, `assetPipeline` and workbench implementations overlap canonical mainline project asset, world-document and Mungil toolchain owners; no parallel subsystem was copied.
- Identified a concurrent-import race: ProjectAssetLibrary performs a client-side SHA-256 duplicate check against its previously loaded asset list, while `saveStoredAsset` atomically enforces ID/count/byte constraints but did not enforce content uniqueness inside the IndexedDB transaction.
- Added a transaction-local SHA-256 duplicate check to `saveStoredAsset`, returning `ASSET_DUPLICATE_CHECKSUM`; concurrent tabs now serialize through the existing readwrite transaction and cannot persist identical content under different IDs.
- ProjectAssetLibrary now treats this specific race outcome as a skipped duplicate and continues the remaining batch, preserving the existing user-facing duplicate summary.
- Updated the cross-tab count-limit E2E fixture to use distinct byte content per asset so it continues to test count capacity rather than colliding with the new duplicate policy. Added a two-tab same-content race regression.
- Validation is pending on the exact integration branch head. No CI or browser test success is claimed yet; issue #36 remains open for media decoders, 3D preview, device/assistive-tech and operational acceptance.


### Exact-head E2E fixture correction — 2026-12-15

- Initial PR #88 head `7fb6e2630f1dddfae4ab0dfab7baa6868d5baf7c` triggered exact-head validation and E2E.
- The first IndexedDB E2E attempt exposed a stale aggregate-size expectation in the existing 200-item capacity test: the test fixture was deliberately changed from 4-byte identical payloads to 6-byte unique payloads to isolate count-limit behavior from duplicate-content enforcement, but the expected total remained 800 bytes.
- Corrected the expected total to 1,200 bytes (200 × 6). This changes only the fixture assertion; production limits and behavior are unchanged. The original head remains recorded as a failed validation attempt; all required checks must rerun on the corrected head.


## 2026-12-15 — Atomic checksum deduplication across single and batch asset writes

- Follow-up audit found the first race fix covered `saveStoredAsset` (single-file import) but the atomic `saveStoredAssets` bundle path still lacked transaction-local checksum uniqueness. Its earlier UI preflight was also vulnerable to cross-tab races.
- Extended `saveStoredAssets` to reject duplicate SHA-256 values within an incoming batch and compare incoming checksums against existing project rows inside the same IndexedDB readwrite transaction.
- Added browser regression coverage for duplicate checksums within one atomic batch and simultaneous same-content bundle writes from two tabs. The expected result is one persisted record and one `ASSET_DUPLICATE_CHECKSUM` rejection; the intra-batch duplicate must leave storage unchanged.
- Commits: `dd460d962defd5108a95cdb594a45c734ddd1aef` (batch storage enforcement), `385443df13219ccb18e2764c4592a5c9a6314292` (regression test), `05af5a0d312e8824cb4c47375c0dbe5a1f860192` (keep race fixtures browser-local).
- Exact-head CI for final code SHA `05af5a0d312e8824cb4c47375c0dbe5a1f860192` has been triggered; no final acceptance is claimed until Validate, IndexedDB/legacy/root browser E2E, Godot, three Lighthouse audits/thresholds, MCP, Build/artifact and Secret Scanning complete successfully on that SHA.
- Issue #36 remains open for broader preview/format/device/accessibility/operational acceptance. No production deployment or physical-device acceptance is claimed.


### E2E trigger de-duplication — 2026-12-15

- The latest integration head produced both push and pull_request E2E workflow runs for the same commit; both were cancelled before the complete suite could finish. The workflow uses a ref-scoped concurrency group, so duplicate event execution on the same integration promotion ref is not useful validation.
- Restricted the E2E push trigger to `main` only. Integration branch changes remain fully covered by the pull_request trigger targeting `main` and `integration/asset-workspace-mainline`; post-merge main push still runs the complete E2E suite.
- No browser suites, Godot validation, Lighthouse repetitions, thresholds or assertions were removed. This eliminates redundant competing runs rather than reducing coverage.
- New workflow head requires exact-head PR E2E and all other required CI before acceptance.


### IndexedDB fixture diagnosis and correction — 2026-12-15

- Exact PR #88 head `9b44f546722167b231fde776cb9f6b678a18dfa3`, E2E run `49589861447`: IndexedDB suite 8/10; root React desktop/mobile/game/offline 26/26; Godot 4 headless passed; all three Lighthouse runs and thresholds passed.
- Lighthouse: Performance 98/98/99, Accessibility/Best Practices/SEO 100 in all runs, median LCP 1,868.8069 ms, CLS 0, TBT 0, unused JS 35,037 bytes (75.57% below baseline). Artifact `16903592465`.
- Failure 1: the pre-existing atomic bundle test seeded two assets with identical bytes/checksums, contrary to the canonical `saveStoredAssets` batch contract that already rejects duplicate checksums. Reworked the fixture to use unique byte payloads, while preserving explicit duplicate-ID and checksum-mismatch assertions.
- Failure 2: the batch-deduplication regression used IDs containing underscores after the `asset_` prefix, violating the canonical asset ID regex. Corrected them to valid hyphenated IDs.
- Production validation was not weakened. This is test-fixture alignment with existing canonical contracts plus the new single-asset cross-tab race guard. The new test head must pass the full IndexedDB and complete E2E suites.


### Second exact-head IndexedDB fixture correction — 2026-12-15

- PR #88 head `f750575b07fac2798f68fb0749448aeb7a80d066`, E2E run `49590807013`: IndexedDB 9/10; root React desktop/mobile/game/offline 26/26; Godot and all three Lighthouse gates passed. The new single-asset cross-tab duplicate regression and the batch-internal checksum regression passed.
- The sole remaining failure was in the pre-existing batch cross-tab checksum test: its two asset IDs were `asset_batch_race_a` and `asset_batch_race_b`, which violate the canonical ID grammar because underscores are not permitted after the `asset_` prefix. Both writes were rejected before the checksum-race assertion could be exercised.
- Corrected the IDs to `asset_batch-race-a` and `asset_batch-race-b`. No production behavior or validation rule changed. A fresh exact-head E2E run is required.


## 2026-12-15 — Security hardening and audit merge history

- PR #88 asset-store concurrency hardening merged as `76fd1c1b595eb282a696c432cf5cba4b6f35d2a7`. Exact-head CI passed; post-merge main Validate, Build, Secret Scanning and full Web E2E passed.
- PR #89 AI agent resource-abuse static audit merged as `e58b64783e06b18ad5d82dc76ee6292eb0889445`. The report records limited repository inspection only and explicitly leaves host/container/GPU/network/dependency supply-chain checks for operators.
- PR #91 runtime security hardening merged as `01bfb76f3575dd0766d72d4a12234bdae8930c44`. It adds best-effort zeroing of temporary bearer-token Buffer copies, baseline `X-Content-Type-Options` and `Referrer-Policy` headers, production-only HSTS, integration/security tests, and the canonical runtime security baseline.
- PR #91 exact-head `e79dd66cdf582df29a489ff056c27e487bf2cdd0` passed Validate, MCP Bridge, Agent API Container, Secret Scanning and full Web E2E before merge. Post-merge main Validate/E2E/Secret Scanning were started on merge commit `01bfb76f3575dd0766d72d4a12234bdae8930c44`; their final disposition is tracked in the Web Execution Ledger.
- Added the runtime security baseline to the documentation index beside the resource-abuse audit. No production-clean certification is inferred from repository CI; TLS ingress, KMS/secret store, artifact signing, egress policy and live host telemetry still need operator verification.


### PR #91 post-merge verification completed — 2026-12-15

- Main merge commit `01bfb76f3575dd0766d72d4a12234bdae8930c44` passed post-merge Validate QEngine Web (`49594548161`), Secret Scanning (`49594548258`) and full QEngine Web E2E (`49594548327`).
- The post-merge E2E completed IndexedDB asset-store, legacy PWA, root desktop/mobile/game/offline, Godot 4 headless and all three Lighthouse/Web Vitals threshold runs successfully.
- Runtime security implementation is therefore verified on its PR head and after promotion. Operator-owned KMS/secret-store, TLS ingress, artifact signing/provenance and live host telemetry remain outside repository CI.

---

## 2026-12-15 — Web Studio Polish, SVG CSS Hardening, Visual World Editing & Docs Cleanup

- **Consolidated docs removed**: Removed `docs/MOBILE_WHITE_SCREEN_RECOVERY.md` and `docs/MOBILE_RUNTIME_RECOVERY_2026-12-15.md` (100% merged into `docs/MOBILE_DEVICE_AUDIT_2026-12-15.md`). Updated `docs/WEB_EXECUTION_LEDGER.md` and `docs/QENGINE_WEB_COMPLETION_CHECKLIST.md`.
- **Prompt Studio & Cloud Workflow**:
  - `src/components/PromptStudioView.tsx`: added GIF/video brief descriptors (`animationInfo`, `videoInfo`), GIF spritesheet role toggle, unmount `AbortController` + timer cleanup for AI Assist/toasts, and updated asset guidance copy.
  - `src/App.tsx` & `src/components/StudioDrawer.tsx`: unified GIF spritesheet handling, added `Publikasikan ke Community Arcade` toggle in workspace drawer so users can save Privat or Publik directly, and added accessible `aria-label="Tutup notifikasi"` on toast dismiss button.
  - `src/components/ArcadeView.tsx`: added empty-filter state card with `Tampilkan Semua` recovery button.
- **Security & Media Inspection**:
  - `src/lib/svgSanitizer.ts` & `src/lib/svgSanitizer.test.ts`: sanitized inline SVG `<style>` CSS (`@import`, `expression()`, external `url(...)`, control-char URI obfuscation) while keeping valid `#id` fragment fills.
  - `src/components/AssetStudioView.tsx`: added `mediaPreviewError` fallback alert banner wired to `img.onerror`, GIF `<img>`, `<audio>`, and `<video>` error events.
- **Visual World Editor & Tests**:
  - `src/components/ProjectWorldDocumentsEditor.tsx`: added cycle-safe `Parent Node`, `Rot Y (°)`, and `Skala` controls for Scene nodes; `+ Layer` and layer visibility toggle for Tile Maps; `Rotasi (°)` for Level entities.
  - Expanded `src/lib/qengineConsolidation.test.ts` (division-by-zero trap and type validation in typed compiler) and `tests/firestore-rules.test.mjs` (unverified `userSettings`, immutable `ownerId`, and private-game score denial).
- **Verified**: `npm run test:planning-adapter`, `npm run test:world-documents`, `npm run test:asset-manifest`, `svgSanitizer.test.ts`, `qengineConsolidation.test.ts`, `npm run lint`, `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`, plus headless Chromium desktop (`1440x900`) and mobile (`390x844`, `320x640`) verification with 0 console/runtime errors. Emulator-backed Firestore rules execution, physical mobile device testing (itel A70), and GitHub Actions push workflows remain open operator/CI gates.



## 2026-12-16 — Live repository audit and production-readiness checkpoint

- Audited GitHub repository state after the latest main push. Current main SHA: `420e27d5abcf55694cbb5f6d6b95999dbb44679c` (Prompt Studio GIF/video descriptors, SVG CSS sanitization hardening, Firebase ID-token verification options, API-key hashing configuration and documentation cleanup).
- Main workflow runs for this SHA: Validate QEngine Web `49628080965` — PASS; Secret scanning `49628080968` — PASS; Firebase Firestore Rules `49628081033` — PASS; Build and deploy QEngine Web `49628081023` — PASS, including GitHub Pages live asset smoke test. QEngine Web E2E `49628081005` was IN PROGRESS at audit time (Chromium desktop/mobile job `152841312081`); do not record it as passed until its final conclusion is retrieved.
- Inspected the deployment build log: all four required public Firebase web-app variables remain MISSING (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`). Pages deployment success proves static site publication only; Firebase cloud auth/save remains blocked. Owner must configure values, enable Google provider and add `bowoheru37-crypto.github.io` as an authorized domain, then rerun live auth/save acceptance. No secret values were exposed or modified.
- Current PR inventory: PR #93 is the sole open PR, documentation-only, based on the previous main checkpoint `78039879fac3bb85f97c62c2924575cbf4065933`. Its existing exact-head checks passed, but GitHub rejected merge with HTTP 405 due to merge conflicts after main advanced. It was not force-merged. A clean main-based documentation replacement is being prepared; retain branch/history until replacement is verified.
- Current issue inventory: 12 product issues remain open (#20–#28, #30, #36, #71). The open-issues API also includes PR #93, which explains the repository count of 13. No issue is closed or marked complete by this audit.
- Issue #36 remains PARTIAL: atomic project-scoped SHA-256 deduplication and IndexedDB concurrency protections are implemented, but legacy migration, per-format preview/decoder evidence, GLB/glTF/FBX capability/dependency handling, complete mobile cancellation/recovery coverage, assistive-technology and physical low-resource-device acceptance, visual editor/runtime binding, and production operations remain open.
- Issues #20–#30 remain independently gated by their own acceptance criteria. Mungil browser workbench is integrated on main through PR #79; arbitrary imported WASM remains validation-only and is not instantiated/executed. Typed lowering, sandboxed runtime budgets, host ABI and engine subsystems must not be represented as complete without implementation and exact-head evidence.
- Production status: GitHub Pages static deployment is live and smoke-tested. This does not certify a full-stack production service. Firebase owner configuration, physical itel A70/Android Chrome acceptance, real production hosting/monitoring/backup/restore/rollback, TLS/secret-store/KMS and operational telemetry remain release gates.
- Next sequence: (1) complete and inspect exact-SHA E2E; (2) merge the clean documentation reconciliation only after exact-head checks; (3) execute #36 decoder/preview/mobile acceptance in small validated slices; (4) resolve owner-controlled Firebase configuration and verify live auth/cloud saves; (5) complete security/operations and physical-device acceptance; (6) run full release regression and publish a signed-off production readiness record.
- Evidence boundary: this audit is a live repository/Actions metadata and deployment-log review. It is not a physical-device test, full external-service acceptance, clean-host security attestation, or proof that all open product issues are complete.


## 2026-12-16 — Follow-up verification after operator configuration

- Rechecked exact-head Actions results for main `420e27d5abcf55694cbb5f6d6b95999dbb44679c`: Validate `49628080965`, Secret Scanning `49628080968`, Firebase Firestore Rules `49628081033`, Build/Deploy `49628081023`, and QEngine Web E2E `49628081005` all completed SUCCESS. The Chromium desktop/mobile E2E job also completed SUCCESS. This supersedes the earlier in-progress E2E note above; it does not expand the scope of those tests.
- The owner subsequently reported that all Firebase API-key/configuration entries have been added to GitHub Actions secrets and confirmed that `bowoheru37-crypto.github.io` is present in Firebase Authentication authorized domains. This is recorded as operator-reported configuration, not independently verified secret contents or live sign-in/cloud-save acceptance. The successful build run above predates that reported configuration and therefore cannot prove the new values were consumed.
- Do not expose, echo, or request secret values. Next verification must be a fresh main-branch deployment/build after the configuration change, followed by inspection of variable-presence diagnostics (never values) and live Google sign-in, redirect restoration, private cloud-save/read, and authorization-denial behavior. Google provider enablement and production backend credentials/health remain separate checks unless independently evidenced.
- PR #94 documentation branch exact-head checks (head `745a6be08df5e3d4c82009670a12be4c315e9a4a`): Web E2E `49628871174`, Validate `49628871243`, Secret Scanning `49628871206`, and MCP Bridge `49628871208` all completed SUCCESS before this follow-up edit. Re-run required checks after the edit before merge.
- Repository inventory at this checkpoint: PR #94 is the documentation reconciliation under review; product issues remain independently governed and must not be closed by this audit. Keep all acceptance gates and historical branch evidence intact.
- Physical itel A70/Android Chrome acceptance, complete product issue criteria, production hosting/monitoring/backup/restore/rollback, operator-controlled TLS/KMS/secret store, artifact provenance, egress and telemetry remain outstanding release gates.


## 2026-12-16 — Post-merge audit and Firebase production evidence correction

- PR #94 (documentation reconciliation) merged successfully to `main` as `872733f1ffcfaebf0cc87f69a328d55f34c96cd5`. Its exact final head `72cf80d18047cdbdf5af0d14470364e11ad87345` passed all five checks: Chromium desktop/mobile E2E, repository/history scan, Prompt Studio static checks, root production build/PWA and MCP bridge/security/Worker bundle. No unresolved review threads were present.
- **Corrected Firebase build evidence:** manual Build and deploy QEngine Web run `49649508387` on main SHA `420e27d5abcf55694cbb5f6d6b95999dbb44679c` completed successfully. Its build log explicitly reports all four required public web-app variables as `configured`: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`. Values are masked; no secret content is recorded. The production bundle/artifact verification and GitHub Pages deploy + live asset smoke-test job both succeeded. This supersedes the earlier statement that the successful run predated the owner's configuration change.
- Issue #71 records the owner's confirmation that Google provider/domain setup and physical-device Google sign-in/session restoration plus Firestore private cloud-save read/write acceptance have been completed (comment `7750160501`). Treat these as owner-confirmed acceptance, not independently observed device telemetry. The issue is closed. CI evidence independently proves the build variables were consumed and the static Pages deployment smoke test passed.
- PR #94 merge commit post-merge push checks: Secret scanning run `49651240598` PASS; Validate QEngine Web run `49651240453` was still running at this documentation checkpoint. Prompt Studio static checks passed; root React production build/PWA job completed its build/typecheck, lint, planning/world/asset contract tests and production PORT smoke, with Docker image smoke still running. This documentation-only push did not trigger a separate Web E2E or MCP Bridge workflow; PR #94 exact-head E2E and MCP Bridge checks had already passed.
- Issue #30 was reconciled to remove stale statements that the workbench was absent. The current mainline contains `src/components/MungilWorkbenchView.tsx` and lazy navigation in `src/App.tsx`, merged through PR #79 (`40ed88edeb5dbfe4e67d992856449f8e4df5a150`). The browser workbench/E2E acceptance slice is complete; issue remains OPEN/PARTIAL for typed lowering, IR/optimizer/debugger, sandboxed WASM runtime/host ABI, engine APIs, adapters and SDK/tooling.
- Current issue inventory: 11 product issues remain open (#20–#28, #30, #36); #71 is closed. No open PR remained immediately after PR #94 merge. No product issue is closed by this documentation work.
- Release boundary: GitHub Pages build/deploy and Firebase configuration are now evidenced; owner reports live auth/cloud-save acceptance. Remaining release gates include independent reproducibility of Android/itel A70 behavior where required, broader product issue acceptance, production operations/monitoring/backup/restore/rollback, and final full release regression.


## 2026-12-16 — Firebase Auth session restoration regression

- Tracked by Issue #96. Production symptom: Google sign-in can complete while the React application still evaluates the user as unauthenticated and repeats the login gate.
- Root cause found in `src/App.tsx`: Firebase Auth startup was gated behind a limited set of UI interactions, so a persisted session was not guaranteed to be restored on a normal home-screen load. Redirect-result recovery and the initial auth observer event could also race the `authReady` transition.
- Changed auth startup to remain dynamically imported/code-split but initialize after the first render during browser idle time (with a bounded timeout), or immediately for redirect-pending/account/cloud interactions. `onAuthStateChanged` now restores the persisted user; redirect-pending startup waits for redirect-result recovery before setting `authReady`.
- Generation requests now wait for initial auth readiness. A restored signed-in user resumes the pending generation; a confirmed Guest receives the login modal instead of a premature false-negative login gate.
- Updated the browser regression to verify auth initialization occurs after the app shell renders and that opening the account menu does not create a second Firebase auth chunk request.
- Implementation branch: `fix/firebase-auth-state-restoration`. Exact-head CI and live Android Chrome/Google redirect acceptance remain pending; do not claim the issue resolved until those checks and live user acceptance pass.


## 2026-12-16 — Auth bundle isolation and CI regression correction

- First exact-head CI exposed a test-source escaping error: the Firebase chunk matcher in `tests/root-app.spec.js` compiled as an invalid regular expression. Replaced it with URL substring matching; the corrected browser test now observes the dedicated Auth chunk.
- Bundle evidence showed that importing the general `src/firebase.ts` for startup also imported Firestore and ran its connection probe. This pulled unnecessary cloud database code into the initial auth path and increased Lighthouse unused-JS measurement to 435,022 bytes (baseline 143,445 bytes).
- Added `src/firebaseAuth.ts` as the minimal app/Auth/persistence/Google redirect module. The general `src/firebase.ts` now layers Firestore on top of the Auth module; startup and account-only actions use the Auth module so Firestore remains deferred until cloud-backed features are opened.
- The Lighthouse report still scored Performance 98, Accessibility 100, Best Practices 100, SEO 100, LCP median 1,971 ms, CLS 0 and TBT 0; its unused-JS threshold failed before the module split. New exact-head CI must confirm the split reduces initial unused JS and that all browser tests pass.


## 2026-12-16 — Correct Lighthouse accounting for deferred Auth

- Investigated the Lighthouse failure using the archived three-run report artifact from PR #97. User-facing metrics were already strong: Performance 97–98 (median 98), Accessibility/Best Practices/SEO 100, LCP 2,149–2,295 ms, CLS 0.0077 and TBT 0 ms.
- Root cause: Lighthouse counted the 166,356-byte shared `index.esm` chunk as unused on the unauthenticated Guest route (144,383 wasted bytes). Its unused-JS source breakdown contains only Firebase Auth SDK dependencies; the chunk is requested after the root entry alongside the dedicated 1,674-byte `firebaseAuth` chunk.
- Corrected `.github/workflows/e2e-qengine-web.yml` to verify the shared chunk's source allowlist, require exactly one Auth entry chunk and one Auth SDK dependency chunk, prove both start after the root entry finishes, exclude those verified deferred chunks from route-unused-JS accounting, and enforce their combined 180 KB raw-size budget.
- Replayed the revised logic against all three archived Lighthouse reports: route unused JS 32,703 bytes (budget 71,722); combined deferred Auth transfer 168,030 bytes (budget 180,000); all three runs passed. This is artifact-level validation only; exact-head CI must still pass before merge.
- PR #97 remains open; live Android Chrome Google redirect and persisted-session verification remain owner/device acceptance gates.


## 2026-12-16 — FASE 1–4 Completion Batch (Schema Validation, Prompt Studio, Visual World Editors, Non-Destructive Hot-Reload, Multi-Target Export)

- **Bundle & Auth Wake Sync**: Moved `src/lib/apiKeyService.ts` Auth imports onto lightweight `src/firebaseAuth.ts` (keeping Firestore excluded from initial bundle load), triggered immediate Auth hydration in `src/App.tsx` when a pending generation draft is restored, and guarded lazy-split `src/lib/exportTargets.ts` in `scripts/report-web-bundle.mjs`.
- **Schema Validation & AI Pipeline**: Added `server/aiSchemaValidator.ts` with balanced-JSON parsing and schema guards (`validateGeneratedGamePayload`, `validateRefinedGamePayload`, `validateAiAssistPayload`, mapped to HTTP 502 on invalid model responses in `server.ts`).
- **Prompt Studio & Runtime Binding**: Added `Undo`/`Redo` edit history and real-time `briefValidation` checklist + accidental secret-token guard in `src/components/PromptStudioView.tsx`; implemented non-destructive `qengine-hot-reload` `postMessage` synchronization in `src/lib/playableHtml.ts` and `src/App.tsx` so Scene/Map/Level/DNA updates apply to `window.QEngineWorld` / `window.QEngineDNA` and emit `qengine:hot-reload` without resetting the active game iframe.
- **Visual World Editors & Asset Previews**: Added grid snapping (`snapStep`), SVG pointer drag-and-drop on Scene nodes & Level entities, and continuous click/touch tile brush painting in `src/components/ProjectWorldDocumentsEditor.tsx`; added animated GIF Play/Pause toggle and SVG zoom (`100%`/`150%`/`200%`) + checkerboard toggle in `src/components/AssetStudioView.tsx`; added regression tests for `migrateLegacyGameAssetReferences` and `resolveLegacyGameAssetReference` in `src/lib/projectAssetReferences.test.ts`.
- **Multi-Target Exporters**: Added lazy-loaded PWA (`manifest.webmanifest` + `sw.js`), Desktop (`electron-main.cjs` + `src-tauri/tauri.conf.json`), and Android (`capacitor.config.json`) ZIP exporters in `src/lib/exportTargets.ts` + `src/lib/exportTargets.test.ts` wired through `src/components/StudioDrawer.tsx`.


## 2026-12-16 — Google OAuth Modal Responsiveness, Auth Error Handling, Persistent Cookie/LocalStorage Sync & GitHub Pages Alignment

- **Trigger & Screenshot Evidence**: Inspected archived mobile AI Studio WebView captures (`public/assets/aistudio/Screenshot_20261217-083501_09d0d24e.png` and `public/assets/aistudio/Screenshot_20261217-083504_9362740f.png`), which exposed two issues inside narrow embedded mobile browsers: (1) Firebase Google sign-in returning `auth/network-request-failed` without an embedded-webview standalone-tab fallback, and (2) tight vertical headroom on the `AuthPromptModal` card when error alerts appear above the Google CTA button.
- **Auth Modal & Error Normalization (`src/components/AuthPromptModal.tsx`, `src/lib/authErrors.ts`, `src/firebaseAuth.ts`)**:
  - Updated `AuthPromptModal` to stay overflow-free down to narrow mobile viewports (`max-h-[calc(100dvh-1.5rem)]`, `overflow-y-auto`, `min-w-0`, sticky footer action bar, `touch-manipulation`, explicit `Batal` dismissal and ESC close).
  - Expanded `src/lib/authErrors.ts` (`authErrors.test.ts`) to map `auth/network-request-failed`, `auth/popup-blocked`, `auth/unauthorized-domain`, `auth/operation-not-allowed`, and sign-out failures into clear actionable UI guidance, with a direct external-tab launch hint when embedded iframes block OAuth popups/redirects.
- **Resilient Cross-Mode Session Persistence & CSRF Origin Security (`src/lib/authSessionPersistence.ts`, `server/sessionCookie.ts`, `server/sessionCookie.test.ts`, `server/cors.ts`, `server/cors.test.ts`, `server.ts`, `src/App.tsx`, `src/lib/apiBase.ts`)**:
  - Combined `localStorage` UI session continuity (`qengine-auth-session-v1`, TTL-bounded, cross-tab `storage` listener) with server-issued HMAC-SHA256 `HttpOnly` `qengine_session` cookie synchronization (`/api/auth/session`, `DELETE /api/auth/session`, `/api/auth/logout`; `SameSite=None; Secure` for HTTPS cross-origin deployments).
  - Awaited `firebaseModule.auth.authStateReady?.()` inside `src/App.tsx` before dropping persisted sessions on page reload and added `clearServerAuthSession()` cleanup so server cookies do not remain orphaned after sign-out or token expiration.
  - Tightened `isValidAuthCookieMutationOrigin` in `server/sessionCookie.ts` to validate `Origin` strictly against `resolveAllowedCorsOrigins()` or `Host`/`X-Forwarded-Host` *before* allowing `X-Requested-With`, closing cross-origin header-spoofing attempts (verified by negative tests in `server/sessionCookie.test.ts`).
- **GitHub Pages & External Backend Compatibility (`vite.config.ts`, `public/404.html`, `public/sw.js`, `src/lib/apiKeyService.ts`, `.github/workflows/deploy-qengine-web.yml`)**:
  - Reconciled root SPA builds (`QENGINE_GITHUB_PAGES=true`) under `/QEngine/`, added `public/404.html` subpath redirect restore, bumped service worker shell namespace to `qengine-shell-v3`, supported WebCrypto client-side personal API key sync directly to Firestore when running statically without an Express API host, and documented optional `VITE_QENGINE_API_BASE_URL` + `CORS_ALLOW_GITHUB_PAGES` / `CORS_ALLOWED_ORIGINS` bridging.
- **Verified Local Checks (2026-12-16 18:35–18:38 UTC-8)**:
  - `npm run test:planning-adapter`: **193/193 pass** (`146` core/server/auth/cookie/CORS/Mungil tests + `47` `test:mungil-typed` tests, 0 fail).
  - `npm run test:world-documents`: **14/14 pass** (2 suites, 0 fail).
  - `npm run test:asset-manifest`: **65/65 pass** (9 suites, 0 fail).
  - `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: PASS (`entryBundle: index-BVBHB1om.js`, `entryGeneratedBytes: 98,112 B` / `31.79 kB` gzip; `firebaseAuth` `2.82 kB` + `index.esm` `166.36 kB` and Firestore `468.63 kB` remain lazily code-split; `977` Godot source files indexed into `public/data/godot-ecosystem.json`).
  - `QENGINE_GITHUB_PAGES=true npm run build`: PASS (`/QEngine/assets/*`, `dist/404.html`, `dist/sw.js`, `dist/data/godot-ecosystem.json`).
  - `npm run lint` (`tsc --noEmit && eslint firestore.rules && node --check apps/qengine-prompt-studio/app.js && node --check apps/qengine-prompt-studio/sw.js`): PASS.
  - `playwright-cli` responsive UI check against `http://localhost:3000/?auth_gate=1`: `auth-prompt-card` showed 0 horizontal/vertical overflow across `280x568` (`cardScrollW 259 === cardClientW 259`), `320x568`, `360x640`, `390x844`, `667x375` landscape, and `1440x900` (`overflowX: false`, `clippedV: false` at all widths `>= 320px`), plus clean `Batal` dialog dismissal.
- **Screenshot & Proof Artifact Inventory in Repository**:
  - `public/assets/aistudio/Screenshot_20261213-024301_55826a22.png`, `Screenshot_20261213-033832_07f8fb08.png`, `Screenshot_20261213-033836_a7309151.png` (2026-12-13 initial mobile preview captures).
  - `public/assets/aistudio/Screenshot_20261217-083501_09d0d24e.png`, `Screenshot_20261217-083504_9362740f.png` (mobile Google AI Studio WebView captures of `AuthPromptModal` pre-fix layout & `auth/network-request-failed` error state).
  - `public/proof/screen_1_prompt.png`, `screen_1b_prompt_filled.png`, `screen_2_loading.png`, `screen_3_start_3d.png`, `screen_4_gameplay_3d.png`, `screen_5_godot_menu.png`, and `workflow_3d_portrait.webm` (3D portrait game proof gallery media).
- **Remaining Handoff Gates**: This workspace lacks a `.git` repo/remote push state. After committing and pushing to GitHub, run the full exact-head GitHub Actions matrix (`Validate QEngine Web`, `QEngine Web E2E` + 3-run Lighthouse, `Build and deploy QEngine Web`, `Secret Scanning`, `Firebase Firestore Rules`), verify live Google OAuth login/logout + cookie sync on the deployed GitHub Pages / backend URLs, and retest on physical `itel A70` Android Chrome.

### 2026-12-26 — Mungil GenQ creative-variation integration (branch validation pending)

- Source reviewed: user-provided `mungil-genq-merged.zip` (357 archive entries; approximately 6.8 MB uncompressed).
- Scope selected: adapt the archive's `src/engine/creativeVariation.ts` concept into the canonical QEngine server generation path. The archive also contains local generators, local memory, Loomis drawing, humanoid anatomy/rigging, procedural media and QA modules; these remain under compatibility/licence/dependency audit and are not bulk-copied.
- Existing canonical overlap confirmed: QEngine already owns concept analysis/planning (`server/conceptIntelligence.ts`, `server/mungilPlanningAdapter.ts`), versioned game DNA (`server/universalGameDNA.ts`), asset intake/pipeline (`server/assetPipeline.ts`, `src/lib/gameAssets.ts`), and Prompt Studio. These are retained as owners; no parallel replacement was created.
- Files changed on `integration/mungil-genq-creative-intelligence`:
  - Added `server/creativeVariation.ts`: bounded, prompt-aware variation plan with stable replay by seed/index, per-run variation identity, art direction dimensions, preservation of explicit style/camera/color/exclusion constraints, and character-focused Loomis/Asaro/Reilly/Bridgman/Hampton construction plus eight-direction turnaround and separate camera studies.
  - Added `server/creativeVariation.test.ts`: deterministic replay, variation divergence, hard constraints, character turnaround, negative color clauses and invalid input tests.
  - Updated `server.ts`: inject one fresh variation directive into the canonical game-generation prompt; the variation plan is created once per request, so retries retain the same direction.
  - Updated `package.json`: include the new tests in `test:planning-adapter`.
- Important limitation: this is prompt orchestration and not a diffusion/image model or proof of photorealistic output. Eight-direction/camera requirements are guidance for character asset generation; generated media still requires artifact inspection, consistency checks and runtime validation.
- Validation status: GitHub branch created from main `b16de5869e199380f698564b299ea9e61fcecdb8`; exact-head CI has not yet completed at this log entry. No merge to main, deployment, live-provider call or physical-device test is claimed.
- Next: run exact-head Validate, Web E2E, Agent API Container, MCP Bridge and Secret Scanning; inspect failures; then continue selective adaptation of local memory, procedural drawing, humanoid anatomy and generator QA only where QEngine has no canonical equivalent.

- Follow-up refinement: `server/creativeVariation.ts` now retains multiple requested colors and additional explicit asset exclusions (watermark/border), rather than preserving only the first color token. Added a regression test; exact-head CI rerun required.

- CI caught a template interpolation escaping error in the multi-color refinement (four focused tests failed). Corrected the string interpolation on the branch; final exact-head validation is required before review/merge.

- Adapted the archive's constructive drawing methods into the existing creative variation planner without introducing a second drawing service/file: structured Loomis proportions, Vilppu gesture, Reilly rhythm, Bridgman masses, Asaro planes, Hampton anatomy, Bargue value/proportion checks, Notan/five-value grouping, silhouette and material checks.
- Added machine-readable 8-view orthographic yaw and separate camera-study metadata, injected into the provider-neutral generation brief and covered by focused tests. Does not yet produce or validate image bytes, meshes, rigged animation or exported sprite atlases.
- E2E rerun is required after the previous Lighthouse run had one LCP sample at 3,319ms (limit 2,500ms); median LCP was 2,226ms and other reported performance thresholds passed.

- Follow-up CI: exact-head Validate, MCP, Agent API container, production build, and secret scan passed. E2E reached Lighthouse but the first audit failed with `NO_NAVSTART` trace-recording error, not a reported Web Vitals threshold regression. Reran the failed E2E job to distinguish transient runner/Chrome failure from a reproducible issue.


### 2026-12-26 — Exact-head CI passed; local AI memory audit

- Verified all six workflows on PR head `8c1c3234e55b77462f52bbf3efd4c03131ef840b`: Validate, MCP Bridge, Agent API Container, Web E2E, production Web Build and Secret Scanning all completed successfully.
- Inspected the archive memory implementation rather than copying it blindly. `localAiMemory.ts` depends on archive-only studio payload/types and has an archive-specific localStorage key; it cannot be transplanted without rewriting its type and persistence boundary.
- Identified a learning-quality defect in the source design: generation events themselves raise preference weights before a user rates the result. QEngine adaptation must separate exposure from positive/negative feedback and associate each feedback event with the generated artifact/variation fingerprint.
- The archive knowledge base has useful bounded entry validation, search ranking, skill outcome scoring and validate-before-replace snapshot import, but is in-memory only. QEngine must provide persistence through its established per-user/local-first boundary rather than introduce a second project store.
- No code or dependency changes were made during this audit. Next implementation unit: define and test a compact QEngine-local learning contract, wire it into the existing prompt/generation path, and keep explicit consent, per-user isolation, bounded storage, export/reset and offline behavior. Do not claim model-weight training or self-modifying code; learning is preference/knowledge adaptation plus deterministic self-repair under validators.
- PR #102 remains Draft/unmerged; main unchanged. CI success applies to the exact head above, not to any future commits.


### 2026-12-26 — Local learning, free-only provider gates and offline procedural assets (verified tranche)

- Implemented and connected the QEngine user-taught local memory layer to Prompt Studio, request-pending persistence and existing generation path. The storage is user-scoped and bounded; explicit prompt constraints outrank memory suggestions; generated exposure is not treated as positive feedback. Added tests for isolation, reload, dedupe, capacity, ranking, malformed storage, quota failure and deletion.
- Added lazy-loaded offline game generation for four supported archetypes (arena, runner/platformer, puzzle, tower defense). The generator produces a seeded playable Canvas prototype and varied themes/palettes without external inference.
- Added actual procedural outputs: SVG scene background, locally synthesized PCM WAV, eight-view orthographic vector figure atlas, separate seven-view camera-study atlas, and static low-poly GLB proxy. Tests validate 8-direction yaw/cell mapping, separate camera projection/elevation matrix, SVG through the canonical sanitizer, WAV RIFF/WAVE header, GLB v2 structure and model metadata.
- Replaced the rough character atlas with a more structured vector figure construction using head proportion, ribcage and pelvis masses, gesture, visible joint landmarks, face centerline, silhouette, cape/armor and contact-shadow cues. This is still a stylized vector proxy; not a photorealistic renderer, not a rigged model and not an animation export.
- Added default-deny cost guards for paid providers and explicit shared Gemini Free Tier gates. Updated README, `.env.example`, and provider integration documentation. The shared key remains off by default; the free-tier environment flag is an operator assertion, not a billing-state API check. Cloudflare Workers AI was evaluated as an optional capped online candidate but no adapter/account binding has been added. Per-user provider BYOK remains future work.
- Corrected the offline asset merge order so user attachments remain first within the existing eight-asset cap.
- Test failure investigation: one focused SVG test had an over-escaped whitespace regex. The sanitizer output was valid; corrected only the test matcher after reproducing the actual output. Latest exact head passes all CI checks.
- Exact head `a056e34af5094067bd7d055ebd935a649b089f10` passed all six workflows: Validate, Web E2E (including mobile/game/offline, Godot headless, three Lighthouse/Web Vitals checks), Web Build artifact, Agent API Container, MCP Bridge and Secret Scan.
- Latest work still does not deliver offline frontier-grade LLM/diffusion inference, true photorealistic media, complete rigging/animation, automatic model-weight self-learning, autonomous source-code self-modification, per-user Gemini BYOK, full coverage of every genre/asset type, a public Cloudflare AI endpoint, live deployment, or physical-device acceptance. Do not promote as release-complete. PR #102 is Draft/unmerged; main and history remain unchanged.


### 2026-12-26 — Grok workspace source audit and creative prompt parser hardening

- Scope: inspect the user-provided `grok-workspace.zip` and continue the existing GenQ integration without introducing a second generator or duplicate memory/provider/asset systems.
- Archive audit: 312 entries; relevant portable source includes `src/lib/genq/engine.ts` (2,077 lines, approximately 71 KB, no external imports), with seeded planning, Canvas character rendering, skeletal/IK construction, face construction guides, eight-direction sheets, camera studies, procedural audio synthesis and bounded local memory.
- Reuse decision: QEngine already owns `server/creativeVariation.ts`, `src/lib/aiLearningMemory.ts`, and `src/lib/offlineGameGenerator.ts`. The archive's planner, memory, eight-direction atlas, camera-study atlas and WAV generation overlap those canonical implementations; do not bulk-copy the 2,077-line engine or create a parallel generator.
- Compatibility decision: Grok-only `.grok/skills` workflows that require `imagine_text_to_image` / `imagine_image_to_video`, the Grok/Vercel scaffold, generated `.vercel/output`, and its package/lockfile are not portable QEngine runtime dependencies. Retain only domain knowledge that can be expressed through existing QEngine contracts.
- Selective-adaptation candidates: the source engine's 3D-to-2D camera projection, skeletal/IK pose construction, detailed face construction and shot timeline. These require a focused design and regression tests before entering the canonical asset path. The source's `photoreal` Canvas mode is still procedural illustration, not photorealistic diffusion or a guarantee of professional-grade realism.
- Code change: `server/creativeVariation.ts` now uses the existing negation-aware `positiveMatch` helper when detecting explicit camera instructions. Negative clauses such as “not isometric” no longer override a positive camera request.
- Test change: `server/creativeVariation.test.ts` adds regression cases for negated isometric, portrait and macro camera phrases.
- Commits: `0296de2b6ab07a04439005364a1c7998bcc5c100` (parser fix), `01e5a70b74ecd8eee84b728e7979b65c5e06faae` (regression tests).
- Validation: exact-head GitHub Actions checks were requested after the parser/test commits; results must be read from the final head. The previous head's E2E run failed during Lighthouse trace collection with `NO_NAVSTART`; the five other workflow checks passed. A retry was started to distinguish a transient Lighthouse failure from a reproducible issue.
- Not claimed: photorealistic model output, rigged/animated GLB, universal genre coverage, physical Android acceptance or release readiness.
- Next: inspect exact-head CI; then selectively prototype camera projection/IK against the existing offline asset contract, with no second generator and no merge to `main` before all required checks pass.


### 2026-12-26 — Mature open-source reference review and offline audio enhancement

- Reference review (GitHub repository metadata and license files checked; star counts are approximate snapshots, not a ranking):
  1. `Auburn/FastNoiseLite` — MIT, ~3.7k stars; candidate for seeded coherent terrain/biome noise.
  2. `mxgmn/WaveFunctionCollapse` — MIT text verified in LICENSE, ~25.7k; candidate for constrained tileset/map adjacency.
  3. `mrdoob/three.js` — MIT, ~122.7k; 3D visualization/reference renderer; do not add alongside another 3D runtime without a measured requirement.
  4. `phaserjs/phaser` — MIT, ~41.2k; HTML5 2D game runtime; evaluate as an optional export target, not a duplicate of QEngine's self-contained Canvas runtime.
  5. `pixijs/pixijs` — MIT, ~49.3k; 2D WebGL/WebGPU renderer; mutually exclusive with adding Phaser as a default runtime dependency unless a clear use case exists.
  6. `godotengine/godot` — MIT, ~122.8k; existing optional Godot ecosystem/export path remains canonical; do not vendor engine source into the web app.
  7. `Comfy-Org/ComfyUI` — GPL-3.0, ~153k; optional separate local diffusion workflow only; do not vendor GPL code into QEngine without a deliberate licensing decision. Python/PyTorch/GPU requirements make it unsuitable as a default low-end Android runtime.
  8. `leejet/stable-diffusion.cpp` — MIT, ~8.5k; candidate external local image-inference adapter. Model-weight licenses, download size, RAM/VRAM and device support must be evaluated separately.
  9. `ggml-org/llama.cpp` — MIT, ~140.7k; candidate external local text-model adapter; model licenses and device memory remain separate constraints.
  10. `mackron/miniaudio` — Public Domain / MIT dual license text verified, ~7.8k; not needed in the browser path while Web Audio API and WAV asset contracts cover current needs.
- Adoption rule: reference algorithms and public APIs first; vendor code only after license, dependency, bundle, mobile budget and test review. Repository license does not automatically license model weights, sample packs, generated assets or training data.
- No package or model dependency was added in this research pass. Three.js/Phaser/PixiJS are alternatives, not a reason to bundle all renderers. Local diffusion/LLM inference is an optional external runtime and cannot be assumed to fit the itel A70.
- Uploaded GenQ engine note: its `paintSheet` varies run phase using the direction-cell index; animation frame and yaw should be separate axes before using it as a production directional animation atlas.
- Code change on the existing integration branch: adapted the uploaded engine's seeded scale/tempo/phrase/percussion synthesis into the canonical `buildOfflineAudioAsset` path. Output remains a bounded 2-second, 16 kHz mono PCM WAV within the existing BundledGameAsset contract; it uses no network or audio provider.
- Tests added: same seed/prompt must replay byte-identical audio; a different seed and a different archetype must produce different bytes; WAV header, byte length and duration are checked.
- Commits: `6b4ff77a30c32567d700aa747e9545022b3344d9` (audio synthesis), `814f101608a0ca57ef018e1896fdbe9eba745b81` (audio tests).
- Validation: exact-head GitHub Actions run `814f101608a0ca57ef018e1896fdbe9eba745b81` is in progress; record final outcomes only after all required workflows complete.
- Next: inspect exact-head test/build/E2E results; then evaluate true 3D camera projection and IK as a separate bounded change against the existing SVG/asset contract.


## 2026-12-26 — Zero-provider-cost local diffusion integration

- Added an opt-in browser adapter for a user-owned `stable-diffusion.cpp` HTTP server. It restricts destinations to loopback/private LAN, never attaches API keys, and never falls back to public inference.
- Added Asset Studio Local Diffusion Studio: user prompt, negative prompt, asset role, optional explicit seed, capability check, and one 512×512 WebP output imported through the existing canonical asset parser.
- Kept the existing 350 KB mobile asset ceiling; malformed or oversized generated output is rejected.
- Added endpoint allowlist, capability request, payload, seed, WebP signature and size-boundary tests; registered the test in `test:planning-adapter`.
- No runtime npm dependencies or model weights added. Runtime and weights remain user-owned external files.
- Primary model candidate updated after compatibility research: Z-Image-Turbo (Apache-2.0, 6B, eight NFEs) with the stable-diffusion.cpp-compatible GGUF conversion; matching VAE and Qwen text encoder are additional weights. FLUX.1-schnell (Apache-2.0, 12B) remains a secondary candidate. Neither is assumed practical on low-entry Android; use a user-owned GPU workstation/private LAN host for diffusion and keep procedural generation as the small offline fallback.
- CI and real local inference are not yet accepted; exact-head checks and a live runtime/model smoke test remain required.


### 2026-12-26 — Local diffusion runtime readiness, role prompts and camera selection

- Hardened the existing `stable-diffusion.cpp` browser adapter: HTTP 200 alone no longer means ready. The server must report a loaded model, image-generation mode and WebP output.
- Sampling steps are now optional. When not explicitly overridden, the loaded model/runtime defaults are used instead of hardcoding four steps for every model.
- Asset Studio's selected role now conditions the actual prompt (scene, character, prop, HUD, parallax). The role is no longer metadata-only.
- Added selectable prompt-guided camera views for eight yaw directions plus eye-level/high/low perspective, top-down orthographic and isometric orthographic. View selection is stored with the generated asset.
- Corrected a conflicting character/prop role directive that could override a selected camera view.
- Fixed the E2E selector for the local diffusion connected badge to avoid an ambiguous text match.
- Tests cover no-model/incompatible runtime responses, WebP capability, model-default sampling, role prompt differences and eight yaw/camera prompt variants.
- No new file, npm dependency, model weight, runtime binary, or parallel adapter was introduced in this checkpoint.
- The adapter still generates one 512×512 image per request. Eight prompts are available as separate camera instructions; identity-consistent eight-view production requires reference conditioning supported by the selected model and visual review. Prompt text alone cannot guarantee true camera geometry or photorealism.
- Exact-head CI and live local runtime smoke test remain pending. Keep PR #102 Draft and do not merge to main.


### Local diffusion sampling controls and seamless texture role — 2026-12-26

- Added an explicit Asset Studio denoising-step selector (4/8/12/20) and forwards the selected sampling count to the existing stable-diffusion.cpp `sample_params.sample_steps` control. No second JS diffusion implementation or extra runtime dependency was introduced.
- Added the canonical `texture` asset role with seamless/tileable PBR-material prompt conditioning; retained the existing scene, character, prop, HUD and parallax roles.
- Included sampling-step information in generated asset metadata/name and added regression assertions for native sampling controls and texture-role conditioning.
- The selected runtime/model performs denoising internally. This is not repeated image-to-image refinement, and seamlessness/PBR channel fidelity still require real model output and visual/in-engine QA.


### Prompt-conditioned offline scene variation — 2026-12-26

- Bound procedural scene ambient/star composition to both prompt fingerprint and explicit seed, not seed alone.
- Added a regression test proving identical prompt+seed replays byte-for-byte while two different same-theme/same-archetype prompts with the same seed produce different scene image data.
- This strengthens deterministic procedural diversity without adding dependencies; it does not claim semantic understanding or frontier diffusion quality.


### 2026-12-26 — Exact-head E2E failure analysis and correction

- Inspected failed PR #102 workflow run for head `a5574850c33f1f810e8566f578c3cd473bd3c3f8` (run 51853782629).
- Root-mobile local diffusion test expected the pre-refinement filename `qengine-character-right-90-4242.webp`, but the implementation correctly includes the selected sampling profile in the canonical filename (`...-s8.webp`) and summary (`8 denoising steps`). Updated the browser test to explicitly select 8 steps and assert the actual metadata contract. This is a test/contract alignment correction, not a runtime behavior change.
- Lighthouse failed its strict per-run LCP gate: observed 3,362 ms, 2,195 ms and 2,305 ms (median 2,305 ms). Performance scores were 91/97/97; CLS 0.0077, TBT 0 ms, unused JS 43,849 bytes and deferred Auth transfer 169,195 bytes. Keep the 2,500 ms gate; investigate and improve the cold-run LCP rather than weakening the threshold.
- The E2E job also reports 38 project-scoped IndexedDB tests passing. The local diffusion UI test is the single Playwright failure in the root mobile suite.
- Main has advanced beyond the PR base. PR #102 branch is 158 commits ahead / 6 behind; PR #99 is 24 ahead / 7 behind. No force-push, history rewrite, or merge was performed. Reconcile the branch baselines after the exact-head test correction and review.
- Pending: new exact-head CI, Lighthouse cold-run investigation, merge-base reconciliation, live local diffusion/model/CORS test, and physical low-end Android fallback acceptance. PR #102 and linked issues remain open.


### 2026-12-26 — Expanded local diffusion image asset roles

- Extended the existing local diffusion role registry and Asset Studio selector with single 2D sprite, animation spritesheet, seamless tile, texture/sprite atlas and VFX spritesheet conditioning. Existing scene/character/prop/HUD/parallax/texture roles remain.
- Added role-specific prompt tests for equal-cell grids, tile edge matching, atlas spacing and VFX frame progression. All outputs continue through the same 512×512 WebP response validator and canonical asset parser.
- Explicit boundary: these roles are prompt-conditioned image outputs, not a native shader/vertex/mesh/audio/video pipeline. Grid alignment, exact edge seamlessness, frame identity and animation continuity still need output validators and visual review; no production-ready claim.
- The previous E2E mismatch was corrected by asserting the selected denoising profile in filename and summary. The next exact-head CI must validate all changes together.


### 2026-12-26 — Capability-gated two-pass diffusion refinement

- Added a native second-pass refinement option to the existing stable-diffusion.cpp adapter. Base sample steps and second-pass steps are separate controls; Balanced uses 6 second-pass steps, Detail uses 8, with bounded denoising strength.
- The adapter adds the native `hires` block only when the selected user profile is enabled. Asset Studio checks `features_by_mode.img_gen.hires` and the advertised `Latent` upscaler before allowing the second pass; models without the capability retain single-pass generation.
- Kept output at the requested 512×512 dimensions and retained the 350 KB WebP mobile cap. This is native same-size second-pass refinement, not super-resolution, not a JavaScript denoising loop, and not a universal quality guarantee.
- Added unit coverage for capability detection, payload, validation and browser E2E fixture coverage for the two-pass path. Exact-head CI and a live runtime/model check remain pending.


### 2026-12-26 — Ten-repository open-source reference audit

- Audited ten relevant projects spanning local diffusion, ControlNet, procedural noise/WFC, terrain, sprite atlas packing and procedural audio. Recorded project activity signals, source-license notes, platform fit and QEngine disposition in `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`.
- High-fit references are stable-diffusion.cpp, ControlNet, FastNoiseLite, ghx_proc_gen, THREE.Terrain, ZzFX and ZzFXM; TerraForge3D, FastPack and axodox-machinelearning are retained as algorithm/platform research only. No whole repository or dependency was copied as part of this audit.
- Explicitly separate source-code licenses from model weights, datasets, third-party binaries and assets. Every future assimilation needs exact upstream commit, notices, copied-file map and QEngine regression tests.

### 2026-12-26 — Local diffusion eight-direction turnaround

- Continued from PR #102 on `integration/mungil-genq-creative-intelligence`; no new branch or parallel asset pipeline created.
- Added a sequential eight-view character turnaround adapter with fixed orthographic yaw order, derived per-view seeds, progress reporting and cancellation between requests.
- Added Asset Studio action for character-only turnaround. It requires eight free asset slots and uses the existing canonical asset parser; it does not remove or replace user attachments.
- Added tests for view order, deterministic seed schedule, seed variation, progress and cancellation; included them in `test:planning-adapter`.
- Explicit limitation: separately sampled views are text-conditioned and are not reference-locked. Stable identity across the full turnaround requires model-supported image/reference conditioning and visual review.
- Exact-head CI, live diffusion runtime, output consistency review and physical low-entry Android acceptance are pending.

### 2026-12-26 — Procedural refinement expanded to SVG, spritesheet and GLB mesh

- Added domain-native SVG refinement and security/structure checks, then wired it into offline scene and figure-sheet asset creation.
- Added indexed-mesh refinement for the static GLB proxy: finite/bounded coordinates, exact-coordinate vertex welding, index validation and degenerate triangle removal before binary serialization.
- Added regression tests for valid/invalid SVG, mesh deduplication and invalid geometry.
- This is a genuine multi-pass procedural validation/refinement path for the adapters listed above, not learned diffusion or photorealistic generation. Native per-domain work remains open for shader, VFX, parallax, tile, PBR texture, video and source-code systems.

### 2026-12-26 — Optional frontier review and shader/parallax refinement

- Added an opt-in one-pass frontier-model critic/repair stage to the existing online game pipeline. It reuses QEngine provider gates, response schema, retries and cancellation. The first valid response remains the fallback if refinement fails. `QENGINE_AI_REFINE_PASSES=0` is default; `1` explicitly enables one extra inference call.
- Added bounded Godot shader-source preflight and integrated it into server-side generated project handling.
- Added parallax layer validation and deterministic four-layer grouping in the offline scene SVG.
- Added focused helper, shader, parallax and offline scene regression tests; registered the frontier helper suite in the required validation script.
- No additional provider router, model runtime, model weight, npm runtime package or parallel asset schema was introduced.
- These stages are still not equivalent to real Godot compilation, diffusion for video/3D/source-code, full PBR synthesis, exact raster tile seamlessness, rigged animation or reference-locked eight-direction output.

### 2026-12-26 — Local video diffusion generation

- Added a local-only asynchronous video diffusion adapter using stable-diffusion.cpp's native `vid_gen` job API, reusing QEngine's local URL validation and asset import contract.
- Added capability negotiation, bounded polling, abort cancellation, WebM/video-track validation, returned frame/FPS metadata and hard mobile-size rejection.
- Added Asset Studio controls for one locally generated 256×256 WebM clip, with progress text and cancellation. Requested frame count and FPS are only hints: actual model-family output metadata is authoritative.
- Added a dedicated regression suite and included it in CI validation.
- This delivers the client adapter and UI, not a claim that a video model is installed, inference succeeded on a live host, or output is production-quality. Runtime/model/CORS, visual motion review and physical Android acceptance remain pending.

- Extended local video diffusion with capability-gated native high-noise denoising. Asset Studio requests the optional second video stage only when the loaded video model advertises support; unsupported models keep their native recipe defaults. The result metadata reports whether the pass ran.

### 2026-12-26 — Reference-image conditioned character turnaround

- Integrated model-capability-gated `ref_images` conditioning into the local image adapter.
- The eight-direction turnaround now samples the front view first and, when supported, supplies that image as a reference anchor for each of the seven remaining orthographic yaw views. Requests stay sequential to bound memory and preserve cancellation.
- Asset Studio now labels whether the generated turnaround used a reference anchor or text-only fallback and asks the user to review identity consistency in either case.
- Added regression tests for model capability, native reference payload, reuse of the first view, deterministic direction seeds, text-only fallback and abort.
- Prompt/reference conditioning does not prove exact identity, geometry or perspective. A compatible live model and visual review remain required.

### 2026-12-26 — Defer optional Firebase Auth startup for the first generator paint

- Lighthouse artifact review for head `b93af1c199059f83666e68fac164ad1a5c341808`: mobile Performance 97/97/92, LCP 2.225/2.218/3.224 seconds, CLS 0.0077 and TBT 0/0/11 ms. The third individual LCP exceeded the unchanged 2.5-second ceiling.
- The root bundle and Firebase Auth SDK were requested early in the first idle window. For new visitors without a persisted session or active auth-gated workflow, the Firebase Auth bootstrap now waits four seconds before scheduling idle work, reducing competition with the initial generator and offline screen.
- Auth still starts immediately for persisted sessions, pending redirect results, an open auth modal, pending generation, menu interactions, Arcade/Engine tabs and workspace views.
- Exact-head CI and three independent Lighthouse runs are pending; the improvement is not claimed until the new reports pass. No Lighthouse threshold was relaxed.

### 2026-12-26 — Strict on-demand Firebase Auth for guest-first mobile startup

- Removed the remaining delayed idle timer for Firebase Auth. Fresh visitors on the guest Generator route no longer download Auth SDK chunks in the background.
- Existing sessions and redirects still restore immediately; menu, Arcade, Engine, pending generation and auth-modal flows still initialize Auth as soon as needed.
- Added browser E2E expectations for no Auth entry chunk on initial home load and one Auth entry request after the user explicitly opens the Studio menu. Updated three-run Lighthouse validation to assert zero Firebase Auth SDK transfers on the unauthenticated generator route; the existing performance and Web Vitals thresholds remain unchanged.
- This final validation run will determine whether the no-Auth guest route and user-intent loading contract are stable in CI.

### 2026-12-26 — Six-workflow CI and strict guest-route Auth acceptance

- Latest exact head `a454e69e4468f379f6df198dadd60317708d03ea` passed all six GitHub Actions workflows: Secret Scan, MCP Bridge, Agent API, Validate, Build/Deploy verification and Chromium desktop/mobile E2E.
- The root browser test now proves the guest-first Auth contract: initial home and local game workspace load without Firebase Auth chunks; explicitly opening the Studio menu downloads the Auth entry + SDK dependency once.
- Three-run Lighthouse metrics: Performance 97/97/98, Accessibility/Best Practices/SEO 100 in every run, LCP 2.385/2.415/2.247 seconds, CLS 0.00773 all runs, TBT 5/10/5 ms. No Firebase Auth request was recorded on the guest route.
- All existing quality thresholds passed unchanged. This validates CI/browser/performance emulation for this head, not live local model inference, visual/photorealistic output quality, rigging/animation or physical low-end Android performance.
- PR #102 remains Draft. Do not merge until remaining runtime/device/visual acceptance gates are reviewed and completed.


## 2026-12-26 — Combined GenQ and Asset Workspace reconciliation (PR #113)

- Created a three-parent merge candidate preserving current `main`, the existing GenQ/Local AI integration branch, and the Asset Workspace / Open Generative AI audit branch. No branch history was rewritten.
- The combined tree keeps GenQ's canonical local-memory, creative-variation, local diffusion/video and procedural-refinement implementation, while applying the existing SVG intake changes to the canonical Project Asset Library path.
- The shared package scripts and root browser E2E were reconciled: the GenQ test matrix remains, the offline-video focused test is registered, SVG file-picker expectations are updated, and hostile HTML remains rejected.
- The upstream compatibility audit and reuse registry are included and indexed. No MuAPI service, new provider, external runtime, model weights, or new npm dependency was introduced.
- Combined-tree CI is running on PR #113. Until all exact-head checks and runtime/device gates pass, this is a reconciliation candidate, not a production acceptance claim.


### 2026-12-26 — Local AI memory context formatting repair

- Scope: focused Local AI Memory correctness repair on the existing reconciled GenQ + Asset Workspace integration branch; no new memory store, provider, endpoint, dependency, or parallel generator added.
- Finding: `buildAiLearningContext` joined retrieved notes using a literal backslash-n sequence, so multiple memory notes were not separated by actual line breaks in the model context.
- Change: corrected the separator to a real newline in `src/lib/aiLearningMemory.ts` and added a regression test in `src/lib/aiLearningMemory.test.ts` asserting real newline separation and rejecting the literal escape sequence.
- Commits: `18ba6b86c302160670685a27cb21f7199515e428` (implementation); `6c761daeca1677443ccceb7d4c2901bb3e036d53` (regression test).
- Validation: GitHub Actions were triggered for the updated branch head. Secret Scanning passed on the regression-test commit; Web Validation, Web E2E, Agent API Container and MCP Bridge were still running at the time of this log entry. Do not treat this as full acceptance until every exact-head run completes successfully.
- Capability boundary: this repair improves prompt-context formatting only; it does not claim neural embeddings, model training, autonomous learning, live diffusion quality, or photorealistic image output.
- Next actions: verify all exact-head workflows; continue focused tests for prompt semantic conditioning, variation diversity, memory retrieval relevance, offline/local diffusion runtime behavior, asset validity and low-end Android resource budgets; retain PR #113 as Draft until all required acceptance evidence is complete.


### 2026-12-26 — Merge-first deduplication governance

- Owner clarification: do not delete files merely because their names or contents appear similar. Prefer merging compatible responsibilities, tests, contracts and call sites into one canonical owner file/module.
- Added the canonical consolidation policy to `docs/LOCAL_AI_GENERATION_CONTRACT.md`: compare behavior, APIs, side effects, persistence, security, imports and consumers; preserve distinct behavior through explicit adapters/strategies; move regression tests and update all references; delete only after replacement coverage and reference/history checks.
- No source files were deleted or renamed in this change.
- PR #102 and PR #99 were closed as superseded because PR #113 contains every changed path from both PRs (35/35 and 15/15 respectively) and its reconciliation record preserves the source branches/merge parents. Their branches and commits were not deleted or rewritten.
- Exact-head CI for prior source head `f3fa916d1b0a697e7c01acb179340d4fd2738c7a` passed all six workflows. This new documentation commit requires its own exact-head CI before acceptance.
- PR #113 remains Draft: live local image/video inference, output visual QA, geometric 8-view/rig acceptance, low-entry Android profiling and issue-level criteria are still outstanding.


## 2026-12-26 — Semantic prompt conditioning refinement

- Extended the canonical `server/creativeVariation.ts` planner with bounded, transparent semantic signal extraction for environment, atmosphere, action, material, and visual-treatment cues, including common Indonesian and English terms.
- Injected extracted signals into the actual art-direction conditioning text, not only the prompt fingerprint or variation identifier. This makes supported differences such as moonlit vs glowing, wood vs crystal, and running vs idle explicit to downstream model prompts.
- Negative clauses are checked through the existing positive-match guard so excluded cues are not promoted into positive conditioning.
- Added focused regression tests for distinct semantic briefs and negative-clause handling in the existing canonical test file. No new source or dependency was added; no files were deleted or renamed.
- Scope boundary: this is a deterministic rule-based semantic layer, not a language model or proof that every arbitrary prompt is understood. Offline procedural rendering still has a finite archetype/theme vocabulary; local diffusion quality and visual consistency require a live compatible runtime/model and image review.
- Validation pending on the new exact branch head; do not promote or mark production-ready until the triggered exact-head workflows and remaining runtime/device gates pass.


## 2026-12-26 — User Library source archive audit and selective assimilation

- Inspected `grok-workspace.zip`, `mungil-genq-merged.zip`, `QEngine-Repository.zip`, and `QEngine-Prompt-Studio.zip` from the ChatGPT Library.
- Reused the strongest applicable ideas without importing parallel systems: bounded semantic conditioning from GenQ prompt analysis, positive explicit palette conditioning for offline SVG generation, and sprite identity/asymmetry/frame QA guidance from the MIT-pinned agent-sprite-forge-derived Grok skills.
- Confirmed that the Mungil humanoid generator is a large Three.js-dependent rigging/animation subsystem, while QEngine currently emits a static GLB proxy. It is not claimed as integrated or animation-ready; no Three.js dependency was added.
- Confirmed the Mungil merged archive has no clear root license/provenance manifest. Direct vendoring is therefore deferred pending source ownership/third-party notice verification. The QEngine repository archive contains a large Godot source tree and was not copied wholesale.
- Kept the existing QEngine React/Vite/Express/Firebase stack, Prompt Studio, Local AI Memory, procedural asset pipeline and canonical asset contracts. No new file or dependency was added and no source file was deleted or renamed.

## 2026-12-26 — Local diffusion character construction conditioning

- Scope: improve the canonical local stable-diffusion.cpp prompt adapter without adding another drawing engine, prompt director, runtime, dependency, or asset format.
- Updated `src/lib/localDiffusion.ts` character-role conditioning with a construction-first workflow: Vilppu gesture, Loomis cranial sphere/brow/centerline/jaw wedge, adjustable head-unit proportions, ribcage/pelvis counter-tilt, Bridgman structural masses, Reilly rhythm, Asaro planes, Hampton landmarks, weight-bearing, silhouette and negative-space checks.
- Added conditional photorealism-specific material/lighting guidance only when a positive photorealism request is detected; explicit negative wording such as “not photorealistic” does not enable it. The prompt explicitly states that conditioning constraints do not guarantee model fidelity.
- Added regression coverage in `src/lib/localDiffusion.test.ts` for method inclusion, stylized/chibi handling, positive photorealism and negative photorealism clauses.
- Commits: `3f351d994f23b0ce7763fed0ac7e80cb7f9bba4d` (conditioning); `c3a25ef7a604f9cce3fd016f33e0d1cd5844ed7c` (escape correction); `a86a9312b6b0b7b1942586556ebcf18dbc82e3c1` (regression tests).
- Exact-head CI for `a86a9312b6b0b7b1942586556ebcf18dbc82e3c1` was queued when inspected. Do not claim test success until all final-head workflows complete.
- No new file, npm dependency, model weight, provider, network fallback or source deletion was introduced. Mainline and source branch history remain unchanged.
- Remaining acceptance: live local model smoke test, visual anatomy/material review, reference-conditioned eight-view consistency, and physical low-entry Android profiling. This is stronger prompt conditioning, not proof of photorealistic output or a rigged/animated character.

## 2026-12-26 — Connected generator repository audit

- Inspected relevant source trees in MungilEngine, Mungil-engine-prompt-, T3d-Engine, graphics-design-editor, asset-craft-studio and Gengine; cross-checked their responsibilities against QEngine's canonical prompt, memory, procedural, local diffusion and asset modules.
- Mungil-engine-prompt- has an MIT license and useful TypeScript procedural/humanoid references; its tests verify bone-name metadata and static GLB round-trip but do not verify skin-weighted GLB export or animation tracks. Its runtime group-animation helpers are Three.js-bound; no dependency or duplicate pipeline was added.
- MungilEngine contains Kotlin LocalAiCore/GamePromptAnalyzer and a full TypeScript Three.js humanoid pipeline: 29-bone rig, four-influence skinning, 61 named clips, eight-direction rendering helpers and GLB export. No root LICENSE was found in the inspected tree; it is user-provided owner source. This is a strong candidate for an optional lazy-loaded high-quality 3D tier, but dependency, third-party notices, bundle/memory budget and mobile fallback must be resolved before integration.
- T3d-Engine and graphics-design-editor contain platform-specific procedural/drawing algorithms but no root LICENSE was found in their inspected trees; no direct vendoring. The Android drawing implementation includes recursive flood-fill and needs resource hardening before reuse.
- asset-craft-studio overlaps persistence/asset-library responsibilities; Gengine has no relevant generator source. The Grok Workspace inventory is 312 entries plus a nested 70-entry GenQ app archive; separate app shell, auth, database and build artifacts were excluded.
- Detailed decisions were added to `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`. No source file, package, dependency, provider, model weight or parallel subsystem was added in this audit.

## 2026-12-26 — Structured constructive-drawing metrics

- Extended the existing `server/creativeVariation.ts` character profile with deterministic jaw-wedge ratio, ribcage/pelvis counter-tilt, Notan light-mass target, Golden-Ratio focal anchors and a recommended construction method selected from Loomis, Bridgman, Reilly, Asaro, Vilppu and Hogarth.
- Added the metrics to the actual art-direction conditioning string. Shape language differentiates chibi/rounded and sharp/assassin-like construction; dynamic poses receive bounded torso/pelvis counter-tilt.
- Added regression coverage in `server/creativeVariation.test.ts` for deterministic replay, photoreal/night portrait guidance, chibi/assassin proportion scaffolds, and left-facing Golden-Ratio focal placement.
- This remains a prompt/construction planner, not a geometric solver, photorealistic renderer or rigged character implementation. No new file, dependency or generator was added.
- Exact-head CI is required after this code/test/documentation update; visual and live-model acceptance remain separate.

## 2026-12-26 — Exact-head integration CI acceptance checkpoint

- Exact tested code head: `8b6d2654f37ab2e014c5c62bf5da002ede8f5856` on `integration/reconciled-genq-assets-mainline`, PR #113.
- All eight exact-head check runs reached terminal state: seven successful and the GitHub Pages deployment job skipped by workflow policy. Production build, root React/PWA, Prompt Studio static checks, MCP/security bundle, repository/secret scan, headless API container, and Chromium desktop/mobile E2E all passed.
- Test counts from the production validation job: planning-adapter 229/229; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66. Total 358 passed, zero failed across these reported groups.
- Chromium desktop/mobile E2E passed, including root React mobile/game/offline E2E and headless Godot export validation. Three Lighthouse audits passed: Performance 96/97/98; Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100; LCP 2374.9/2373.7/2252.5 ms; CLS 0.00773455 each; TBT 0.5/8/8 ms.
- This validates the tested build and automated browser/device emulation only. It does not validate a live local diffusion/video model, private-network/CORS from the user's browser, visual photorealism, reference-consistent eight-view output, rigged 3D animation, or physical low-entry Android performance.
- PR #113 remains Draft and mergeable; `main` remains unchanged. Do not merge or close issues #107–#112 until their separate live-runtime, visual and device acceptance gates are met.

## 2026-12-26 — Extended connected repository coverage

- Extended the connected-repository audit to include Mungil-Engine-v, DevMber, SectIdle and LiteMber, in addition to the previously inspected MungilEngine, Mungil-engine-prompt-, T3d-Engine, graphics-design-editor, asset-craft-studio and Gengine.
- Mungil-Engine-v is a related TypeScript rules-based engine with no root LICENSE in the inspected tree; its world/generator/asset/local-AI modules overlap QEngine's canonical owners. DevMber is Apache-2.0 Android Kotlin and contains Bytebeat DSP; SectIdle is MIT Android Java/Kotlin with voxel/texture/sprite tools; LiteMber has no root LICENSE and includes a separate image/audio engine. None was copied because of runtime, licensing or duplication constraints.
- The connected-repository audit now records all code-bearing generator candidates inspected. `idleSect-Web`, `mungil-web`, `mobiDev` and `pocket-app-studio` had no matching generator/AI/media engine paths in the inspected default-branch trees.
- No source code, image asset, runtime dependency or additional generator was added from these repositories.

## 2026-12-26 — Corrected humanoid pipeline source comparison

- Re-checked `MungilEngine/src/engine/humanoidGenerator.ts` and its test suite separately from the MIT `Mungil-engine-prompt-` lightweight humanoid source.
- The full MungilEngine source provides a 29-bone skeleton, normalized four-influence skinning, 61 named animation clips, eight-direction render helpers and GLB export. It is owner-provided source without a root LICENSE in the inspected tree and uses Three.js plus geometry/export/validation helpers.
- Corrected the earlier comparison: the MIT Mungil-engine-prompt tests verify bone metadata and static GLB round-trip but do not explicitly assert zero animation tracks or validate skin-weighted GLB animation export. Its runtime group animation helpers are Three.js-bound.
- No rig code or Three.js dependency was added in this audit. A lazy-loaded optional high-quality 3D tier with a bounded mobile static fallback is the next justified architecture decision; current QEngine GLB remains a static proxy.

## 2026-12-26 — Final connected-audit candidate verification

- Exact head `81681e42ac96ea28e5ac63513523195d42f61b7c` passed seven CI checks; GitHub Pages deployment was skipped by policy. Production site, MCP bridge/security, secret scan, Prompt Studio, headless API and Chromium desktop/mobile E2E all passed.
- E2E includes root React mobile/game/offline browser checks and headless Godot export validation. Three Lighthouse runs: Performance 98/97/97; Accessibility, Best Practices and SEO each 100/100/100; LCP 2196.6/2308.1/2206.2 ms; CLS 0.00773455 each; TBT 0/1/2 ms.
- Automated test groups remain 358/358 passing: planning adapter 229, typed runtime 47, world documents 14, offline video 2, asset manifest/project identity 66.
- The updated source audit now distinguishes QEngine's static GLB proxy from the owner-provided MungilEngine 29-bone/four-influence/61-clip Three.js humanoid candidate. It also records QEngine's existing offline seeded WAV generator and local/offline video paths.
- Live model inference, browser CORS/private networking, rendered visual fidelity, reference-consistent eight-view turnarounds, rigged 3D integration and physical low-entry Android profiling remain open.
- PR #113 remains Draft and mergeable; production `main` is unchanged.


## 2026-12-26 — Prompt negation regression, Library deep audit and exact-head CI

- **Branch / PR:** `integration/reconciled-genq-assets-mainline`, Draft PR #113. The production `main` branch was not changed.
- **Prompt repair:** `server/creativeVariation.ts` now recognizes `avoid` and `hindari` in the same negative-prefix filter used by the semantic/camera/style planner. This closes a gap where excluded visual concepts could still be inferred as positive intent.
- **Regression tests:** `server/creativeVariation.test.ts` now verifies avoided isometric camera intent, avoided photorealistic style with a positive watercolor alternative, and Indonesian negation of a character request so a coin remains a prop. Existing positive constraints and deterministic seed/variation behavior remain unchanged.
- **Commits:** implementation `600342191affd915f02ff49227b771cde7d53f9b`; regression test `b1fde7a01a8df6d7c1f4f1ccefabb39431a8eb9c`.
- **Exact-head CI:** all six workflows passed on `b1fde7a01a8df6d7c1f4f1ccefabb39431a8eb9c`: Secret scanning, QEngine Agent API Container, Validate QEngine Web, QEngine MCP Bridge, Build and deploy QEngine Web, and QEngine Web E2E. This verifies automated CI only; it does not substitute for live local model inference or visual/device acceptance.
- **Library source audit:** compared the Grok/GenQ archives and older QEngine/Godot snapshots. Three GenQ local-AI files are byte-identical duplicates across archives. The large GenQ Loomis SVG renderer contains useful algorithm references but is coupled to GenQ types and is not a photoreal renderer/PBR engine; the memory implementation has global unscoped persistence and generation-count reinforcement, so it was not copied. Grok Imagine generation depends on remote tools; only local post-processing is offline. Detailed evidence and reuse decisions are in `docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md`.
- **File hygiene:** changed only existing prompt planner, existing test, and existing audit/development records; no new source file or dependency; no deletion/rename; no force push or mainline promotion.
- **Remaining acceptance gates:** live compatible local image/video model and browser-to-local CORS/network path; visual quality and 8-view identity review; a composite exportable diffusion atlas (current local turnaround stores eight individual frame assets); actual rigged/animated GLB rather than the procedural static proxy; physical itel A70 memory/latency/thermal testing. No claim of provider-top-tier photorealism or production acceptance is made.


## 2026-12-26 — Prompt Studio capability orchestration for offline and local AI

- **Branch:** `integration/reconciled-genq-assets-mainline`, Draft PR #113; `main` is unchanged.
- **Canonical registry:** extended the existing `src/data/promptCapabilities.ts` with explicit entries for `offline-procedural-generation`, `local-ai-learning-memory`, and `local-diffusion-media`. Existing Prompt Studio selection, persistence, brief compilation and generator handoff are reused; no parallel router or UI was introduced.
- **Contracts:** offline procedural generation and user-scoped explicit learning memory are selected by default. Local diffusion/video stays conditional and opt-in because it requires a compatible runtime/model and browser-to-host networking. The prompt now distinguishes deterministic procedural fallback from learned diffusion inference, retrieval memory from model training, and best-effort reference conditioning from guaranteed identity.
- **E2E:** extended the existing root-app Prompt Studio capability test to verify the offline/memory defaults, opt-in diffusion, evidence paths and boundary statements in both preview and compiled generator payload.
- **Tested code head:** `8dc4a9ea093663e80d81f3ac35c1b7d3c7b74962`; all six workflows passed: secret scanning, MCP bridge, Agent API container, web validation, build/deploy verification and Chromium desktop/mobile E2E. Browser checks included root React mobile/game/offline, asset-store, legacy PWA, headless Godot validation and three Lighthouse audits.
- **Source hygiene:** modified existing registry and existing E2E; no new source file, package, provider, model or binary; no files deleted or renamed.
- **Open acceptance gates:** run exact-head CI after subsequent documentation-only changes; verify real local image/video inference and CORS from the target browser; inspect generated anatomy/materials/eight-view identity; implement/verify composite turnaround atlas and rigged/animated GLB (current procedural GLB is a static proxy); profile physical itel A70 memory, latency and thermal behavior.

## 2026-12-26 — Offline semantic scene conditioning (P0 generator slice)

- **Branch / PR:** `integration/reconciled-genq-assets-mainline`, Draft PR #113. Production `main` remains unchanged.
- **Scope:** make supported positive prompt details alter actual offline procedural scene composition while preserving deterministic replay and negative constraints.
- **Canonical files changed:** `src/lib/offlineGameGenerator.ts`, `src/lib/offlineGameGenerator.test.ts`, and this existing development/contract/ledger documentation. No new source files or npm dependencies; no files deleted or renamed.
- **Implementation:** the existing offline planner now extracts a bounded English/Indonesian semantic feature set (atmosphere, landmark, creature/object and material cues) and appends corresponding fixed SVG overlays to its existing scene backdrop. Scene output also records the semantic feature list. Negative-prefix matching excludes clauses such as `without fog`, `no crystal`, `avoid temple`, and Indonesian equivalents.
- **TDD evidence:** tests were added first in commit `ff6d51373acc9a09309e0e2df89d93f96d5b0ef1`. Exact-head Validate run `51946400581` produced the expected RED result for both new tests because the SVG had no cue markers. The implementation followed in commit `6cb7bfea09917e34751bae71c7b804e6fc72669b`; the two regression tests and full validation suite then passed.
- **Exact code-head verification on `6cb7bfea09917e34751bae71c7b804e6fc72669b`:** all six workflows succeeded: Validate QEngine Web `51946689971`; QEngine Web E2E `51946689730`; QEngine Agent API Container `51946689811`; QEngine MCP Bridge `51946689774`; Secret scanning `51946689724`; Build and deploy QEngine Web `51946689735` (GitHub Pages deployment job skipped by workflow policy).
- **Automated test groups:** planning adapter 232/232; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66. All reported groups had zero failures.
- **Browser / Lighthouse:** desktop/mobile E2E, project-scoped IndexedDB asset-store checks, legacy PWA, root React mobile/game/offline E2E and headless Godot export validation passed. Three Lighthouse runs: Performance 98/98/98; Accessibility, Best Practices and SEO 100/100/100; LCP 2208.5/2305.4/2306.8 ms; CLS 0.00773455 each; TBT 0 ms each. Unused JavaScript was 44,016 bytes (69.32% below the 143,445-byte baseline); no Firebase Auth bytes were downloaded on the guest route.
- **Evidence boundary:** these are CI/unit/browser-emulation results. They do not establish photorealistic quality, arbitrary-language semantic understanding, real local diffusion inference, eight-view visual identity, rigged/animated GLB, or physical itel A70 performance. Procedural scene overlays remain lightweight stylized cues.
- **Next:** continue with the separately approved optional Three.js humanoid tier only after auditing its full import/dependency closure, ownership/third-party notices, lazy-load boundary, GLB animation round-trip and mobile fallback. Keep PR #113 Draft until all unrelated live-runtime, visual, asset and device acceptance gates are genuinely satisfied.

## 2026-12-26 — Eight-view character identity lock and anatomical side map

- **Candidate:** Draft PR #113, branch `integration/reconciled-genq-assets-mainline`.
- **Implementation:** `src/lib/localDiffusionTurnaround.ts` now appends an identity ledger to each of the eight sequential diffusion prompts: preserve asymmetric identity markers, do not mirror/flip, maintain the same anatomical hand and grip contact for held props, repeat the original style language, require strict 90°/270° profiles and a true 180° rear view, and supply a direction-specific anatomical-to-viewer side map.
- **Tests:** `src/lib/localDiffusionTurnaround.test.ts` adds regression checks for identity lock, held-item grip, style preservation, strict profile/rear views and front/right/back/left side mapping. TDD evidence: the initial identity-lock test failed on missing directives; the side-map extension then failed on the absent front-view mapping; the implementation made the full planning-adapter suite pass.
- **Code verification head:** `850e9eb0eb4797b71ef71b762c1b537d2f41e658`. All six exact-head workflows succeeded: Validate `51950294583`, Web E2E `51950294591`, Agent API `51950294604`, MCP Bridge `51950294620`, Secret Scanning `51950294603`, Build/Deploy `51950294601`.
- **Browser and Lighthouse:** project-scoped IndexedDB, legacy PWA, root app mobile/game/offline E2E and headless Godot validation passed. Three Lighthouse runs: Performance 98/98/98; Accessibility, Best Practices and SEO 100/100/100; LCP 2305.7/2206.0/2198.5 ms; CLS 0.00773455 each; TBT 0/0/3 ms; unused JS 44,016 bytes; guest-route Firebase Auth transfer remains 0 bytes.
- **Source adaptation:** used the user-provided Grok workspace's character-consistency/animation production rules as prompt-contract guidance. The separately audited MungilEngine `humanCharacterSystem.ts` facade and `multiViewConsistency.ts` pixel QA remain reference material for future work; no Three.js dependency or duplicate QA module was introduced.
- **Limitations:** this verifies prompt conditioning, not model compliance or visual identity. Eight actual generated images still need visual QA for anatomy, face, costume, asymmetry, held-item grip, lighting and scale. Perspective camera studies, live local inference/CORS and physical low-entry Android acceptance remain separate gates.

## 2026-12-26 — Shared anatomical mesh for 8-direction and camera atlases

- **Candidate:** Draft PR #113, branch `integration/reconciled-genq-assets-mainline`.
- **Canonical implementation:** `src/lib/offlineGameGenerator.ts` now constructs one prompt-conditioned 7.5-head low-poly humanoid mesh and reuses it for the eight orthographic yaw views, the separate seven-view camera study and the static GLB. No new source files or npm dependencies.
- **Adapted source:** MIT-licensed `bowoheru37-crypto/Mungil-engine-prompt-/src/engine/humanoid3d.ts`; adapted the pure lofted anatomical geometry approach only. Three.js live rig/runtime code was not copied. Full MIT notice is in root `THIRD_PARTY_NOTICES.md`; the open-source audit was updated.
- **Geometry:** prompt-derived body build, hair, headgear, cloak and weapon; sculpted 7.5-head torso/head/jaw, tapered limbs, boots and accessories. Hard limit 800 triangles. GLB includes POSITION, flat NORMAL and COLOR_0 attributes. It is explicitly static/unskinned with no animation.
- **Camera system:** 8 directions share one source mesh and use orthographic yaw projection at 45° increments. A separate 7-view matrix reuses the same mesh for front/side/rear orthographic, eye-level/high-angle/low-angle perspective and isometric orthographic projection. Elevation/perspective are computed from transformed 3D vertices.
- **TDD/repair evidence:** tests first failed because the old output lacked shared 3D geometry; the first projection implementation then exposed unused imports/parameters at typecheck, which were removed. A detail-budget regression caught excessive face decimation; retaining all faces exposed the 512 KiB SVG sanitizer limit, so per-face SVG polygons were replaced with compact depth-sorted path commands. Final validation passed, including sanitizer checks.
- **Exact code-head verification:** `780365a9f67a41f227d74f0abcca2780caf26c57`; all six workflows succeeded: Validate `51952588846`, Web E2E `51952588744`, Agent API `51952588740`, MCP Bridge `51952588750`, Secret Scanning `51952588762`, Build/Deploy `51952588786`.
- **Test groups:** planning adapter 233/233; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66 — zero failures.
- **E2E/Lighthouse:** desktop/mobile root-app, project-scoped IndexedDB, legacy PWA and headless Godot checks passed. Three Lighthouse runs: Performance 97/98/96; Accessibility, Best Practices and SEO 100/100/100; LCP 2414.5/2223.8/2383.3 ms; CLS 0.00773455 each; TBT 13/3/6 ms; unused JS 44,016 bytes; guest-route Firebase Auth transfer 0 bytes.
- **Limitations:** mesh is a low-poly anatomical base, not photorealistic output. It has no skinning, skeletal rig or animation clips. Prompt conditioning and camera projection are verified; actual diffusion image consistency, live local inference/CORS and physical low-entry Android performance remain separate acceptance gates.

## 2026-12-26 — 29-bone skinning and 19 procedural humanoid animations

- **Candidate:** Draft PR #113, branch `integration/reconciled-genq-assets-mainline`.
- **Canonical owner:** `src/lib/offlineGameGenerator.ts`; regression coverage remains in `src/lib/offlineGameGenerator.test.ts`. No new source file, npm dependency or Three.js runtime.
- **Rig:** 29-bone hierarchy, 29 inverse bind matrices, one glTF skin, JOINTS_0 unsigned-short VEC4 and WEIGHTS_0 float VEC4. Four nearest bone-segment influences are assigned per vertex and normalized; tests read the actual GLB binary to validate indices and weight sums.
- **Animation:** 19 GLB clips (Start, Idle, Walk, Run, StrafeLeft, StrafeRight, Jump, Fall, Land, Attack, AttackCombo, HitReact, Dodge, Block, Interact, EmoteWave, Turn, Stop, Death). Each uses five ordered key times, LINEAR samplers, normalized quaternion rotation outputs, and hip translation where needed. Loop/category metadata is included.
- **Source adaptation:** adapted the user's same-owner `MungilEngine/src/engine/humanoidGenerator.ts` bone layout, four-influence weighting and animation vocabulary under the explicit reuse instruction. No root LICENSE file was found in that repository, so it is not presented as an external open-source library; no Three.js or third-party implementation code was copied. The separate pure geometry adaptation from the MIT-licensed `Mungil-engine-prompt-/src/engine/humanoid3d.ts` remains covered by `THIRD_PARTY_NOTICES.md`.
- **TDD/repair:** new tests first failed because the GLB had zero animations; implementation added the 19 clips. Typecheck caught a tuple-inference issue in jump keyframes; fixed with explicit typed tuples. The next test exposed a stale expected rig-status string; updated to the animated skin status. Final code-head tests passed.
- **Exact code head:** `aa84cc270094f2b0fc292968e9bf8acfbd526df4`. All six workflows succeeded: Validate `51955516235`, Web E2E `51955516239`, Agent API `51955516252`, MCP Bridge `51955516232`, Secret Scanning `51955516247`, Build/Deploy `51955516269`.
- **Test groups:** planning adapter 233/233; typed runtime 47/47; world documents 14/14; offline video 2/2; asset manifest/project identity 66/66 — zero failures.
- **E2E/Lighthouse:** desktop/mobile root-app, project-scoped IndexedDB, legacy PWA and headless Godot validation passed. Performance 97/98/97; Accessibility, Best Practices and SEO 100/100/100; LCP 2218.2/2305.1/2215.9 ms; CLS 0.00773455; TBT 3/1/0 ms.
- **Limitations:** these are procedural baseline animations, not motion-captured or visually polished motion. The GLB's structural skin/animation data is verified; actual deformation quality, Godot animation playback/round-trip, retargeting and physical low-entry Android performance remain open.


## 2026-12-26 — Prompt-conditioned Loomis metrics, fresh seed semantics and zero-fee regression repair

- **Candidate:** Draft PR #113, branch `integration/reconciled-genq-assets-mainline`.
- **Canonical files reused:** `src/lib/constructiveDrawing.ts`, `src/lib/localDiffusion.ts`, `src/lib/localDiffusionTurnaround.ts`, `src/lib/offlineGameGenerator.ts`, `src/lib/offlineMusicSynth.ts` and their existing test files. No new source file or npm dependency.
- **Construction integration:** offline character plans now carry the shared Loomis construction metrics. Head-unit, jaw-wedge and shoulder/pelvis proportions influence the offline humanoid mesh and its bone layout. Local diffusion prompts use the same construction planner; eight-view generation keeps shared construction guidance and per-view inference seeds.
- **Variation contract:** omitted offline seeds are fresh; explicit seeds remain deterministic. Added a regression test comparing actual generated scene data for two default-seed generations with the same prompt.
- **CI repair:** exact-head validation exposed a stale offline asset-count assertion after the generator added its existing tile and VFX assets. Updated the test to assert the five-asset base contract, including tile and VFX formats. Also corrected TypeScript narrowing for optional offline audio sample-rate/duration values.
- **Zero-fee policy:** paid provider inference remains hard-disabled. Gemini is gated by explicit Free Tier attestation and shared-key opt-in; local procedural generation remains the no-provider fallback. Per-user Gemini BYOK is not claimed as implemented.
- **Exact code head:** `5d2b123005882897bc3a4617f31c2e34520c0e4d`. All six workflows succeeded: Validate `51976689249`, Web E2E `51976689191`, Agent API `51976689225`, MCP Bridge `51976689260`, Secret Scanning `51976689187`, Build/Deploy `51976689216` (Pages deployment skipped by workflow policy).
- **Verified checks:** root production build/typecheck, Prompt Studio static checks, deterministic planning adapter, world-document contracts, offline video kernel, asset manifest/project identity, API container smoke tests, MCP security/bundle checks, secret scanning, desktop/mobile browser E2E, IndexedDB, legacy PWA and headless Godot validation all passed.
- **Limitations:** the offline humanoid remains procedural low-poly geometry, not a photorealistic diffusion result. Model output quality, visual consistency of all eight real diffusion images, physical low-entry Android inference and local model licensing/compute remain open acceptance gates.
### 2026-12-27 — Seed-conditioned local diffusion art-direction variation

- **Scope:** close the gap between sampler seed and prompt conditioning for local image generation; preserve shared art direction across eight-direction turnarounds.
- **Canonical source changes:** src/lib/localDiffusion.ts adds deterministic, role-aware composition/lighting/surface exploration using the existing shared hash function. Explicitly specified prompt dimensions remain locked. Tile/texture roles retain non-directional defaults, but explicit lighting instructions win and trigger a seam-review requirement.
- **Asset Studio:** src/components/AssetStudioView.tsx now creates one generation seed before prompt construction and passes that same seed to the diffusion sampler and imported asset metadata.
- **Turnaround:** src/lib/localDiffusionTurnaround.ts now uses the original user brief as a shared variation key across all eight views; each view keeps its own deterministic inference seed and camera preset.
- **Regression tests:** src/lib/localDiffusion.test.ts covers same-seed replay, changed-seed variation, explicit composition/lighting/material constraints, shared turnaround art direction, distinct camera views, invalid seeds and explicit directional lighting for tile roles.
- **Reference audit:** docs/LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md records comparative DeBroglie/WFC, Bevy tilemap, Tono/Kira audio, meshoptimizer and procedural animation/rigger candidates with license and integration dispositions.
- **Files changed:** existing local diffusion adapter, turnaround adapter, Asset Studio, local diffusion test, local AI contract, open-source audit, this log and web execution ledger. No new source file, runtime dependency, model weight or parallel engine.
- **Exact head at log entry:** 4925d1f79257f9987066aca544e3367f01aff947; documentation-only follow-up commits update the final head.
- **Validation:** focused tests and exact-head CI are required after the final documentation commit; record their result in the ledger and PR comment. Do not reuse the previous head's green CI as evidence for this change.
- **Acceptance boundary:** deterministic prompt conditioning is verified by tests only. Live local model inference, visual quality of output variants, all eight actual views, cross-view identity, seam/pixel QA and physical low-entry Android profiling remain open.


## 2026-12-27 — PR #113 post-merge reconciliation and current AI acceptance boundary

- **Repository state verified:** PR #113 is closed and merged into `main`; merge commit `b65faef83f6fa5c7b34943c7107c3260c14f2413`. The prior candidate head was `0a4376cf692859e9cdfdfdb7026b91a5b68e8d7b`. This supersedes earlier log wording that described PR #113 as Draft/open; historical entries remain unchanged.
- **Post-merge workflow snapshot:** Validate QEngine Web, Build and deploy QEngine Web, and Secret scanning reported success. QEngine Web E2E was still in progress when queried. Recheck its final state; do not infer successful E2E or Pages publication from the other workflows.
- **Issue inventory:** 23 open issues were returned. Active local-AI/generator work includes eight-direction/camera/animation, local diffusion zero-provider-cost inference, #109 local AI memory/skills/safe self-repair, #110 2D asset generation, #111 3D/audio/video pipelines, #112 integration QA/security/mobile cleanup, and final GenQ integration acceptance. Issues remain open until evidence meets their own acceptance criteria.
- **Implemented and test-backed:** prompt/seed-conditioned creative variation; fresh seeds when omitted and deterministic replay when explicit; role-aware diffusion prompt conditioning; shared art direction across turnaround prompts; Loomis-informed procedural construction metrics; one shared anatomical mesh for eight orthographic yaw views and a separate camera study; 29-bone GLB skinning and 19 procedural clips; offline SVG/WAV/video and asset validation paths. Existing planning-adapter, typed-runtime, world-document, offline-video and asset-manifest suites have prior green evidence on their recorded exact heads.
- **Not yet proven:** live local diffusion inference with a real licensed model; visual quality and cross-view identity of actual generated images; photorealism; pose/depth/reference conditioning effectiveness; GLB deformation and playback quality; live local runtime/CORS; physical itel A70 latency, memory and thermal profiling. Procedural mesh and prompt instructions are not equivalent to frontier photorealistic image inference.
- **Cost boundary:** paid inference remains disabled by default. Gemini shared-key access remains gated by explicit Free Tier eligibility attestation and shared-quota opt-in. Per-user Gemini BYOK is not implemented.
- **Next steps:** confirm final E2E; run live local inference and inspect outputs; validate eight-view visual consistency and GLB animation in a real viewer/runtime; profile low-end Android; update issue acceptance evidence and only close work that is fully verified.
- **Change discipline:** this checkpoint reconciles status/docs only; it adds no duplicate generator, new runtime dependency or model weight, and does not rewrite repository history.


### 2026-12-27 — Final post-merge workflow refresh

The initial post-merge query showed Web E2E still running; a subsequent refresh confirmed all four push workflows for merge commit `b65faef83f6fa5c7b34943c7107c3260c14f2413` passed: Validate `51982502320`, Build/deploy workflow `51982502451`, Secret scanning `51982502283`, and Web E2E `51982502333`. The workflow-level Build/deploy success is not by itself proof that a Pages publication step executed. The three documentation-only commits are ahead of the merge commit and do not alter source code; on the latest docs head, Validate `51982814863` was still in progress and Secret scanning `51982814897` passed. Keep that distinction in future status reports.

## 2026-12-26 — Live diffusion proof tooling, turnaround overflow fix, Notan shading & SVG compaction

- **Scope:** Prioritize live diffusion proof honesty, real visual quality improvements, 8-direction consistency validation, helper deduplication, and low-end Android readiness.
- **Files changed:** `src/lib/proceduralRefinement.ts`, `src/lib/localDiffusion.ts`, `src/lib/localDiffusionTurnaround.ts`, `src/lib/localVideoDiffusion.ts`, `src/lib/offlineVideoAnimator.ts`, `src/lib/offlineGameGenerator.ts`, `src/components/AssetStudioView.tsx`, `src/lib/localDiffusion.test.ts`, `src/lib/localDiffusionTurnaround.test.ts`, `src/lib/offlineGameGenerator.test.ts`, `docs/WEB_EXECUTION_LEDGER.md`, `docs/DEVELOPMENT_LOG.md`.
- **Root-cause fix:** `generateLocalDiffusionTurnaround` previously crashed with `LOCAL_DIFFUSION_PROMPT_INVALID` on photorealistic briefs and poisoned variation checks because turnaround boilerplate was injected into the raw user brief. Added `extraDirective` isolation in `buildLocalDiffusionPrompt`.
- **Proof & consistency:** Added `inspectWebpDimensions`, `probeLocalDiffusionRuntime`, `measureTurnaroundFrameRgba`, and `validateLocalDiffusionTurnaround`. `AssetStudioView` now displays a mobile-safe proof & consistency report card, performs sequential `≤128 px` `ImageBitmap` measurement with immediate `.close()`, and exports JSON reports.
- **Visual quality & byte budget:** Added Notan warm-key/cool-fill Lambertian shading and oriented 68-point facial landmarks (omitted on rear views) to offline 3D humanoid atlases; compacted SVG serialization to shrink the 8-direction atlas from `551,083 B` to `435,829 B` (under `524,288 B` `MAX_SVG_BYTES`) and camera study atlas from `486,381 B` to `385,220 B`.
- **Verified checks:** `npm run test:planning-adapter` (PASS), `npm run test:asset-manifest` (69/69 PASS), `npm run test:offline-video` (2/2 PASS), `constructiveDrawing` + `offlineMusicSynth` + `promptSemantics` (17/17 PASS), `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs` (PASS; `index-CgDxUvdM.js` unchanged at `100,481 B`, 35 sources, `158,636 B` sourceBytes).
- **Honest open gates:** No `sd`/`sd-server` binary or listener at `127.0.0.1:8368` exists in this container, and no physical low-end Android device was tested. Both remain open for host/device verification.

## 2026-12-27 — P0 live diffusion / visual / Android acceptance protocol

- Created a dedicated QA branch `qa/live-diffusion-visual-android-acceptance` from current `main` head `4662c39f3deeedfc6845d68ffa5db459fe363977`; no source code, dependencies, model weights or production branch were modified.
- Added the acceptance protocol to the canonical `docs/LOCAL_AI_GENERATION_CONTRACT.md` (section 20) rather than creating another overlapping policy/checklist file.
- Defined real-runtime smoke gates for private-LAN stable-diffusion.cpp, exact-origin CORS, loaded model/capability verification, scene/character/prop/HUD prompts, seed-vs-prompt variation, asset import/reload, and explicit negative-path handling without remote fallback.
- Defined eight-view evidence requirements: original eight images, master/derived seeds, model/reference-conditioning details, per-view 0–4 rubric, strict rejection criteria and real GLB round-trip. Explicitly state that reusing the first image as a reference is best-effort, not pose/identity locking.
- Defined physical low-entry Android matrix: host online/offline, 20 generate/import/preview cycles, 30-minute soak, UI responsiveness/cancellation, memory/crash/network observations, no model weights in bundle and procedural fallback.
- **Execution status:** protocol/documentation only. No live local model host or physical Android device was available to this repository session; therefore live inference, image quality, visual consistency and device acceptance remain **NOT RUN / NOT VERIFIED**. No test result is fabricated.
- Next action is to execute the protocol on a user-owned local model host and physical Android device, attach raw evidence, then fix only defects reproduced by those tests. Keep issues #107 and #112 open until all relevant gates pass.


## 2026-12-27 — Repair current-main CI regressions found during audit

- **Regression source:** main commit `803a2c6764895661342de9f2561de9c45af121a8` reintroduced the unused root `firebase-applet-config.json`, despite `src/firebaseAuth.ts` being environment-driven and the existing PWA validation explicitly forbidding that file.
- **Security finding:** Gitleaks reported a Firebase web API key in that generated file. Firebase web API keys are client identifiers, not service-account secrets, but must still be restricted by HTTP referrer and allowed APIs. The file was not imported by the app.
- **Remediation in this audit branch:** remove the unreferenced generated config from the working tree, add it to `.gitignore`, and correct `.env.example` to require `VITE_FIREBASE_*` configuration only. This does not erase the file from Git history; review/rotate or restrict the Firebase key in Google Cloud Console as appropriate.
- **E2E root cause:** `tests/shared-rate-limit.integration.mjs` used `NODE_ENV=production` with an HTTP-only loopback Redis fixture. Production correctly rejects non-HTTPS Upstash URLs, so the test server exited before exercising the limiter. The fixture now uses `NODE_ENV=test` while still configuring the shared Redis adapter; production HTTPS/required-Redis policy remains separately covered by `server/envConfig.test.ts`.
- **Observed baseline CI at main SHA `803a2c6764895661342de9f2561de9c45af121a8`:** Validate failed at the root PWA preflight; Secret Scanning failed on the generated Firebase config; Web E2E failed because the Redis fixture URL was HTTP in production mode; Build/Deploy workflow succeeded. These failures were on the main baseline, not caused by the documentation protocol.
- **Acceptance:** rerun Validate, Secret Scanning, Web E2E, MCP Bridge and Build/Deploy on the exact updated PR head. Do not claim repair until all applicable checks pass.


## 2026-12-27 — Documentation ownership and duplicate audit reconciliation

- Corrected the Mungil handoff so PR #79 is recorded as merged, PR #38 as historical/closed unmerged, and the former integration branch as historical. Issue #30 is explicitly open only for its remaining module/import, source-map and external host ABI work.
- Added the mainline/PR #113 reconciliation notes to GenQ issues #103–#106 and clarified that #108 owns source provenance while #112 owns integration QA.
- Posted concise continuity pointers to legacy Mungil issues #20–#28 and #30, and Asset Pipeline issue #36; the canonical handoff/ledger remain the sole status sources rather than duplicating tables in every issue.
- Ran a complete recursive Git tree exact-blob comparison: 7,254 blobs, 114 duplicate groups; 111 are vendored Godot upstream templates/assets/fixtures, and the only three non-vendor groups are the intentionally shared PWA icons between the legacy app and root PWA. No unexplained exact duplicates were found outside the vendor tree; no files were deleted from those groups.
- Semantic duplicate-symbol review and near-identical asset review remain separate tasks; this hash comparison does not claim to complete them.


## 2026-12-27 — Repair PR #115 E2E and initial-route performance regressions

- **Exact-head baseline:** PR #115 head `26ea892185398740a51e38864a2282fe80b5fa3c`. Validate, Secret Scanning and MCP Bridge passed; Web E2E failed.
- **Root-mobile failure 1:** Prompt Studio generated a 12,196-character brief against the server's 12,000-character contract. The UI correctly disabled submission; the default selected capability descriptions were over-formatted. Compact each capability into one evidence-bearing line and shorten repeated guard text without dropping capability labels, source paths, status or activation gates.
- **Root-mobile failure 2:** the local diffusion E2E expected the Local Diffusion Studio panel while Asset Studio correctly opened on its default 8-direction turntable tab. Update the test to explicitly select the Local AI tab; do not change the product's default tab.
- **Lighthouse baseline:** Performance 96/96/96, Accessibility/Best Practices/SEO 100, LCP 2,521.6/2,454.8/2,512.8 ms, CLS 0.0077, TBT 3/0/0 ms, unused JS 44,739 bytes. The strict 2,500 ms per-run LCP gate failed. Lighthouse's LCP element is the initial generator H1; the dependency tree shows the 50.6 KB prompt preset catalogue loading on the initial route through the quick-preset component.
- **Performance correction:** preserve quick preset functionality but load the preset component only after the user explicitly opens the quick-preset control. Add browser coverage proving the preset chunk is absent on initial guest load and fetched on demand.
- **Verification status:** changes are staged on the existing PR branch; rerun exact-head Validate, full desktop/mobile E2E and three-run Lighthouse. No threshold was relaxed. The baseline failure is not represented as fixed until fresh checks pass.


## 2026-12-27 — Second exact-head E2E result and next diagnosis

- Exact head: `8f33ae925bd17a2cc8286c9bc3a107833e508aee`.
- Validate passed, Secret Scanning passed, MCP Bridge passed, production build passed. The Pages deploy step was skipped on the pull-request event as expected.
- Lighthouse now passed all three-run thresholds after the initial quick-preset catalogue was moved behind explicit user intent. This verifies the optimization against the workflow's three synthetic runs; it does not establish physical Android field performance.
- Root E2E improved from 25 passed / 2 failed to 26 passed / 1 failed. The Prompt Studio overlength and Local AI tab-selection failures are no longer reported. The remaining failure is the mocked local-diffusion test: the expected generated asset row was not found after clicking Generate lokal. The test does not yet establish whether the mock request was issued, response parsing failed, asset validation failed, or UI state did not update; inspect the trace, console/network evidence and notification before changing production logic or weakening the assertion.
- Keep PR #115 Draft and do not merge. Do not label local diffusion accepted; issue #107 remains open pending exact runtime + persistence evidence.


## 2026-12-27 — Root-mobile local diffusion E2E root cause and correction

- Latest failing head `e680ae53170f095d84c72b17117c62e4593f253d`: all 5 workflow families except Web E2E passed; root-mobile was 26 passed / 1 failed.
- Playwright trace confirms the private local-runtime fixture completed capability handshake (HTTP 200), then received `POST /v1/images/generations` (HTTP 200) with the requested WebP payload. The UI displayed the success notification and the inspector count incremented to `Inspektor (1)`. No generation/transport failure occurred.
- Root cause: the E2E asserted that the generated item was visible while still on the `Local AI` tab. Product behavior intentionally stages generated files in Asset Studio's `localImported`/inspector queue and keeps the Project Asset Library separate; the inspector list is rendered only after selecting `Inspektor`. The snapshot explicitly showed the Local AI tab active and the Inspector count of 1.
- Correction is test-only: assert the successful local-generation notification and request contract, then select `Inspektor (1)` and assert the staged filename + provenance summary. No production code, API contract, CORS policy, auth boundary, runtime URL policy, resource limit, Lighthouse threshold, or low-RAM setting changed.
- This validates staging in the UI queue, not permanent Project Asset Library persistence. A separate explicit user action / persistence test remains required before claiming durable project storage.
- New test commit: `114892e1ecf470ac7de2b52074348657b78e15e6`. Await exact-head CI before marking the E2E failure resolved.


## 2026-12-27 — Inspector persistence and image generation lifecycle hardening
- Added an explicit Project Asset Library action for assets currently staged in Asset Studio's Inspector. It reuses the existing canonical byte inspection, MIME/signature checks, SHA-256 generation, count/size limits and IndexedDB write transaction rather than introducing another store or parallel import path.
- Generated assets are labelled `source: generated` in the canonical manifest. The Inspector queue remains temporary until the user confirms persistence.
- Added AbortController ownership and a visible cancel action for single-image local diffusion. Capability negotiation, image generation fetch and final Inspector append now honor the same abort lifecycle; cancellation cannot append a late result after optional tile refinement.
- Added focused adapter unit coverage for already-aborted and in-flight image requests, plus browser acceptance for runtime 503 failure, cancellation, Inspector-to-library transfer, provenance, exact Blob bytes and recovery after full page reload and reopening the saved local project.
- Synthetic browser and CI evidence is not a substitute for live local model inference or physical low-entry Android memory/thermal profiling; those remain separate acceptance gates.

## 2026-12-27 — Inspector E2E locator correction and Low-RAM simulation
- Reviewed the Playwright failure artifact and screenshot. Local image generation, 503 failure handling and cancellation reached their intended states; the test failed because it treated the Inspector card as a button and matched the newly added Project Asset Library save button instead.
- Added semantic test IDs to Inspector collection/rows and scoped the test locator to the generated Inspector record.
- Added a pre-load `deviceMemory = 2` browser simulation to verify automatic Low-RAM activation on a 390×844 mobile viewport, 4 denoising steps and no second-pass refinement.
- Exact-head rerun is required before this correction can be marked verified. Physical device acceptance remains separate.

## 2026-12-27 — PR #115 follow-up final automated validation
- Exact commit `c3198d8baf33d958be3937931c1b3067152b7b09`: all five required workflow families passed (Validate, Secret Scanning, MCP Bridge, Build/Deploy workflow, QEngine Web E2E). The GitHub Pages deploy/smoke job was skipped by the workflow because this was a pull-request event.
- Chromium desktop/mobile E2E passed including generated Inspector staging, explicit library persistence, `source: generated`, exact downloaded byte equality, full page reload and local project restoration. Runtime 503 and cancellation left Inspector unchanged; only the successful result was persisted.
- Low-RAM regression simulates `navigator.deviceMemory=2` and confirms automatic Low-RAM mode, 4 base steps and refinement off on a narrow mobile viewport. AssetStore quota rollback, project storage bounds and object URL cleanup remain covered.
- Three Lighthouse runs passed: performance 99 on all runs; LCP 1890.9/1892.4/1909.3 ms; CLS/TBT zero; unused JS 50,304 bytes. This is browser lab evidence, not a hardware benchmark.
- Physical itel A70 profiling, thermal soak and live local diffusion host/model inference remain unverified. PR #115 remains Draft; no merge was performed.

## Wan2.2 source intake and local-generation ecosystem review — 2026-12-27

- Inspected the user-supplied `Wan2.2-main.zip`: 102 entries, approximately 8.52 MB; Apache-2.0 source license; no model checkpoints included.
- Confirmed it is a Python/PyTorch video inference stack, not a still-image/game-asset generator. Its local Qwen prompt expander requires local model weights; its DashScope route is provider-backed and excluded from the zero-service-fee/no-provider path.
- Official Wan2.2 TI2V-5B 720p guidance requires a GPU with at least 24 GB VRAM. Do not target the itel A70 or describe the model as an on-device/mobile runtime.
- Compared ten reference repositories for potential capability assimilation: ComfyUI, stable-diffusion.cpp, InvokeAI, Wan2.2, HunyuanVideo-1.5, VideoX-Fun, Blender, BlenderProc, ACE-Step 1.5 and AudioCraft. License and model-weight caveats are recorded in `docs/LOCAL_AI_GENERATION_CONTRACT.md`.
- Integration decision: no Wan2.2 files, checkpoints, dependencies, services or credentials copied into QEngine. Its Python CLI is not compatible with the current `/sdcpp/v1` local video adapter. Any future connection must be a verified local-only workstation adapter that preserves existing capability, cancellation, CORS/private-network, output validation and asset-import contracts.
- Existing QEngine ownership remains canonical; no duplicate generator, memory store, provider router or asset manifest introduced.
- Next acceptance work: finish PR #116 exact-head CI and review; separately verify live local image/video inference on a reachable user-owned host and run physical low-RAM Android profiling. Neither is inferred from unit tests or source review.

## 2026-12-27 — User-owned repository discovery and PR #116 exact-head CI

- Queried the linked GitHub account and identified user-owned repositories relevant to QEngine prompt/generator/asset work: MungilEngine, Mungil-engine-prompt-, graphics-design-editor, asset-craft-studio, and T3d-Engine.
- Read the available README material for MungilEngine, Mungil-engine-prompt-, graphics-design-editor and asset-craft-studio. The README-level signals cover typed/WASM runtime architecture, prompt-driven audiovisual generation, native mobile graphics editing, and sprite/tile/atlas workflows. T3d-Engine README was not retrievable in this pass; no capability assumption is made.
- Recorded these sources and their safe next steps in docs/LOCAL_AI_GENERATION_CONTRACT.md. This is discovery only: no file-by-file source assimilation, license approval or source-code copy is claimed.
- Reviewed canonical QEngine owners already present on PR #116: server/creativeVariation.ts, src/lib/offlineGameGenerator.ts, src/lib/cameraDirections.ts, src/lib/promptSemantics.ts, src/lib/aiLearningMemory.ts, src/lib/localAiCapabilities.ts, and src/lib/localAiRuntimePolicy.ts. Existing eight-direction yaw, separate camera studies, role-aware directives, constructive drawing guidance, seeded variation, bounded lexical memory and fail-closed local capability policy remain the canonical implementation.
- GitHub Actions returned all six workflow families successful on PR #116 head bcc028a96d62507a7823d395a63e2a7db3c8a68d: Secret scanning, MCP Bridge, Build/Deploy workflow, Agent API Container, Validate QEngine Web and Web E2E.
- Exact-head CI is automated evidence only. Live neural inference, real eight-view image quality/identity, production rig/animation export and physical itel A70 profiling remain unverified.
- No package, model, dependency, duplicate generator, memory store or new runtime was added.


## 2026-12-27 — File-level comparison of Mungil procedural generator and character renderer

- Inspected `Mungil-engine-prompt-/src/engine/generators.ts` (1,695 lines; blob `3c3215fea0792f1a310ab7a606867dce374115db`), `src/engine/characterParts.ts` (884 lines; blob `4a3681628b2dcd1b2eda168b9cc0065e7a39a9cd`) and the source root MIT license (blob `89b0b045fd8339210a552754dc760d88df3932b8`).
- Compared source responsibilities against QEngine's canonical offline generator, creative variation, constructive drawing, camera direction, prompt semantics, offline music/video and asset contracts.
- Source generator is a coupled suite importing eight sibling modules; copying it alone would be incomplete, while importing the suite would duplicate existing QEngine generation and schema responsibilities.
- Source character renderer is a stylized Canvas 2D accessory/anatomy renderer. QEngine already has a different canonical path that builds a shared humanoid mesh, projects eight yaw views, emits a skinned 29-bone GLB and validates 19 animation clips. The Canvas renderer is not a substitute for this pipeline or a photorealistic inference model.
- QEngine's existing offline generator tests already compare actual scene SVG data URLs for deterministic replay and meaningful prompt/seed changes, check all eight direction metadata and shared mesh hashes, sanitize SVG, and inspect GLB skin/animation structure.
- Decision: no code copied from these two files; no new file, package, dependency or duplicate renderer added. Record this as a deliberate no-copy result after source-level review. MIT notice is required if substantial code is reused later.
- Scope remains incomplete for the other user-owned repositories and for live perceptual/physical-device acceptance. Do not mark photorealism or physical Android acceptance complete from code/CI evidence alone.


## 2026-12-27 — Strengthen existing eight-view turnaround pixel QA

- Rechecked current PR #116 E2E and CI: the prior exact head `d5f92a09a52397be6fe99f4b050a9f965dbfb07d` completed all six workflow families successfully, including Chromium desktop/mobile E2E.
- Inspected the user's connected `MungilEngine` repository and its `src/engine/multiViewConsistency.ts` (blob `80f0caa25837356c8aa6d0d6ddd462e3634cc783`). It contains useful RGBA turnaround quality metrics, but the repository root has no LICENSE file in the inspected tree. No source code was copied.
- Compared it against QEngine's existing `src/lib/localDiffusionTurnaround.ts`: QEngine already owned the correct 8-view structural verifier, so adding a parallel verifier would be redundant.
- Extended that existing canonical owner with normalized vertical centroid, top alignment, bounding-box width, luminance and Notan metrics, plus opposing-view height/width mismatch and silhouette-height coefficient-of-variation checks.
- Added regression coverage to the existing `src/lib/localDiffusionTurnaround.test.ts` for vertical/top drift, opposing width mismatch, luminance and Notan failures. No new files, packages, dependencies or server processes.
- Current code commits are on PR #116 only. Exact-head CI has been triggered and is pending; do not claim the new code has passed until all six workflows complete on the new head.


### CI-driven fixture correction — 2026-12-27

- The first exact-head run for the added turnaround metrics found one failing assertion (290/291 planning-adapter tests passed). The implementation checks were exercised; the failure was in the new test fixture: its baseline silhouette used a luminance above the Notan threshold for every pixel, so the injected frame with a light ratio of 1.0 did not create a Notan spread.
- Corrected the injected test frame to a 0.0 light ratio so the test genuinely creates the intended contrast. No production threshold was weakened.
- New head: `8a84b49bdc639410e1ebc41fe24ede8cefcd25ce`; all six workflows have been queued/pending for this exact head. Acceptance remains pending until they complete.


## 2026-12-27 — Owned Mungil humanoid rig validation assimilation

- User explicitly confirmed that all GitHub repositories connected to their account are their own projects and authorized selective reuse/adaptation across those repositories. Missing root LICENSE files in those user-owned repositories are no longer treated as a blocker by themselves; third-party content embedded in a repository remains a separate provenance question.
- Revisited MungilEngine/src/engine/multiViewConsistency.ts and src/engine/humanoidGenerator.ts. QEngine already had the 29-bone lightweight humanoid rig, shared 3D mesh, eight yaw projections and GLB skin/animation validation.
- Adapted the useful bilateral rest-pose check into the existing canonical src/lib/offlineGameGenerator.ts: canonical bone count/order, unique names, finite local positions, parent references, one root, seven left/right pairs and bounded mirrored-position error are now checked before skin-weight generation.
- The rig definition is now included in the mesh content hash, so changes to bone names, hierarchy or rest transforms cannot leave the geometry-only hash unchanged.
- Extended the existing src/lib/offlineGameGenerator.test.ts GLB test to assert that all seven bilateral bone pairs are present and preserve mirrored rest-pose translations within 0.015 model units.
- No new source/test file, package, dependency, runtime or parallel humanoid generator was added. The validator is structural rest-pose QA; it does not prove deformation quality, animation quality or photorealism.
- Code commits: 19a0147a8248ede155d4e81463a0e07ea896eb22 and 2fede9a9fc976cc4893733fc1f4185f603998cef. Exact-head CI for 2fede9a9fc976cc4893733fc1f4185f603998cef is queued; acceptance is pending its result.
- The owned Mungil RGBA art-style/scene renderer is still under algorithm-level comparison with QEngine's SVG scene path. It has not been copied or declared integrated in this increment.


### Exact-head verification — 2026-12-27

- Follow-up cleanup commit 16b7ed6e5a527a4dfe382ef4f4f080aeb63136b3 removed an unused stored rig-validation payload and replaced repeated parent-name scans with a bounded name Set. The validation remains fail-closed and the rig hierarchy remains part of the mesh hash.
- All six exact-head PR workflows passed on code head 16b7ed6e5a527a4dfe382ef4f4f080aeb63136b3: Validate QEngine Web, QEngine MCP Bridge, Secret scanning, Build/Deploy QEngine Web, QEngine Agent API Container and Chromium desktop/mobile E2E.
- This verifies the current code head. Subsequent documentation-only commits still require a fresh exact-head CI check before final acceptance.


### Final exact-head CI confirmation — 2026-12-27

- Documentation-updated PR head 01701c1033bff8bc054fb008e6d50b02c394e0a2 completed all six workflow families successfully: Secret scanning, MCP Bridge, Build/Deploy QEngine Web, Validate QEngine Web, QEngine Agent API Container and Chromium desktop/mobile E2E.
- The E2E job completed the project-scoped IndexedDB tests, legacy PWA browser tests, root React mobile/game/offline E2E, headless Godot validation and three Lighthouse audits; the job concluded success and did not upload a failure report.
- PR #116 remains Draft/unmerged pending physical low-end Android profiling and actual generated-artifact perceptual review.


## 2026-12-27 — Shared art-style intelligence and offline generator integration

- Moved the existing 14-family art-style profile registry/resolver from `server/creativeVariation.ts` into the browser-safe canonical `src/lib/constructiveDrawing.ts` owner.
- Kept the server module's existing public `resolveArtStyleProfile` export to preserve compatibility for existing consumers/tests; shared palette, line and surface types now derive from the canonical owner.
- Added optional `visualStyle` to `OfflineGameOptions`; `OfflineGamePlan` now carries the resolved `ArtStyleProfile`.
- The offline path passes explicit style into constructive character drawing and uses the profile palette family to select the scene's base palette. Explicit prompt colors remain higher priority.
- Added regression coverage in the existing `src/lib/offlineGameGenerator.test.ts`; no new files, packages, runtime dependencies or provider calls.
- First exact-head CI detected a compatibility export regression (`server/creativeVariation.test.ts` imported the resolver from the server module). Restored the public export in commit `91f21942381d295040618b3b4c6b88ce1ab5b4df`.
- On that exact head, Build/Deploy, MCP Bridge and Secret scanning passed; Validate, Agent API and desktop/mobile E2E were still in progress at the last poll. A documentation update requires a fresh exact-head CI run.
- This is procedural art-direction integration. It does not claim that the SVG generator now produces neural photorealistic output or that local diffusion has been live-tested.

## 2026-12-27 — Prompt-conditioned offline audio variation

- Audit found that the offline game generator derived BGM and SFX seeds from the numeric variation seed plus theme/archetype only. Two different briefs sharing those broad labels could therefore receive identical audio bytes.
- Updated the existing buildOfflineAudioAsset and buildOfflineSoundEffectAsset owners to mix the prompt fingerprint into the deterministic audio seeds. The audio payload now varies with the full prompt identity as well as the variation seed and broad game context.
- Added a regression case to the existing src/lib/offlineGameGenerator.test.ts: two distinct prompts with the same genre/theme/archetype and numeric seed must produce different BGM and SFX bytes, while the same prompt/seed replay remains byte-identical.
- No new source/test files, runtime dependencies, providers, model weights or duplicate synthesizers. Audio remains deterministic procedural synthesis, not sampled or neural music generation.

## 2026-12-27 — Prompt-conditioned offline audio semantics and exact-head acceptance

- Extended the existing offline audio asset builders to pass the complete normalized user brief into the canonical local music synthesizer, instead of only the broad theme/genre/archetype labels.
- Centralized mode inference in the existing src/lib/offlineMusicSynth.ts owner via resolveOfflineMusicMode(); explicit ambient, soundtrack and jingle intents now take precedence over archetype defaults. The existing synthesizer also infers music style and mood from the actual prompt.
- Routed explicit pickup/coin, laser/plasma, UI-click/tap and impact/explosion intent to the corresponding existing bytebeat sound formula; archetype remains the fallback when the brief does not specify an effect.
- Preserved prompt-fingerprint + explicit seed hashing for BGM and SFX. Same prompt/options/seed replays the same bytes; different briefs sharing the same game classification produce different actual WAV bytes.
- Added regression assertions in the existing src/lib/offlineGameGenerator.test.ts for same theme/archetype/genre, different mode/style/mood and SFX formula, byte-level diversity and exact replay. An initial test fixture accidentally inferred two different themes; the second prompt was corrected to keep both in Wildwood. No production classifier or thresholds were weakened.
- Exact code/test head 209085bed6c1502855f608e92ef5eccb92a0bb2e passed all six workflow families: Validate Web, MCP Bridge, Secret Scanning, Build/Deploy, Agent API Container and Chromium desktop/mobile E2E. E2E included IndexedDB, legacy PWA, React mobile/game/offline, headless Godot and three Lighthouse/Web Vitals checks.
- No new QEngine source/test files, packages, dependencies, model downloads, provider calls, remote services or duplicate synthesizer were added. Audio is procedural bytebeat/synth output, not neural or professional recorded music.
- PR #116 remains Draft/unmerged; main is unchanged. Live local neural inference, visual/perceptual quality and physical Android performance remain separate gates.

## 2026-12-27 — Transparent sprite edge refinement assimilated

- Added `refineProceduralRgbaAlphaEdges()` to the existing canonical `src/lib/proceduralRefinement.ts`; no additional asset processor module or file was introduced.
- The helper propagates RGB from nearby nearly-opaque pixels into transparent/soft-alpha fringe pixels within a bounded radius (default four pixels, maximum six), preserves every alpha value, and leaves pixels outside the radius unchanged. It rejects dimensions above 1024×1024 / one megapixel to bound scratch memory and CPU work on mobile.
- Integrated the helper into the existing Asset Studio local WebP refinement pass for character, prop, HUD, parallax, sprite, spritesheet, atlas and VFX roles. Tile/texture assets continue to use the existing seam-matching operation within the same browser decode/encode pass.
- If the browser cannot decode or encode the image, the original bytes are preserved. If there is no alpha fringe to repair, the original WebP is not re-encoded. The UI reports alpha cleanup only when the pass was available; this also preserves the established asset-summary contract.
- Added regression coverage to existing `src/lib/localDiffusion.test.ts` for deterministic RGB correction, alpha preservation, input immutability, radius bounds and untouched distant transparent pixels.
- Exact code head `2bc5ea758fc4383bf138fde70907a32bae679dc0` passed all six workflow families, including the previously failing Asset Studio mobile E2E, IndexedDB/PWA, Godot headless and three Lighthouse/Web Vitals audits.
- Evidence boundary: this only removes colour fringes when the input already contains a transparency mask; it does not segment/remove backgrounds, invent alpha or prove perceptual sprite quality. No new QEngine file, dependency, model weight or paid provider was used.

## 2026-12-27 — Negation-aware offline art palette selection

- Audited the current `feat/art-style-intelligence-foundation` branch and found that `promptHasPaletteConstraint` used a raw regular-expression match. Negated phrases such as `without red or blue` therefore incorrectly forced the generic palette path even though the existing explicit-color extractor correctly rejected negated colors.
- Reused the already imported canonical `hasPositivePromptMatch` helper so negative color clauses no longer override the active art-style palette. No new parser, file, dependency or generator was introduced.
- Added a regression case in the existing `src/lib/offlineGameGenerator.test.ts` using a watercolor prompt with negated red/blue terms and a fixed seed; it asserts the watercolor palette family remains active.
- Commits: `f749062619f26fc63bebdd8442b2a85d813cbdc0` (implementation), `d2fb01893fb6ca07b85b19e3f6d59a1dfd7918fa` (test).
- Exact-head CI for the updated branch must complete before this change is considered verified. No physical Android or live neural inference claim is made.

## 2026-12-27 — Assimilate MungilEngine local production skills into canonical QEngine memory retrieval

- Inspected the user's MungilEngine Draft PR #765, branch `feat/android-ai-approved-learning-memory-latest-sync-2026-12-25`, including `GameDevKnowledgePack3D.kt` v1.2.0 and `LocalAiCore.kt`. The source pack contains concise original production guidance for prompt-to-asset compilation, image artifact QA, eight-direction identity/camera continuity, procedural scenes, audio/video, code generation, responsive HUDs, local model routing and evidence-based repair.
- Selectively adapted ten compact, immutable skill records into the existing `src/lib/aiLearningMemory.ts` owner. They are ranked with existing lexical retrieval only when relevant, are explicitly labeled as built-in skills, and are never persisted as user-taught memory. Existing user-scoped storage, limits, and user-approval semantics remain intact.
- Deliberately did not transplant the Android `StorageRepository`, `LocalAiCore`, Kotlin runtime or second knowledge-index implementation into the browser app. Those would duplicate QEngine's existing storage/retrieval owners and cross incompatible runtime boundaries.
- Added tests in the existing `src/lib/aiLearningMemory.test.ts` for eight-direction and image-QA retrieval and for the guarantee that built-in skills do not enter persisted user memory.
- Source provenance: `bowoheru37-crypto/MungilEngine` PR #765, head `f7c8a52d8da620ec46f2e0326608314c1cfd06a3`. Exact-head Android JVM/unit, debug/release APK, GLES3 instrumentation (API 36), and API 21 compatibility jobs passed; web unit/typecheck/build/security and CodeQL jobs also passed. Cloud Run deployment was skipped by policy. PR #765 remains Draft; CI success does not prove physical itel A70 performance or real GGUF inference.
- Commits: `12e75f428552b5a315a15d37da547ebe2f8d97d6`, `93f674e547232de88184049b86acc0a3a286b8d9`. No new QEngine file, package, dependency, model weight, service or duplicate memory store.

## 2026-12-27 — Exact-head verification for local AI knowledge and prompt refinements

- Exact head `ee182f4b7304718190e2e13f45c546f437239845` on PR #116 completed all 8 check runs: 7 successful and the GitHub Pages deployment/smoke-test job skipped by workflow policy.
- Successful checks include production build/site artifact, root React TypeScript/build/PWA/lint/security, deterministic planning adapter, world document contracts, offline video kernel, asset manifest/project identity, Docker production smoke test, headless QEngine API, MCP bridge security/bundle, secret/history scan, and Chromium desktop/mobile E2E.
- Chromium E2E passed project-scoped IndexedDB asset-store tests, legacy PWA browser tests, root React mobile/game/offline E2E, headless Godot 4 export validation, three Lighthouse audits and the enforced Lighthouse/Web Vitals thresholds.
- This proves CI behavior at the exact commit only. It does not prove physical itel A70 performance, live local diffusion/LLM inference, photorealistic image quality, eight-view pixel identity consistency, or neural video/audio quality. PR #116 remains Draft pending those separate acceptance gates.

## 2026-12-27 — Expanded seeded local diffusion art direction and neural-video capability boundary

- Adapted the missing art-direction axes from the user's `mungil-genq-merged.zip` reference into the existing `src/lib/localDiffusion.ts` owner: line language, art director, silhouette strategy and detail density, alongside existing composition, lighting and surface treatment.
- The existing prompt-negation-aware `hasPositivePromptMatch` helper guards all seven explicit-axis locks. Positive constraints remain fixed; excluded/negated words do not accidentally suppress controlled variation. Explicit seed + normalized shared variation key replays exactly; the eight-view turnaround uses the same set-level direction while retaining separate per-view camera and sampler seeds.
- Added tests to existing `src/lib/localDiffusion.test.ts`; a CI failure exposed that “sparse focal detail” was not recognized by the explicit-detail matcher. Fixed the phrase matcher on commit `cf8d4ac05172db806b41910628883e93aa0286c4`; the latest `e41af79b9563af63e7af9f14fb83963b904028d9` planning-adapter run then advanced beyond that test group.
- Added `neural-video-generation` as a distinct opt-in local-companion task in the existing `src/lib/localAiCapabilities.ts`. The built-in `video` task remains procedural and in-process; the new companion maps to the existing `src/lib/localVideoDiffusion.ts` `vid_gen` adapter and is disabled unless explicitly allowed. No new model runtime or remote fallback.
- Reviewed the ChatGPT Library archives `grok-workspace.zip`, `mungil-genq-merged.zip`, `Wan2.2-main.zip`, `QEngine-Repository(1).zip`, `Compressedfile.zip`, `Compressedfile(1).zip` and `mungil-engine.zip`. Selective dispositions are recorded in the open-source reference audit. No archives, model weights, duplicated Godot source tree, Python runtime, package or second engine were copied into QEngine.
- Wan2.2 source archive includes an Apache-2.0 LICENSE, but its Python/Torch/distributed runtime and model weights are not a mobile/browser fit. The supported route is the existing local `stable-diffusion.cpp` companion and QEngine `vid_gen` adapter, when the exact Wan checkpoint/components are loaded and advertised. No live Wan model inference or hardware performance is claimed.
- Code commits: `87df2d6ae5d03f5c9071f0f98019efe24d5a87c8`, `b9a9bc34814462ef2fdd266cc270e3639caa35d3`, `cc7f6b2eda0bce0782ad3284ebe341a63fbe7b48`, `b144d5f97d87893f8ed6475dff236e63b93ac2ff`, `cf8d4ac05172db806b41910628883e93aa0286c4`, `1aae12f854941058fd018eb3e05280417e4d9159`, `e41af79b9563af63e7af9f14fb83963b904028d9`.
- Exact-head CI for the latest code commit is running; report final acceptance only after all required checks complete. Physical itel A70 profiling, live local diffusion/video-model inference and perceptual photorealism/8-view QA remain open.



## 2026-12-27 — Local GGUF assistant wired to Prompt Studio and offline game generation

- Added `src/lib/localLlmCompanion.ts` as the single local language-model HTTP adapter for a user-run `llama.cpp llama-server`. The adapter validates loopback endpoints only, bounds messages/input/output/response bytes/timeouts, supports cancellation and does not retry, download weights, attach credentials, or fall back to a hosted provider.
- Registered `local-neural-llm` as an opt-in companion in the existing `src/lib/localAiCapabilities.ts`. The user-owned GGUF and server binary stay outside the repository, web bundle and dependency graph. The model's separate license must be reviewed; the llama.cpp source license does not license model weights.
- Reused the existing `qengine-local-ai-settings-v1` record in `src/lib/localAiSettings.ts` for the language-model endpoint, with the same strict loopback validation. No second settings store, memory store, generator, or npm dependency was added.
- Wired a local health check and prompt refinement into the existing `src/components/PromptStudioView.tsx`. Refinement sends the composed brief and relevant user-taught notes only after explicit user action; the original form is preserved and the model response is a separate reviewable candidate.
- Added `localOnly` to the existing generation options and routed the explicit "Gunakan hasil & generate game offline" action in `src/App.tsx` to the canonical `generateOfflineGame` flow, bypassing auth/provider requests. It generates QEngine's procedural output, not neural image/video/audio inference.
- Expanded secret-pattern scanning to the complete composed prompt, not only repository context/constraints. Added a Playwright E2E regression for secret blocking, mocked llama-server health/chat, local endpoint persistence, candidate review and offline-only routing (the test never contacts a real model).
- Adapter, settings, capability and routing tests plus typecheck/build were added to the existing validation flow; no test-only runtime dependency was introduced.
- Code commits: `75ee537c8bfbeb6db74dabca50e6aea5cba567c9`, `dd397bd99eaa5252055dbd32622bc232a939765f`, `68c077b0d06033accca2cb07798a368fb02c615c`. The first UI commit exposed a TypeScript option-shape mismatch; the exact-head build caught it and the follow-up fix added `localOnly` to `runGenerationRequest` options before acceptance.
- Exact code head `68c077b0d06033accca2cb07798a368fb02c615c`: six workflow families passed — validation (React production/PWA build, typecheck, planning-adapter/local LLM tests and Docker smoke), desktop/mobile Chromium E2E, production site build, Agent API, MCP Bridge and Secret Scanning. The separate GitHub Pages deploy/smoke subjob was skipped by workflow policy.
- Remaining: run the real `llama-server` with a compatible user-owned GGUF, prove browser-to-loopback CORS on the actual HTTPS GitHub Pages origin, evaluate prompt preservation/quality with representative briefs, visually compare generated game assets, and profile latency/RAM/thermal behavior on physical low-entry Android. Do not mark live neural inference or photorealism accepted based on mocked tests.


## 2026-12-27 — E2E assertion correction and Chrome loopback permission hardening

- The first exact-head run for `cf62c4ee1be387372f8b1d3ed0708a5eb059cf73` passed Validate, Build/Deploy, Agent API, MCP Bridge and Secret Scanning, but the new E2E subtest timed out because it expected a `Mulai` button. The attached screenshot and Playwright error context showed the offline generator had successfully created `Wildwood Local GGUF Refined` with a rendered game canvas; this procedural platformer auto-starts and exposes a restart state instead of a start button. The E2E assertion is corrected to verify the generated game heading and canvas, not a non-existent start control. This was a test assertion mismatch, not evidence of an offline-generation failure.
- Research against current Chrome guidance identified Local Network Access restrictions: public HTTPS origins need the `loopback-network` permission for requests to localhost/127.0.0.1, and denied/prompt states need user-visible handling. Prompt Studio now queries the permission state without connecting on page load; only an explicit Check/Refine click starts a local request. Denied state displays Site settings remediation; unsupported browsers fall back to explicit CORS request handling. Deprecated PNA preflight headers are not required.
- E2E now asserts no loopback request occurs before user action and verifies a canvas-based generated game. Its loopback fixture uses standard CORS only.
- Remaining acceptance: actual HTTPS GitHub Pages origin on the target browser, permission grant/deny UI, real llama-server CORS, GGUF inference, and physical low-end Android tests.


## 2026-12-27 — Final exact-head acceptance: `6d5c00b8bd3dcd6bdea436f9f94a33c30c93b45e`

- All six workflow families passed: Validate QEngine Web; QEngine Web E2E; Build/Deploy production site; Agent API container; MCP Bridge; Secret Scanning. GitHub Pages deploy/smoke subjob was skipped by workflow policy.
- E2E Chromium desktop/mobile job completed 25 steps successfully. New Prompt Studio test verifies prompt-wide credential-pattern blocking, no loopback network request during page load, user-initiated loopback health/chat, no Authorization header, reviewable candidate, canvas rendered by the offline generator, and zero hosted generation/assist calls.
- Prompt Studio static checks and React production/PWA build, typecheck, all planning-adapter tests, asset/world-document tests and Docker smoke all passed.
- Three Lighthouse runs: Performance [99, 98, 98] (median 98); Accessibility [100, 100, 100]; Best Practices [100, 100, 100]; SEO [100, 100, 100]. Median LCP 1,976.24 ms; CLS 0; TBT 0 ms; unused JS 50,381 bytes against 143,445-byte baseline (64.88% reduction); guest route authentication chunk bytes 0.
- Exact-head code/document state retains explicit residuals: real GGUF inference and model/license evaluation, HTTPS GitHub Pages → localhost/loopback permission+CORS on target browser, prompt-preservation review, actual multi-modal neural media generation and physical itel A70 RAM/latency/thermal tests have not been performed.
- PR #116 remains Draft/open/unmerged. Base `main` is 0 commits behind this branch; the branch is 125 commits ahead. Do not merge until live local runtime and device acceptance evidence are attached.


## 2026-12-27 — Additive local visual refinement and explicit constraint priority

- Replaced the previous local LLM full-brief rewrite with a maximum 1,600-character/512-token additive visual advisory. The original Prompt Studio brief remains unchanged and is the only source for genre, archetype, theme/title, character requirement, construction plan and game difficulty.
- Added `localRefinementContext` to the existing offline generator input. It influences only supported semantic environment landmarks, visual detail variation and adaptive palette fallback; it does not select or mutate gameplay identity/mechanics.
- Added bounded `hasNegatedPromptMatch` to the canonical `promptSemantics.ts` helper. Explicit prompt negations outrank model suggestions; a cue such as “add waterfall” is ignored when the source brief says “without waterfall”.
- Visual seed and gameplay seed are now separate. Local refinement can change the visual fingerprint/world detail, but gameplay difficulty remains derived from the authoritative source prompt/seed. Explicit source-prompt colors and existing user-taught palette preferences outrank local model palette suggestions.
- Credential scanning now includes the composed source prompt, user-taught local context, and model advisory before forwarding.
- Exact code head `39dca569fd0dfd397041ed4367505c4943ea71cd`: all six workflow families passed — Validate QEngine Web, Chromium desktop/mobile E2E, production site build, Agent API, MCP Bridge, Secret Scanning. The separate Pages deploy/smoke subjob was skipped by workflow policy.
- E2E passed the new mocked local llama-server → additive visual advisory → offline game path, prompt-wide secret blocking, no connection on page load, no auth header, and zero hosted generation/assist requests. Unit coverage passed for semantic cue priority, negation, deterministic replay, user palette priority and gameplay invariant.
- Three Lighthouse runs: Performance [99,99,99], Accessibility [100,100,100], Best Practices [100,100,100], SEO [100,100,100]; median LCP 1,890.65ms, CLS 0, TBT 0ms; unused JS 50,501 bytes vs 143,445 baseline (64.79% reduction); guest route auth JS 0 bytes.
- Remaining: live user-owned GGUF/model and license review, actual GitHub Pages HTTPS → loopback permission/CORS on the target browser, qualitative evaluation of model suggestions and actual asset output, plus physical low-entry Android RAM/latency/thermal tests. No live inference or device acceptance is claimed.


## 2026-12-27 — Local AI / art-generation exact-head audit

- Audited the current QEngine integration branch `feat/art-style-intelligence-foundation` against `main`: 131 commits ahead, 0 behind; PR #116 remains Draft/open/unmerged. No changes were made to `main`.
- Current audited PR head before this documentation entry: `7982fc9e7f95f58bfc23c00c8399ae5867c1f5f8`. All six exact-head workflow families completed successfully: Validate QEngine Web, QEngine Web E2E, Build/Deploy QEngine Web, QEngine Agent API Container, QEngine MCP Bridge, and Secret Scanning (run IDs: 52101173612, 52101173678, 52101173586, 52101173559, 52101173652, 52101173588).
- Confirmed canonical ownership remains consolidated: Prompt Studio; offline game generator; constructive drawing/art-style profiles; eight-direction/camera studies; user-taught local learning memory; local capability/runtime policy; local image/video companions; procedural refinement and asset validation. No parallel generator, memory store, renderer, manifest, package or service was added in this audit.
- Current generator contract preserves fresh variation when seed is omitted and deterministic replay when an explicit seed is supplied. Prompt semantics and hard/negative constraints remain authoritative; visual refinement is separated from gameplay identity. Eight yaw views are distinct from separate elevation/projection camera studies.
- Local image/video inference and local GGUF language assistance are optional user-owned companion processes; model weights/runtime are external to the repository. Adapter tests and CI do not prove a live model is installed or producing high-quality output.
- Remaining acceptance gates: live local image/video/GGUF inference and browser Local Network Access/CORS; human/perceptual review of prompt adherence, image quality and eight-view identity/anatomy/perspective; physical low-memory Android RAM/latency/thermal/recovery testing. Procedural SVG/Canvas/GLB proxy assets are not photorealistic diffusion output.
- Next action: complete live companion and artifact acceptance without weakening strict local-only routing; preserve the current branch/PR and require fresh exact-head CI after any subsequent code or documentation update. Do not merge PR #116 until all release gates are evidenced.


## 2026-12-27 — Local Wan image-to-video adapter refinement

- Rechecked the current branch against main: 136 commits ahead / 0 behind; PR #116 remains Draft/open/unmerged. No direct main update or history rewrite.
- Verified the upstream stable-diffusion.cpp native vid_gen request contract. init_image and end_image are the documented video start/end frame fields; ref_images is currently for MiniMax-H3 Ref2VA and is ignored by other video model families. control_frames is a distinct VACE conditioning path.
- Extended the existing src/lib/localVideoDiffusion.ts owner with optional PNG/WebP first/last-frame data URLs. It checks advertised features_by_mode.vid_gen.init_image/end_image, validates strict base64 and actual file signatures, enforces the existing per-asset byte ceiling, and maps only to native init_image/end_image request fields. Unsupported or malformed conditioning fails closed before job submission.
- Extended the existing src/lib/localVideoDiffusion.test.ts with capability-gating, payload mapping and invalid-input cases. No new QEngine file, package, model weights, service, duplicate adapter or hosted fallback.
- GitHub content API accepted code and test commits 01eaf84fe23d359f6b8551d80d8443e93e987c88 and 620fd5cbc7df0d4c99e8d91a0bea597c2d7620f2; branch comparison now reports 136 commits ahead / 0 behind.
- Exact-head CI for the resulting branch head must be checked before claiming validation. The added tests have not been executed in this environment; a malformed PNG fixture or upstream capability mismatch must be corrected if CI exposes one.
- Live Wan I2V/T2V generation, actual first/last-frame adherence, video quality/temporal consistency and physical low-end Android inference remain unverified. PR #116 remains Draft and unmerged.


## 2026-12-27 — CPU-first serverless baseline

- Local model policy now avoids WebGPU adapter probing during ordinary device detection; explicit user-initiated probing is opt-in.
- CPU/WASM is the default execution provider. WebGPU requires an explicit `preferWebGpu` decision plus existing memory, local-model and data-saver gates.
- The strict no-server path is the existing browser in-process procedural stack. GGUF/diffusion/Wan remain optional local companion workflows, not serverless capabilities.
- ChatGPT/GitHub connectors are development control-plane tools only; no QEngine runtime dependency or connector-backed inference is introduced.
- Regression tests added to the existing local runtime policy suite. Exact-head CI pending for `82bdb483e02271398e12b525d0c5756e8140fccd`.
- No new files or dependencies; mainline untouched.

## 2026-12-27 — Prompt-conditioned humanoid held gear and handedness

- Extended the existing canonical offline humanoid profile in `src/lib/offlineGameGenerator.ts`; no parallel generator, file, package, runtime or service was introduced.
- Prompt semantics now distinguish sword, staff, hammer, bow, lantern, torch, shield, book/spellbook, orb, spear/halberd/lance and compass. English and Indonesian terms are recognized for the added gear families.
- Added explicit left/right hand resolution for held props. The selected side changes actual mesh coordinates in the canonical character space; each gear family is built from its own bounded low-poly geometry instead of falling back to the sword silhouette.
- Existing eight-yaw atlas and camera studies continue to project the same source mesh for each character. The regression test verifies eight view-group hashes share one mesh identity per generated result, while left/right torch and six distinct held gear profiles produce distinct source mesh hashes.
- Reopened the user's Library reference archives `mungil-genq-merged.zip` and `grok-workspace.zip`. The adaptation is limited to model-neutral gear vocabulary, asymmetric-side continuity, grip/identity constraints and game-asset QA conventions. Provider router, app shell, Python tooling and overlapping engines were not copied.
- Exact code/test head `26463e667fa5632049eb575a940b287bd2c10ffb`: the six workflow families passed (Validate, Chromium desktop/mobile E2E, production site build, Agent API, MCP Bridge and Secret Scanning). The planning adapter suite passed 315/315, including the new held-item regression.
- Three-run Lighthouse result: Performance 99/99/98 (median 99), Accessibility 100/100/100, Best Practices 100/100/100, SEO 100/100/100; median LCP 1,728.18ms, CLS 0, TBT 0ms; unused JS 50,501 bytes versus 143,445-byte baseline (64.79% reduction); guest-route auth JS 0 bytes.
- This is improved prompt-to-procedural-mesh variation, not photorealistic image generation. The mesh remains a stylized low-poly proxy; live local diffusion, model-specific reference adherence, artist-reviewed anatomy/occlusion/grip, and physical low-memory Android RAM/latency/thermal acceptance remain open.
- No new QEngine files or npm dependencies. PR #116 remains Draft/open/unmerged; `main` remains untouched.

## 2026-12-27 — Geometry-only humanoid turnaround fingerprint hardening

- Refined the existing `OfflineHumanoidMesh.hash` in `src/lib/offlineGameGenerator.ts`: the fingerprint now excludes triangle material colors and hashes vertex positions, skin joint indices/weights, triangle topology and bone names/parents/transforms. A palette-only change can no longer masquerade as a different mesh geometry.
- This strengthens the held-item regression: left/right hand selection and the eight tested gear variants must produce distinct geometry fingerprints at a fixed seed, while all eight yaw views from one generation must carry the same fingerprint.
- Exact code head `c23c5921d273334c967117dccfcd06fb1ea97142`: all six CI workflow families passed. Planning adapter 315/315; related suites 48/48, 14/14, 2/2 and 69/69. Chromium desktop/mobile E2E, root React mobile/game/offline E2E and headless Godot validation passed.
- Three Lighthouse runs: Performance 99/98/99 (median 99), Accessibility/Best Practices/SEO 100/100/100; median LCP 1,930.33ms, CLS 0, TBT 0ms; unused JS 50,501 bytes versus 143,445-byte baseline (64.79% reduction); guest-route auth JS 0 bytes.
- No new QEngine files, packages or runtime dependencies. The mesh remains a stylized low-poly procedural tier; visual artist review and physical target-device profiling remain separate acceptance gates.

## 2026-12-27 — Seeded humanoid geometry diversity

- Extended the existing src/lib/offlineGameGenerator.ts humanoid mesh builder with four deterministic, bounded seed-derived shape factors: width ±6%, height ±3%, shoulder proportion ±4% and head scale ±3%.
- These values modify generated mesh coordinates and rig rest positions through the existing canonical scale path. The existing semantic body-build, Loomis metrics, bilateral structure, selected gear/hand and shared 29-bone rig continue to apply.
- Added one regression to the existing src/lib/offlineGameGenerator.test.ts: same prompt+seed yields the same geometry-only mesh hash; a different seed changes the hash; each result's eight 45-degree yaw cells still share exactly one mesh hash.
- This closes a prior coverage gap where scene/light/audio variations had tests but humanoid source geometry did not have an explicit cross-seed diversity assertion.
- No new QEngine source/test files, packages, model weights, server components or hosted inference paths.
- Code/test head: 60e7a0a4bfdf0d2395796dc5f3a0bcaa1802fe3b. Exact-head CI status must be read from that SHA; earlier green runs do not validate this new change.
- The variation is a controlled procedural silhouette nudge, not new learned anatomy, sculpted micro-detail or photorealistic diffusion output. Human review of the produced turnaround/camera atlas and physical low-entry Android profiling remain open.

## 2026-12-27 — Prompt subject classification and humanoid asset guard

- Updated the existing `src/lib/constructiveDrawing.ts` category resolver to use the earliest positive specific subject span through the shared negation-aware prompt matcher. Generic `character/karakter` is a humanoid fallback only when no specific subject category was identified.
- Updated the existing `src/lib/offlineGameGenerator.ts` routing so its 29-bone humanoid GLB and canonical eight-direction humanoid atlas are emitted only for positively identified humanoid requests. Explicit warriors/knights can use the humanoid path without the generic word "character"; dragon and wolf requests no longer receive a misleading biped rig.
- Added regressions to the existing constructive-drawing and offline-generator test files for dragon/animal precedence, reversed generic-label phrasing, knight companion phrasing, generic-character fallback, negation, and output format routing.
- Updated `docs/LOCAL_AI_GENERATION_CONTRACT.md` to record the capability boundary. No new source/test/docs files, packages, neural weights, provider integrations, servers, or runtime dependencies were added.
- Exact-source validation at `ea1122a735f5cd3f65de922d67333521c60609fd`: planning adapter 318/318; typed Mungil 48/48; world documents 14/14; supplemental world/validation tests 2/2; asset-manifest suites 69/69. Root production/PWA build, Prompt Studio static checks, MCP Bridge, Agent API container, Secret Scanning and Chromium desktop/mobile E2E passed.
- The documentation-only follow-up commits are not covered by the previous exact-source CI result; rerun the required gates against the final docs-inclusive SHA before considering this tranche fully validated.
- Open: non-humanoid species-specific geometry/rigs; human perceptual review of anatomy/identity/materials; live local diffusion/model weight validation; physical low-entry Android RAM/latency/thermal profiling. Loomis/atelier logic is construction guidance, not a photorealism guarantee.

## 2026-12-27 — Bounded camera coverage matrix and test-suite activation

- Extended the existing canonical `src/lib/cameraDirections.ts` with `buildCameraCoverageDescriptors()`. It returns plain camera metadata for the 8 subject yaw directions × 3 elevations × 2 projections × 2 orbit modes (96 maximum descriptors); it does not render 96 images or allocate a scene/GPU workload.
- The descriptor contract distinguishes subject yaw from world-camera orbit. `fixed` keeps a constant camera azimuth; `per-direction` offsets the camera orbit with each subject yaw. Perspective FOV is derived from focal length/sensor height (default 50mm/24mm), with bounded framing based on aspect ratio, subject radius and padding. Orthographic width/height are derived independently.
- Added four regression tests to the existing `src/lib/constructiveDrawing.test.ts` for matrix cardinality/unique IDs, orbit semantics, perspective FOV/framing and orthographic extents, and invalid input/budget rejection.
- Found that `constructiveDrawing.test.ts` was not included in the `test:planning-adapter` command. Added the existing test file to `package.json` so its existing construction tests and the new camera tests execute in CI. No package/dependency was added.
- Corrected one ambiguous legacy negative-subject test phrase from “A not dragon knight hero” to “A knight hero, not a dragon”; no prompt-negation behavior was weakened.
- Exact source/test CI head `8a710143324cb369ef43b1af769be78d4682dbf8`: planning adapter 332/332; typed Mungil 48/48; world documents 14/14; supplemental validation 2/2; asset-manifest suites 69/69. Validate QEngine Web, MCP Bridge, Agent API Container, Build and deploy verification, Secret Scanning, and Chromium desktop/mobile E2E all passed. The GitHub Pages deployment step was skipped by workflow policy.
- Three Lighthouse runs: Performance 99/99/99; Accessibility/Best Practices/SEO 100 each; median LCP 1,767.582ms, CLS 0, TBT 0ms; unused JavaScript 50,501 bytes versus 143,445-byte baseline (64.79% reduction); guest-route auth JS 0 bytes. Artifact `17982429208` from run `52127509750`.
- The source adaptation was informed by the user-provided `mungil-genq-merged.zip` camera coverage API. Only the descriptor/math concept was adapted into QEngine's existing TypeScript owner; no Three.js camera/renderer, GLTFExporter, rig, animation runtime or second asset subsystem was copied.
- No new QEngine files, packages, neural weights, server components, hosted inference routes or connector runtime dependencies. PR #116 remains Draft/open/unmerged; `main` remains untouched.
- Remaining: human review of actual rendered camera studies/character identity, full species-specific rigs, actual local neural image/video inference with user-installed compatible weights, and physical low-entry Android RAM/latency/thermal profiling. The procedural source mesh is not a photorealistic diffusion output or artist-certified anatomy result. The 96 descriptors are not 96 rendered game assets.
- Documentation commits following the exact source/test head must be validated on their final SHA before treating the whole tranche as final.



## 2026-12-27 — Camera framing and asset-QA refinement

- Hardened existing `src/lib/cameraDirections.ts`: coverage IDs now encode normalized orbit azimuth, preventing distinct camera offsets from colliding.
- Orthographic framing preserves the subject's full horizontal diameter on portrait aspect ratios by expanding orthographic height when width is limiting; supported aspect ratio is bounded to 1:16 through 16:1.
- Extended existing `src/lib/constructiveDrawing.test.ts` to assert distinct IDs for different camera offsets, complete portrait framing, and rejection of unsupported extreme aspect ratios.
- Adapted the user's MIT-licensed `generate2dsprite` source doctrine into existing `src/lib/aiLearningMemory.ts` notes: safe-area/pivot/feet/cell rules, action-sheet separation, 2×2 tile seam review, viewer-relative asymmetry, same-hand weapon continuity and grip/contact validation. Existing `src/lib/aiLearningMemory.test.ts` asserts prompt-relevant retrieval. No new files, packages, servers, renderers or copied generator code.
- Corrected geometry variation contract: mesh variations are keyed by resolved character geometry profile and Loomis metrics plus explicit seed, not raw prompt fingerprint. Same resolved profile + seed replays; changing seed creates bounded silhouette variation.
- Library review: `mungil-genq-merged.zip` has no inspected root license/provenance and duplicates a Three.js/server/provider stack; no bulk copy. `Wan2.2-main.zip` is Apache-2.0 source but its Python/PyTorch and GPU requirements make it an optional companion, not mobile browser baseline. Grok's sprite skill has a MIT source/license manifest; only QA doctrine was adapted.
- Validation prerequisite: exact head `8a710143324cb369ef43b1af769be78d4682dbf8` passed all eight workflow/check groups, including browser mobile/game/offline E2E, headless Godot and three Lighthouse runs. New commit CI must be read independently.
- Still unverified: actual rendering of every camera descriptor, human review of anatomy/grip/identity/materials, live user-owned neural inference, and physical target-device RAM/latency/thermal/recovery.

## 2026-12-27 — Camera descriptor identity precision and exact-head revalidation

- Hardened `cameraDirections.ts` coverage IDs to preserve each validated elevation's round-trippable numeric representation; two close custom elevation values can no longer collapse to the same ID after decimal rounding.
- Extended the existing camera-matrix regression with two nearby custom elevations (`12.0001°` and `12.0002°`) and verified all 16 resulting descriptors retain unique IDs. The matrix remains bounded at 96 descriptors.
- Exact source/test head `f3887dda23862756629b6d083815cbee0e7aa455` passed all six CI workflow families. Planning adapter 332/332; typed Mungil 48/48; world documents 14/14; supplemental validation 2/2; asset-manifest suites 69/69. Chromium desktop/mobile E2E, mobile/game/offline flows, headless Godot validation, root production/PWA checks, Prompt Studio static checks, Agent API, MCP Bridge and secret scanning passed. Pages deploy was skipped by workflow policy.
- Three Lighthouse runs: Performance 98/98/98; Accessibility/Best Practices/SEO 100 each; median LCP 1,972.337ms, CLS 0, TBT 0ms; unused JS 50,501 bytes against the 143,445-byte baseline (64.79% reduction); guest-route auth JS 0 bytes. Artifact `17983093861` from run `52128172731`.
- Same prompt + same explicit seed remains reproducible; a different seed or explicit `variationIndex` changes the procedural/creative variation while hard subject, camera, palette and exclusion constraints remain authoritative. Omitted offline seed continues to request a fresh variation. Local memory remains bounded user-approved knowledge/preferences, not automatic model-weight training.
- This source/test head is green. Any documentation follow-up commit must receive its own exact-head CI validation before this tranche is considered closed. No new files, package dependencies, renderer/runtime, server, neural weights or hosted provider route were added. `main` remains untouched; PR #116 remains Draft/open/unmerged.
- Remaining acceptance: actual visual review of generated camera frames and eight-view identity, licensed live local-model inference, non-humanoid species-specific geometry, and physical low-entry Android RAM/latency/thermal/recovery profiling. Passing desktop/mobile CI does not certify a physical itel A70 or prove photorealistic quality.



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


## 2026-12-27 — QEngine AI/generator continuity and exact-head verification

- Resumed from the canonical ledger and active PR #116 rather than repeating the broad repository/source audit.
- Verified branch `feat/art-style-intelligence-foundation` at source head `0ccdb69708de4eb5fe398b956a44fc9f6deec690`: all seven applicable PR check runs passed; the Pages deploy/smoke job was skipped by PR-event policy. PR #116 remains Draft/open/unmerged. Main was not modified.
- Confirmed existing ownership for prompt collection, local GGUF companion, user-taught memory, creative variation/style profiles, offline procedural game generation, constructive drawing, eight-direction/camera descriptors, local capability policy and bounded procedural RGBA refinement. Avoid parallel systems.
- Confirmed eight-direction yaw views and separate camera studies are already implemented as descriptors. Actual visual consistency and camera render acceptance remain open.
- The supplied Visual Lexicon v2 narrative is not the three requested source artifacts. Neither the branch nor the prior Library searches contain the complete Markdown, JSON and TypeScript records. The exact 170 records must be obtained and validated before integration; do not synthesize missing entries from category summaries.
- No seeded semantic PBR texture baker or Godot material-template generator is present in the verified tree. Existing tile seam and alpha-edge refinement must not be described as albedo/normal/ORM/curvature/weathering map synthesis.
- Added a fresh exact-head status and handoff to `docs/WEB_EXECUTION_LEDGER.md`. This documentation commit requires its own exact-head CI result; the prior source-head green result must not be transferred to the documentation-updated SHA.
- No new source/test files, packages, runtime dependencies, model weights, servers, paid-provider dependencies or destructive cleanup were introduced. No Git history was rewritten.
- Outstanding acceptance: real 8-view visual review; semantic/perceptual prompt-seed corpus; live user-owned local GGUF/diffusion inference; Godot GLB animation playback/round-trip; texture-bake schema and material fallback implementation; physical low-entry Android memory/thermal profiling; issue-specific acceptance evidence.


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


## 2026-12-27 — Docker runtime packaging defect and supplied archive audit

- Reproduced latest PR #116 CI disposition: 4 workflow families passed; Validate Web and Agent API Container failed in Docker runtime smoke tests, while earlier static/typecheck/lint/planning tests in Validate had passed.
- Traced both runtime failures to the same omitted runtime asset directory: server/creativeVariation.ts → src/lib/visualLexicon.ts → src/data/visual-lexicon-v2.json. Docker runtime stages did not copy src/data, despite copying the shared library. Added the missing data copy to web and headless agent runtime images.
- Hardened the Agent API smoke test so failed containers remain inspectable until logs/state are captured, and startup failure is detected immediately.
- Audited the three newly attached source archives. Wan2.2 is Apache-2.0 source but depends on heavyweight PyTorch/video-model infrastructure; Grok workspace skills are platform-specific and invoke xAI/Grok Imagine; Mungil/GenQ source overlaps existing QEngine owners. No wholesale archive import, dependency, model weights, duplicate generator or new UI panel was added.
- Revalidated supplied lexicon JSON: 170 unique terms, 15 matching category counts, 147 promptable, 23 runtime-only, 10 presets and 5 conflicts.
- Verification remains pending until new commit exact-head workflows finish. Do not transfer prior green results to a new SHA.

## 2026-12-27 — Docker repair exact-head acceptance

- Commit `75c549ca3a58dbb8d90af2341db90e890ca397db` passed all six workflow families: Validate QEngine Web, QEngine Agent API Container, QEngine Web E2E, Build/Deploy, MCP Bridge and Secret Scanning.
- Both production Docker images passed their health smoke tests with `src/data` copied into the runtime image. The Agent API authenticated endpoint and unauthorized 401 behavior passed.
- Desktop/mobile E2E passed IndexedDB asset-store, legacy PWA, root mobile/game/offline tests, headless Godot validation and three Lighthouse/Web Vitals threshold checks.
- The exact code/doc head is green; PR #116 remains Draft/unmerged because real Godot material/animation import, PNG/WebP texture export/package wiring, perceptual eight-view review, live local neural inference and physical low-entry Android profiling remain open.


## 2026-12-27 — Hybrid BM25 knowledge retrieval

- Audited the connected MungilEngine LocalAiCore and identified a portable BM25 retrieval implementation with document frequency, inverse document frequency, term-frequency saturation and length normalization.
- Ported the ranking method into the existing src/lib/aiLearningMemory.ts owner and blended normalized BM25 with the existing cosine token/bigram/prefix score. No new store, service, package or runtime dependency was added.
- Preserved existing bounded retrieval behavior: user-scoped storage, global preference limit, prompt-relevant notes, context character budget and no automatic preference learning from generation exposure.
- Added a regression test for multi-term relevance versus repeated-term stuffing. Exact-head CI is required before acceptance.


## 2026-12-27 — BM25 retrieval, local GGUF input cap and connected-repo scan

- Integrated BM25 into the existing local AI memory retrieval owner (55% cosine + 45% normalized BM25) and added a repeated-term-stuffing regression test. No new store, package, service or file.
- The planning adapter suite passed 344/344 tests. Exact-head Validate and Agent API Container passed.
- Diagnosed the local GGUF E2E regression from Playwright trace: two loopback health requests succeeded, but the completion request was rejected before fetch because the combined original brief + advisory memory context exceeded the 12,000-character per-message cap. Raised the per-message cap to 16,000 while retaining the 24,000 total-input cap; added tests for accepted 13.5k brief plus context and rejection above 16k; added clear Prompt Studio error mapping.
- Added test-only Chrome `local-network-access` permission for the QEngine origin; production behavior still requires the user to grant loopback access.
- Retried the full E2E: local GGUF refinement and offline-generation handoff passed, as did IndexedDB, PWA, mobile/game/offline browser, headless Godot and Lighthouse gates. All six workflow families passed on exact code head `5a47e42744cd9caa19ebe1f99e98cf9c009cbed1`.
- Discovered 17 connected repositories and performed capability-focused searches. BM25 was the only new port in this increment; multi-view, PBR, illustration, sprite and audio candidates were not copied where QEngine already has canonical equivalents or the source license/portability is not established.
- Remaining work includes tileable PBR relief/seam QA, texture encoding and package wiring, Godot import/round-trip, visual 8-view review, local neural inference and physical low-entry Android profiling.

## 2026-12-27 — ChatGPT Library source search

- Targeted Library semantic search for QEngine source, local AI, procedural generators, Loomis/eight-direction/camera code and multimodal asset pipelines surfaced the Visual Lexicon JSON and two identical Markdown copies, but no additional source-code archive in the returned results.
- The two Markdown uploads were byte-identical and treated as one source. Current archive review therefore uses the six current-conversation attachments and the connected GitHub repositories; historical Library inventory is not claimed exhaustive.

## 2026-12-28 — Visual Lexicon v2 exact-head reconciliation

- Re-read the live PR #116 and its exact head instead of treating older log checkpoints as current. At code head `aaf5bc3c4598e11d576db0dab28cc1d2a6493626`, all six required workflow families completed successfully: MCP Bridge, Secret Scanning, Build/Deploy QEngine Web, Agent API Container, Validate QEngine Web and Web E2E. GitHub Pages deploy/smoke remains skipped by workflow policy; it is not counted as a pass.
- PR #116 is still Draft/open/unmerged, mergeable, with 45 changed files (+9,561/-222). No changes were made to `main`; no branch history was rewritten.
- The live PR now contains the 170-term / 15-category Visual Lexicon data and the canonical prompt/runtime optimizer, CPU PBR baker, camera-direction contract, constructive drawing/Loomis helpers, local AI runtime policy, local diffusion/video adapters, local companion/memory retrieval and regression tests. Treat these as branch implementation, not as proof of photorealistic model output or completed production export.
- The earlier log statement that Visual Lexicon artifacts were unavailable is superseded by the later verified import checkpoint: `docs/QENGINE_VISUAL_LEXICON_V2.md`, `src/data/visual-lexicon-v2.json`, and `src/lib/visualLexicon.ts` are present in PR #116.
- Remaining acceptance gates are explicitly retained: PNG/WebP encoding and asset-store/package wiring; real Godot import/material/animation round-trip; perceptual review of eight directions and camera-angle consistency; live user-owned local neural inference; physical low-entry Android RAM/thermal profiling; and exact-head CI after this documentation update.
- Source reuse remains selective. Wan2.2 is Apache-2.0 code but heavyweight and not a low-end/mobile inference solution; Grok workspace includes platform-specific dependencies and lacks a clear root license; Mungil/GenQ overlaps existing canonical QEngine owners. No bulk copy, second generator, duplicate registry, or new dependency was added.

## 2026-12-28 — Visual Lexicon local prompt and seamless PBR refinement

- Replaced the prompt-term ratio-greedy selector with a bounded 0/1 knapsack optimizer. It maximizes summed relevance/impact utility under the exact prompt-character budget, resolves mutually exclusive term groups before optimization, preserves deterministic tie-breaking, and reports the exact emitted character count.
- Local diffusion prompt construction now resolves Visual Lexicon v2 presets/tags and appends up to 900 characters of tier-aware positive conditioning. The full prompt cap is reserved before token insertion; the user brief, role constraints, Loomis construction, camera and explicit exclusions retain precedence. This is conditioning text only; the local model still determines image fidelity.
- Offline game plans now carry the resolved lexicon preset, positive/negative prompt guidance, selected prompt-term IDs and a separate runtime term plan with its GPU budget. The lightweight Canvas renderer does not claim to execute every planned runtime effect.
- The existing CPU PBR baker now uses periodic noise across all material families and wrapped derivative sampling. Albedo, tangent normal, ORM, curvature, weathering and height maps expose an explicit seamless contract; a regression suite checks every map edge, deterministic replay, seed variation, preset baking, cancellation, validation and Compatibility-safe Godot ORM channel declarations.
- Added src/lib/bakeTextures.test.ts to the existing planning-adapter test command; no new runtime dependency or second asset registry/generator.
- Code commits in this increment: f79656d (periodic PBR noise), 39636a9 (baker tests), 67517e4 (test command), b83a079 (knapsack), a99867d / 27a527f / 4d4579c (local diffusion lexicon and prompt-cap guard), 3c601ea / 6c87362 (offline lexicon plan), 81cce84 (local diffusion test), 2f4a000 (offline plan test).
- Latest code head before this documentation update: 4d4579c0bcc8239a84c1e56c59ff236fbd5081d4. Exact-head CI has been triggered/observed but is not yet fully reconciled; do not carry forward older green runs as evidence for this head.
- Still open: browser PNG encoding, asset-store/package wiring, Godot material import/round-trip, physical low-entry Android performance/thermal profiling, and perceptual review of actual image outputs and eight-direction identity. The CPU baker currently produces raw RGBA maps; it is not yet a PNG/WebP export workflow.
- PR #116 remains Draft/open/unmerged; no changes to main. Issues #22 and #36 remain open until their independent acceptance criteria pass.
- Extended the same Visual Lexicon preset/tag conditioning to local video diffusion. Local image, turnaround, video and regeneration paths now merge tag-specific negative constraints after user-authored exclusions; user negative phrases retain priority within the existing bounded prompt limits. Regression tests cover character negative constraints and video payload conditioning.


### 2026-12-28 — PBR seam regression repair and verification handoff

- Scope: continue from PR #116; inspect the exact-head Validate workflow failure before changing implementation.
- Failure evidence: on prior PR head `1c445f7f8253c8ead2f61efd7cbe5ba3ebd1a6d3`, the deterministic planning-adapter job reported 352 passing / 2 failing tests. Both failures were in `src/lib/bakeTextures.test.ts`: albedo horizontal-edge equality for the supported material families and preset bake. The first mismatch was 126 vs 123; the second was 115 vs 130.
- Root-cause scope: the generated maps declared `seamless: true`, but the test proved their encoded edge texels were not guaranteed identical after all map channels and weathering operations. Do not weaken or remove the seam tests.
- Change: updated the existing canonical `src/lib/bakeTextures.ts` `makeMap` path to copy the first texel of every row to the last column, then copy the first row to the last row, before computing each map checksum. This enforces exact duplicated borders for albedo, normal, ORM, curvature, weathering and height outputs without a new file, package, dependency or parallel baker.
- Commit: `1848bf0773f00c10d8fae67bb1690a05642a3131`.
- Verification: exact-head CI for this commit was not yet visible immediately after push. No test pass is claimed for this fix until the current SHA's Validate, Agent API, Web E2E, Build/Deploy, MCP Bridge and Secret Scanning workflows finish.
- Existing PBR limitations remain: PNG/WebP serialization and canonical project-asset-store/package wiring are still acceptance work; generated Godot `.tres` text has not yet been proven by a real Godot import/material round-trip.
- Next: poll exact-head CI; repair only failures on this SHA; then implement bounded browser-safe texture encoding and connect the resulting files to the existing project asset bundle/store without introducing a second manifest or registry. Update issue #36 only when its specific acceptance evidence is complete.

## 2026-12-28 — PBR seam regression repair and multimodal lexicon CI checkpoint

- Exact-head CI initially caught a real seam defect: the material height field was periodic, but the weathering mask still used non-periodic pixel noise. The production calculation was corrected to use periodicValueNoise with width-1/height-1 periods; the strict map-edge assertions were retained.
- The corrected code head `da182eb06ef14a7b4d243e16221ef45c61321fc7` passed the deterministic planning-adapter test step, root application build/typecheck, and the Validate workflow. Build/Deploy, Secret Scanning, MCP Bridge and Agent API Container also passed on that exact head.
- QEngine Web E2E was cancelled before its Chromium job steps started; the job log reports runner cancellation during container initialization, not an application assertion failure. A job-only rerun was also cancelled before test execution. E2E remains an unverified gate and must be retried on the documentation-updated head.
- Local image, turnaround and video generation now share lexicon positive and negative conditioning. User negative clauses are preserved first, then tag-specific exclusions are appended within the existing cap. Video role inference adds character construction constraints for character-like prompts.
- No physical Android test, live local model inference, PNG export, asset-store package wiring or Godot material round-trip is claimed.


### 2026-12-28 — Exact-head CI result after PBR seam repair

- Tested docs-inclusive head: `fea489bd9924f2cc9844317fd18a0810d722913c` (includes implementation commit `1848bf0773f00c10d8fae67bb1690a05642a3131`).
- PASS: Validate QEngine Web (run `52150487905`), QEngine Agent API Container (`52150487885`), Build and deploy QEngine Web (`52150487845`), QEngine MCP Bridge (`52150487856`), Secret scanning (`52150487843`). Validate's root production build/typecheck, lint, deterministic planning adapter (including PBR seam tests), world-document contracts, adapted offline video kernel, asset manifest/project identity tests, platform PORT smoke and production Docker smoke all completed successfully.
- E2E run `52150487861` was CANCELLED during container initialization, before checkout or test execution. A targeted rerun was also cancelled at container initialization. This is not a test pass or a code failure; desktop/mobile E2E, IndexedDB/PWA, headless Godot and Lighthouse are therefore unverified on this SHA.
- This evidence is tied only to `fea489bd9924f2cc9844317fd18a0810d722913c`. This log update creates a newer docs-only head, which requires its own exact-head workflow run. Do not transfer the five passing results to that newer SHA.
- PR #116 remains Draft/open/unmerged; main unchanged. Next: obtain an uncancelled E2E run, then proceed with bounded texture encoding and asset package integration.

 
### 2026-12-28 — Bounded PBR encoding and canonical asset persistence
 
- Continued from the seam-correction head da182eb06ef14a7b4d243e16221ef45c61321fc7; strict seamless-map tests were retained. The periodic weathering-mask correction is now the production sampler.
- Extended the existing src/lib/bakeTextures.ts owner (no new production file) with sequential browser-canvas encoding for all six maps. PNG is the default and mandatory for normal, ORM, curvature, weathering and height data maps; optional lossy WebP is restricted to albedo so compression artifacts cannot corrupt numeric PBR channels.
- Encoding checks map dimensions and RGBA byte length, validates canvas context and returned MIME type, rejects empty/oversized maps, caps aggregate output at 12 MiB, checks cancellation between maps, and releases each canvas before encoding the next map.
- Added persistBakedTextureSet to reuse the existing assetStore IndexedDB owner, projectAssetImport signature/dimension validator, and SHA-256 utility. IDs are content-addressed; existing same-checksum assets are reused; new records are written through the existing atomic saveStoredAssets batch transaction. No parallel manifest, registry, store, or package was added.
- Added encoder tests to the existing src/lib/bakeTextures.test.ts; no new file or dependency.
- Commits: 3d45c73d441dd28705212f3a035f9d27c4f0fe45 (encoder + canonical persistence); b9967c0470b936ee758faa28a386837466431b86 (regression tests).
- Current exact head: b9967c0470b936ee758faa28a386837466431b86. Its six CI workflows were queued at the time of this documentation update; no result is carried forward from earlier heads.
- Scope boundary: this increment makes encoded maps persistable in the canonical project asset library. It does not yet attach them automatically to a GeneratedGame/scene reference, package them into a Godot .tres/ZIP export, or prove a real Godot import/material round-trip. Those are the next integration gates.
- PR #116 remains Draft/open/unmerged. main unchanged. Issues #22 and #36 remain open; #22's semantic-embedding/model-quality gates are unaffected, and #36's full export/round-trip/device gates remain open.

 
### 2026-12-28 — Encoder cancellation-order regression repair
 
- Exact-head Validate run on the first encoder implementation reported 1 failing regression: the pre-aborted cancellation test received BAKED_TEXTURE_CANVAS_UNAVAILABLE because the Node test environment has no browser document and the encoder checked Canvas availability first.
- Root cause was validation order, not a browser encoder runtime failure. Moved the AbortSignal check immediately after baked-set validation and before browser capability checks; invalid budget validation remains deterministic and browser-independent.
- Repair commit: 9d4af87763196eca6a79c1fe1a8122b780167110.
- Fresh exact-head CI is required. No claim of test pass is made until the new SHA's Validate and Chromium desktop/mobile E2E jobs complete.


### 2026-12-28 — Baked PBR texture encoding and asset-store persistence

- Continued on the same PR #116 branch. The existing `src/lib/bakeTextures.ts` now exposes sequential browser Canvas encoding for six baked maps: PNG for normal/ORM/curvature/weathering/height and PNG by default for albedo, with optional lossy WebP limited to albedo. Encoding is bounded by per-map and total byte budgets, checks dimensions/data length/MIME, clears canvas dimensions after each map, and checks cancellation between stages.
- Added persistence through the existing `assetStore` and `assetManifest` contracts. Generated map records use SHA-256-derived stable IDs; existing identical content is reused; data maps reject lossy WebP; bytes pass the existing `inspectProjectAssetFile` validation; new assets are saved through the canonical batch IndexedDB transaction. The existing project asset bundle consumes the canonical store/manifest path; no parallel registry or manifest was added.
- CI caught cancellation preflight order: an already-aborted signal returned `BAKED_TEXTURE_CANVAS_UNAVAILABLE` in Node instead of `AbortError`. Fixed in `src/lib/bakeTextures.ts` by checking cancellation before DOM/Canvas availability. Commit: `c6d83244ca1c295f39ce231568217666a0401d1c`.
- At inspection of that exact head: Build/Deploy PASS (`52150916107`), MCP Bridge PASS (`52150915938`), Secret Scanning PASS (`52150915966`), Agent API Container PASS (`52150915953`); Validate (`52150915944`) still running its production Docker smoke; Web E2E (`52150915947`) was cancelled after container initialization at checkout and did not execute tests. The deterministic planning-adapter suite, including the encoder tests, had completed successfully within Validate before the Docker smoke. Do not count E2E as passed.
- Next: wait for Validate completion, then update this record with the final docs-inclusive head and exact CI; get a non-cancelled Web E2E run; connect persisted map records to the existing GeneratedGame/Godot export representation and verify real Godot import/material round-trip. No new source file, dependency, registry, store or generator was added in this increment.

## 2026-12-28 — QEngine Visual Lexicon / local generation continuation

- Reconciled the ChatGPT Library artifacts: one canonical 65,796-byte visual-lexicon-v2.json and duplicate Markdown copies of the 170-term specification were found. The repository owns the runtime JSON and TypeScript resolver; do not create a second copy or parallel registry.
- Verified PR #116 remains Draft/open/unmerged on feat/art-style-intelligence-foundation → main. At checkpoint head 546bfbaaae2932819245d4ef0ed86f4240a240a5, 46 files are changed and the PR is mergeable. No main changes were made.
- Current implementation inventory: 170 Visual Lexicon terms / 15 categories, 147 promptable and 23 runtime-only, ten presets, separate prompt/runtime budgets and conflict groups; CPU PBR baking of six periodic maps, sequential bounded encoding and canonical asset-store persistence; Loomis/Vilppu/Bridgman/Hogarth/Reilly/Asaro construction guidance; eight yaw views plus perspective/isometric/top-down camera studies; 29-bone GLB structure and 19 procedural baseline clips; local-only capability/runtime admission and bounded BM25 memory retrieval.
- Camera coverage's default 96 entries are metadata descriptors (8 directions × 3 elevations × 2 projections × 2 orbit modes), not 96 automatically rendered frames. Eight-view neural image generation still requires a compatible user-owned local model and perceptual identity review.
- Exact-head CI snapshot: Secret Scanning, MCP Bridge, Build/Deploy and Agent API passed; Validate was in progress; Chromium desktop/mobile E2E was cancelled during container initialization before checkout/tests. A job rerun was attempted but cancelled before tests. E2E remains UNVERIFIED, not passed.
- Open gates: GeneratedGame/scene/Godot material reference binding and real Godot import/material round-trip; perceptual same-prompt/different-seed and eight-view review; live local image/video inference; actual itel A70 RAM/CPU/thermal/cancellation profiling; stable exact-head E2E. Keep PR Draft until evidence passes.
- Issue checkpoints appended without closing issues: #22, #36, #104, #105, #106, #107, #109, #110 and #111 remain OPEN pending their own acceptance evidence.

## 2026-12-28 — Asset Studio PBR persistence and Godot package integration

- The existing CPU PBR baker is now wired to the Asset Studio export panel. It resolves the shared Visual Lexicon preset, selects the low-resource tier where required, encodes six maps sequentially, and persists them through the canonical project-scoped IndexedDB asset store.
- The existing content-addressed asset records are reused; no parallel registry or new storage subsystem was introduced. The encoder enforces byte budgets, lossless PNG for data maps, and sequential canvas cleanup.
- Added a self-contained Godot PBR package builder in the existing exportTargets module. The ZIP includes six maps, a StandardMaterial3D .tres, a machine-readable manifest and import README. Resource paths are checked against the canonical asset IDs; persisted map hashes are revalidated before download. ORM channels are explicit: R=AO, G=roughness, B=metallic.
- Asset Studio now exposes a separate package-download action after successful project persistence. The package builder does not claim automatic scene/material binding; the user imports the material resource into the desired Godot scene.
- Regression coverage now includes package file inventory, safe resource paths, content-addressed IDs, lossless data-map policy, manifest metadata and ORM channel bindings. Planning-adapter tests and root build/typecheck passed on the current code head.
- Current code head before this documentation update: 74fcda5b7b8c760bb6fc6d512c109f620d525a68. Validate, Agent API Container, MCP Bridge, Secret Scanning and Build/Deploy workflows passed. The Deploy/Pages smoke sub-job was skipped by policy. Chromium E2E was cancelled before its test job initialized on this head.
- An earlier E2E attempt on code head 454a60098c7da3823289d5c0144825c75fcc758b passed root mobile/game/offline E2E, headless Godot validation and Lighthouse, but its legacy PWA browser-test step was cancelled; that evidence is not a full green E2E workflow and is not substituted for the latest head.
- Still open: latest-head browser E2E completion, Godot editor import/round-trip of the new standalone PBR ZIP, actual scene/material binding, physical itel A70 CPU/RAM/thermal profiling, and perceptual image/8-direction identity review. No physical Android run or live local neural model quality run is claimed.

 
## 2026-12-28 — PBR persistence and package E2E accepted on exact head
 
- Exact code head: 8089b92287b409909d4a11f5fbb94420789d8428.
- All six required workflow families PASS on this exact head: Validate QEngine Web, QEngine Agent API Container, QEngine MCP Bridge, Secret Scanning, Build and deploy QEngine Web, and QEngine Web E2E. The GitHub Pages deploy/smoke sub-job was skipped by repository policy; it is not counted as a deployment test pass.
- Chromium E2E now exercises the actual Asset Studio PBR action: click Bake, wait for six maps to persist, download the Godot PBR ZIP, validate ZIP signature/size, reload the app, and confirm the PBR set manifest plus albedo map remain in the same Project Asset Library. IndexedDB asset-store tests, legacy PWA tests, root mobile/game/offline E2E, headless Godot project validation, three Lighthouse audits and the three-run Web Vitals threshold all passed.
- PBR persistence now writes a canonical qengine.assets/v1 project manifest with six role references (pbr.albedo, pbr.normal, pbr.orm, pbr.curvature, pbr.weathering, pbr.height) scoped to the active game owner. The manifest is stored as a project JSON asset alongside content-addressed map records.
- Project Asset Library labels project JSON metadata as Data and explains that it is a manifest, not playable media.
- Asset Studio passes AbortSignal into the synchronous CPU bake and sequential encoder, supports cancel/unmount cleanup, and exposes the separate Godot PBR package download. The package contains six maps, a StandardMaterial3D .tres, machine-readable map metadata and import README.
- Regression test in tests/root-app.spec.js covers actual PBR bake, persistence, ZIP download, reload and recovery. No new source/test file or runtime dependency was added in this increment.
- PR #116 remains OPEN, Draft and mergeable; main remains unchanged. Issues #22 and #36 remain OPEN.
- Remaining acceptance is outside current CI: import the standalone PBR ZIP in the Godot editor and verify real texture loading/material appearance; bind the material automatically to GeneratedGame/scene/map/level references and the main Godot ZIP; run physical low-entry Android memory/CPU/thermal tests; run perceptual material and eight-direction identity/camera corpus; and complete live user-owned local neural model smoke. No physical itel A70 run or frontier-quality neural equivalence is claimed.

## 2026-12-28 — PBR project-graph linkage and six-workflow acceptance

- Closed the asset-persistence-to-project-graph reference gap in the existing canonical PBR pipeline. After all six maps and the internal PBR set record are saved through the existing project asset store, persistBakedTextureSet synchronizes six role references into the existing project graph using expected-revision compare-and-swap with up to three conflict retries.
- PBR roles are material/preset/seed scoped: pbr.<material>.<preset>.<seed>.<map>. Re-baking one set replaces only that exact set; other material/seed variants remain attached. Legacy pbr.<map> role records are upgraded when the owning game is baked next.
- Asset-only and project-graph ZIP export/import now accept one strict internal metadata record (kind=project, format=json, assets/project/<id>.json). The embedded asset manifest is parsed as fatal UTF-8, schema-validated, requires six unique map-role suffixes and a single set prefix/owner, and every embedded image id must exist in the enclosing bundle. Arbitrary JSON assets remain rejected.
- Regression coverage was added to the existing asset-bundle and project-graph-bundle test suites for PBR metadata round-trip, scoped map roles and orphan reference rejection. Existing Asset Studio browser E2E also exercises bake → persist → Godot PBR ZIP download → reload → recover the PBR manifest and map.
- Security cleanup: replaced the test-only sequential 36-character GitHub-PAT-shaped placeholder in tests/root-app.spec.js with a short synthetic ghp_ guard value. A single exact historical fingerprint was added to .gitleaksignore for the old commit/path/rule/line; Gitleaks remains active for all other findings.

### Exact-head verification

- PR #116 code/test head: 60614bc4e8a73826f74697867e213e55f78a9cd0.
- All six workflow families passed: Validate QEngine Web; Chromium desktop/mobile E2E; QEngine Agent API Container; QEngine MCP Bridge; Secret Scanning; Build and verify production site.
- Chromium E2E: root React app mobile/game/offline suite passed; IndexedDB asset-store suite passed; legacy PWA suite passed; Godot 4 headless export validation passed; three-run Lighthouse and Web Vitals thresholds passed.
- Lighthouse (three root React app runs): Performance 99/99/98; Accessibility 100/100/100; Best Practices 100/100/100; SEO 100/100/100. LCP 1,883.0/1,877.7/2,051.6 ms; CLS 0/0/0; TBT 0/0/0 ms. Median unused root-route JavaScript was 50,719 bytes versus 143,445-byte baseline; Firebase Auth bytes/chunks on the guest route were zero.
- The production build/verify job passed; the GitHub Pages deploy/smoke job was skipped by workflow policy, so no new public deployment is claimed.
- PR #116 remains Draft/open/mergeable and main is unchanged. Remaining acceptance: bind the PBR material record automatically to scene/map/level and the main Godot ZIP, real Godot editor material import/round-trip, perceptual multi-view/material/seed review, live user-owned neural model smoke, and physical low-entry Android RAM/CPU/thermal/cancellation profiling.

 
## 2026-12-28 — Prompt / Generator / Local AI continuation checkpoint

### Verified repository state
- Active integration PR: #116, Draft/open/mergeable, branch feat/art-style-intelligence-foundation → main.
- Branch head at checkpoint: fe49ee3eab1d942bb810f519619e817e152e2653; 351 commits ahead, 0 behind; 54 changed files. No changes promoted to main; Git history preserved.
- All six workflow families completed successfully at exact head fe49ee3eab1d942bb810f519619e817e152e2653: Validate QEngine Web, QEngine MCP Bridge, Secret Scanning, QEngine Agent API Container, Build and deploy QEngine Web, and QEngine Web E2E. This is CI/browser evidence, not physical-device or perceptual-quality evidence.
- Visual Lexicon v2: 170 terms / 15 categories, 147 promptable / 23 runtime-only, 10 presets, conflict groups, separate prompt/runtime budgets and renderer fallbacks.
- CPU PBR bake, six maps, content-addressed persistence, project-graph CAS references, validated ZIP metadata and Godot StandardMaterial3D package exist in the existing asset pipeline.
- Canonical owners remain PromptStudioView.tsx, creativeVariation.ts, aiLearningMemory.ts, localAiCapabilities.ts, localAiRuntimePolicy.ts, localLlmCompanion.ts, offlineGameGenerator.ts, cameraDirections.ts and constructiveDrawing.ts. Do not create parallel owners.

### Scope boundaries and acceptance truth
- Eight-direction view descriptors and additional camera studies are implemented; actual visual identity, anatomy, silhouette, occlusion and camera consistency still require perceptual artifact review.
- Loomis / Bridgman / Vilppu / Reilly / Asaro construction guidance is represented in planning logic; it does not prove photorealistic pixel rendering. Neural-grade output requires compatible local model weights or an explicitly configured provider.
- Strict local-only mode must never silently fall back to remote providers. CPU procedural generation runs without model weights or service fees, but is not equivalent to frontier neural generation.
- No autonomous weight training, unsupervised source mutation, physical itel A70 profiling, real Godot editor material round-trip, or artist-level photorealism is claimed.

### Next execution sequence
1. Bind the existing PBR material-set manifest to scene/map/level nodes and include referenced maps plus .tres in the main Godot project ZIP, reusing current asset and graph schemas.
2. Add deterministic perceptual QA manifests for 8 directions × camera elevations/projections, checking identity anchors, silhouette bounds, anatomy landmarks, scale, framing and missing/occluded parts.
3. Add prompt-to-output diversity regression fixtures: same prompt + same seed replays; same prompt + different seed changes bounded creative dimensions; materially different prompt intent changes semantic features and generation parameters; hard constraints remain invariant.
4. Run live local GGUF/image/audio smoke tests only when user-owned model/runtime assets are present; report RAM, latency, model/license and device compatibility.
5. Run physical low-entry Android memory/CPU/thermal/cancel/recovery profiling and Godot editor import/round-trip.
6. Update linked issues only when each acceptance gate has evidence; keep PR #116 Draft until gates and review are complete.

### Open work tracking
- #104: eight-direction, camera projection and animation QA.
- #105: local procedural asset/audio quality and variation.
- #107: local diffusion adapter and live local model smoke.
- #109: local AI memory/skills/safe self-repair.
- #22: semantic prompt understanding and embedding/retrieval quality.
- #36: upload/import/preview/asset workspace/export and Godot integration.
- #103/#108/#112: source assimilation, rights review, integration QA and mobile/security cleanup.

 
## 2026-12-28 — PBR main Godot export binding and generator diversity QA

### Implementation completed on the existing canonical modules
- `src/lib/exportTargets.ts`: added `bindGodotPbrMaterialToScene` for bounded Godot 4 TSCN parsing. It adds the StandardMaterial3D external resource, updates `load_steps`, chooses a collision-free resource ID, binds unassigned MeshInstance3D/MultiMeshInstance3D nodes, preserves existing explicit per-node overrides, and is idempotent. Unsafe material paths, malformed scene headers and invalid load_steps are rejected.
- `src/lib/godotZip.ts`: main Godot project ZIP now optionally accepts the existing in-memory PBR package; validates six map blobs against persisted SHA-256 records; includes maps, StandardMaterial3D `.tres`, PBR manifest and import README; binds the material into the main scene; protects fixed/asset/PBR archive path collisions; records the binding result in the export manifest and README.
- `src/components/AssetStudioView.tsx`: passes the current PBR package into the main Godot ZIP action. Downloading the separate PBR material package no longer clears the package, allowing the same baked result to be reused for the main game ZIP. Existing project-change and component-unmount cleanup remains.
- `src/lib/exportTargets.test.ts`: tests binding, preservation, idempotence/resource ID collisions and invalid input.
- `server/creativeVariation.test.ts`: tests real seed-based creative dimension variation while retaining hard prompt constraints, plus changed semantic conditioning for materially different prompts under the same seed.

### Exact-head verification — 2026-12-28
- PR #116 branch head: `02866127e76a61682038bffc8a6fe51f6fc997fd`.
- Compare against main: 361 commits ahead, 0 behind; 55 changed files; PR open, Draft and mergeable at the checkpoint.
- All six workflow families passed on this exact code/test head: Validate QEngine Web; QEngine Agent API Container; QEngine MCP Bridge; Secret Scanning; Build and deploy QEngine Web; QEngine Web E2E.
- Validate included Prompt Studio static checks plus root React production build/PWA checks.
- E2E: project-scoped IndexedDB asset-store, legacy PWA, root React mobile/game/offline tests, Godot 4 headless project validation, three Lighthouse audits and enforced Web Vitals thresholds all passed.
- Build and deploy workflow's production build passed; GitHub Pages deploy/smoke sub-job was skipped by repository workflow policy and is not claimed as a deployment smoke pass.
- This CI proves tested code paths and headless validation only. It does not prove actual desktop Godot editor material import/visual round-trip, visual-art quality, physical itel A70 RAM/thermal profiling, live user-owned neural model quality or frontier-provider equivalence.

### Remaining post-merge acceptance
1. Import a PBR-enabled main Godot ZIP into the Godot editor; inspect real map loading, StandardMaterial3D appearance and save/reopen round-trip.
2. Inspect generated eight-direction character artifacts for consistent identity, anatomy, silhouette, scale, occlusion and camera perspective.
3. Run physical low-end Android CPU/RAM/thermal/cancel/recovery profiling.
4. Smoke-test user-owned local GGUF/image/audio/video weights and record license, runtime, peak RAM, latency and output quality.
5. Complete multilingual semantic retrieval/embedding evaluation in #22.
6. Keep #36, #104, #105, #107 and #109 open until their specific manual/perceptual/local-model acceptance evidence is attached.

No new registry, asset store, generator engine, runtime dependency or parallel source module was added. This checkpoint was written on the feature branch before merge; PR #116 was subsequently merged to main. See the 2026-12-28 mainline merge receipt immediately below.

 
## 2026-12-28 — PR #116 mainline merge receipt

- PR #116 (Visual Lexicon v2, prompt/local AI generator improvements, deterministic variation regression coverage, CPU PBR baking and PBR binding in the main Godot ZIP) was merged into main with merge commit `ce2f90000311b090d0bc280105c6b2d86b3af580`.
- Merge used a two-parent merge commit, preserving the feature branch commit history (not squash).
- Exact pre-merge head `6947d562723e1671eb31a2f076a834687f3b2eb2` passed all six workflow families.
- Exact post-merge main commit `ce2f90000311b090d0bc280105c6b2d86b3af580` also passed all four push workflow families: Validate QEngine Web, QEngine Web E2E, Secret Scanning, and Build and deploy QEngine Web. GitHub Pages production build and deploy/smoke-test both passed on main.
- The merged feature branch no longer needs separate promotion. Main is the canonical continuation point.
- Remaining acceptance is deliberately open: Godot editor PBR import/visual save-reopen round-trip; perceptual eight-view identity/anatomy/silhouette/camera review; physical low-entry Android RAM/CPU/thermal/cancellation/recovery; live user-owned local model smoke; multilingual semantic retrieval/embedding quality. Track in #22, #36, #104, #105, #107, #109 and #112; do not close these issues without evidence.
- No claim is made that CPU procedural output equals frontier paid neural generation. Strict local-only mode continues to forbid silent remote provider fallback.

 
## 2026-12-28 — P0 prompt-to-game mismatch investigation (#118)

Owner-provided Android evidence shows a Space Boss Shooter brief producing a color-matching puzzle board. This is a semantic correctness failure, not a visual-polish issue.

Confirmed fallback path:
- GitHub Pages/static mode routes to `src/lib/offlineGameGenerator.ts`.
- The offline generator currently has four playable archetypes (arena, runner, puzzle, tower-defense).
- The prior classifier checked for any puzzle/tile mention before shooter mentions, allowing a secondary phrase to replace the primary genre.

Patch in `fix/prompt-to-game-semantic-fidelity`:
- Resolve supported archetypes by the earliest positive explicit genre phrase; use specificity only as a tie-breaker.
- Remove generic `tile` as a standalone puzzle classifier and recognize explicit tile-puzzle phrases.
- Respect prompt negation when resolving genre.
- Add regression fixtures for the supplied Space Boss Shooter brief with incidental puzzle/tile asset mentions, and for a negated puzzle/platformer clause.

Scope limitation: this is a classifier correction, not completion of a production boss-shooter gameplay loop. The existing offline arena implementation still uses generic auto-target pulse combat and does not yet satisfy multi-phase boss acceptance. Issue #118 remains open until genre-specific gameplay contracts, actual boss phases/projectiles/waves, output coverage validation and mobile runtime QA are implemented and tested. Do not mark this workstream complete from a classifier fix alone.


## 2026-12-28 — P0 gameplay compiler slice: manual shooter / boss-shooter

- The offline generator now resolves explicit shooter intent separately from generic arena action and carries a `shooter` / `bossShooter` gameplay contract into the generated HTML runtime.
- Shooter controls are active player input: touch pointer hold / Space fires bounded player projectiles; drag / WASD steers. The old auto-target pulse loop remains only for generic arena action, not for an explicit shooter brief.
- Shooter runtime adds enemy wave spawning, projectile collision and damage, kill/score progression, boss encounter admission, boss health, three health-driven attack phases and bounded hostile projectile patterns. Mobile input remains pointer-based and the renderer stays Canvas 2D / CPU-friendly.
- Output summary, controls, engineering prompt and asset manifest now describe the implemented shooter loop rather than claiming a generic arena pulse prototype.
- Added output-level regression coverage for the supplied Space Boss Shooter brief, including gameplay contract, manual-fire controls, boss state/phase/health, enemy projectiles and generated script syntax parsing via `node:vm`.
- This is one genre-specific implementation slice, not a universal gameplay compiler. Racing, platformer, puzzle, tower defense, horror/adventure and other genres still need independent mechanic contracts and acceptance fixtures. Issue #118 remains OPEN; physical mobile QA and full browser E2E are required before merge.


## 2026-12-28 — Offline game-spec clarification gate

- Added `analyzeOfflineGamePrompt` to the existing offline generator module as the canonical preflight for the static/offline path; no second parser or new dependency was introduced.
- The preflight distinguishes supported offline genres from missing primary genre and known unsupported genres. Missing or unsupported primary intent now produces a direct clarification instead of silently falling back to generic arena gameplay.
- The mobile generator screen presents one compact question and a single-choice genre selector. The user's choice is appended as an explicit primary-genre instruction before generation; editing the prompt dismisses the stale clarification.
- The offline menu advertises only current playable paths: top-down shooter, endless runner, puzzle, tower defense and survival arena. Platformer is no longer described as an endless runner; it is flagged for clarification until its own movement/camera/level runtime exists.
- Added regression cases for vague prompts, unsupported racing, incidental puzzle/tile wording in a shooter brief, and horror as a theme rather than a genre.
- Remaining: build separate verified runtimes for additional genres, add structured spec/coverage reporting to generated outputs, test actual runtime state transitions and player outcomes, and complete physical low-end Android usability/performance acceptance. Do not equate this clarification gate with full prompt-to-game completion.


## 2026-12-28 — Online semantic prompt contract and fallback parity

- The online generation prompt now consumes the existing canonical `analyzeConceptPrompt` result: explicit genre, gameplay mechanic, visual style, conflict, missing-specification and completeness signals are supplied as a compact structured brief.
- The online system instruction now treats primary genre/core loop as hard constraints and requires real player verbs, objectives, progression, opponent/simulation behavior, feedback and win/loss states. It forbids claiming mechanics that are absent from the delivered runtime.
- The existing generated-game validator now receives the original user prompt. For explicit shooter requests it rejects clearly incompatible primary genre labels, missing manual-fire controls, missing projectile implementation markers, and (for boss requests) missing boss/phase/wave runtime markers. The same guard applies to initial output and optional refinement candidates.
- Offline clarification is centralized inside the generation request path and also runs on HTTP and network fallbacks. Unsupported/missing/conflicting genres cannot bypass the clarification gate by reaching a different fallback branch.
- Added a narrow-mobile Playwright regression for an unavailable backend returning a racing prompt to the user for clarification instead of silently opening an arena game.
- This is a targeted semantic safety net, not a full proof of every genre. Extend contract tests by genre and validate actual runtime behavior; do not replace gameplay QA with keyword checks.

## 2026-12-28 — PR #119 offline GGUF E2E continuation

- Investigated the failing Local GGUF refinement E2E using exact workflow logs. The test's refined fixture requested a platformer, but the current offline preflight intentionally refuses unsupported platformer generation and asks the user to choose one of the five implemented offline genres. The old test skipped that clarification interaction and waited for a canvas, so it timed out.
- Corrected the existing test to verify the clarification gate and explicitly select Top-down shooter before asserting a playable canvas and shooter mode. This preserves the product's no-silent-substitution contract; no assertion was weakened.
- Simplified offline-generation progress copy and stopped rendering raw generator exception messages to end users.
- Changes are committed to the existing `fix/prompt-to-game-semantic-fidelity` PR #119 branch. New exact-head CI is required; do not mark this test fixed until it passes.


## 2026-12-28 — PR #119 exact-head semantic-fidelity verification

- Verified branch head before this documentation-only checkpoint: `a13c13c2d96b5785dea10083a723d6b4f7596535`; base `main` at `d86052716b06577143fcc22fda04293c2aae2529`; comparison: 53 commits ahead, 0 behind. No mainline changes.
- All six PR workflow families completed successfully on that exact code/test head: Validate QEngine Web (run 2136), QEngine Web E2E (run 1890), QEngine Agent API Container (run 1238), QEngine MCP Bridge (run 903), Secret scanning (run 1969), and Build and deploy QEngine Web (run 1000).
- E2E job evidence: dependency install, root production build/bundle analysis, shared Redis rate-limit test, project-scoped IndexedDB asset-store tests, legacy PWA tests, root React mobile/game/offline E2E, Godot 4 headless export validation, three Lighthouse audits and Web Vitals enforcement all passed.
- This verifies the exact pre-documentation code/test head only. The documentation commits that follow change the PR head and require a fresh exact-head CI run; do not carry these results forward to the new SHA.
- The existing PR #119 branch now contains a targeted offline shooter/boss-shooter gameplay contract, manual touch/Space firing, bounded projectiles, enemy waves, collision/score progression and three boss attack phases; unsupported/missing offline genre intent is clarified rather than silently substituted. These implementation claims are backed by regression coverage and browser E2E, but are not a claim of complete multi-genre gameplay compiler acceptance.
- Remaining P0 acceptance in #118: independently test generated gameplay state transitions/player outcomes and semantic coverage; add/verify distinct supported genre contracts or explicit unsupported reporting; review user-facing UI/error copy; run physical low-entry Android RAM/CPU/thermal/touch/cancel/recovery profiling. Keep #118 open and PR #119 Draft until all required evidence is accepted.
- No new generator, registry, asset store, dependency or parallel prompt parser was introduced. Main and Git history remain unchanged.


## 2026-12-28 — PR #119 refinement-contract, UX redaction and gameplay progression acceptance

### Implementation on the existing canonical modules
- \`src/App.tsx\` now sends the active game's original prompt, genre, summary and controls with the refinement request, in addition to the existing HTML/Godot payload. No second prompt store or generator was added.
- \`server/aiSchemaValidator.ts\` exposes the shared \`resolveRefinementValidationPrompt\` policy: keep the original gameplay intent unless the user explicitly asks to change genre. English and Indonesian change requests are covered; mere secondary-theme/mechanic mentions (for example a puzzle-like HUD in a shooter) do not replace the genre. Existing \`validateRequestedGameplayIntent\` is reused for refined HTML output.
- Regression tests cover preservation of the original shooter loop, explicit English/Indonesian genre changes, rejected downgraded puzzle output and an accepted refined shooter contract.
- \`server.ts\` now gives user-safe Indonesian messages for provider/configuration, gameplay-contract, rate-limit and unknown generation failures. Raw provider exceptions, provider queue labels and raw refinement exception details are no longer sent through progress/toast paths. Retry behavior itself is unchanged.
- The offline boss-shooter progression no longer awards artificial kill-count increments on boss defeat; the next boss requires the next wave's actual enemy-kill threshold. A regression assertion protects the progression gate.

### Exact-head verification — code/test head \`3a7f065182d57eb1c25ce3e428a2383e51544002\`
- Compared with main \`d86052716b06577143fcc22fda04293c2aae2529\`: 71 commits ahead / 0 behind; 11 changed files; no new dependencies or source modules. Main remained unchanged.
- All six PR workflows passed on this exact head: Validate QEngine Web #2147 (run 52176913030), Chromium desktop/mobile E2E #1901 (run 52176912994), Agent API Container #1249 (run 52176912974), MCP Bridge #914 (run 52176912972), Secret Scanning #1980 (run 52176912985), and Build/Deploy #1011 (run 52176912969).
- Validation: planning-adapter 382/382; world-document contracts 48/48; Mungil offline-video kernel 14/14; additional 2/2 contract tests; asset manifest/project identity 71/71. Root React build/typecheck, repository lint/security checks, PORT smoke and production Docker build/smoke passed.
- Browser E2E: Redis cross-instance rate-limit check, IndexedDB asset-store, legacy PWA, root React desktop/mobile/game/offline, Godot 4 headless export, three Lighthouse audits and Web Vitals gates passed.
- Lighthouse (3 runs): Performance median 99; LCP 1,882.1 / 2,011.9 / 1,895.1 ms (median 1,895.1 ms); CLS 0 in all runs; TBT 0 ms in all runs; unused root-route JS 51,697 bytes versus 143,445-byte baseline (63.96% reduction); Firebase Auth bytes/chunks on guest route 0 in all runs.
- E2E Lighthouse artifact: \`qengine-lighthouse-report\`, artifact ID \`18002093828\`.

### Release boundaries — remain open
- These results establish the exact code/test head, not physical device acceptance. No physical itel A70 CPU/RAM/thermal/touch/cancellation/recovery profile was run.
- Shooter runtime still needs independent behavioral playtesting across state transitions and player outcomes; source-level contract tests and browser smoke do not replace human playtesting.
- The universal multi-genre compiler, structured capability/coverage report, separate verified runtimes or explicit unsupported outcomes for additional genres, and perceptual visual review remain open under #118.
- No actual local neural model quality/parity, live user-owned GGUF/image/audio inference or Godot desktop-editor PBR save/reopen acceptance is claimed here.
- Keep PR #119 Draft/open and Issue #118 open until these remaining gates are evidenced. Do not merge or close tracking items from CI evidence alone.


## 2026-12-28 — Read-only connected infrastructure inventory (QEngine)

- GitHub repository remains the source of truth. The currently verified production frontend is GitHub Pages; no production Express API origin is established by the checks in this checkpoint.
- Render: one accessible workspace was selected by unique workspace listing for read-only inspection. It contains no projects, web/static/private/background/cron services, Postgres instances or Key Value instances.
- Vercel: repository-filtered project discovery for `bowoheru37-crypto/QEngine` returned zero projects. Do not use or modify the existing unrelated MungilEngine project.
- Cloudflare: the connected account lists zero Pages projects and zero Worker scripts. No Worker/API origin is provisioned there at this checkpoint.
- No infrastructure resource, credential, secret, DNS record, provider setting or deployment was created or changed during this inventory. Connector access proves only the selected accounts visible to this session; it does not establish that other unconnected accounts are empty.
- Consequence: Issue #98 remains an active P0/P1 production operations blocker. An owner-approved host/API origin and its server-only secret configuration are still prerequisites. Do not create a new backend, duplicate the Express server, or deploy publicly until the host choice and required credentials are explicitly approved.
- QEngine app code/test delivery at `3a7f065182d57eb1c25ce3e428a2383e51544002` passed all six PR workflow families; docs head `f4466af12c16b0387656034583cef2656a978d21` also passed all six runs (#2148, #1902, #1250, #915, #1981, #1012). This infrastructure discovery does not alter those code/test results or prove a live API integration.


## 2026-12-28 — Frontend safe-error boundary and refinement continuity (exact code/test head)

### Frontend error handling hardening
- Added one pure shared mapper at \`src/lib/userFacingErrors.ts\`; this is the canonical UI boundary for converting internal/API exceptions to concise Indonesian messages. No dependency was added.
- The mapper classifies common Firestore permission, auth/session, network, missing-data, quota and document-size errors. It preserves short localized validation messages only when they do not contain structured payloads, SDK/stack markers, URLs, document paths, account metadata or internal environment/provider tokens. Unknown/technical values use contextual fallback copy.
- Added \`src/lib/userFacingErrors.test.ts\` to the existing planning-adapter suite and included it in the canonical package test script. Four regression tests cover Firestore JSON + UID/email/path redaction, known Firestore code mapping, safe local validation copy, oversized Cloud documents, and unknown stack/JSON fallback.
- \`src/App.tsx\` routes asset import/parser, runtime, API-key, generation/SSE, refinement, intro audio, Cloud save/delete/visibility, profile synchronization and Godot/PWA/Web AV/Desktop/Android export notifications through the shared mapper. Raw JSON/API error payloads no longer render directly in ordinary toast/modal messages.
- TDD evidence: test-only head \`3d0634ba6e85257afa48ca1b10607d3c073f2860\` produced the expected RED (382 existing tests passed; 4 new mapper regression tests failed because the mapper had not yet been implemented). After implementation, all 386 planning-adapter tests passed on the code/test head below.
- Scope boundary: \`src/lib/firestoreErrors.ts\` still builds developer diagnostics with resource path/auth context; ordinary UI display is sanitized by the new mapper, but explicit PII redaction inside internal diagnostic logging remains a follow-up under #106 and is not claimed complete.

### Exact code/test verification — \`ad5895c99f0da19c61c187eb1abeb02bc8f35697\`
- Compared with main \`d86052716b06577143fcc22fda04293c2aae2529\`: 81 commits ahead / 0 behind; 14 changed files. Main is unchanged.
- All six PR workflow families passed on this exact code/test head:
  - Validate QEngine Web #2154 — PASS (\`52178631805\`)
  - Chromium desktop/mobile E2E #1908 — PASS (\`52178631813\`)
  - QEngine Agent API Container #1256 — PASS (\`52178631835\`)
  - QEngine MCP Bridge #921 — PASS (\`52178631852\`)
  - Secret scanning #1987 — PASS (\`52178631800\`)
  - Build and deploy QEngine Web #1018 — PASS (\`52178631808\`)
- Planning adapter 386/386; world documents 48/48; Mungil offline-video kernel 14/14; additional contracts 2/2; asset manifest/project identity 71/71. Root production build/typecheck, lint/security, PORT smoke, production Docker smoke and Agent API container smoke passed.
- Browser E2E passed shared Redis rate limiting, IndexedDB asset-store, legacy PWA, root React mobile/game/offline, Godot 4 headless export, three Lighthouse audits and Web Vitals enforcement.
- Lighthouse: Performance 99 / 99 / 98 (median 99); Accessibility, Best Practices and SEO 100 on all runs; LCP 1,905.39 / 1,917.6023 / 2,124.1354 ms (median 1,917.6023 ms); CLS 0 all runs; TBT 0 ms all runs; unused JS 54,288 bytes vs 143,445-byte baseline (62.15% reduction); guest-route Firebase Auth transfer 0 bytes/chunks all runs.
- Lighthouse artifact \`qengine-lighthouse-report\` ID \`18002859858\` (14-day retention, expires 2027-01-10).

### Remaining acceptance boundaries
- Physical itel A70 RAM/CPU/thermal/touch/cancellation/recovery profiling remains unrun.
- Human gameplay behavior/playtesting, perceptual output review and genre semantic coverage beyond the shooter slice remain open in #118.
- Internal Firestore diagnostic PII redaction remains open in #106; safe toast/modal mapping does not prove diagnostic payloads/logs are PII-free.
- Production Express API hosting remains unprovisioned in linked Render/Vercel/Cloudflare accounts; #98 remains open pending explicit host approval and server-only secrets.
- Live user-owned local neural-model inference and real Godot editor PBR import/save/reopen remain open. Keep PR #119 Draft; do not merge based only on automated/browser evidence.


## 2026-12-28 — Firestore diagnostic PII minimization and exact-head acceptance

### Security correction
- Added pure helper \`src/lib/firestoreDiagnostics.ts\`. It emits only an allowlisted Firestore \`errorCode\`, allowlisted \`operationType\`, bounded first collection segment as \`resourceType\`, and boolean \`signedIn\`.
- \`src/lib/firestoreErrors.ts\` now logs and throws only this bounded diagnostic record. Raw SDK error messages, full document paths/IDs, UIDs, email, tenant IDs and provider metadata are excluded at the source.
- Added three regressions in \`src/lib/firestoreDiagnostics.test.ts\` for PII/path exclusion, unsafe error-code rejection, and safe missing-path handling; included them in the canonical planning-adapter test command.
- The existing \`userFacingErrors.ts\` continues to protect ordinary UI toasts/modals. UI sanitization and source-level diagnostic redaction are now both implemented and tested.
- No new runtime dependency or parallel Firestore repository/error pipeline was added.

### TDD evidence
- Test-only commit \`a9621c05afe8046996ca0f2af7de47fcda850980\`: 386 existing tests passed; 3 new diagnostic tests failed because the pure builder did not exist.
- Implemented builder and source integration on code/test head \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`: planning adapter 389/389.

### Exact-head CI — \`069ecb82806272e7cbe436a7ee2cb986e4515e63\`
- Compared with main \`d86052716b06577143fcc22fda04293c2aae2529\`: 89 commits ahead / 0 behind; 17 changed files. Main unchanged.
- All six PR workflow families PASS:
  - Validate QEngine Web #2158 (run 52179742415)
  - Chromium desktop/mobile E2E #1912 (run 52179742424)
  - Agent API Container #1260 (run 52179742367)
  - MCP Bridge #925 (run 52179742360)
  - Secret scanning #1991 (run 52179742361)
  - Build and deploy #1022 (run 52179742376)
- Test groups: planning adapter 389/389; world documents 48/48; Mungil offline-video 14/14; additional contracts 2/2; asset/project identity 71/71. Root build/typecheck, lint/security, PORT/Docker smoke and Agent API container smoke passed.
- Browser E2E: Redis shared rate limit, IndexedDB store, legacy PWA, React desktop/mobile/game/offline, Godot 4 headless export, three Lighthouse audits and Web Vitals thresholds all PASS.
- Lighthouse: Performance 98/99/98 (median 98); Accessibility/Best Practices/SEO 100 across all runs; LCP 1,973.2266 / 1,928.6849 / 2,035.5344 ms; CLS 0 all runs; TBT 1 / 1.5 / 5 ms; unused JavaScript 54,288 bytes vs 143,445 baseline (62.15% reduction); guest-route Firebase Auth bytes/chunks 0.
- Artifact \`qengine-lighthouse-report\` ID \`18003198060\`, expires 2027-01-10.

### Remaining release gates
- PII-minimized Firestore diagnostics are now implemented at source and covered by tests; continue a broader audit for any other internal diagnostic/logging path that might retain secrets or personal data.
- Physical itel A70 RAM/CPU/thermal/touch/cancel/recovery profiling remains unrun.
- Human gameplay behavior and perceptual visual review plus semantic coverage beyond the shooter/boss-shooter slice remain open under #118.
- Production Express API host/origin remains unprovisioned in linked Render/Vercel/Cloudflare accounts; owner-approved host and server-only secrets remain prerequisites under #98.
- Live user-owned local neural model inference and real Godot editor PBR import/save/reopen remain open. PR #119 remains Draft; do not merge based only on automated checks.

## 2026-12-28 — Confirmed primary-genre preflight consistency repair

- Root cause: `inferArchetype` honored the explicit `Primary game genre:` override, but `analyzeOfflineGamePrompt` still scanned the superseded original brief. A request initially written as an unsupported genre (for example racing) could therefore be re-flagged after the user selected a supported offline alternative.
- Reused one `extractPrimaryGenreOverride` helper across the canonical classifier and preflight. Supported, unsupported and conflicting-genre checks now evaluate the same explicit intent; conflict-span offsets are taken from that same text.
- Explicit unsupported overrides remain blocked; unknown explicit overrides now receive an unsupported-genre clarification instead of silently falling back to generic arena.
- Added two regressions in `src/lib/offlineGameGenerator.test.ts`: a confirmed Top-down shooter overrides earlier racing/puzzle wording; a confirmed unsupported Platformer is still rejected.
- No second generator/parser/validator, no new dependency, and no mainline mutation.
- Exact code/test head: `1c533d072e5ca5f0caf78491b5c038dd642ee084`, 97 commits ahead / 0 behind main `d86052716b06577143fcc22fda04293c2aae2529`.

### Exact-head verification status — code/test head `1c533d072e5ca5f0caf78491b5c038dd642ee084`

- PASS: QEngine Web E2E #1917 (run `52182042129`), including IndexedDB, legacy PWA, React desktop/mobile/game/offline, Godot 4 headless and three Lighthouse/Web Vitals audits. Lighthouse artifact: `18004906981`.
- PASS: Build/Deploy #1027 (run `52182042104`), Agent API Container #1265 (run `52182042133`), MCP Bridge #930 (run `52182042108`), Secret Scanning #1996 (run `52182042173`).
- Validate QEngine Web #2163 (run `52182042184`): root PWA/build/typecheck, lint/security checks, planning-adapter (including the two new preflight regressions), world documents, Mungil offline-video, asset/project identity and production PORT smoke all passed. Docker build/smoke was still in progress at this checkpoint; do not mark the six-workflow acceptance complete until that final step succeeds.
- PR #119 remains Draft. Issue #118 remains OPEN for additional genre coverage/behavioral acceptance, capability reporting, perceptual review and physical low-entry Android QA. Production API host (#98), live local model/memory (#107/#109), wider diagnostic/mobile acceptance (#106), and real Godot editor PBR round-trip (#36) remain independent gates.



## 2026-12-28 — Mungil Workbench status copy refinement

- Cleaned the ordinary Mungil Workbench status surface: successful compile/run, mode changes, preset selection, import/export and failures now use short Indonesian user-facing messages rather than exposing implementation strings or raw exceptions.
- Kept technical inspection in the existing developer workbench/preview areas; did not remove the compiler's diagnostics data or add another diagnostic subsystem.
- Commit `2a2ae2f7df232697cc0b423267456a5764e2957e` on PR #119. Full six-workflow exact-head CI is required after this UI-only source change; main remains unchanged.


## 2026-12-28 — Mungil Workbench UI cleanup regression and repair

- The initial concise status-copy change triggered Validate failure TS6133 because three catch bindings and the export rejection callback were no longer used after raw exception rendering was removed.
- Fixed the unused bindings in `10240dc42af09656e6d0aada97637c930a87dfa7`. No compiler or runtime contract changed. Record the exact-head rerun separately; prior green CI is not transferable.

## 2026-12-28 — Visual Lexicon ecosystem continuation started

A dedicated continuation branch `feat/visual-lexicon-ecosystem-v1` was created from main `d86052716b06577143fcc22fda04293c2aae2529`. The implementation plan is `docs/superpowers/plans/2026-12-28-visual-lexicon-ecosystem-v1.md`, indexed from `docs/INDEX.md`.

The baseline audit confirmed the merged v2 lexicon and its existing integrations. Work will improve the current canonical owner `src/lib/visualLexicon.ts`, not create a parallel lexicon. First implementation batch is deep schema validation and deterministic, negation-aware preset matching with test-first coverage. Later phases will align quality tiers across online/offline generation, add bounded plan provenance, verify role-aware asset integration, and build perceptual/device acceptance evidence. Main remains unchanged; no merge is authorized.



## 2026-12-28 — Visual Lexicon implementation batch

On `feat/visual-lexicon-ecosystem-v1` / PR #120, the first implementation batch now strengthens the canonical lexicon validator, makes preset matching token-boundary- and negation-aware with common Indonesian aliases, and maps the existing engine quality profiles into Visual Lexicon tiers across online and offline generation. Online/offline planning also emits bounded, versioned implementation-mode and runtime-budget receipts. Tests were written first for malformed records, negation, quality-tier propagation and receipts.

Exact-head CI initially exposed source formatting, regex escaping and negation-offset defects; these were corrected using workflow log evidence. The first semantic test run also identified an error-classification mismatch and a boundary-offset bug; both have been corrected. Current-head CI must be checked independently before declaring the batch verified. Remaining work covers role-aware mapping, perceptual QA, real model output, Godot editor round-trip and physical low-end Android acceptance.



## 2026-12-28 — Asset Studio Visual Lexicon integration

The shared QEngine quality profile now propagates into Asset Studio local image diffusion, video diffusion, eight-direction turnaround/regeneration and PBR baking. The local diffusion tag resolver reuses the canonical Visual Lexicon token-boundary/negation matcher so explicit negative clauses are not reintroduced by scene presets. Low-RAM detection can lower PBR bake quality to potato; it cannot silently increase the user's selected tier. Focused tests cover image prompt tier, exclusions and video tier propagation. Current exact-head CI remains pending; manual image-model, Godot editor and physical-device acceptance remain separate.



## 2026-12-28 — Cross-path Visual Lexicon semantic alignment

Online creative variation, offline game planning and local diffusion now reuse the canonical Visual Lexicon token matcher for tag extraction. Explicit negative clauses override earlier positive mentions and contradicted preset defaults are excluded. Added tests for online/offline negative-tag handling. Next is role-matrix coverage across scene, character, prop, HUD, tile, spritesheet, texture, VFX and non-visual tasks, followed by exact-head CI and manual perceptual/device acceptance.



## 2026-12-28 — Role-aware Visual Lexicon batch

The canonical lexicon now maps existing tags to asset roles across prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web. Online/offline/local diffusion paths share the same role tags. Sprite file format alone no longer implies humanoid anatomy; explicit character intent is required. Added tests for prop wear/materials, HUD negative space, VFX particles and coin sprite anatomy isolation. Previous head `6b73ef4` passed validation, API container, MCP, secret scan and site build; E2E was cancelled before tests began during container initialization. New role-matrix head still requires exact-head CI.



## 2026-12-28 — Role-matrix test refinement

The initial role matrix confirmed prop and HUD relevance and isolated one overly specific VFX test assertion: the lexicon's conflict resolver may choose a valid VFX alternative rather than `softParticles`. The test now accepts the valid VFX family. No production logic was changed for this test adjustment; exact-head CI must be rerun.



## 2026-12-28 — Prompt Studio Visual Lexicon knowledge integration

The existing Prompt Studio built-in skill retrieval now includes a compact Visual Lexicon v2 note. It guides relevant prompts toward the canonical module, shared tier mapping, negation and asset-role rules, and capability honesty without duplicating the lexicon or persisting the note into user memory. Added a retrieval regression test; exact-head CI remains required.



## 2026-12-28 — Prompt Studio retrieval precision refinement

A focused retrieval regression caught a broad lexical collision: the Visual Lexicon skill note's generic “Map” word caused it to appear for an unrelated coastal puzzle map prompt. Reworded the note to “Profiles” so it remains discoverable for lexicon-specific tasks without polluting unrelated memory context. Exact-head CI pending.



## 2026-12-28 — Visual role contract coverage

Added a table-driven contract test for all current visual roles (character, prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web) and verified that audio receives no visual role defaults. Tests also distinguish the sprite-sheet representation from the depicted subject: only explicit character intent enables character anatomy tags. Exact-head CI pending.



## 2026-12-28 — Audio modality isolation

The online creative variation pipeline now bypasses visual lexicon planning for audio-only asset tasks. It does not inject visual preset terms, negative visual guardrails or visual runtime features into music/SFX prompts. Empty typed receipt fields preserve the current plan shape. Added a focused regression test; exact-head CI pending.



## 2026-12-28 — Audio-only plan typing correction

Typecheck caught a TypeScript structural-cast warning for the intentionally empty visual selection object on audio-only tasks. The cast now passes through `unknown` before the established selection return type. This is a typing-only correction; exact-head CI is pending.



## 2026-12-28 — Visual Lexicon v1 exact-head automated acceptance

At branch head `9cb1e87bd5353e286c2ea5584e559dc02f6b4b66` on `feat/visual-lexicon-ecosystem-v1` / PR #120, all six workflow families passed: Validate QEngine Web (`52190908590`), Agent API Container (`52190908605`), MCP Bridge (`52190908632`), Secret Scanning (`52190908580`), production site build (`52190908706`) and QEngine Web E2E (`52190908670`). E2E passed container initialization, Redis, IndexedDB asset-store tests, legacy PWA, root React mobile/game/offline browser tests, Godot 4 headless export, three Lighthouse audits and three-run Web Vitals thresholds. PR deploy was skipped as expected.

The Visual Lexicon implementation phases 1–4 are automated-test complete: deep validation, semantic negation and Indonesian aliases, tier propagation, bounded receipts, role-aware selection and audio-only bypass, plus Prompt Studio skill retrieval. Phase 5 remains open for real visual/model evidence, eight-view identity/anatomy human review, Godot editor PBR save/reopen and physical low-entry Android profiling. Main was not changed or merged.



## 2026-12-28 — Latest documentation head reverified

The documentation-only follow-up head `81355e2597048dc66eb379ad84c9178474e2c677` passed all six workflow families again: Validate `52191253980`, Agent API `52191254015`, MCP `52191254004`, Secret Scanning `52191254050`, production site build `52191253985`, and desktop/mobile E2E `52191253965`. The E2E run passed mobile/game/offline, Godot headless export, three Lighthouse audits and Web Vitals thresholds. Manual real-model, perceptual, editor and physical low-entry Android acceptance remains open.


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


## 2026-12-28 — Visual Lexicon current-head verification

PR #120 current implementation head `fe46f58264aa0204ee1017f70986e60340cb9f31` passed all six workflow families: Validate (`52219419123`), Web E2E (`52219418998`), Agent API Container (`52219419004`), MCP Bridge (`52219419210`), Secret Scanning (`52219419266`) and Build/Deploy (`52219419078`). The run set includes the latest bilingual lexical skill-retrieval changes. A PR comment records the exact-head evidence and manual gates. The ledger was updated. Automated CI does not replace live local-model inference, bilingual retrieval evaluation, eight-view human review, Godot editor PBR round-trip or physical low-entry Android profiling. PR #120 remains Draft; main unchanged.


## 2026-12-28 — PR #120 exact-head CI completed; merge coordination required

- PR #120 head `e42a1c160a92b7291b9d32e886d12e7d45f0c92b`: all six workflows PASS — Validate `52221348243`, Web E2E `52221348174`, Agent API `52221348178`, MCP Bridge `52221348231`, Secret Scanning `52221348189`, Build/Deploy `52221348157`.
- PR #119 head `c0b3035370ad005af22b5855292f5d86e68917c9`: all six workflow families also PASS. Both PRs remain Draft/unmerged; `main` is unchanged.
- Reviewed the changed-file sets: both PRs touch shared integration files (`server.ts`, `src/App.tsx`, offline generator and tests, development log and execution ledger). Merge order must not be guessed. Reconcile both changes on a dedicated integration branch and rerun the complete suite on the combined head before promotion.
- No further source change was made from this pass: automated tests are green, and no additional defect was independently established by the reviewed patches. Remaining proof is live local model inference, perceptual quality/turnaround consistency, Godot PBR round-trip, Web IDE persistence/cancellation/mobile lifecycle, and physical low-entry Android profiling.


## 2026-12-28 — PR #119/#120 combined tree reconciliation

- Created `integration/qengine-pr119-pr120-reconcile` from the latest PR #119 branch head.
- Reconciled overlapping files by preserving both feature sets: gameplay intent/refinement and shooter runtime from PR #119; Visual Lexicon tier/tag/role/runtime-budget integration from PR #120. Shared quality preset is propagated through online creative variation, offline generation and Asset Studio.
- Copied PR #120's non-overlapping canonical modules/tests/docs and retained PR #119's safe error handling, offline genre clarification, shooter mechanics, and concise Mungil Workbench status copy.
- PR #121 was a conflict probe and is closed without merge. The combined delivery is Draft PR #122 against `main`; do not merge parent PRs #119/#120 independently.
- No change to main. Exact-head six-workflow CI and focused regression tests are mandatory before promotion.


## 2026-12-28 — Mungil user-facing status and asset-format audit

- Diagnosed PR #122's previous Chromium E2E failure: stale test expectations asserted internal MGB1/MGB2 diagnostics after successful runtime values had already been produced. Updated tests to assert the concise user-facing status while retaining runtime result and import/export checks.
- Simplified ordinary Mungil success statuses for source, bytecode, WASM, typed JSON and minification. Removed raw byte counts, instruction counts, compiler labels and WebAssembly implementation wording from the ordinary status surface. Detailed developer inspection and secure WASM import restrictions remain unchanged.
- Audited current asset capability boundaries across legacy game attachment, typed asset records, Project Asset Library and project ZIP. Documented the mismatch in `docs/QENGINE_ASSET_FORMAT_ACCEPTANCE_MATRIX.md` and issue #36; no allowlist was widened in this pass.
- CI status must be checked against the final exact PR #122 head after this documentation update. No merge, issue closure or physical-device acceptance is implied.


## 2026-12-28 — AAC ADTS Project Asset Library and ZIP integration

- Extended the canonical `QEngineAssetFormat` contract with `aac`, MIME `audio/aac`, and the existing audio kind; no new asset registry or dependency was introduced.
- Added `.aac` to the existing Project Asset Library picker/intake allowlist and project ZIP bundle capability set.
- Added a bounded ADTS frame walk that checks sync/layer bits, header size, frame length, sampling-frequency index, channel configuration, consistent sample rate, frame count and computed duration. Truncated or malformed frames are rejected. Scope is raw ADTS AAC only; `.m4a`/MP4 AAC is not implied.
- Added import tests for valid multi-frame ADTS, duration, truncated data and reserved sampling-rate rejection; added manifest kind/MIME coverage and a ZIP create/parse byte-for-byte round-trip test.
- Updated two root mobile E2E picker assertions to the new canonical allowlist after the first exact code/test head exposed stale expected strings. The product picker was correct; the assertions were updated without weakening them.
- First code/test head `717ae6269b8543584c39bc98ac40500352333282`: root build/typecheck, planning adapter, world documents, asset manifest/project identity (including project import and bundle tests), production PORT/Docker build, Agent API, MCP and secret scanning passed. Chromium E2E had 27 passing tests and 2 failures, both caused by the old picker `accept` expectation. Three Lighthouse audits passed: Performance 99/99/99; Accessibility/Best Practices/SEO 100/100/100; LCP 1,894.8/1,880.4/1,901.6 ms; CLS/TBT 0; unused JS 54,318 B (62.13% below baseline); guest-route Firebase Auth bytes 0.
- E2E assertion repair is committed in `tests/root-app.spec.js`; updated exact head before this documentation checkpoint: `28c80a1e6e79d4c8f4e45c848ab30be76f4f65cb`. Full six-workflow exact-head rerun remains required; no earlier CI result is carried forward.
- `main` remains unchanged; PR #122 remains Draft/open. AAC is implemented and covered by targeted tests, but do not mark the whole format ACCEPTED until the final exact-head CI and real browser/device playback review pass. MIDI remains a separate unimplemented Project Asset Library format because its SMF event structure requires its own bounded validation and round-trip acceptance.
- Next: complete exact-head CI; update issue #36 with evidence; then stage MIDI independently using the existing MIDI parser as canonical owner, without conflating note/event data with encoded audio.


## 2026-12-28 — AAC ADTS integration: exact code/test head passed

Exact SHA `1f01afd9bc760595e6b1162a64b1426cde88d24f` on PR #122 passed all six GitHub Actions workflows: Validate `52278320412`, Chromium desktop/mobile E2E `52278320380`, Build/Deploy `52278320400`, Agent API `52278320406`, MCP Bridge `52278320408`, Secret Scanning `52278320425`.

- E2E: 29 passed; IndexedDB asset-store, mobile/game/offline root React, and Godot 4.8 headless export checks passed.
- Lighthouse (three runs): Performance 98/97/99 (median 98); Accessibility/Best Practices/SEO all 100 in all runs; LCP 2,052.3/2,131.9/1,896.9 ms; CLS 0/0/0; TBT 0/102/0 ms; unused JS 54,318 B, 62.13% below 143,445 B baseline; guest-route Firebase Auth transfer 0 B.
- AAC ADTS intake, manifest contract and ZIP round-trip tests passed. Browser/device codec playback still requires real-device validation; MIDI remains separate and unimplemented in Project Asset Library.
- Production build passed; GitHub Pages deploy step was skipped by PR policy. No production promotion.
- PR #122 remains Draft/open; `main` unchanged; issue #36 open. This is the last verified code/test head; this documentation-only update triggers a new exact-head workflow set, which must be checked before merge.


## 2026-12-28 — Asset Library MIDI guidance alignment

- Corrected stale Project Asset Library helper copy: it previously said MIDI playback was unavailable, contradicting the implemented bounded simple oscillator preview and its Play/Stop controls.
- Added a root-app Chromium E2E assertion for the corrected helper copy. Existing MIDI structural import, preview interaction, manifest metadata and exact-byte ZIP round-trip checks remain unchanged.
- Commits: source `5a41b90c39451a209011152c9a0c89c0d1d2548c`; E2E assertion `97e9f77c0b79636e956450caef4b783df0530e15`; execution-ledger update `f790650275fa9c734398d32a55b311f8b110d90b`.
- This is a consistency/UI correction only. It does not expand MIDI format coverage or claim General MIDI/soundfont playback, real device codec acceptance, or full issue #36 completion.
- Exact-head CI for the documentation-updated branch tip must be checked before this slice is called verified. Keep PR #122 Draft/open and issue #36 open.


## 2026-12-28 — Firebase SDK session restore after first paint (Issue #96)

- Scope: close the startup gap where a valid Firebase SDK-persisted Google session could remain undiscovered when the non-secret local UI session mirror was absent. No new auth store or parallel session mechanism was introduced.
- Source commit: `5e52a8008af879709891bbcc1e52f2287cef866e` updates `src/App.tsx`. When Firebase public configuration is present, the dynamically imported Auth bootstrap now runs after a short 1.8-second post-render delay if no immediate auth workflow is active. Redirects, a known persisted UI session, login modal, pending protected generation, and explicit cloud/account tabs still initialize immediately.
- Test commit: `853181f909ee1572ac7f1a0baaf91017da647fea` updates the auth lazy-loading E2E contract; follow-up test commit `6d07a6ced434c2ec191cfc42e69176ed522eed99` removes an obsolete assertion that Firebase must remain unloaded throughout guest gameplay. The guest shell remains independent of the Auth chunk; preset loading remains intent-driven.
- Verification: Build/Deploy `52315726840`, MCP Bridge `52315726927`, and Secret Scanning `52315726810` passed on earlier source/test head `853181f909ee1572ac7f1a0baaf91017da647fea`. Validate `52315726875` and Agent API `52315726898` were still running at last inspection; E2E `52315726876` was cancelled during runner setup. The final docs-inclusive head will require its own complete six-workflow run; no exact-head pass is claimed here.
- Remaining #96 acceptance: verify configured Firebase startup with a real persisted SDK session, Android OAuth redirect completion, signed-in generation and Guest gating; physical-device behavior remains unverified. Keep issue #96 open until evidence is recorded.
- Current source/test head before this documentation update: `6d07a6ced434c2ec191cfc42e69176ed522eed99`. PR #122 remains Draft/open; `main` unchanged. No merge or production deployment.


## 2026-12-29 — Boss Shooter E2E dodge-lane correction (Issue #118)

- Exact prior-head verification: run `52340928778` on `f88e7b75c65e6df14d3b7b1dc3867f1c9d058c5b` completed with five workflow families successful and the root-mobile Chromium E2E failing at the boss-defeat acceptance.
- Failure telemetry: kills=8; boss phases=[1,2,3]; boss defeats=0; lives=0; enemy damage=0; hostile-projectile damage=3; difficulty=1. The screenshot showed the acceptance driver at the far-right edge outside the boss hitbox.
- Diagnosis: the test-only dodge selector used a 34px clearance threshold although the runtime collision envelope is approximately 14px player radius + 5px projectile radius. That caused avoidable time outside the boss firing lane and reduced damage uptime.
- E2E-only correction commit: `54ed166754ac6b965fcdff3d1767b795b48b9a1a` updates `tests/root-app.spec.js`: move the acceptance player to 45% arena height to shorten incoming projectile travel, and only leave the boss firing lane when every candidate lane is inside the 20px collision-clearance envelope. Victory assertions are unchanged. Production attack cadence, damage, and player health were not weakened.
- Verification status: the new exact-head CI has been triggered by this commit; no pass is claimed until all six workflow families finish. PR #122 remains Draft/open and `main` remains unchanged.
- Remaining acceptance: boss defeat, next-wave transition, survival with lives remaining and no game-over; verify exact-head CI. Issue #118 remains OPEN.


## 2026-12-29 — Boss Shooter acceptance verified; asset-format matrix synchronized

- Source/test head `5595be6e48ee3e0e4e75e93567a92e58fbc784d6` completed all six exact-head workflow families successfully:
  - Build/Deploy artifact: `52358701365` (Pages deploy/smoke stage skipped by PR policy).
  - Validate: `52358701381`.
  - Secret Scanning: `52358701497`.
  - MCP Bridge: `52358701350`.
  - Agent API Container: `52358701432`.
  - Chromium E2E: `52358701579`.
- Chromium evidence: IndexedDB asset-store tests passed; legacy PWA browser tests passed; root React mobile/game/offline E2E **32/32 passed**; Godot 4.8 headless fixture smoke passed with no script/runtime error. The previously failing Space Boss Shooter test now records boss defeat, advances the wave, and satisfies positive-lives/no-game-over assertions. Its victory requirements were unchanged.
- Lighthouse (three runs): Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100; LCP 1,984.96/1,878.97/1,879.22 ms (median 1,879.22 ms); CLS 0; TBT 0; unused JavaScript 54,265 B (62.17% below 143,445 B baseline); guest-route Auth transfer 0 B.
- Test-only correction: `54ed166754ac6b965fcdff3d1767b795b48b9a1a`. It moves the boss acceptance actor into a shorter projectile travel lane and only leaves the boss firing lane when every candidate lane falls inside the 20px collision envelope. No production damage or boss cadence was changed.
- Asset matrix synchronized in commit `88d713a97a384ff0157ce508c05012ecbdbb2f42`: active Project Library intake remains PNG/WebP/GIF/SVG/MP3/OGG/WAV/ADTS AAC/bounded MIDI; project JSON is bundle metadata; JPEG/video/3D/TSCN import remain unsupported end-to-end.
- The documentation change forms a new exact-head checkpoint. Re-run all six workflows on the final docs-inclusive head before treating this checkpoint as current-release verified.
- PR #122 remains Draft/open; issue #118 remains OPEN because physical low-entry Android QA is still outstanding. Issue #36 remains OPEN because several typed formats are not yet implemented end-to-end. `main` is unchanged; no merge or production deployment.


## 2026-12-29 — P0 Prompt-to-Game exact-head CI verified

- PR #122 head `3cac4ef0cfda9c15964e6014016a72252ac62d7e`: all six workflow families passed. Build artifact, Validate, Secret Scanning, MCP Bridge, Agent API Container, and Chromium desktop/mobile E2E are green; Pages deploy is skipped by PR policy.
- E2E job `161992577621`: PWA 38/38 and root React mobile/game/offline suite 32/32 passed; Godot 4.8 headless fixture smoke passed. Space Boss Shooter browser acceptance covers the actual generated runtime and verifies firing, wave/boss progression, phases, boss defeat and wave advance.
- Three-run Lighthouse: Performance 98/99/98; Accessibility/Best Practices/SEO 100; median LCP 1,971.84 ms; CLS/TBT 0; unused JS 54,265 B (62.17% below baseline); Guest route Firebase Auth transfer 0 B.
- P0 is **automated-code/browser verified**, not yet fully device-accepted. Issue #118 stays OPEN pending physical low-entry Android/itel A70 touch, memory, frame pacing, thermal and lifecycle/recovery checks. PR #122 stays Draft/open; `main` unchanged. Do not claim physical-device acceptance or merge before evidence.


## 2026-12-29 — Prompt-to-Game full-domain semantic bridge

- Added genre and hybrid-genre recognition plus objective, scene, audio, camera, physics, AI/NPC, HUD, UI and IO signal extraction.
- Added independent `gameDimension`, `sceneDimensions` and `modelDimensions` so asset/scene dimensions do not overwrite the requested gameplay dimension. Added 2D/3D model intent to Game DNA.
- Added typed scene graph, camera behavior, interface input/output and model-dimension validation. Voice commands are input; haptics are output.
- Compiled semantic analysis into canonical Universal Game DNA and injected it into AI Assist and the primary generation prompt for browser and Godot paths. Conflicting primary game dimensions are rejected with a clarification response instead of guessed.
- Offline preflight now explicitly clarifies newly recognized unsupported genres; existing supported offline archetypes remain unchanged.
- Source commit verified: `32aa394166d2555aaef0570123f6b9c3e33bc7eb`. Exact-head CI: 6/6 workflows PASS; IndexedDB 10/10, PWA 38/38, root React E2E 32/32, Godot 4.8 headless PASS; Lighthouse median Performance 99, LCP 1,907.53 ms, CLS/TBT 0, unused JS reduction 62.17%.
- This is semantic-contract and pipeline integration evidence, **not** proof that every genre or every generated 2D/3D runtime is accepted. Keep the remaining runtime, asset-quality, low-end Android and human gameplay gates open.
 

### Follow-up — primary-genre output contract

Added generated-payload validation for explicit primary genre labels across the recognized genre catalogue. It rejects a generated output labelled as a different genre and protects theme/mechanic mentions from overriding the explicit primary genre (e.g. horror-themed shooter; puzzle-themed racing HUD). Shooter remains the only genre with deeper runtime evidence checks at this checkpoint; other genre runtime/mechanics acceptance is still open.

Verified source head `3f29bfabcf44d9cf9083b597244b7df1b280302d`: 6/6 CI workflows PASS; IndexedDB 10/10; PWA 38/38; root React E2E 32/32; Godot 4.8 headless PASS; Lighthouse median Performance 99, LCP 1,898.19 ms, CLS 0, TBT approximately 0 ms, unused JS reduction 62.17%.


### Follow-up — genre-specific gameplay contracts

Extended generated-payload validation from genre labels to minimum runtime evidence and control evidence across the recognized genre catalogue. Added representative acceptance tests for puzzle, racing, tower defense, horror/shooter priority, action RPG, roguelike, sandbox and co-op. Fixed the Space Boss Shooter E2E driver so dodging does not move the player outside the boss hitbox; production combat settings were unchanged.

Verified source head `5b5eac0ccacee002e6b4e5824e633dd0f619d721`: 6/6 CI workflows PASS; IndexedDB 10/10; PWA 38/38; root React E2E 32/32; Godot 4.8 headless PASS; Lighthouse median Performance 99, LCP 1,899.12 ms, CLS/TBT 0, unused JS reduction 62.17%. Marker-based evidence is not a substitute for full gameplay simulation and device acceptance.
