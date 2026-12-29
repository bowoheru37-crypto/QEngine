# Mungil Language — Current Development Handoff

> Current continuation point for Mungil work in QEngine. Use the canonical toolchain, typed-functions contract, execution ledger and chronological log below. Do not revive or copy older branch implementations without a file- and behavior-level comparison.

- Repository: https://github.com/bowoheru37-crypto/QEngine
- Current repository authority: `main`; current integration review surface is Draft PR [#122](../pull/122), branch `integration/qengine-pr119-pr120-reconcile`, code/test head `9e91c2e4aafdfd671637c679ac4ac6d96960f089` and documentation head `c90da2fb7509040aac9d8cbb2769b5c9c2f0ab45` (both six-workflow sets passed; see the Web Execution Ledger for release gates).
- There is no standalone Mungil PR. Mungil UI continuity and related integration checks are included in the combined PR #122; the previously merged PR [#79 — Mungil Workbench](../pull/79) remains the production workbench baseline.
- Historical source PR: [#38 — Mungil VM and Workbench](../pull/38) (closed unmerged; retain as historical evidence, not an active integration gate).
- Tracking issue: [#30 — Mungil Language/WASM toolchain](../issues/30) remains OPEN for the remaining module/import, source-map debugging and external host capability ABI work.
- Historical selective integration branch: `integration/mungil-workbench-mainline`; do not revive it without a fresh mainline comparison.
- Historical code head with completed exact-head CI: `b814a26f199694d22136c5d2ec15f42d4189d019`. This is not a claim that the current main head has passed all workflows.
- Last documented local workspace enhancement: 2026-12-23 (v0.4.0 Web Audiovisual Backend, Prompt Studio & Multi-File Web AV Export).

## 1. Canonical ownership

| Capability | Canonical source |
|---|---|
| Production Mungil v0.4 compiler, optimizer, minifier, MGB1/MGB2 VMs, WASM32 emitter, freestanding C99 emitter | `src/lib/mungilToolchain.ts` |
| Experimental typed expression IR, structural normalization and semantic checking | `src/lib/mungilTypedIR.ts` |
| Typed source parser and typed program parser | `src/lib/mungilTypedParser.ts` |
| Typed function declarations, signatures, validation, optimization and execution | `src/lib/mungilTypedFunctions.ts` |
| Typed compiler entry points & Typed-to-MGB2/WASM32/C99 native lowering bridge | `src/lib/mungilTypedCompiler.ts` |
| Typed interpreter/runtime | `src/lib/mungilTypedRuntime.ts` |
| Typed function contract and limits | [Mungil Typed Functions](MUNGIL_TYPED_FUNCTIONS.md) |
| Production toolchain, bytecode, WASM32 and C99 contract | [Mungil Language/WASM Toolchain](MUNGIL_LANGUAGE_WASM_TOOLCHAIN.md) |
| Lazy-loaded browser workbench & Web IDE integration | `src/components/MungilWorkbenchView.tsx`, `src/components/WebIdeView.tsx`, `src/components/QualityCenterView.tsx` |

Do not add another compiler, VM, typed IR, asset store, schema owner, or parallel workbench implementation where these canonical modules already provide the capability.

## 2. Current implementation state (Local Workspace v0.4.0)

### Production Mungil v0.4.0 toolchain (`src/lib/mungilToolchain.ts`)

- Toolchain version is **`0.4.0`**. Legacy `MGB1` v1 remains 100% backward-compatible.
- Language syntax synthesizes zero-GC C/Zig determinism, Rust `let`/`let mut`/expression-oriented `if` & `match` blocks, Elixir/F# `|>` pipes, Forth/WASM/BEAM fuel-metered bytecode compactness, and explicit WASI `cap <port>;` capability boundaries.
- Added top-level `const NAME = constexpr;`, multi-pattern `match` expressions, inclusive range loops (`..=`), loop `break`/`continue`, `assert(cond)` (compile-time proof or runtime `TRAP` / WASM `unreachable`), and 5 new intrinsics (`sq`, `sign`, `fract`, `step`, `fma` — 28 intrinsics total) with user-defined function shadowing precedence.
- Added source minifier (`minifyMungilSource`), small leaf inlining, unused pure `let` stripping, unreachable dead-function tree shaking, and 2-byte `CONST_Q4` dyadic fraction opcode in `MGB2`.
- Added freestanding zero-OS-header ISO C99 header emitter (`emitMungilPortableC99` using `<stdint.h>` only; compiles cleanly under `gcc -std=c99 -Wall -Wextra -Werror` and matches MGB2/WASM32 results across 12 decimal digits).
- Preserved `targetMatrix` (3 targets) alongside expanded 5-target `universalTargets` (`wasm32-mvp`, `mgb2-vm`, `c99-freestanding`, `qengine-fixed-step`, `wasi-capability-sandbox`).

### Typed Frontend + Verified Native Lowering (`src/lib/mungilTypedCompiler.ts`)

- `lowerTypedProgramToMungilSource()` and `compileMungilTypedProgramToNative()` now lower verified `f64`/`bool` `TypedProgram` trees (with shadowed `let` alpha-renaming) into canonical Mungil v0.4 source, native `MGB2` bytecode, zero-import `WASM32`, and freestanding `C99`, asserting bit-exact parity (`parityVerified`) against the typed interpreter (`runMungilTypedProgramSource`).
- Exposed directly in `MungilWorkbenchView.tsx` (with `.min.mgl`, `.h`, `.js`, `audio-worklet.js`, `.svg`, Web AV `.zip`, and lowered `.mbc`/`.wasm` downloads, 6-metric Size Footprint Strip, `Disassembly`/`Freestanding C99`/`Universal Targets`/`JS Module`/`AudioWorklet`/`SVG`/`Web AV Preview` tabs), `WebIdeView.tsx` (`Preset v0.4 Universal`, `Preset v0.4 AV`, `Minify .mgl`, `Unduh .h (C99)`, `Unduh .js`, `Web AV .zip`), and `QualityCenterView.tsx` (`mungil-v4-universal` and `mungil-web-av` automated self-tests).

### Web Audiovisual Pipeline (`2026-12-23`)

- `src/lib/mungilToolchain.ts` (re-exported via `src/lib/workspaceAdapter.ts`): added `MUNGIL_V4_AV_PRESET`, `emitMungilWebJsModule`, `emitMungilWebAudioWorklet`, `emitMungilWebSvgLayer`, and `emitMungilWebAudiovisualBundle`, and fixed WASM32 nested-intrinsic temp-local clobbering across 10 multi-arg intrinsics (`step`, `lerp`, `rebase`, `step_hash`, `atan2`, `hypot`, `dot2`, `dist2`, `smoothstep`, `deriv_step`).
- `src/components/PromptStudioView.tsx`, `server.ts`, `src/lib/exportTargets.ts`, `src/components/StudioDrawer.tsx`: added Web Audiovisual architecture configuration (`VISUAL_ENGINES`, `AUDIO_ENGINES`, `WEB_BUNDLE_MODES`, `includeMungilKernel`), upgraded `htmlGame`/refine rules for semantic HTML5/CSS/Canvas/SVG/Web Audio while keeping zero external URLs, added `extractGameWebBundleFiles` / `downloadWebAudiovisualZip` / `downloadMungilWebAvZip`, and wired `Ekspor Web AV Multi-File (.zip)` into `StudioDrawer`.

## 3. Exact-head verification ledger

Historical pushed CI code head: `b814a26f199694d22136c5d2ec15f42d4189d019` (PASS on Secret scanning, Build & deploy, Validate, Web E2E).
**Latest local verification (2026-12-17, uncommitted workspace):**
- `node --import tsx --test server/mungilToolchain.test.ts server/mungilTypedCompiler.test.ts`: **24/24 pass** (0 fail).
- `npm run test:planning-adapter`: **197/197 pass** (`149` core + `48` `test:mungil-typed`), `test:world-documents`: **14/14 pass**, `test:asset-manifest`: **65/65 pass** (**276/276 total**).
- `gcc -std=c99 -Wall -Wextra -Werror` on `emitMungilPortableC99` outputs for `MUNGIL_V4_UNIVERSAL_PRESET` (`57.867187500000`) & `MUNGIL_V3_PHYSICS_PRESET` (`38.938827514648`): **0 warnings**, bit-exact match with MGB2 & WASM32.
- `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: `entryBundle` = **`98,748 B`** raw (`31.92 kB` gzip) with zero leakage of Mungil compiler modules into initial load; lazy `mungilToolchain` `70.54 kB`, `mungilTypedCompiler` `29.11 kB`, `MungilWorkbenchView` `28.94 kB`.
- `playwright-cli` live browser inspection on `MungilWorkbenchView` (`v0.1 Arithmetic` = `38`, `v0.4 Universal` = `57.8671875`, `Freestanding C99` & `Universal Targets` tabs, `Minify .mgl`, and `Typed Functions` -> `Native MGB2 + WASM32 Lowering` = `true`) passed cleanly at both `1440x900` and `<360px` (`280x568`) with 0 horizontal overflow.
**Latest local verification (2026-12-23, uncommitted workspace):**
- `npx tsx --test server/mungilToolchain.test.ts server/mungilTypedCompiler.test.ts server/workspaceAdapter.test.ts src/lib/exportTargets.test.ts && npm run test:planning-adapter && npm run test:world-documents && npm run test:asset-manifest`: **exit 0** (all suites pass, including JS ES Module `MGB2==WASM32==JS` parity across `v4-av`, `v4-av-wrap`, `v3-physics`, `v4-universal`, and `js-reserved-ident`; AudioWorklet `vm.Script` syntax check; SVG safety; 7-file Web AV bundle; `extractGameWebBundleFiles`; and `workspaceAdapter` Web AV diagnostics).
- `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: `entryBundle` (`index-BJrKa4V3.js`) = **`99,173 B`** raw (**`31,811 B`** gzip) with zero leakage of `mungilToolchain` (`98,572 B`), `mungilTypedCompiler` (`29,113 B`), `workspaceAdapter` (`19,570 B`), or `exportTargets` (`8,637 B`).

**Latest local verification (2026-12-23, Web Audio/Image/Video & WebGL 2D/3D pass):**
- Added `MUNGIL_V4_WEBGL_3D_PRESET`, `emitMungilWebWavBytes` (RIFF/WAVE), `emitMungilWebPngBytes` (RGBA PNG with CRC-32/Adler-32), `emitMungilWebGl2dShader` & `emitMungilWebGl3dShader` (GLSL ES 1.00), `emitMungilWebVideoVtt`, `webgl-runtime.js`, `video-recorder.js`, and `media-manifest.json` (13-file bundle); upgraded `PromptStudioView.tsx`, `server.ts`, `exportTargets.ts` (`sample.wav`, `visual.png`, `media-manifest.json`), `workspaceAdapter.ts` (`html-webgl-safety`), `MungilWorkbenchView.tsx`, `WebIdeView.tsx`, and `QualityCenterView.tsx` (`mungil-web-media-webgl`).
- `npx tsx --test server/mungilToolchain.test.ts server/mungilTypedCompiler.test.ts server/workspaceAdapter.test.ts src/lib/exportTargets.test.ts && npm run test:planning-adapter && npm run test:world-documents && npm run test:asset-manifest`: **exit 0** (`39/39` targeted unit tests + planning/world + `65/65` asset manifest).
- `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: `entryBundle` (`index-C1ZZExvy.js`) = **`99,173 B`** raw (**0 B added** to initial entry), zero leakage of `mungilToolchain` (`130,227 B`), `mungilTypedCompiler` (`29,113 B`), `workspaceAdapter` (`20,161 B`), or `exportTargets` (`9,558 B`).

**Latest local verification (2026-12-23, 3D Surround Audio, WebP & WebM — 15-file Mungil bundle):**
- Added `MUNGIL_V4_SURROUND_3D_PRESET`, `emitMungilWebSurroundWavBytes` (2-channel stereo binaural ITD/ILD WAV), `audio-spatial-3d.js` (4 orbiting HRTF `PannerNode` layers, procedural stereo `ConvolverNode` reverb, `DynamicsCompressorNode`, `AnalyserNode`, `MediaStreamAudioDestinationNode`), `media-webp-webm.js` (native `image/webp` w/ PNG fallback & muxed `video/webm;codecs=vp9,opus`), enhanced `video-recorder.js`, and `media-manifest.json` schema `qengine.mungil.web-media/v2` (**15 files** total); updated `PromptStudioView.tsx`, `server.ts`, `exportTargets.ts`, `workspaceAdapter.ts` (`html-spatial-audio`, WebP/WebM labels), `MungilWorkbenchView.tsx`, `WebIdeView.tsx`, and `QualityCenterView.tsx`.
- `npx tsx --test server/mungilToolchain.test.ts server/mungilTypedCompiler.test.ts server/workspaceAdapter.test.ts src/lib/exportTargets.test.ts && npm run test:planning-adapter && npm run test:world-documents && npm run test:asset-manifest`: **exit 0** (`40/40` targeted unit tests including stereo binaural L/R variance & `MGB2==WASM32==JS` parity + planning/world + `65/65` asset manifest).
- `QENGINE_BUNDLE_ANALYSIS=1 npm run build && node scripts/report-web-bundle.mjs`: `entryBundle` (`index-BRoKiS8Q.js`) = **`99,173 B`** raw (**0 B added** to initial entry, `leaked: []`), zero leakage of `mungilToolchain-DHGaU4jp.js` (`154,683 B`), `mungilTypedCompiler-BR3I8BbU.js` (`29,113 B`), or `workspaceAdapter-DGvuOdGz.js` (`20,696 B`).

## 4. Next gated actions

1. Treat the v0.4.0 implementation and 2026-12-23 local test/bundle results above as historical implementation evidence; re-run exact-head CI against the current mainline before release. Current mainline CI regressions and their repair attempt are recorded in [the Web Execution Ledger](WEB_EXECUTION_LEDGER.md) and PR #115.
2. Keep tracking issue [#30](../issues/30) scoped cleanly: typed-to-MGB2/WASM32/C99 lowering is implemented and documented; remaining longer-term items are multi-file `import`/module resolution, source-map debugging, and full external host capability ABI adapters. Do not create another compiler, VM, typed IR or workbench.


## 5. Mainline and issue reconciliation — 2026-12-27

- PR #79 is merged; it is not an active selective integration PR. PR #38 is closed unmerged and remains historical only.
- The current Mungil ownership map is the one in section 1. The production compiler/VM, typed IR/parser/compiler/runtime and browser workbench each have one canonical owner; do not create parallel implementations.
- Issue #30 remains open for multi-file module resolution, source-map debugging and external host capability ABI adapters. Existing typed-to-MGB2/WASM32/C99 lowering is documented as implemented; it must still be revalidated against the current exact mainline CI before a release claim.
- The local workspace verification dated 2026-12-23 is historical evidence, not a substitute for current exact-head CI or physical-device acceptance.
- Current repository-wide blockers, PR #115 and CI conclusions are maintained only in `docs/WEB_EXECUTION_LEDGER.md`; this handoff does not duplicate the live status table.


## 6. Web IDE / ecosystem continuation audit — 2026-12-28

- Current integration audit re-confirmed the ownership map above. The production toolchain, experimental typed frontend, typed compiler/runtime and browser workbench are distinct canonical owners; do not add a second parser/compiler/VM/IR/workbench.
- The web-first completion policy defers broad compiler/runtime/engine expansion. Existing Mungil functionality must be integrated and validated in the browser product before any additional language feature is proposed. Issue #30 remains the tracking owner for staged module/import resolution, source-map debugging and external host capability ABI work.
- The existing Web IDE uses the canonical workspace adapter and Mungil toolchain. Its next acceptance gates are project/source persistence and reopen, file/tab switching, bounded compile/run failure and cancellation recovery, accessible developer diagnostics, and mobile layout/interaction. Do not infer these from compilation unit tests alone.
- Exact-head automated CI for PR #120's pre-documentation head `06c87d67336d67925e572b6d2f6915d5a90b507d` passed all six workflow families (Validate `52220826280`, E2E `52220826307`, Agent API `52220826286`, MCP `52220826278`, Secret Scanning `52220826312`, Build/Deploy `52220826290`). This evidence is historical once the next documentation commit lands; refresh CI on the resulting SHA.
- Do not revive closed-unmerged PR #38 or treat 2026-12-23 local unit/bundle results as current-head acceptance. Preserve MGB1 compatibility and the no-arbitrary-imported-WASM-execution boundary.


## 2026-12-28 — Mungil Workbench status copy integration

The existing Workbench status channel now uses concise Indonesian user-facing messages for compile/run success, mode changes, preset selection, import/export and failures. Raw exception/compiler messages and implementation identifiers are not shown in the ordinary status surface. Detailed technical inspection remains in the existing developer-facing inspection panes. This is a presentation-only refinement: compiler, VM, bytecode, WASM, import validation and sandbox behavior are unchanged. Source changes originated on PR #119 and are included in the combined integration branch; exact-head Validate and desktop/mobile E2E are required before acceptance.
