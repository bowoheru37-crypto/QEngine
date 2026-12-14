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
