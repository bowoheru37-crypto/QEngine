# Open-source and first-party repository reuse registry — 2026-12-16

**Target:** QEngine root web application  
**Active branch:** `integration/asset-workspace-mainline`  
**Policy:** reuse-first, incremental, non-destructive. QEngine remains the owner of the product architecture, contracts, auth, storage, provider routing, runtime and release gates.

## Decision rules

1. Prefer source code over reimplementation when its behavior fits an existing QEngine acceptance criterion.
2. Copy only bounded domain modules; do not transplant a competing app shell, framework, database, auth model, API router or provider router.
3. Preserve original license notices and record source repository, exact source commit/blob, copied paths, local adaptations and tests.
4. Do not assume "open source" means free model inference, free hosted API calls, free compute or production hosting.
5. No copied code is activated merely because it compiles. It must pass QEngine unit, integration, browser, security and exact-head CI gates.
6. Keep all credentials server-side. Never import upstream localStorage API-key persistence, arbitrary upload proxying, or permissive Electron settings.
7. Reuse existing QEngine contracts and adapters. No second MCP server, agent API, Firebase auth, asset registry, scene graph or provider router.

## Repository inventory and disposition

| Source | Evidence found | Reuse decision |
|---|---|---|
| `Anil-matcha/Open-Generative-AI` | MIT; Next.js + React app, Vite/Electron alternative, workspace packages and Git submodules; image/video/audio studios, workflow/agent studios, model capability/input contracts | **Selective reference/adaptation only.** Do not copy the app shell or workspace wholesale. Its cloud generation is MuAPI-backed; model execution may require paid API credentials. The package setup requires submodules and workspace builds. |
| `bowoheru37-crypto/MungilEngine` | First-party browser/TypeScript and Android/Kotlin engine source; includes offline video kernel, browser media decoder, image providers, cloud save sync, scene and runtime modules | **Selective first-party source reuse.** A bounded offline video animator has been copied and adapted into QEngine (details below). Avoid importing Android/native-only code into the browser app. This repository currently has no root LICENSE file; reuse here relies on same-owner first-party provenance, not a blanket public redistribution grant. |
| `bowoheru37-crypto/Mungil-Engine-v` | Earlier React/TypeScript V7 web prototype; its README explicitly identifies incomplete runtime assembly, IndexedDB project storage, network MCP transport and device acceptance | **Reference only.** Do not duplicate its app shell or older implementations where MungilEngine/QEngine already have newer canonical code. |
| `bowoheru37-crypto/Mungil-engine-prompt-` | Prompt and architecture documentation, including binary foundation, workflow, Mungil typed compiler and engine notes | **Reference only.** Reconcile ideas against QEngine's current acceptance criteria; do not import prompt claims as implementation evidence. |
| `bowoheru37-crypto/asset-craft-studio` | Private repository describing sprite, spritesheet, tile, tilemap, atlas, background removal, converter and export workflows | **High-value candidate for Issue #36.** Source-tree/dependency/license audit is required before copying. Keep private source private; do not publish its code or assets into a public QEngine branch without confirming redistribution rights. |
| `bowoheru37-crypto/graphics-design-editor` | Java/native Android editor with Canvas, layers, gestures, undo/redo and bitmap LRU | **Algorithm/reference only.** Native Android UI and Java-specific lifecycle do not fit QEngine's browser-first Vite/React product boundary. |
| `bowoheru37-crypto/T3d-Engine` | Public repository discovered; README not present at the inspected root path | **Unassessed.** Inspect tree, dependencies and licensing before reuse. |
| `bowoheru37-crypto/Gengine` | Small public repository discovered | **Unassessed.** Do not copy until its source, purpose and license are verified. |

## Open Generative AI — audited components

Audited upstream files include:

- `packages/studio/src/modelCapabilities.js`
- `packages/studio/src/imageInputContracts.js`
- `packages/studio/src/utils/generationLifecycle.js`
- `packages/studio/src/videoWorkflows.js`
- `packages/studio/src/muapi.js`
- `.gitmodules`, `package.json`, `LICENSE`, `CONTRIBUTING.md`

Compatibility findings:

- The upstream app uses Next.js 15, React 19 and a Vite/Electron distribution, while QEngine's production web source is root Vite/React plus Express. Copying the upstream app shell would create a parallel app and conflict with QEngine's deployment model.
- Upstream workspaces include Vibe-Workflow, Open-Poe-AI agents and Open-AI-Design-Agent as Git submodules. A plain source copy omits these packages; its setup command initializes submodules and builds packages.
- Generic model capability and media-input contract patterns are useful references. The upstream model catalog, provider IDs, model-specific parameter files and prediction polling are coupled to MuAPI and should not be copied as a second provider stack.
- MuAPI is an external hosted generation service. Self-hosting the UI does not make cloud inference or API usage free.
- Preserve the upstream MIT license and copyright notice if any substantial source portion is later copied.

## First adapted source slice

**Source repository:** `bowoheru37-crypto/MungilEngine`  
**Source commit:** `15e84d79d1980bd57302047d2c86bd912b674715`  
**Source file:** `src/engine/offlineVideoAnimator.ts`  
**Source blob:** `d1ab0275e9f5534fddb09d988cb1c89c2cc2c389`

Copied/adapted into:

- `src/lib/offlineVideoAnimator.ts`
- `src/lib/offlineVideoAnimator.test.ts`

Adaptations:

- Replaced MungilEngine-local type and runtime imports with local, bounded QEngine media types and helpers.
- Kept deterministic frame planning/rendering and browser Canvas2D + MediaRecorder generation.
- Preserved AbortSignal cancellation and track/timer cleanup from the source.
- Explicitly labels the output as `offline-animator`; it is a deterministic motion-graphics fallback, **not** AI/diffusion video generation.
- Preserved mobile-safe render caps: the upstream dimension resolver caps output at 854×480 landscape or 480×854 portrait, including higher requested resolution labels.
- No new provider, credential, route, UI screen, Firebase collection or storage policy was introduced.

Acceptance status: **IMPLEMENTED — NOT YET TESTED/ACCEPTED** until the new focused test and exact-head CI pass. The module is not yet wired into an existing user-facing action; do not advertise it as an enabled Studio feature until the integration and UI acceptance path are completed.

## Next reuse candidates

1. **Issue #36:** inspect Asset Craft Studio's sprite/tile/atlas implementation and port only compatible algorithms into the existing Asset Studio/Project Asset Library; retain QEngine's byte inspection, SVG sanitization, manifest, project identity, IndexedDB and ZIP validation.
2. **Media decoder:** compare MungilEngine `browserMediaDecoder.ts` against QEngine's `projectAssetImport.ts` and `AssetStudioView.tsx`; reuse only isolated decoder/segmentation algorithms after removing Mungil-specific registry/compiler dependencies and adding adversarial fixtures.
3. **AI media provider:** review MungilEngine's `imageGenerationProviders.ts` as a provider adapter candidate. Keep QEngine's canonical server provider router and server-only secrets; local ComfyUI/Stable Diffusion endpoints must be opt-in and SSRF-safe.
4. **Open Generative AI:** only adopt provider-neutral media contracts that can be mapped onto QEngine's existing API/provider schemas. Do not import MuAPI model catalogs or paid-service assumptions as defaults.
5. **Cloud save:** compare MungilEngine's `cloudSaveSync.ts` with QEngine's existing Firebase Auth, private game collection and Storage/Firestore rules. Do not copy its local keys, data model or merge policy as a second persistence system.

## Verification and rollback

- Focused test command: `bun run test:offline-video`.
- Full validation remains the existing QEngine workflow matrix, including production build/typecheck, planning/toolchain tests, world-document tests, asset-manifest tests, desktop/mobile E2E, MCP/security, secret scanning and deployment artifact checks.
- Revert only the isolated copied/adapted files and associated test/script/workflow changes if acceptance fails. Do not roll back unrelated QEngine work.
