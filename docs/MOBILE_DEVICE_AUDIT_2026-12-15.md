# QEngine physical mobile audit — itel A70 — 2026-12-15

## Scope and evidence

This audit is based on the user-provided Chrome Android screenshots from an itel A70, plus direct inspection of the current `main` source. It does not claim that every issue is reproduced in a browser automation run or that the Firebase console configuration has been inspected.

## Confirmed source-to-screenshot causes

1. **Proof Gallery broken images/video path**
   - Files exist under `public/proof/` (five PNG screenshots and `workflow_3d_portrait.webm`).
   - `ProofGallery.tsx` used origin-root `/proof/...` URLs. The production site is a GitHub Pages project site under `/QEngine/`, so those URLs resolve outside the project path.
   - Fix: build URLs from Vite `BASE_URL`; show an explicit fallback if media decoding/loading fails.

2. **Godot Explorer empty state**
   - `App.tsx` requested `/api/godot/ecosystem`, and `GodotExplorerView.tsx` requested `/api/godot/source`.
   - These routes are Express server endpoints. GitHub Pages is static hosting and does not execute `server.ts`; therefore the Explorer cannot rely on those endpoints in production.
   - Fix: generate `public/data/godot-ecosystem.json` from the actual `engine/godot/` tree during build, fetch it below `BASE_URL`, and read individual source files from the repository's raw source host. No 977-file payload is embedded in the initial JavaScript bundle.

3. **Orbital Core Defender early game over / touch control**
   - The starter game began with 3 HP, a 1.15-radian shield arc, an early first spawn, and increasingly frequent/faster projectiles.
   - Touch pointer movement was gated by `e.buttons || pointerType === 'mouse'`, which can prevent some touch-move events from rotating the shield.
   - Fix: five core HP, wider shield arc, slower opening wave and speed ramp, damage grace window, touch pointer movement support, and matching low-entry Godot settings (30 FPS).

4. **Quality Center misleading FPS**
   - The displayed FPS initialized to a hardcoded 60 before the monitor was activated. Its requestAnimationFrame counter measures browser frame cadence, not the embedded game's actual FPS.
   - Fix: display “Belum diukur” until activated, label the reading as browser monitor cadence, and explicitly show the Low-Entry 30 FPS target. Godot file count is read from the generated static index instead of a stale hardcoded number.

5. **Google sign-in failure**
   - The client used `signInWithPopup` for all browsers, and several UI entry points collapsed every failure into a generic toast; the drawer login path did not catch rejection.
   - Fix: use Firebase redirect flow on mobile, fall back to redirect for popup-blocking errors, persist a redirect-pending marker so lazy auth initialization resumes after returning, and show actionable Firebase error codes/messages.
   - **Not verified yet:** Firebase Console's Authorized domains and Google provider enablement cannot be read from this repository. If the resulting error is `auth/unauthorized-domain` or `auth/operation-not-allowed`, the corresponding Firebase Console setting still needs owner-side correction.

6. **Studio Drawer**
   - The screenshots show a full-height drawer with a short menu list and footer at the bottom. This creates a large visually empty middle region but is not evidence of clipped content or a broken scroll container by itself. Keep the existing scrollable list/footer separation; validate footer reachability at narrow viewport heights in E2E.

## Changed files

- `src/components/ProofGallery.tsx`
- `src/data/starterGame.ts`
- `scripts/generate-godot-static-index.mjs` (new)
- `package.json`
- `src/App.tsx`
- `src/components/GodotExplorerView.tsx`
- `src/components/QualityCenterView.tsx`
- `src/firebase.ts`
- `server/godotIndex.ts`
- `tests/root-app.spec.js`
- `.github/workflows/deploy-qengine-web.yml`

## Validation gates

- Build-time Godot index generation must fail closed if `engine/godot/` is absent or empty.
- Production build/typecheck and lint must pass.
- Browser E2E must verify starter touch gameplay, proof image loading, static Godot index loading, and honest FPS initial state.
- GitHub Pages production must return 200 for `/QEngine/data/godot-ecosystem.json` and every proof asset.
- Physical itel A70 retest is still required for Google login, gameplay feel, drawer reachability, and actual device performance.


## 2026-12-15 verification closeout

- PR #68 merged into `main` as merge commit `f8877e3c5fb2833f2bddd72b9e497e724eb4005f`.
- Exact-head PR checks passed: Validate QEngine Web, Pages build artifact, Chromium desktop/mobile E2E, headless Godot export validation, Agent API container, and Secret Scanning.
- Pages build generated `public/data/godot-ecosystem.json` from the repository source tree: 6,871 total files, 1,376 headers, 1,114 C++ sources, 34 GLSL shaders, 1,071 SVG icons, and 8 indexed subsystems.
- The Pages artifact gate verified the JSON index and all six proof media assets exist under `dist/`.
- Production deployment run #49365587397 passed its live smoke test for compiled JS/CSS, service worker, manifest, Godot JSON index and all six proof assets.
- Independent live fetches returned HTTP 200 for the Pages HTML, `/QEngine/data/godot-ecosystem.json`, and a proof PNG. Production HTML uses the new Vite JS/CSS bundles and no longer requests Google Fonts.
- Three Lighthouse runs passed: Performance 99 each; Accessibility, Best Practices and SEO 100 each; median LCP 1,670 ms, CLS 0, TBT 0 ms; unused JS 30,557 bytes (78.7% reduction against the workflow baseline).
- Remaining acceptance gates: physical itel A70 retest of touch/gameplay, proof gallery playback, Godot Explorer, and Google login. Firebase Authorized Domains/provider enablement remains a Firebase Console owner-side setting and is not verified by repository CI.


---

## Consolidated recovery history — production white-screen incident (PR #66)

This section consolidates the earlier PR #66 production white-screen recovery record (historical file retired after consolidation).

**Disposition:** production deployment recovery merged and verified live in PR #66. Physical itel A70 verification remains a separate acceptance requirement.

### Evidence and root cause

The production URL returned HTTP 200, but the served document contained an empty root element, a module script pointing to the raw `/src/main.tsx` source, and manifest/icon URLs rooted outside the GitHub Pages project path `/QEngine/`. GitHub Pages serves static files and does not run Vite's development transform; the application therefore could not mount.

### Corrective changes

1. Build the canonical root Vite application with locked Bun dependencies.
2. Set Vite's production base to `/QEngine/` for Pages while retaining `/` for local/server deployments.
3. Publish `dist/`, not raw repository source or the legacy Prompt Studio folder.
4. Add a lightweight startup fallback.
5. Register the service worker under the project path and make optional offline caching best-effort.
6. Resolve manifest paths relative to the manifest location.
7. Add CI artifact checks for compiled assets and correct path prefixes.
8. Trigger deployment for root app, public asset, build configuration and lockfile changes.

### Acceptance boundaries

- Static Pages does not host the Express API; API-backed features require a configured backend.
- Automated builds do not establish physical-device compatibility.
- No user browser storage is cleared as a troubleshooting step.
- The legacy `apps/qengine-prompt-studio/` remains a fallback and is not the root Pages deployment source.
- Physical acceptance includes cold load, reload, navigation and low-memory/reduced-network behavior on Android Chrome.

### Low-entry Android profile recorded by the earlier recovery

- 30 FPS default for generated games; 60 FPS remains an explicit user choice.
- DPR cap 1.0, MSAA 0, two PBR layers, 32 pooled particles and 12 active crowd agents.
- 160 MiB planning budget: texture 80, mesh 28, audio 20, simulation 20 and shader 12 MiB. This is an engine asset-budget target, not total browser-process RAM.
- Avoid third-party Google Fonts on the initial page path; use local system font stacks.
- Browser regression coverage at 320x640 checks horizontal overflow, remote-font absence and the default low-entry frame target.
- Physical itel A70 acceptance remains outstanding and is not inferred from desktop CI.

---

## Consolidated runtime fallback follow-up — 2026-12-15

This section consolidates the separate 2026-12-15 runtime fallback follow-up record (historical file retired after consolidation). It is intentionally distinguished from the PR #66 production recovery and PR #68 mobile audit above.

### User-visible evidence and diagnosis

An itel A70 / Android Chrome screenshot showed the main QEngine UI and Studio drawer mounted while a static HTML runtime fallback overlay was displayed. This differs from the earlier white-screen bootstrap failure. The shell's global `error` and `unhandledrejection` listeners showed the fatal-looking overlay even after `src/main.tsx` had mounted. A screenshot alone cannot identify the originating optional/background rejection.

### Changes proposed on `perf/low-entry-android-mobile-budget`

- `index.html`: show the fatal fallback only before `qengine-app-ready`; ignore post-mount background errors for bootstrap-overlay purposes while preserving bounded startup diagnostics and reload action.
- `src/components/StudioDrawer.tsx`: flex-column drawer, separately scrollable/overscroll-contained menu region and fixed action footer.
- `tests/root-app.spec.js`: regressions for post-mount unhandled rejections and narrow mobile drawer scrolling/footer visibility.

### Validation and remaining status

- The source edits were recorded on the low-entry Android optimization branch.
- At the time of this follow-up record, automated tests and physical itel A70 verification had not yet been run for those latest commits.
- The overlay guard does not claim to fix the underlying optional request or rejection.
- Required next checks: locked install, production build/typecheck, Playwright desktop/mobile E2E, console/page-error inspection, live Pages verification and cold-load/menu/game retest on the physical device.

### Non-negotiable constraints

Preserve the repository directory structure. Do not change Mungil Language as part of this mobile follow-up. Do not clear user browser storage as a troubleshooting step.

---

## Consolidated mobile WebView & Google OAuth follow-up — 2026-12-16

### Screenshot evidence and diagnosis

- Inspected user-uploaded mobile WebView captures stored in the repository:
  - `public/assets/aistudio/Screenshot_20261217-083501_09d0d24e.png`: `AuthPromptModal` (`Masuk Google untuk Membuat Game`) rendered cleanly at portrait mobile width over blurred QEngine shell.
  - `public/assets/aistudio/Screenshot_20261217-083504_9362740f.png`: Same mobile WebView surface displaying red error banner `"Koneksi ke Google/Firebase gagal. Periksa jaringan lalu coba kembali."` (`auth/network-request-failed`) above `Masuk dengan Google` / `Batal` buttons, pushing card height close to vertical viewport bounds inside an embedded container (`aistudio.google.com`).
  - Historical baseline mobile screenshots also preserved under `public/assets/aistudio/Screenshot_20261213-024301_55826a22.png`, `Screenshot_20261213-033832_07f8fb08.png`, and `Screenshot_20261213-033836_a7309151.png`, alongside portrait 3D proof captures in `public/proof/`.
- Root causes identified:
  1. Embedded mobile WebViews/iframes frequently block third-party Google OAuth popup windows or OAuth cookies, surfacing `auth/network-request-failed` without telling users how to open the app in a standalone browser tab.
  2. Very short/narrow mobile viewports (e.g. `320x568` or `667x375` landscape) needed an explicit `max-h-[calc(100dvh-1.5rem)] overflow-y-auto` scroll container and sticky action footer so error banners never clip the `Masuk dengan Google` or `Batal` buttons.
  3. On mobile refresh, Firebase Auth cold hydration could fire `onAuthStateChanged(null)` before `authStateReady()` settled, resetting the local UI session prematurely.

### Fixes implemented and verified

- `src/components/AuthPromptModal.tsx`: responsive mobile container (`w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto`), `min-w-0` wrapping, `touch-manipulation`, explicit standalone-tab fallback guidance inside iframe/webview contexts, and clear `Batal` / ESC close controls.
- `src/lib/authErrors.ts`: dedicated mapping for `auth/network-request-failed`, `auth/popup-blocked`, `auth/unauthorized-domain`, and sign-out failures (verified in `src/lib/authErrors.test.ts`).
- `src/App.tsx`, `src/lib/authSessionPersistence.ts`, and `server/sessionCookie.ts`: added `authStateReady()` wait before guest fallback, `localStorage` cross-tab session mirror, and HMAC-SHA256 `HttpOnly` cookie sync with strict CSRF `Origin` checks.
- **Playwright viewport matrix against `http://localhost:3000/?auth_gate=1` (2026-12-16)**:
  - `280x568`: `auth-prompt-card` `scrollWidth 259 === clientWidth 259` (0 card overflow; backdrop root clamped at `320px`).
  - `320x568`, `360x640`, `390x844`, `667x375` (landscape), `1440x900`: `overflowX: false` and `clippedV: false` across every viewport, plus verified `Batal` modal dismissal (`dialogOpenAfterCancel: false`).

### Remaining physical-device gate

- Automated Playwright mobile verification and WebView screenshot triage do not replace a physical-device live Google OAuth sign-in, redirect return, reload persistence, and sign-out pass on `itel A70` Android Chrome against the deployed HTTPS origin.

