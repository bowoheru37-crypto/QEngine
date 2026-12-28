# QEngine Visual Lexicon Ecosystem v1 — Execution Plan

- Date: 2026-12-28
- Status: implementation in progress; acceptance is evidence-gated
- Base: `main` at `d86052716b06577143fcc22fda04293c2aae2529`
- Branch: `feat/visual-lexicon-ecosystem-v1`
- Canonical specification: `docs/QENGINE_VISUAL_LEXICON_V2.md`
- Canonical implementation: `src/lib/visualLexicon.ts`
- Cross-cutting contracts: `docs/LOCAL_AI_GENERATION_CONTRACT.md`
- Related open issues: #22 (semantic prompt), #104 (camera/turnaround), #105 (procedural assets/audio), #109 (local AI memory/skills), #112 (mobile/security acceptance)

## Objective

Make the existing 170-term Visual Lexicon consistently influence the correct stages of prompt planning, offline generation, online creative variation, local diffusion prompt construction, PBR baking and asset export—while preserving a single canonical lexicon, prompt/runtime separation, user constraints, deterministic seeds, mobile budgets and capability honesty.

This plan extends the already merged PR #116 foundation. It must not recreate its delivered modules or reopen already accepted CI claims.

## Existing baseline verified from main

- `src/data/visual-lexicon-v2.json`: 170 terms, 15 categories, 147 promptable and 23 runtime-only terms, five conflict groups, ten presets, and tier runtime budgets 28/55/110.
- `src/lib/visualLexicon.ts`: validation, prompt-term selection with a bounded knapsack, runtime budget selection, negative prompt fragments, preset selection and Godot support metadata.
- `server/creativeVariation.ts`: online prompt/art-direction plan uses lexicon terms and runtime plan.
- `src/lib/offlineGameGenerator.ts`: offline game plan records lexicon preset/tier/prompts/term IDs/runtime budget.
- `src/lib/localDiffusion.ts`: role-aware local diffusion prompts use lexicon selection.
- `src/lib/bakeTextures.ts` and `src/components/AssetStudioView.tsx`: seeded PBR map bake and existing asset-store/graph persistence.
- `src/lib/cameraDirections.ts`, `src/lib/constructiveDrawing.ts` and turnaround UI: camera descriptors and drawing construction plans are present.
- Current automated tests exercise portions of selection, tier budgets, seed replay, generator artifacts and texture bake.

## Findings to close

1. The lexicon's public validator checks the headline counts and some fields, but does not comprehensively validate all nested record shapes, category membership, unique tags, preset contents and conflict-group integrity.
2. Preset resolution currently uses raw substring matching. This can misclassify a longer unrelated word or a negated visual tag, and tie behavior is implicit.
3. The app quality presets and Visual Lexicon tiers are separate enums. The offline path and server creative variation must use one explicit deterministic mapping so low-entry Android is not silently planned with the balanced default and desktop-ultra can opt into cinematic only where supported.
4. The Visual Lexicon is used in generation internals, but the user-facing generation plan does not yet consistently expose a concise, truthful explanation of selected tier, preset, selected prompt terms and runtime modes/cost.
5. Visual-plan provenance and evidence need to be carried through generated asset metadata without storing full prompts, credentials or large duplicate payloads.
6. Visual term selection and runtime activation need role-aware tests so scene, character, prop, HUD, tile, spritesheet, texture, VFX, audio and source-code tasks are not all treated as the same visual problem.
7. CI/headless tests do not prove actual image quality, real diffusion output, eight-view identity, Godot editor round-trip or physical low-end Android performance.

## Implementation phases

### Phase 0 — Branch and baseline

- Work only on this dedicated branch, created from the current main SHA above.
- Preserve main, merged PR #116 history, existing schemas and module ownership.
- Re-read exact current files before each write; never use stale blob SHAs.
- Update this plan and the execution ledger after every meaningful batch.

### Phase 1 — Lexicon schema integrity and deterministic matching

- Add tests first for malformed nested terms, invalid category counts, duplicate IDs/tags, invalid modes, duplicate/unknown conflict references, malformed presets and invalid tier budgets.
- Strengthen `validateVisualLexicon` without changing valid v2 source records or breaking schema v2 compatibility.
- Make preset/tag matching token-boundary-aware and negation-aware using the existing `promptSemantics.ts` helper; do not add another NLP library.
- Add explicit deterministic tie-breaking and multilingual fixtures for English/Indonesian prompt variants.
- Keep selection CPU/memory bounded and prompt character caps unchanged.

### Phase 2 — One quality-tier mapping across the generation graph

- Define one mapping in the lexicon owner: `low-entry-android → potato`, `mid-mobile → balanced`, `desktop-ultra → cinematic`.
- Reuse it in online creative variation and offline game generation. Preserve explicit per-request Visual Lexicon tier override when present.
- Pass only the canonical quality preset through existing API contracts; do not introduce a parallel settings store or provider parameter.
- Add tests that assert tier, GPU/runtime budget and selected modes for all three profiles.

### Phase 3 — Explainable plan/provenance integration

- Extend existing creative/offline plan metadata with a compact versioned lexicon receipt: lexicon version, tier, preset, selected term IDs, implementation-mode buckets, runtime cost/budget and a stable prompt fingerprint.
- Never persist raw prompt text, API keys, provider payloads or generated source in the receipt.
- Keep existing generated-game and asset manifest contracts backward compatible; use optional fields and bounded validation.
- Surface a compact user-facing explanation only where a plan/asset details panel already exists; avoid adding a new navigation page or duplicate dashboard.

### Phase 4 — Asset-role and modality alignment

- Audit current role resolvers in offline generator, local diffusion and Asset Studio.
- Reuse one shared role vocabulary or a narrow adapter only if current enums differ materially; do not rewrite every generator.
- Ensure prompt terms are relevant to the requested role and do not leak humanoid anatomy/character rules into props, terrain, HUD, tiles, VFX or audio.
- Keep image prompts, runtime renderer choices, PBR bake maps and local inference capabilities as separate outputs with explicit capability labels.

### Phase 5 — Perceptual QA and acceptance artifacts

- Add deterministic machine-readable QA metadata for 8 directions × camera studies, identity anchors, silhouette bounds, framing, clipping, scale, pivot, and PBR map checksums.
- Keep the canonical 8-view yaw matrix distinct from elevation/projection studies and animation-frame axes.
- Require human review for visual identity/anatomy/occlusion/camera quality and real model inference; do not turn prompt text assertions into visual acceptance.
- Validate PBR save/reload, asset-library persistence and Godot project export with existing store/graph/ZIP owners.

### Phase 6 — Resource, regression and security verification

- Test same prompt + same seed + version replay; same prompt + different seed variation; materially different prompt semantics; negation; conflict resolution; tier budgets; role correctness; cancellation and corrupt storage.
- Run focused suites, full test suite, typecheck/lint, production build, security scanning, Agent API, MCP and desktop/mobile E2E on the exact final head.
- Record CI workflow IDs and SHA; do not transfer results between commits.
- Keep physical itel A70 RAM/CPU/thermal/cancellation/recovery and real Godot editor / local-model smoke as separate manual acceptance gates.

## Acceptance criteria

- Valid v2 JSON passes deep validation; each invalid fixture fails with a stable error code.
- No false preset activation from substrings or negated tags.
- Quality preset maps deterministically to the correct Visual Lexicon tier in online and offline generation.
- Explicit user constraints and negative clauses outrank lexicon defaults.
- Prompt selection stays within its configured character budget; runtime selection stays within the selected tier budget and conflict rules.
- Prompt/runtime-only partition remains 147/23; no runtime-only term leaks into image prompt tokens.
- Asset-role fixtures show relevant terms and exclude irrelevant role-specific instructions.
- Generation receipt is bounded, versioned, reproducible and backward compatible.
- Existing PBR map persistence/export and 8-direction camera contracts remain intact.
- Exact-head CI passes. Manual/perceptual/device gates remain open until independently evidenced.

## Rollback and safety

- Preserve v2 data and public function compatibility; prefer additive optional metadata.
- If stricter validation finds an existing data defect, repair the exact source record and tests; do not weaken validation to make it pass.
- If quality-tier mapping or UI integration regresses low-end performance, fall back to potato/balanced safely and expose the fallback; never silently select unsupported renderer modes.
- Do not add large dependencies or bundle model weights.
- Do not remove old files or rewrite Git history.
- Do not merge to main without explicit approval.

## Progress log

- 2026-12-28: Branch created from main SHA `d86052716b06577143fcc22fda04293c2aae2529`.
- 2026-12-28: Mainline audit completed; confirmed Visual Lexicon v2 foundation and the gaps above. No production code changed yet at this checkpoint.

## Progress update — 2026-12-28

### Implemented; exact-head CI still required
- Phase 1: strengthened deep validation for term fields/tags, category totals, unique conflict groups and known references, preset shape and fixed tier budgets. Existing v2 data remains the source of truth.
- Phase 1: preset matching now uses token boundaries and the existing negation parser; Indonesian aliases are supported for common scene tags. No NLP dependency was added.
- Phase 2: added deterministic profile mapping (low-entry Android → potato, mid-mobile → balanced, desktop-ultra → cinematic); online server creative variation and offline game generation now receive the mapped tier. Explicit offline `visualTier` remains higher priority.
- Phase 3: online and offline plans now expose bounded receipt metadata: lexicon version, tier, selected term implementation-mode buckets, prompt character count and runtime cost/budget. Runtime/prompt modes are described separately so prompt-only/fake effects are not mislabeled as native runtime features.
- Regression tests were added before implementation for deep schema failures, negated/sub-string matching, profile mapping and plan receipts.

### CI findings and corrections
- Earlier exact-head validation exposed malformed import-line separation, then a Unicode regex escaping issue, then a negation-offset issue. Each was traced from the workflow logs and corrected in subsequent commits.
- The first meaningful test run exposed two expected assertion mismatches: unknown conflict references were not differentiated from malformed groups, and a consumed boundary character prevented the negation parser from seeing the preceding clause. Both were corrected.
- Do not transfer any earlier failed/cancelled workflow result to the current head. The current exact-head CI receipt must be recorded separately.

### Remaining phases
- Phase 4: role-aware visual term mapping across scene, character, prop, HUD, tile, spritesheet, texture and VFX, without applying visual lexicon rules to audio or code tasks.
- Phase 5: perceptual QA manifests and human review for eight-direction identity/anatomy/silhouette/camera; PBR persistence and Godot editor round-trip.
- Phase 6: full resource/security/mobile regression and exact-head six-workflow CI; physical low-entry Android and live model acceptance remain manual.


### Phase 4 — role-aware Asset Studio integration (implementation in progress)
- Asset Studio now receives the existing QEngine quality profile and maps it through the shared tier helper.
- Local image prompts, negative conditioning, video prompts, eight-view turnaround/regeneration and PBR baking use the effective tier. Low-RAM PBR can lower the tier to potato.
- Local diffusion term extraction now uses the canonical token-boundary/negation matcher; negated preset defaults are not reintroduced into the selected tag set.
- Focused regression tests cover local image prompt tier, explicit exclusions and local video tier. Exact-head CI remains pending.


### Phase 4 — cross-path tag semantics (implementation in progress)
- Online creative variation and offline generation now use the canonical Visual Lexicon matcher for term-tag inference; no raw substring scan is used for the shared lexicon path.
- Explicit negative clauses override earlier positive mentions and filter contradicted preset defaults in online/offline/local diffusion paths.
- Added online and offline regression tests that verify negative visual constraints do not leak into negative-prompt guardrails as positive selected tags.
- Remaining Phase 4 work: role matrix coverage for all supported Asset Studio roles and proof that each role selects only relevant terms without applying character anatomy to props/HUD/tiles/audio/code.


### Phase 4 — role-aware selection map (implementation in progress)
- Added one canonical `VISUAL_ROLE_TAGS` map in `src/lib/visualLexicon.ts`, reusing existing tag vocabulary for prop, HUD, parallax, texture, sprite/spritesheet/atlas, tile, VFX, mesh, shader, video and web roles.
- Character terms are only added for explicit character prompts or character role; a sprite/spritesheet file format alone does not imply a humanoid subject.
- Local diffusion, offline generation and online creative variation now consume the role tags through the same canonical helpers.
- Added tests for prop material/wear, HUD negative space, VFX particle terms, and non-humanoid coin sprite exclusion. Exact-head CI still pending for this newest role-matrix batch.


### Role-matrix test refinement — 2026-12-28
- The first role-matrix run passed prop and HUD assertions and failed only because the VFX fixture assumed `softParticles` must win a mutually exclusive selection group. The selector correctly chose a different eligible VFX term. The test now accepts the valid conflict-resolved VFX family rather than forcing one implementation choice.
- No production behavior was changed for this test correction. Exact-head CI must be rerun.


### Prompt Studio knowledge retrieval integration
- Added a compact immutable built-in skill note for Visual Lexicon v2 in the existing `aiLearningMemory.ts` owner. Prompt Studio retrieves it only for relevant prompt context; it is not persisted as user memory.
- Added a focused retrieval test to ensure the note is discoverable for Visual Lexicon/tier/role/negation tasks.


### Prompt Studio retrieval precision refinement — 2026-12-28
- The first built-in Visual Lexicon note retrieval test found that a generic word ("map") caused the note to appear in an unrelated coastal puzzle query. The note wording was narrowed to avoid that lexical collision while retaining the specific lexicon/tier/role terms. Exact-head retrieval tests must be rerun.


### Complete visual-role vocabulary fixture — 2026-12-28
- Added a table-driven contract test for all current visual asset roles (character, prop, HUD, parallax, texture, sprite, spritesheet, atlas, tile, VFX, mesh, shader, video, web) and explicit exclusion of audio from visual role defaults.
- Added fixtures proving sprite/spritesheet file representation does not imply a humanoid unless the prompt identifies a character.


### Audio modality isolation
- Online creative variation now bypasses visual preset selection, prompt terms, negative visual guardrails and runtime feature planning when the resolved asset role is audio-only. The returned plan keeps empty, typed receipt fields for compatibility.
- Added a regression test that audio-only prompts receive no visual lexicon directives or runtime features.


### Audio-only empty plan typing fix — 2026-12-28
- Typecheck found that the deliberately empty Visual Lexicon selection for audio-only tasks needed an explicit `unknown` bridge before the existing selection return type. Corrected without changing runtime behavior; exact-head CI must be rerun.


## Exact-head verification — 2026-12-28

**Automated acceptance passed.**

- Verified branch head: `9cb1e87bd5353e286c2ea5584e559dc02f6b4b66`.
- Validate QEngine Web — run `52190908590`: success (Prompt Studio static checks; root React production build/PWA, deterministic planning adapter, typecheck/lint and test suites including Visual Lexicon role, negation, tier, receipt and memory retrieval tests; Docker smoke).
- Agent API Container — run `52190908605`: success.
- MCP Bridge — run `52190908632`: success.
- Secret Scanning — run `52190908580`: success.
- Build and deploy QEngine Web — run `52190908706`: production site build success; PR deploy/smoke step skipped as expected.
- QEngine Web E2E — run `52190908670`: success, including container startup, Redis cross-instance rate-limit verification, IndexedDB asset-store tests, legacy PWA browser tests, root React mobile/game/offline E2E, Godot 4 headless export validation, three Lighthouse audits, and three-run Web Vitals thresholds.

### Scope boundary
Automated CI/E2E does not prove photorealistic visual quality, live diffusion model inference, identity/anatomy consistency across actual generated 8-view images, Godot editor interactive material save/reopen, or physical itel A70 thermal/RAM behavior. Those remain manual acceptance gates. PR remains Draft until they are evidenced and reviewed.

## Phase status
- Phase 1 schema integrity and semantic matching: implemented; automated tests passed.
- Phase 2 online/offline quality tier propagation: implemented; automated tests passed.
- Phase 3 bounded online/offline plan receipts: implemented; automated tests passed.
- Phase 4 role-aware Visual Lexicon across online/offline/local diffusion/Asset Studio/PBR/audio isolation: implemented; automated tests passed.
- Phase 5 perceptual QA and human/device acceptance: not yet complete.
- Phase 6 automated security/build/API/MCP/E2E: passed on exact head above; manual low-end Android and live model checks remain.


## Documentation-only follow-up verification — 2026-12-28

The documentation/status follow-up head `81355e2597048dc66eb379ad84c9178474e2c677` also passed all six workflow families:
- Validate QEngine Web `52191253980` — success.
- Agent API Container `52191254015` — success.
- MCP Bridge `52191254004` — success.
- Secret Scanning `52191254050` — success.
- Production site build `52191253985` — success; PR deploy step skipped as expected.
- Desktop/mobile E2E `52191253965` — success, including mobile/game/offline, Godot headless, three Lighthouse audits and Web Vitals thresholds.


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


## Continuation — bilingual local skill retrieval

- [x] Add bounded Indonesian lexical aliases to the existing local AI retrieval path.
- [x] Add focused retrieval tests for turnaround, image/texture and audio skill notes.
- [x] Document that aliases affect retrieval only and never rewrite prompt constraints.
- [ ] Run exact-head validation, build, API/MCP, secret scan and desktop/mobile E2E.
- [ ] Recheck PR #119 overlap before any integration or promotion.
- [ ] Keep live model, perceptual eight-view and physical low-end Android acceptance open.
