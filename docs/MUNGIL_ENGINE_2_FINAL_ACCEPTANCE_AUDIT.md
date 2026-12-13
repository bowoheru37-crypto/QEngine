# Mungil Engine 2.0 — Final Acceptance Audit

**Audit date:** 2026-12-13  
**Branch:** `feat/mungil-engine-2-universal-game-intelligence`  
**Pull request:** [#29](https://github.com/bowoheru37-crypto/QEngine/pull/29)  
**Disposition:** **Not ready to merge** — implementation foundations and CI are green, but several issue acceptance criteria intentionally remain unimplemented or lack evidence.

This audit separates delivered contract/analysis foundations from runtime capabilities and external prerequisites. A passing CI run is not evidence for an unimplemented feature.

## Exact-head CI evidence

Head audited: `d3a95f074fb685b0a7fc37b67ee283c7218c2435`

| Check | Run | Result |
|---|---:|---|
| Secret scanning | 49100752781 | Pass |
| Validate QEngine Web (Prompt Studio static checks; root React production build/PWA checks and 145 deterministic tests) | 49100752762 | Pass |
| QEngine Agent API Container smoke test | 49100752790 | Pass |
| QEngine Web E2E (Chromium desktop/mobile, PWA, Godot headless validation, Lighthouse and Web Vitals) | 49100752795 | Pass |

The E2E run verifies the secured mock-provider DNA plan/generate path, sanitized self-contained HTML in Chromium, and Start/Collect score progression. It does not establish live-provider quality, real physics/AI simulation, broad physical-device/assistive-technology coverage, or production deployment. All five required check-runs, including Prompt Studio static checks, completed successfully on this exact head.

## Latest verified baseline before this implementation commit

The previous PR head `78b4a244544dd34028600afd46a5719a952c8001` completed all five required
checks: Secret scanning (49098872642), Validate QEngine Web (49098872705), QEngine Agent API
Container (49098872652), and QEngine Web E2E (49098872663). Job-level results included successful
Prompt Studio static checks, root React production/PWA checks, API container smoke tests and
Chromium desktop/mobile E2E. The source changes in the following commit require a new exact-head
CI validation before they can be considered accepted.

## Issue acceptance matrix

| Issue | Delivered evidence | Remaining acceptance gates | Disposition |
|---|---|---|---|
| #20 P0 baseline, provenance and rights | Existing QEngine owners and adapter boundaries documented; no unverified upstream runtime/assets imported; web CI and E2E evidence recorded. | Complete capability inventory with owners/dependencies/test evidence; full rights clearance for any third-party reuse; baseline audit across all requested areas. | Partial; rights gate remains external/unverified. |
| #21 P1 Universal Game DNA | Versioned TypeScript contract, structural/graph validation, provenance, Concept Locks, legacy migration, four dimension/genre fixtures, canonical deterministic serialization, bounded feature-axis/tag validation and field-level weighted-tag diagnostics. | Consumer integration and deterministic serialization review across all real consumers; broader schema completeness and unknown-field policy. | Foundation implemented; partial. |
| #22 P2 semantic understanding | Deterministic offline heuristic, provider-neutral interfaces, bounded inputs, cancellation, multilingual/conflict/empty-input/provider-failure tests, official-SDK Gemini adapter, source spans with scoped lexical confidence, tamper-evident source checks and vector magnitude/normalization validation. | Live Gemini provider smoke with owner-configured credentials; calibrated semantic confidence and broader source-span coverage for inferred constraints; production provider quality evaluation. | Foundation implemented; partial/provider-dependent. |
| #23 P3 latent variation | Seeded bounded feature perturbation/interpolation, vector compatibility checks, hard-lock protection and regression-tested diversity/fidelity diagnostics covering every perturbed experience, art, music, VFX and camera feature; camera distances are range-normalized. | Cross-provider embedding alignment; richer candidate lineage/search; semantic/structural/visual/mechanical fidelity and diversity evaluation; near-duplicate rejection evidence. | Foundation implemented; partial. |
| #24 P4 design intelligence | Compositional genre/mood/world/camera/art/audio-visual contract; typed cross-modal event/cue contracts with bounded validation, source-channel coherence diagnostics, and channel-specific provider-neutral image/audio prompt export. | Runtime event subscription/execution, actual provider execution, generated asset quality and synchronization/playback evidence remain unverified. | Foundation implemented; partial. |
| #25 P5 character/physics | Hierarchical state/movement/animation contract validation, reachability/cycle checks, physics bounds and capability/fallback diagnostics. | Actual animation and physics runtime; event consistency in a live runtime; pause/resume, collision and device-input runtime tests; performance/fixed-step evidence. | Analysis foundation only; partial. |
| #26 P6 gameplay/AI/world | Mechanic dependency graph, loop completeness, AI planning bounds, typed world-system metadata and dependency validation. | Deterministic AI execution; actual world simulation; measurable playable loops with failure/recovery/progression; reproducible resource-budget fixtures. | Analysis foundation only; partial. |
| #27 P7 interface/input/accessibility | HUD/action/input contract checks, device bindings/collision diagnostics, responsive metadata and accessibility coverage requirements. | Runtime input wiring/remapping; adaptive UI rendering; browser and assistive-technology accessibility audits; broader mobile/desktop workflows. | Analysis foundation only; partial. |
| #28 P8 generation and web artifacts | Secured opt-in plan/generate API, provider-neutral DAG/context, deterministic mock-provider integration, safe HTML artifact validation and Chromium Start/Collect interaction test. | Live-provider smoke and quality evaluation; real game-specific playability/physics/AI/UI/performance/accessibility checks; broader browser/device matrix; full source/project artifact handoff. | Mock-provider browser path verified; partial. |

## Release and scope gates

- **Rights:** the inspected upstream MungilEngine root did not expose a LICENSE/LICENSE.md/COPYING file. Do not copy upstream third-party code, assets, dependencies or binaries without separately verified rights. This PR does not claim blanket upstream clearance.
- **Live providers:** no production embedding or live generation provider smoke test is claimed. Mock provider tests are deterministic integration fixtures.
- **Runtime:** character animation, physics simulation, deterministic AI execution and world simulation are not implemented by the analysis contracts alone.
- **Accessibility and devices:** responsive metadata and static checks are not a substitute for runtime accessibility/assistive-technology and broad real-device testing.
- **Deployment:** hosting, production server setup, secrets and deployment are explicitly out of scope.
- **Native targets:** Android/desktop builds, APK/AAB and native runtime execution remain deferred.
- **Workflow retention:** the consolidation workflow inventories active and disabled workflows, archives its report before cleanup, and permits completion-triggered cleanup while preserving dry-run defaults for scheduled/push/manual-default execution. GitHub's `workflow_run` trigger requires the workflow file on the default branch, so it cannot become active until this PR is merged. The trigger's explicit workflow-name list must be updated when workflows are added or renamed. No historical runs were deleted during this audit.

## Merge decision

**Do not mark this PR ready or merge solely because the current CI is green.** The code is a verified foundation, not the full Universal Generative Game Intelligence runtime described by the broad program vision. Keep the PR draft until the owner explicitly narrows acceptance to the documented foundation or the remaining gates receive implementation/evidence. Preserve the single branch and single PR policy.


## CI diagnostic compatibility fix

The first run on `1843fc519617ab40554e5f5511b50d0af134d238` executed 133 tests: 132 passed and one existing assertion failed because weighted-tag validation reported an invalid weight at the containing tag path. The validator now reports precise `experience.moods[0].weight` field-level diagnostics. On exact head `dc81cffbfe8fdac3c9d42f8b4bf79db7b069738a`, the complete deterministic suite passed **134/134 tests**, and all five required CI check-runs passed. The initial failure remains recorded as historical evidence; it is not represented as a passing run.


## Follow-up implementation — provider-neutral asset prompt exports

The latest source change adds `composeDesignPromptExports` and acceptance tests. It produces
deterministic image/audio prompt text only from authored Game DNA fields, records exact source
paths, returns no prompt when relevant source material is absent, exposes target capabilities
explicitly declared unsupported, and always marks provider capability as not evaluated. It
never calls an asset provider and always sets `artifactGenerated: false`. Exact-new-head CI is
required before this follow-up is accepted.


## Follow-up implementation — Gemini embedding adapter

Added `server/geminiEmbeddingProvider.ts` using the repository's existing `@google/genai`
dependency and the documented `models.embedContent` interface with
`gemini-embedding-001`. The adapter uses a configurable, bounded output dimension (default 768),
normalizes vectors locally, binds each vector to the input source checksum, supports request
cancellation, and returns generic errors without exposing provider response details. The test
suite injects a fake SDK client and never contacts a live endpoint or stores credentials.
A real provider smoke test remains open because it requires owner-controlled API configuration.


## 2026-12-13 — Persistent continuity protocol and current execution checkpoint

- Added mandatory session-start, work-batch, evidence-record and resumable-handoff procedures to the roadmap. The roadmap is the canonical phase/dependency plan; issues #20–#28 own acceptance progress; PR #29 owns consolidated delivery and merge gating; the development log is append-only chronological history; this audit owns evidence-based disposition; CI artifacts own machine-generated results.
- Updated all nine open tracking issues (#20–#28) with an explicit current partial/open disposition, issue-specific remaining acceptance gates, links to canonical records, single-branch/single-PR delivery rules, and instructions to resume from the latest verified checkpoint rather than repeat completed work. Original acceptance checkboxes remain unchanged; no issue was closed.
- Updated PR #29 with the continuity/evidence discipline, exact-SHA CI rule, current checkpoint and immediate resume action. PR remains draft and unmerged.
- The continuity protocol requires each meaningful batch to record issue IDs, objective, changed paths, decisions, dependencies, exact commit SHA, actual test commands/results, workflow/run IDs and job conclusions, evidence links, blockers and next actionable task. Historical failures and superseded results must be preserved, not erased.
- Documentation commits establishing this protocol: development log 3e4934fb840e317605cdf62b763e6ccc836bf788; roadmap 0b63a964f771c1d5feb59c259816417287d8e6a3. The roadmap update became the current branch head when this audit entry was prepared.
- Exact-head CI on 0b63a964f771c1d5feb59c259816417287d8e6a3 was still running at inspection: Secret scanning passed (49100600917); Validate QEngine Web (49100600947) and QEngine Agent API Container (49100600990) were in progress; QEngine Web E2E (49100600965) was pending. No overall exact-head CI pass is claimed.
- No implementation acceptance state changed in this documentation batch. Issues #20–#28 remain open/partial; PR #29 remains draft. The next session must inspect the newest branch HEAD and completed CI, then resume the highest-priority unmet criterion beginning with #20 without repeating completed foundations.


## Follow-up implementation — source evidence and scoped heuristic confidence

The deterministic concept analyzer now attaches exact match spans to each lexical signal. Offsets
are explicitly relative to `normalizedPrompt` and measured in UTF-16 code units, so normalization
cannot be mistaken for offsets into the raw source string. Each signal carries a confidence value
of 1.0 only for literal token-boundary detection, with the scope and method named explicitly;
this is not a probability that the inferred game intent is correct.

Exact code head `d3a95f074fb685b0a7fc37b67ee283c7218c2435` passed **145/145 deterministic tests**
and all five CI checks, including Chromium desktop/mobile E2E, PWA, Godot headless validation,
Lighthouse and Web Vitals. Live Gemini smoke and calibrated semantic confidence remain open.


## Exact-head validation — 2026-12-13

**Validated source head:** `fa6114ee16c86a49d737ce2a2e1476f03b8664ed` (branch feat/mungil-engine-2-universal-game-intelligence, PR #29).

| Check | Run | Result |
|---|---:|---|
| Secret scanning | 49101389512 | Pass |
| Prompt Studio static checks | 49101389534 | Pass |
| Root React production build, typecheck, PWA and Docker smoke | 49101389534 | Pass |
| Headless Agent API container and authenticated health | 49101389509 | Pass |
| Chromium desktop/mobile E2E, PWA, game/offline, Godot headless and Lighthouse | 49101389526 | Pass |

The deterministic planning/intelligence test command reported **148 passed, 0 failed**. Lighthouse measured Performance 92, Accessibility 100, Best Practices 100 and SEO 100; Web Vitals were LCP 2,718 ms, CLS 0.004 and TBT 0 ms. The Lighthouse artifact is available from run 49101389526 as artifact ID 16670634260.

The latest P2 source-evidence validation rejects tampered spans, mismatched matched text/token boundaries and altered lexical-confidence metadata. The Gemini adapter output dimensionality is bounded to its documented range. These changes were validated with deterministic injected/mock provider tests only; no live Gemini request or owner credential was used.

**Disposition remains partial.** P0 rights clearance is still unverified. P2 live provider smoke and calibrated semantic quality remain outstanding. P3 near-duplicate rejection, candidate lineage and empirical fidelity/diversity evaluation remain outstanding. P4 actual provider asset generation/runtime integration remains outstanding. P5–P7 require runtime implementation and evidence beyond static contracts. P8 still needs owner-authorized live-provider/game-quality and fuller project artifact handoff. No hosting/deployment or native Android/desktop deliverable is in scope. PR #29 stays draft; issues #20–#28 stay open.

Non-blocking CI warnings observed: Docker BuildKit flagged Firebase client configuration ARG/ENV names as possible sensitive-data patterns; GitHub Actions emitted Node.js 20 and transitive punycode deprecation warnings. These did not fail checks and should be reviewed separately without misclassifying public Firebase client configuration as a server secret.


## P0 repository capability, ownership and rights inventory — 2026-12-13

This inventory distinguishes logical code ownership from human maintainer assignment. “Owner” below means the existing QEngine subsystem that remains authoritative; no individual maintainer or CODEOWNER is inferred.

| Capability | Canonical owner and paths | Key dependencies / boundary | Test and CI evidence | Disposition |
|---|---|---|---|---|
| QEngine product UI and Prompt Studio | `src/App.tsx`, `src/components/PromptStudioView.tsx`, `src/components/ArcadeView.tsx`, `apps/qengine-prompt-studio/` | React/Vite app and existing Firebase/browser integration; no Mungil UI adopted | Prompt Studio static checks, root React build/PWA, Playwright browser E2E | Existing UI preserved; no new Mungil UI |
| Existing generation/API workflow | `server.ts`, `server/aiProvider.ts`, `server/requestLifecycle.ts` | Express; existing provider SDK routing; cancellation, deadlines and bounded retry remain QEngine-owned | `server/agentApi.integration.test.ts`, `server/aiProvider.test.ts`, `server/requestLifecycle.test.ts`; Agent API container smoke | Canonical generation owner; adapter remains opt-in |
| Agent authentication and rate limits | `server/agentAuth.ts`, route middleware in `server.ts`, `tests/shared-rate-limit.integration.mjs` | Server-side API key boundary and configured shared Redis rate limiter; never expose credentials to browser | Unauthorized/authenticated health checks; cross-instance Redis test (8 requests allowed, 9th blocked) | API boundary verified in CI; production credential/configuration review remains separate |
| Universal Game DNA and semantic analysis | `server/universalGameDNA.ts`, `server/universalGameDNAMigrations.ts`, `server/semanticUnderstanding.ts`, `server/geminiEmbeddingProvider.ts` | Node crypto checksums; provider-neutral adapter; official `@google/genai` SDK only when explicitly configured server-side | DNA/migration/semantic/Gemini mock tests included in 148-test planning suite | Contracts and deterministic/mock paths verified; no live Gemini request |
| Latent variation and design intelligence | `server/latentVariation.ts`, `server/designIntelligence.ts` | Depends on canonical Game DNA and seeded deterministic helpers; no separate runtime or asset store | Variation/design regression tests in 148-test planning suite | Analysis foundation; candidate lineage, near-duplicate rejection and empirical fidelity still missing |
| Character, gameplay/world and interface analysis | `server/characterIntelligence.ts`, `server/gameplayIntelligence.ts`, `server/interfaceIntelligence.ts` | Depends on canonical Game DNA and declared runtime capabilities; does not execute physics, AI or adaptive UI | Three analyzer test suites in 148-test planning suite | Contract analysis only; runtime execution and accessibility/device evidence remain missing |
| Generation orchestration and artifact acceptance | `server/universalGameOrchestrator.ts`, `server/mungilGenerationWorkflow.ts`, `server/gameArtifact.ts` | QEngine-owned quality gates and sanitizer; provider generation is a separate explicit step; generated HTML is untrusted until sanitized | Orchestration/workflow/artifact/API tests; Chromium mock-provider game Start/Collect E2E | Mock browser path verified; live-provider quality and full source-project export remain open |
| Godot source archive and import | `Compressedfile.zip`, `engine/godot/`, `SOURCE_ARCHIVES.md`, `.github/workflows/import-godot-source.yml` | Supplied Godot 4.8.0 RC source; SCons/C++ source toolchain; `THIRD_PARTY_NOTICES.md` records upstream MIT terms | Import workflow history and Godot 4 headless project validation in E2E | Source retained; no native Android/desktop build or deployment in this scope |
| CI, security and retention automation | `.github/workflows/*.yml`, `.github/workflows/workflow-run-consolidation.yml`, `docs/operations/WORKFLOW_RUN_CONSOLIDATION.md` | GitHub Actions; retention workflow requires `actions: write` and `contents: read`; workflow_run triggers require definition on default branch | Secret scan, static/build, API container, E2E, Lighthouse; retention workflow itself is staged but default-branch activation is pending | CI verified on PR; automatic retention is not yet active on default branch and no old runs were deleted |

### Rights and provenance findings

- QEngine root `LICENSE` contains CC0 1.0 text. It is not treated as proof that every bundled archive, imported contribution, dependency, binary or third-party asset is covered by that declaration.
- `THIRD_PARTY_NOTICES.md` identifies the supplied Godot Engine source as MIT-licensed and points to the upstream license. Preserve that notice and review bundled subcomponents/notices independently.
- Direct inspection of the upstream `bowoheru37-crypto/MungilEngine` main root returned HTTP 404 for `LICENSE`, `LICENSE.md` and `COPYING`. Its `README.md` and roadmap are present, but no repository-wide license was found at those conventional paths.
- QEngine's `THIRD_PARTY_NOTICES.md` and `SOURCE_ARCHIVES.md` explicitly say the supplied MungilEngine plugin pack does not declare a license and requires permission before public redistribution.
- The only adapted Mungil source is the user-authored `src/engine/conceptIntelligence.ts` module and its related tests, as recorded in `docs/MUNGIL_ENGINE_ADAPTER_CONTRACT.md` and `docs/MUNGIL_ENGINE_INTEGRATION.md`. Prior permission to adapt that user-authored material is recorded; it does not extend to third-party contributions, plugin pack contents, dependencies, assets or binaries.
- No wholesale upstream Mungil runtime/compiler/provider/asset code or dependency manifest was imported. No unverified Mungil assets or binaries were added.

**P0 disposition: PARTIAL.** The capability/owner/dependency/test-evidence map is now recorded across this audit and `docs/MUNGIL_ENGINE_INTEGRATION.md`. Full acceptance still requires a rights/provenance decision for any further third-party reuse, a named human ownership/maintenance assignment where repository governance requires one, and any remaining baseline evidence not exercised by the current web-focused CI. Do not treat the QEngine root CC0 file as blanket clearance.


## P2/P3 integrity hardening and exact-head validation — 2026-12-13

**Validated source head:** `1577bc106066cfe26a9a4a52b5f03fbbd6d763b1`.

P2 now rejects zero-magnitude vectors and false `normalized: true` claims (unit-norm tolerance 1e-3). Optional invalid providers retain heuristic analysis with a warning; required provider policy fails closed.

P3 now exports deterministic `fingerprintVariation` and `selectDistinctVariations`. Candidate selection is bounded to 100, validates candidate DNA and hard Concept Locks, records parent identity/source checksum/seed, and rejects insufficient base diversity, exact duplicates and feature-space near duplicates. The default threshold is a configurable numeric/tag feature-space heuristic; it is not learned semantic similarity and has not been calibrated against human/gameplay evaluations.

Exact-head CI passed:
- Validate QEngine Web: `49102206863` (Prompt Studio static checks, root build/typecheck/PWA/security, 152-test planning suite and Docker smoke).
- Agent API Container: `49102206877`.
- Chromium desktop/mobile E2E: `49102206948` (38 legacy PWA tests, 10 root mobile/game/offline tests, Godot 4 headless validation, Lighthouse).
- Secret scanning: `49102206892`.
- Planning/intelligence tests: **152 passed, 0 failed**.
- Lighthouse: Performance 87, Accessibility 100, Best Practices 100, SEO 100; LCP 3,156 ms, CLS 0.004, TBT 0 ms; artifact ID `16671367245`.

**Disposition remains partial.** P2 live provider smoke/calibrated semantic quality remains open. P3 cross-provider embedding alignment and empirical semantic/structural/visual/mechanical fidelity/diversity evaluation remain open; the new duplicate filter is only a feature-space gate. P0 rights remains partial. PR #29 remains draft; issues #20–#28 remain open.


## P4 cross-modal event contract and exact-head validation — 2026-12-13

**Validated source head:** `f19eaf2d10c0412041fb23c48272ab6ef34c72d1`.

Universal Game DNA now supports optional typed cross-modal events with a stable event id, trigger and bounded cues for camera, music, ambience, sound effects, voice, VFX and lighting. Validation limits events to 64, cues to 16 per event, trigger/action strings to 160 characters, intensity to [0,1] and duration to integer milliseconds within 60 seconds. Existing `synchronizationEvents` strings remain supported for compatibility.

Design coherence now reports event/cue counts and warns when a cue has no corresponding authored channel source. Provider-neutral image and audio prompt exports include only the relevant visual/audio cue channels, with source paths preserved. This is a descriptive contract; no browser/Godot event runtime has been implemented or claimed.

Exact-head CI passed:
- Validate QEngine Web: `49103135357` (Prompt Studio static checks, production build/typecheck/PWA/security, planning suite and Docker smoke).
- Agent API Container: `49103135365`.
- Chromium desktop/mobile E2E: `49103135384` (38 legacy PWA tests, 10 root mobile/game/offline tests, Godot 4 headless validation and Lighthouse).
- Secret scanning: `49103135368`.
- Planning/intelligence tests: **155 passed, 0 failed**.
- Lighthouse: Performance 93, Accessibility 100, Best Practices 100, SEO 100; LCP 2,708 ms, CLS 0.004, TBT 0 ms; artifact ID `16671164659`.

The first event-contract CI attempt exposed a TypeScript narrowing issue for untrusted `durationMs`; the follow-up test run exposed a missing event in the prompt-export test fixture. Both were corrected in subsequent commits and the exact final head above passed. The failed runs remain in workflow history as diagnostic evidence.

**Disposition remains partial.** P4 still needs a real runtime adapter that subscribes to gameplay triggers and executes synchronized camera/audio/VFX/lighting cues, plus provider-generated asset quality tests. P0 rights, P2 live provider smoke and P3 empirical fidelity/near-duplicate calibration remain open. PR #29 remains draft; issues #20–#28 remain open.


## Workflow retention safety correction — 2026-12-13

- Reviewed `.github/workflows/workflow-run-consolidation.yml` against the README and deletion policy.
- Found a destructive condition mismatch: the cleanup job could run after automatic `workflow_run` events, even though the README described automatic triggers as report-only and manual deletion as requiring `dry_run=false`.
- Corrected the cleanup condition so deletion is possible only on an explicit `workflow_dispatch` with `dry_run=false`. Push, schedule and `workflow_run` now produce archived inventory reports only. Manual dispatch retains its default dry-run behavior.
- Corrected README inventory wording: the workflow scans active and disabled workflows.
- Commits: workflow fix `bd94a55a013919538b99105f9b2be34ace7d3f29`; README correction `fc55e5802b670a8dab8fe45381cc216c870e85fb`; development log `4a0ea6eef1e0f7d7bd05baef4f3cbc07dc72a91c`.
- No historical Actions runs were deleted. This is a safety correction only; it does not close any Mungil acceptance gate.
- Exact final head `4a0ea6eef1e0f7d7bd05baef4f3cbc07dc72a91c` has no associated pull-request workflow runs or combined status at the time of this audit. Validation is therefore **pending/not run**, not passed. Recheck Actions before merge.
- PR #29 remains draft/open/unmerged; issues #20–#28 remain open/partial. Rights clearance and P2–P8 provider/runtime acceptance gates remain outstanding.


## Mungil Language v0.1 / WASM workbench — 2026-12-13

- Added a browser-local numeric DSL compiler, MGB1 versioned binary bytecode, bounded stack VM and minimal WASM MVP emitter; see `docs/MUNGIL_LANGUAGE_WASM_TOOLCHAIN.md`.
- Added workbench tab with source/bytecode import, imported-WASM compile validation (no instantiation), numeric preview and source/bytecode/WASM download.
- Tests are registered in `test:planning-adapter`; exact-head CI is pending and must be checked before acceptance.
- This is only a numeric-language v0.1 slice. Game scripting, scene graph, physics, graphics, assets (GLB/glTF/FBX/GIF), CAD/EDA, multiplayer, SDKs and native platforms remain roadmap items, not completed features.
- Issue #30 tracks the staged program; all changes remain on the existing branch and PR #29. No additional PR was created.
