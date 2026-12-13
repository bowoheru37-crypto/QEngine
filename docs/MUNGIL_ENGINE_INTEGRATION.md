# MungilEngine Integration Contract

**Status:** one user-authored MungilEngine concept-analysis module and its regression tests have been adapted into QEngine's server boundary; planning remains opt-in and disabled by default. Generation lifecycle hardening is implemented. Full upstream MungilEngine runtime integration is not claimed.
**Target:** QEngine root React/Express web application.
**Upstream:** https://github.com/bowoheru37-crypto/MungilEngine (main).
**Scope:** browser/web only. Native Android, desktop, APK/AAB and native engine builds remain out of scope.

## Non-negotiable product constraint: preserve QEngine UI

QEngine remains the only product surface. Its current visual design, navigation, component hierarchy, spacing, colors, responsive behavior and existing workflows are the baseline and must remain visually unchanged by this integration.

The MungilEngine Studio UI, navigation, tabs, panels, inspectors, dashboards, toolbars, settings pages and other authoring surfaces must not be copied into QEngine. Do not add a Mungil tab, engine selector, new sidebar, dashboard, status panel or permanent workflow step.

Integration is headless and capability-driven:
- Invoke an engine capability only from an existing QEngine workflow when that capability is needed for the user's requested output.
- Keep engine selection, adapter negotiation, validation, resource budgeting and fallback decisions in the server/orchestration layer.
- Reuse existing QEngine prompt input, progress/loading, preview/workspace, refinement and export surfaces.
- Reuse the existing progress lifecycle; do not add new progress UI solely to expose internal engine stages.
- Show a new user-visible control or diagnostic only when a task cannot be completed safely or meaningfully without it. Prefer contextual, temporary feedback over persistent UI.
- If Mungil is unavailable or a capability is unsupported, preserve the current QEngine path and report a truthful, actionable failure through the existing feedback surface.

## Repository findings

QEngine is a React/TypeScript/Vite PWA with an Express API. Its existing user flow already has prompt submission, streamed progress, playable HTML preview, refinement, local drafts, Arcade and optional Godot Web export.

MungilEngine is a separate React/TypeScript/Vite web studio and runtime, with Android/Kotlin, portable C99 and WebAssembly boundaries. Its repository describes canonical owners for project contracts, scene graph, deterministic simulation, assets, rendering, audio, input, AI permissions and import/export. It also contains a game-production compiler, adaptive planning, provider-neutral generation contracts and a playable runtime.

These overlapping product surfaces and domain owners make wholesale repository merging unsafe. Mungil's UI is explicitly excluded; only individually verified, non-duplicative engine capabilities may be adopted behind QEngine's existing workflows.

## Integration strategy

1. **Keep QEngine as shell and workflow owner.** Do not replace `src/App.tsx`, `PromptStudioView`, current navigation, theme, CSS or existing preview/workspace flow merely to integrate Mungil.
2. **Use a narrow server-side adapter boundary.** A future adapter must expose only versioned, validated capabilities needed by QEngine. It must not expose Mungil UI routes or create a second browser application shell.
3. **Map before porting.** Compare each candidate Mungil subsystem against QEngine's existing generation, runtime, validation, storage and export owners. Reuse one canonical owner per domain; do not create parallel prompt compilers, schedulers, scene graphs, asset registries or simulation loops.
4. **Adopt only web-compatible capabilities.** First candidates for evaluation are deterministic game-spec/planning, bounded gameplay/runtime capabilities, and asset validation that directly improve QEngine's existing browser-game workflow. Android/Kotlin, portable-core and WASM adoption is deferred until a concrete web requirement and compatibility evidence exist.
5. **Preserve explicit constraints.** User prompt, target platform, device budget, exclusions and accepted output format remain authoritative. Capability routing must not silently change the requested target or add unnecessary generation tasks.
6. **Keep fallback deterministic.** Existing QEngine generation remains available if the Mungil adapter is disabled, unavailable, incompatible or rejects a request.
7. **Validate artifacts, not declarations.** Check actual returned bytes, signatures, sizes, schema, provenance, safe paths and browser-playability before accepting generated output. Never treat a provider status or artifact URL as proof of a valid playable result.

## Adoption and release gates

- **Rights gate:** no Mungil source, assets, binaries or bundled files may be copied, vendored, redistributed or published until the upstream license/permission is confirmed. The inspected repository did not expose a LICENSE, LICENSE.md or COPYING file. Obtain explicit rights/permission or a suitable license before source adoption.
- **Maturity gate:** Mungil's live status document labels release disposition HOLD and records material incomplete capabilities and production/security gaps. Do not treat its deployment, UI, roadmap or declared features as production certification.
- **Canonical-owner gate:** inspect source and tests on both current main branches before choosing a subsystem. Prefer a small, isolated adapter over a bulk merge or wholesale branch merge.
- **Contract gate:** define versioned request/response schemas, limits, cancellation, timeout, error normalization, resource budgets and compatibility behavior before connecting runtime calls.
- **Security gate:** validate all untrusted input and output server-side; preserve QEngine's existing auth, rate limits, origin controls, provider-secret boundaries and safe HTML/iframe handling. No client-side secrets or arbitrary native/script execution.
- **Quality gate:** add focused unit, integration and regression tests; run QEngine build, lint and browser E2E on the exact PR head. Verify the existing UI screenshots/flows remain unchanged at mobile and desktop viewports.
- **Release gate:** do not claim live integration or production readiness until the selected capability is actually wired, tested, deployed in an authorized environment and observed.

## Acceptance criteria

- No new permanent UI elements, navigation entries, tabs, panels or settings are introduced by the integration.
- Existing QEngine visual identity and primary user flows remain unchanged.
- Mungil capabilities are called only when required by the current task.
- One canonical owner exists for every adopted domain.
- Existing QEngine behavior remains functional when Mungil integration is disabled.
- Unsupported or failed engine operations do not corrupt the current project or discard valid partial results.
- Tests prove request bounds, validation, fallback, cancellation/error handling and playable output acceptance.
- Documentation distinguishes implemented, tested, deployed and production-verified behavior.

## Current disposition

The implementation now includes a bounded, opt-in QEngine planning adapter backed by an adaptation of one user-authored MungilEngine concept-analysis module. It does not connect to the Mungil deployment, alter QEngine UI or execute Mungil production tasks. QEngine remains the sole generator and playable-HTML acceptance owner. No Mungil compiler, bytecode/runtime, provider execution, asset pipeline, binary or UI has been adopted. The inspected upstream root does not expose LICENSE/LICENSE.md/COPYING; third-party contributions, dependencies and assets therefore remain subject to separate rights/provenance review.

## Stage 1 — capability inventory and canonical-owner mapping (13 December 2026)

### QEngine owners (keep authoritative)

| Domain | Current QEngine owner / behavior | Integration rule |
|---|---|---|
| Product UI and user workflow | `src/App.tsx`, `src/components/PromptStudioView.tsx`; existing generator, prompt studio, progress, workspace/preview and export flow | QEngine remains the only UI. No Mungil Studio UI, tabs, selectors, dashboards or permanent controls. |
| Browser generation | `server.ts`: `runGameGenerationPipeline`; `POST /api/games/generate` and `/api/games/generate-stream` | Preserve this as the fallback and current execution owner. Any future Mungil call stays behind the existing server workflow. |
| Browser artifact acceptance | `sanitizeHtmlGame` validates a complete self-contained HTML document and parses inline scripts; generation schema is selected by browser target | Mungil planning metadata must never be treated as a playable artifact. Existing HTML acceptance remains required. |
| Refinement and speech | `POST /api/games/refine`, `POST /api/games/tts` | No replacement or duplicate routes without a demonstrated gap. |
| Optional Godot source workflow | Existing `/api/godot/*` endpoints and current export surfaces | Keep separate and optional; native builds remain out of this integration's scope. |

### MungilEngine capability candidates (do not duplicate owners)

| Mungil capability | Evidence in upstream main | Potential role behind QEngine | Decision |
|---|---|---|---|
| Concept interpretation | `src/engine/conceptIntelligence.ts`, imported by the adaptive planner and production compiler | Deterministic intent/provenance analysis before generation | Candidate for a server-side planning adapter, only after rights and behavior/fixture review. |
| Adaptive planning | `src/engine/adaptiveGamePipeline.ts`: 2D/2.5D/3D, gameplay mode, projection, asset requests, performance/platform decisions; exports `createAdaptiveGamePlan` and `validateAdaptiveGamePlan` | Propose a bounded plan for an existing QEngine browser request; map only supported web capabilities | Candidate. Never silently change the user's target or expand to unsupported 3D/runtime features. |
| Provider-neutral generation contract | `src/engine/generationContracts.ts`: schema version 1.0.0, bounded request/response validators and byte-verification helper | Inspiration for a versioned internal adapter envelope and explicit partial/unsupported status | Reuse concepts first; no wholesale manifest or source import. Verify actual byte-level path per provider before claiming acceptance. |
| Production compiler | `src/engine/gameProductionCompiler.ts`: builds prompt tasks and an `ExecutableAssetGraph`; explicitly says it owns planning metadata, not asset bytes, provider execution, scene runtime or simulation | Candidate for deterministic task decomposition | Planning only; not a game generator, asset executor or proof of playable output. |
| Asset contract / live bridge | `src/engine/canonicalContracts.ts`, `src/engine/liveAssetBridge.ts`: canonical asset classes, size ceilings, gameplay slots and binding validation | Future asset compatibility boundary if QEngine gains a real asset import/runtime target | Defer. QEngine's current self-contained HTML path does not establish parity with Mungil's asset registry/slots. |
| Multi-agent/provider/media execution | Existing Mungil providers, media adapters and multi-agent studio | Possible future capability-specific adapter | Defer until each adapter, artifact bytes, cost/privacy policy, cancellation and target-specific acceptance are independently proven. |
| Android/Kotlin, portable C99, WASM and desktop | Separate upstream platform/runtime boundaries | None in current QEngine web/PWA phase | Explicitly out of scope. |

### Evidence and constraints

- Upstream compiler tests cover prompt-to-GameSpec/generation-contract compilation, bounded graph validation, canonical asset binding rejection, adaptive planning and multi-agent propagation. These tests prove those focused contracts, not provider execution or end-to-end playable acceptance.
- Upstream `docs/ROADMAP_AND_STATUS.md` records release disposition **HOLD**. It states external art/audio/model asset nodes remain pending and arbitrary 3D blueprint event execution is not connected.
- Upstream Issue #382 remains OPEN for production-grade prompt-generator execution and acceptance. It specifically distinguishes prompt profiles/contracts from provider execution, actual artifact bytes, repair and playable end-to-end verification.
- The two repositories have materially different dependency baselines (for example React, Express, Vite and Google GenAI versions). Do not merge package manifests or lockfiles wholesale. Upstream status also records a stale/mismatched Bun lockfile.
- No upstream `LICENSE`, `LICENSE.md` or `COPYING` was found at the inspected MungilEngine main root. This is a hard rights gate: no upstream source, assets, binaries or copied implementation may be vendored or redistributed until the owner confirms applicable license/permission.
- Current source comparison is read-only. No QEngine UI, runtime source, dependency, provider, route or build configuration was changed in this stage.

### Stage 1 outcome

**Recommended first integration slice:** a pure, deterministic, server-side planning/normalization boundary that may consume a prompt and QEngine's already-selected browser target, then returns a bounded plan/provenance/task proposal. QEngine's current generator remains the sole execution and playable-HTML owner. This is an architecture candidate, not an implementation approval: rights clearance, exact source/test review, an adapter schema, supported-capability mapping, resource limits and fallback tests are still mandatory.

**Do not integrate yet:** Mungil Studio/UI, its full runtime/asset registry, media provider execution, Android/Kotlin, C99/WASM, desktop packaging, or any dependency/lockfile wholesale.

**Validation status:** source/document inspection only. No source integration or tests/build/E2E/visual regression were run in this stage.

## Stage 2 — QEngine-owned headless adapter contract

A standalone, versioned adapter contract is defined in [MUNGIL_ENGINE_ADAPTER_CONTRACT.md](MUNGIL_ENGINE_ADAPTER_CONTRACT.md). The current runtime slice adapts one user-authored MungilEngine concept-analysis module into QEngine's server boundary, replacing its bytecode checksum dependency with Node SHA-256. It is opt-in, disabled by default, and adds no route or UI. QEngine remains the sole generator and playable HTML validator. Broader source, dependency, asset or runtime adoption remains subject to separate rights/provenance and compatibility review.

## Exact-head CI verification — documentation-only state

- PR head checked: `dc612a3267a01f96142a401d109f3d92ddccdadb`.
- GitHub Actions workflows completed successfully: **Validate QEngine Web**, **Secret scanning**, and **QEngine Web E2E**.
- This is evidence that the current documentation-only PR head passed those repository workflows. It is not runtime adapter verification, and no adapter source code has been added.
- The MungilEngine repository and QEngine repository are both owned by the same GitHub account and the connected account has repository admin permissions. This is useful ownership/access context, but it does not itself establish copyright provenance or a license for every source file, third-party contribution, dependency, or asset. The upstream license/rights gate therefore remains explicit until the applicable rights are confirmed.
 

## Stage 3 — concept intelligence and bounded planning integration (13 December 2026)

**Implemented in the existing QEngine server workflow; opt-in and disabled by default.**

- Adapted the user-authored MungilEngine `src/engine/conceptIntelligence.ts` into `server/conceptIntelligence.ts`, with its relevant regression tests adapted into `server/conceptIntelligence.test.ts`.
- The deterministic analyzer covers game/character/hybrid/unknown intent, genre, mechanics, visual styles, platform mentions, dimensions, offline/FPS constraints, conflicts, ambiguities, missing information, completeness and quality scores.
- Replaced the original checksum dependency on Mungil `bytecode.ts` with Node SHA-256; no bytecode VM, runtime, compiler, provider, asset pipeline, UI or binary is imported.
- The planning adapter emits hints only for browser prompts within the analyzer's 4,000-codepoint limit, not truncated, with game/hybrid intent, exactly one explicit 2D dimension and no detected conflicts. 2.5D (no separate QEngine execution mode), 3D, unspecified/ambiguous dimensions, unknown or character-only intent, truncated prompts, conflicting constraints, Godot requests and disabled/malformed requests retain QEngine's existing generation path.
- The feature flag `QENGINE_MUNGIL_PLANNING_ENABLED` remains false by default. Hints are capped at 2,400 characters, advisory only, and never represent generated assets, executed tasks or playable output.
- Source provenance: visible commits for the adapted concept module and its tests are authored by the user's GitHub account, and the user previously confirmed permission to adapt code they own. The inspected upstream root did not expose LICENSE/LICENSE.md/COPYING; no third-party contributions, dependencies or assets were adopted.
- The original prompt, selected target, QEngine output validation and existing UI remain authoritative. No React component, CSS, navigation, route response schema, dependency version or lockfile was changed.

## Stage 4 — request lifecycle and regression verification (13 December 2026)

- Added `server/requestLifecycle.ts` to isolate transient retry, abort-aware backoff and abort-reason normalization.
- Added `server/requestLifecycle.test.ts` covering bounded retries, non-transient failure behavior, cancellation during backoff, already-aborted requests and timeout normalization.
- The generation pipeline now has a 180-second overall deadline and each streamed generation attempt has a 75-second deadline. Timeout aborts the SDK client-side stream rather than merely rejecting a Promise race.
- Client disconnects propagate through the existing non-streaming and SSE endpoints to generation, optional web research, and Godot embedding calls. Retry backoff stops when the request is cancelled.
- The Godot source index accepts an optional signal for its two embedding calls; existing callers remain compatible because the argument is optional.
- The Google Gen AI SDK's documented abort behavior is client-side only; it does not promise provider-side processing or billing cancellation. No stronger claim is made.
- All current CI gates must pass on the final PR head. The browser E2E suite checks desktop/mobile, offline behavior, exported Godot fixture validation and Lighthouse thresholds; it does not by itself prove a live production Gemini generation.
- Visual identity, layout, navigation, route response schema, dependency versions and lockfiles remain unchanged.

## Remaining acceptance and release gates

- Verify every workflow on the exact final PR head, including Docker build/smoke, browser E2E, Lighthouse and Secret Scanning.
- Keep `QENGINE_MUNGIL_PLANNING_ENABLED=false` until an authorized environment has a deliberate enablement decision and monitoring.
- Do not call this full MungilEngine runtime integration: no upstream planner/compiler/provider/runtime code has been adopted, no task graph is executed and no asset bytes are generated by this helper.
- Obtain appropriate rights/provenance clearance before copying or vendoring any MungilEngine source, assets or binaries. Same-account repository ownership is not blanket clearance for third-party contributions or dependencies.
- Deployment, live Gemini generation verification and production observation remain separate release gates; they are not implied by CI success.


## Final delivery boundary — 13 December 2026

- The QEngine-owned implementation slice, deterministic unit tests, real Express HTTP route integration tests, request cancellation coverage, provider adapter tests, artifact acceptance tests, and MCP protocol/security tests are committed on this branch.
- Exact final head `75689ca6f43c55004fad060193a9767a07f95457` passed all five CI workflow types: Validate QEngine Web, QEngine Web E2E, QEngine Agent API Container, QEngine MCP Bridge, and Secret Scanning. The deterministic planning/provider/auth/artifact suite reported 44/44 passing.
- HTTP integration tests use a deterministic mocked OpenAI Responses API. They verify routing, validation, planning hint eligibility/fallback, authentication and disconnect cancellation; they do not claim live model credentials, provider billing, generated-game runtime quality, or physical-device acceptance.
- The planner is opt-in and remains disabled by default. Only explicit, unambiguous 2D browser requests are eligible; 2.5D, 3D, unspecified, ambiguous, conflicting, malformed, truncated, Godot and disabled requests preserve the canonical QEngine path.
- No MungilEngine Studio UI, runtime, compiler, bytecode, provider execution, asset pipeline, source binaries or third-party dependencies have been copied. The adapted concept analyzer is limited to user-authored material for which the user confirmed adaptation permission; no blanket license for third-party contributions is inferred.
- Hosting, public deployment, production secrets, live Gemini/OpenAI smoke tests, ChatGPT app connection and physical Android-device checks are explicitly outside this repository-only phase. The MCP service is implemented and tested but remains unhosted. Owner-managed Google AI Studio/server configuration is a separate follow-up.
- QEngine UI, navigation, CSS, route response schemas and dependency/lockfile versions were not changed by the headless planning integration. Browser/PWA remains the active product scope; native Android/desktop builds remain deferred.


## Universal Game Intelligence roadmap

The staged Mungil Engine 2.0 program is governed by [Mungil Engine 2.0 — Universal Generative Game Intelligence](MUNGIL_ENGINE_2_UNIVERSAL_GAME_INTELLIGENCE_ROADMAP.md). It expands capabilities only through versioned contracts and evidence-backed implementation. The current concept-analysis adapter must not be described as a full Mungil runtime, neural embedding model or world model. All program work uses one working branch and one consolidated PR; see tracking issues #20–#28. Hosting, production server configuration and native Android/desktop builds remain out of scope.


## P8 mock-provider artifact acceptance — 13 December 2026

The secured DNA agent API now has a deterministic mock-provider integration path:

- A valid mock response containing a self-contained HTML5 canvas game is accepted by the existing static HTML artifact sanitizer and returned with validation metadata.
- A mock response whose inline script attempts external network access is rejected; unsafe HTML is not returned as a generated artifact.
- The agent API remains opt-in behind `QENGINE_UNIVERSAL_DNA_ENABLED=false` by default, authenticated and rate-limited. Test-only forwarded client addresses isolate rate-limit fixtures; production rate limits are unchanged.
- Exact code head `8cfcd7725366a397892bb8c800716ae0354a7015` passed the four workflow runs and five required CI jobs, including the root build/typecheck/lint/unit suite, API container smoke, browser desktop/mobile/game/offline E2E, Lighthouse/Web Vitals and secret scanning.

This is evidence for the HTTP → provider-response → static-sanitizer path. It is not evidence of a live provider call, a browser executing and playing a DNA-generated artifact, or production/physical-device acceptance. Those remain explicit release gates.
