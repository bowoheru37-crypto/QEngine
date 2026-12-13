# Mungil Engine 2.0 — Universal Generative Game Intelligence

**Program status:** Planned / implementation in progress  
**Repository:** `bowoheru37-crypto/QEngine`  
**Working branch:** `feat/mungil-engine-2-universal-game-intelligence`  
**Integration target:** `main`  
**Delivery model:** one working branch, multiple tracked issues, one draft/final pull request  
**Product scope:** QEngine browser-first game generation and Prompt Studio; web-game artifacts only  
**Out of scope:** production hosting/deployment, production server setup/secrets, native Android/desktop builds, APK/AAB, unverified upstream MungilEngine runtime/compiler/assets.

## 1. Program intent

Evolve Mungil Engine from a narrow prompt/concept analyzer into a scalable, hybrid **Universal Generative Game Intelligence** capability that can describe, plan, validate and help generate games across genres, moods, camera perspectives, art directions, characters, movement/animation, audio-visual design, mechanics, physics, AI, gameplay, HUD/UI/UX, input/output and progression.

The system must not grow a handcrafted grammar for every genre or visual category. It must use semantic representations, continuous and structured feature spaces, compositional systems, explicit constraints, deterministic procedural methods and optional neural/provider capabilities. It must distinguish what is implemented from what is merely planned or provider-dependent.

QEngine remains the product and execution owner. Mungil capabilities are integrated headlessly through existing QEngine workflows and contracts. Preserve the current QEngine UI and canonical generation flow unless a separately reviewed compatibility change is required.

## Implementation progress snapshot — 2026-12-13

| Phase | Current status | Evidence / remaining gate |
|---|---|---|
| P0 — Baseline and rights | **Partial** | Root web/API architecture, existing heuristic analyzer, adapter boundaries and CI commands audited. Upstream MungilEngine root license/permission remains unverified; no upstream code/assets imported. |
| P1 — Canonical Game DNA | **Foundation implemented** | `server/universalGameDNA.ts` provides versioned identity/lock, compositional feature, world/camera/art/audio, character, gameplay, AI, interface, runtime and provenance contracts with structural/graph validation. A tested migration bridge maps explicit legacy signals; consumer integration and broader compatibility examples remain. |
| P2 — Semantic understanding | **Foundation implemented; provider-dependent** | `server/semanticUnderstanding.ts` provides deterministic heuristic analysis, explicit ambiguity/conflict/provenance, normalized-prompt source spans with UTF-16 offsets and scoped literal-match confidence. `server/geminiEmbeddingProvider.ts` implements the official Gemini SDK adapter with bounded dimensions, normalized vectors, checksum binding and cancellation. Live-provider smoke and calibrated semantic-confidence evaluation remain. |
| P3 — Latent variation | **Feature-space foundation implemented** | `server/latentVariation.ts` adds deterministic compositional interpolation, seeded bounded numeric perturbation, hard Concept Lock preservation and quantitative feature-distance diagnostics. Cross-provider projection/alignment, richer candidate lineage/search and empirical human/gameplay fidelity evaluation remain. |
| P4 — Design intelligence | **Deterministic composition and prompt-export foundation implemented** | `server/designIntelligence.ts` composes arbitrary hybrid genre/mood mixtures, camera, world, art and audio-visual intent; provides coherence diagnostics and deterministic image/audio prompt exports with source provenance and unsupported-capability disclosure. Actual provider execution, generated asset quality and runtime integration remain. |
| P5 — Character and physics | **Validation and capability-negotiation foundation implemented** | `server/characterIntelligence.ts` validates orthogonal hierarchical state layers, parent cycles, initial/reachable states, movement transitions, animation event bindings and bounded physics parameters; it negotiates declared runtime capabilities with explicit required/preferred fallbacks. Actual animation playback, physics simulation and runtime integration remain. |
| P6 — Gameplay and world intelligence | **Deterministic analysis foundation implemented** | `server/gameplayIntelligence.ts` validates mechanic-edge references, reports graph components/cycles (cycles are allowed for feedback loops), measures core-loop/world completeness, bounds AI planning/memory, and negotiates provider-assisted/persistent-memory capabilities with explicit fallbacks. World DNA also declares simulation mode, time/tick/determinism policy, and typed weather/day-night/ecosystem/economy/quest/hazard/custom systems with dependency references; validation checks bounded tick rates, update modes, missing dependencies and dependency cycles. Deterministic AI execution, actual world simulation and playable-loop evidence remain. |
| P7 — Interface and input | **Analysis foundation implemented** | `server/interfaceIntelligence.ts` validates HUD/surface/action identifiers, multi-device input bindings/collisions, responsive breakpoints, safe areas, touch targets and accessibility coverage/captions. Real adaptive UI rendering, assistive-technology/browser audits and runtime input wiring remain. |
| P8 — Generation and release | **Provider-neutral orchestration and secured API foundation implemented** | `server/universalGameOrchestrator.ts` composes P1–P7 reports into deterministic quality gates and a bounded canonical HTML5 generation brief; `server/mungilGenerationWorkflow.ts` builds an auditable provider context/task DAG; `/api/agent/plan` and optional DNA input to `/api/agent/generate` are secured, rate-limited and disabled by default. Mock-provider HTTP and Chromium E2E now cover planning, generation, safe HTML delivery and Start/Collect gameplay. Live-provider/game-quality evaluation, broad cross-device runtime evidence and release gates remain. |

The status above is intentionally conservative. A schema field is not an implemented runtime feature; a green build is not proof of a playable game. CI results must be tied to the exact current PR head.

**Latest verified P8 browser-artifact head:** `0987682f1030e67d8a4b75caff07a6801db5b88f` passed all five checks: Validate QEngine Web (`49097401557`), QEngine Web E2E (`49097401507`), QEngine Agent API Container (`49097401517`), Secret scanning (`49097401547`), and Prompt Studio static checks. Root E2E calls the secured DNA plan/generation API with a deterministic local mock provider, opens the returned HTML in Chromium and verifies Start/Collect score progression; Godot 4 headless, Lighthouse and Web Vitals also passed. Later documentation commits require fresh exact-head checks before merge.

## 2. Non-negotiable engineering principles

1. **No per-genre grammar explosion.** New genres should be expressible through compositional features, mechanics and constraints rather than a growing list of hard-coded visual grammars.
2. **Hybrid, not falsely neural.** Separate learned embeddings/models from heuristic offline analyzers and deterministic procedural systems. Never label heuristics as trained embeddings.
3. **More than one vector.** Use semantic embeddings (when available), continuous feature vectors, categorical metadata, relational graphs, temporal state and explicit constraints. The existing 12-dimension UI may remain a summary projection; it is not the complete canonical representation.
4. **Concept fidelity.** Preserve user intent, concept pillars, explicit constraints and locked identity through generation and variation.
5. **Determinism and provenance.** Seeded operations must be reproducible; record schema/model/analyzer versions, seed, source provenance and diagnostics.
6. **Capability-aware execution.** A specification does not imply a runtime can execute it. Negotiate supported engine/browser capabilities and report unsupported or degraded features.
7. **Playable evidence.** Build success or valid JSON is not proof of playability. Verify actual game interactions and report pass/fail/partial/not-run with evidence.
8. **Safe boundaries.** No browser-held provider secrets, arbitrary remote code, unsafe asset imports, dynamic eval or unbounded agent execution.
9. **Preserve existing product behavior.** Maintain current Prompt Studio, provider routing, artifact acceptance, API contracts, accessibility and PWA behavior unless tests and migration docs justify a change.
10. **Rights before reuse.** Do not import upstream MungilEngine runtime/compiler, third-party code, models, assets or dependencies without verified provenance and license permission.

## 3. Target architecture

```text
Prompt / reference / explicit constraints
        |
        v
Semantic understanding + provenance
        |
        v
Universal Game DNA (versioned canonical contract)
  | identity / concept locks / user constraints
  | semantic representation + feature spaces
  | genre / mood / experience / world / narrative
  | camera / art / audio-visual
  | character / movement / animation / physics
  | mechanics / gameplay / AI / progression
  | HUD / UI-UX / input-output / accessibility
  | technical target / runtime capability requirements
        |
        v
Composition + latent variation + constraint validation
        |
        v
Implementation blueprint + dependency/event graphs
        |
        v
QEngine generation orchestration + capability-aware adapters
        |
        v
Playable browser game + source/project + asset manifest
        |
        v
Runtime, interaction, accessibility, compatibility and quality evidence
```

### Representation layers

- **Semantic layer:** meaning, intent, relationships, ambiguity, confidence and source spans.
- **Continuous feature layer:** normalized controls for mood, intensity, pacing, visual treatment, difficulty and other measurable properties.
- **Embedding layer:** optional learned text/image/audio embeddings produced only by an explicitly configured model/provider.
- **Structured layer:** typed profiles, enums, constraints, state graphs, mechanics and capability declarations.
- **Relational layer:** entity, mechanic, dependency, event and world graphs.
- **Temporal layer:** state transitions, animation/action timelines, progression and event sequencing.
- **Spatial layer:** camera, scene, navigation, collision and world layout descriptors.
- **Provenance layer:** schema and analyzer/model versions, seed, input checksum, provider status and diagnostics.

The layers must remain separately inspectable and versionable. Do not collapse the whole game into a single opaque vector.

## 4. Implementation phases and issue map

Phases are ordered by dependency. Work can overlap only when contracts and upstream dependencies are stable. All implementation stays on the single working branch named above. Issues are tracking units, not branch or PR boundaries.

| Phase | Issue | Deliverable | Exit gate |
|---|---|---|---|
| P0 — Baseline and rights | [#20](https://github.com/bowoheru37-crypto/QEngine/issues/20) | Repository/capability audit, tests baseline, rights and compatibility map | Evidence-backed baseline and safe reuse boundaries |
| P1 — Canonical Game DNA | [#21](https://github.com/bowoheru37-crypto/QEngine/issues/21) | Versioned schemas, migrations, Concept Lock, examples | Schema validation and backward-compatibility tests |
| P2 — Semantic understanding | [#22](https://github.com/bowoheru37-crypto/QEngine/issues/22) | Analyzer interface, offline deterministic fallback, optional provider adapters | Honest provenance, safe fallback and reproducibility |
| P3 — Latent variation | [#23](https://github.com/bowoheru37-crypto/QEngine/issues/23) | Interpolation, semantic direction, bounded perturbation, diversity/fidelity validation | Seeded repeatability, constraint preservation and meaningful diversity |
| P4 — Design intelligence | [#24](https://github.com/bowoheru37-crypto/QEngine/issues/24) | Genre/mood/experience, camera, art, audio-visual profiles | Composable profiles and hybrid-concept fixtures |
| P5 — Character and physics | [#25](https://github.com/bowoheru37-crypto/QEngine/issues/25) | Hierarchical movement/condition states, animation and physics contracts | Valid state graphs, stable transitions and capability-aware physics |
| P6 — Gameplay and world intelligence | [#26](https://github.com/bowoheru37-crypto/QEngine/issues/26) | Mechanics graph, gameplay loops, AI, world state, progression | Valid dependencies, bounded simulation and playable-loop evidence |
| P7 — Interface and input | [#27](https://github.com/bowoheru37-crypto/QEngine/issues/27) | HUD/UI/UX, input abstraction, adaptive layouts and accessibility | Desktop/mobile interaction and accessibility regression tests |
| P8 — Generation and release | [#28](https://github.com/bowoheru37-crypto/QEngine/issues/28) | Hybrid generation, agent workflow, artifact/export, quality evidence | Supported web profiles generate and pass actual runtime checks |

### P0 — Baseline and rights

- Inspect existing QEngine root React/Express application, Prompt Studio, server adapters, schema contracts, tests and workflows.
- Reconcile existing Mungil adapter contracts and current implementation. Record implemented, partial, reserved, unsupported and deferred behavior.
- Capture build, typecheck, lint, unit, integration, E2E, security and browser-test baselines; do not invent results for unavailable environments.
- Verify provenance and rights before any source, model, dependency or asset reuse.
- Keep the current adapter opt-in and preserve fallback behavior unless a reviewed change is required.

### P1 — Universal Game DNA

Define versioned schemas for identity/concept lock, genre composition, mood/experience, world, narrative, character, movement, animation, camera, art, audio, mechanics, physics, AI, gameplay, progression, HUD, UI/UX, input/output, accessibility and technical targets. Add migration and compatibility rules. Embeddings may be absent in offline mode.

### P2 — Semantic understanding

Create a provider-neutral analyzer contract. Offline analysis must be deterministic and explicitly identified as heuristic. Optional learned embedding adapters must declare provider/model/version, dimensions, preprocessing, failure behavior and cost/security boundaries. Preserve prompt meaning, source provenance, uncertainty and conflicting constraints.

**Implemented foundation:** `server/semanticUnderstanding.ts` exposes `ConceptAnalyzerAdapter` and `EmbeddingProviderAdapter`, a deterministic offline analyzer, explicit heuristic/learned/manual/hybrid provenance, prompt bounds, cancellation, source checksums, embedding dimension/provider validation, optional-vs-required failure policy and DNA provenance binding. Tests use deterministic fixtures only. No production embedding provider is configured or claimed.

### P3 — Latent variation

Support interpolation, semantic direction, controlled perturbation, bounded extrapolation and optional evolutionary search. Use deterministic seeds and candidate lineage. Evaluate semantic fidelity, structural similarity, mechanical similarity and visual similarity separately. Hard Concept Lock constraints must never be silently relaxed.

**Implemented foundation:** `server/latentVariation.ts` interpolates compositional genre/mood weights, feature axes and selected numeric experience/camera properties between compatible DNA documents; applies seeded, bounded perturbations to declared feature spaces; rejects incompatible identity/source contracts; preserves hard Concept Locks; and reports feature-space diversity/fidelity proxies plus DNA/lock diagnostics. These numeric diagnostics are not human semantic-quality scores. Embedding-space interpolation, candidate lineage/evolutionary search and empirical gameplay/human evaluation remain open.

### P4 — Design intelligence

Represent open-ended and hybrid genres compositionally. Model emotional tone and player experience; camera perspective and behavior; art/rendering style, material, lighting and visual hierarchy; music, ambience, SFX, spatial audio, VFX and cross-modal synchronization. Do not imply an asset exists because a prompt or manifest exists.

### P5 — Character, animation and physics

Use hierarchical state machines or equivalent validated state graphs. Keep locomotion, traversal, combat, interaction and condition/status layers orthogonal. Define transition guards, priorities, interruption rules and event contracts. Animation and physics profiles must negotiate runtime support and remain testable.

**Implemented foundation:** `server/characterIntelligence.ts` analyzes per-character state hierarchies (including optional same-layer parent relationships), orthogonal layer initial states and reachability, transition references/priorities, movement-mode transitions, animation event/clip bindings and physics numeric ranges. Runtime negotiation distinguishes supported, partial-with-explicit-fallback, unsupported and not-yet-evaluated states. `server/characterIntelligence.test.ts` covers graph cycles, cross-layer transitions, orphan states, movement/animation validation, physics bounds, capability negotiation and non-mutating DNA analysis. This is contract validation, not a physics engine or animation runtime.

### P6 — Gameplay, AI and world

Compose mechanics through dependency and event graphs. Define core loops, goals, feedback, risk, reward, recovery and progression. Prefer bounded deterministic runtime AI (FSM/HFSM, behavior trees, utility AI, GOAP as appropriate). LLM calls are optional and must not sit in critical frame-time loops. Distinguish ordinary world simulation from learned predictive world models.

**Implemented foundation:** `server/gameplayIntelligence.ts` analyzes mechanic graph references, duplicate edges, weakly connected components and directed cycles; gameplay cycles are allowed and reported rather than incorrectly rejected as dependency errors. It scores whether the core loop, goals, feedback, rewards and failure recovery are explicitly described; reports world metadata completeness; bounds AI planning budgets and persistent-memory capacity; and negotiates provider-assisted/persistent-memory capabilities with supported, partial-with-explicit-fallback, unsupported and not-evaluated outcomes. Provider-assisted AI without a local fallback is flagged, and no LLM is invoked in a game loop. `server/gameplayIntelligence.test.ts` covers graph loops/disconnection, missing references, incomplete loops/world, AI budgets/memory, runtime fallback and non-mutating analysis. Runtime simulation and playable gameplay remain future acceptance gates. Universal Game DNA also carries optional world simulation mode/time/tick/determinism and typed weather/day-night/ecosystem/economy/quest/hazard/custom systems with dependency metadata; schema validation and gameplay analysis check bounded tick rates, references, update modes and dependency cycles.

### P7 — HUD, UI/UX and input/output

Describe information hierarchy and contextual UI from gameplay needs. Support keyboard, pointer, touch, gamepad, virtual controls, remapping, responsive orientation, safe areas, reduced motion, contrast, focus and assistive technology. Do not create a separate Mungil studio interface or change the existing QEngine visual language without explicit approval.

**Implemented foundation:** `InterfaceProfile` includes optional responsive breakpoints, safe-area behavior and tap-target sizing. `server/interfaceIntelligence.ts` analyzes HUD/surface identity, action/device/binding collisions, responsive layout, mobile safe-area/tap-target guidance, accessibility coverage and captions for voice content. It reports issues without silently remapping controls or changing the existing QEngine visual language. `server/interfaceIntelligence.test.ts` covers responsive multi-device profiles, duplicate identifiers, collisions, touch targets, breakpoints, accessibility gaps and unspecified choices. Actual React/iframe UI rendering, runtime input wiring and assistive-technology/device audits remain open.

### P8 — Generation, orchestration and evidence

Connect validated DNA to implementation blueprints, asset manifests, source/code generation instructions and runnable browser artifacts. Agent workflows need dependency graphs, bounded permissions, cancellation, retries, progress, artifact ownership and auditability. Test actual input, gameplay, state transitions, AI, physics, UI, browser compatibility, performance and accessibility. Export source, project, manifest, docs and test report. Hosting and production deployment are not part of this program.

**Implemented foundation:** `server/universalGameOrchestrator.ts` validates DNA, verifies hard Concept Locks, restricts this workflow to web/PWA, composes P1–P7 analysis into deterministic quality gates and builds a canonical, size-bounded HTML5 generation brief. `server/mungilGenerationWorkflow.ts` creates a provider-neutral context and auditable task dependency graph while explicitly leaving provider generation/artifact validation pending. Secured, rate-limited `/api/agent/plan` and optional `gameDNA` input to `/api/agent/generate` are gated by `QENGINE_UNIVERSAL_DNA_ENABLED=false` by default. Warning plans require explicit `confirmReview: true`; blocked plans return 422; ambiguous prompt+DNA input is rejected. The OpenAPI contract, README and `.env.example` document the opt-in. Unit and HTTP integration tests cover deterministic brief composition, hard-lock/runtime gates, prompt size, bearer auth, review confirmation and provider handoff. A deterministic mock-provider browser E2E now calls the actual plan and generation endpoints, opens the returned HTML artifact in Chromium at the mobile viewport, and verifies Start plus score-changing Collect input. It proves the secured API-to-browser-artifact path with a deterministic fixture, not live AI quality or broad device compatibility; live-provider evaluation, additional game fixtures, runtime/security/performance review and release evidence remain open.

## 5. Cross-cutting technical requirements

### Genre and mood coverage

The schema must support action, adventure, RPG, shooter, strategy, simulation, survival, horror, racing, sports, puzzle, casual, stealth, sandbox, rhythm, educational, social/co-op and experimental concepts, including combinations. This is a coverage target, not a requirement to hand-code a template for every named genre.

Mood and experience dimensions should cover emotional qualities (e.g. joy, fear, tension, wonder, mystery, calm, melancholy, triumph) and player-experience qualities (pacing, agency, uncertainty, immersion, cognitive load, challenge pressure and reward cadence). Dimensions are extensible and must not be mistaken for a universal psychological measurement model.

### Camera and visual direction

Support first-person, third-person, top-down, isometric, side-view, fixed, free and hybrid camera configurations. Include camera behavior (follow, orbit, framing, FOV, smoothing, look-ahead, collision/occlusion, shake, zoom and transitions) with platform/accessibility bounds.

Art direction must cover pixel, voxel, low-poly, stylized 2D/3D, hand-painted, cel-shaded, vector, illustration, photorealistic and experimental treatments through composable style properties, not mutually exclusive hard-coded templates. Validate consistency across characters, environments, props, effects and UI.

### Character, animation and physics

Represent grounded, airborne, traversal, combat, interaction and special movement, with conditions such as injured/exhausted/burning as independent layers. Include acceleration, velocity, inertia, friction, gravity, air control, collision, slope, surface response, damping and physics fidelity/response profiles. Advanced animation (motion matching, IK, root motion, facial animation) must be capability-declared, not assumed.

### Audio-visual, mechanics and AI

Audio includes music, adaptive layers, ambience, SFX, foley, voice, spatialization and mixing. Visual effects and audio events should share stable gameplay event identifiers. Mechanics include movement, combat, exploration, crafting, building, trading, dialogue, puzzle, stealth, survival, resource management and social interaction. AI includes NPC, enemy, companion, wildlife, director and world behavior, with bounded perception/memory/planning.

### HUD, UI/UX and I/O

Describe HUD by information priority and context, not fixed genre rules. Support menus, inventory, map, quest, dialogue, crafting, settings, tutorial and accessibility surfaces where required. Input abstraction must cover keyboard, mouse/pointer, touch, gamepad, virtual controls, remapping and contextual actions. Validate focus, safe areas, responsive sizing and reduced-motion preferences.

## 6. Validation and evidence model

Every capability and quality result uses one of: **pass**, **fail**, **partial**, **not-run**, **unsupported**. Every pass must link to a test, fixture, runtime observation or artifact. A schema-valid JSON document is not evidence of a playable game.

Minimum quality dimensions:
- Concept fidelity and hard-constraint preservation.
- Genre/mechanic coherence and dependency validity.
- Latent reproducibility, diversity and duplicate rejection.
- Camera, art, audio and visual consistency.
- Character state reachability and transition validity.
- Physics stability and deterministic behavior where promised.
- AI behavior bounds, time/resource budgets and fallback.
- Gameplay loop completeness and actual playability.
- HUD/UI usability, input parity and accessibility.
- Browser compatibility, load size, performance and security.
- Artifact provenance, export integrity and reproducible builds.

## 7. Single-branch and single-PR operating procedure

**Only program branch:** `feat/mungil-engine-2-universal-game-intelligence`, created from the audited `main` head.

1. Do not create phase branches, issue branches, release branches or additional PRs for this program.
2. All issue work, documentation, tests and implementation commits go to the one branch.
3. Keep one draft PR from that branch to `main`; update it as work progresses. Do not open PRs for individual issues.
4. Reference issue IDs in commit messages and PR description; close issues only when their acceptance criteria are met and merged.
5. Do not merge partial milestones. The PR remains draft until all in-scope phases are implemented or explicitly marked unsupported/deferred with owner-visible rationale.
6. Keep `main` unchanged during implementation. Do not force-push or rewrite shared history.
7. Before merge, verify branch contains all intended changes, no unrelated changes, no unresolved review threads, all required CI green, and no hidden hosting/server/native scope.
8. Merge the single PR to `main` only after the final acceptance checklist is satisfied. Prefer squash merge if repository policy allows.
9. After merge, verify the resulting `main` commit and CI; then close completed tracking issues.

The repository already contains older historical branches. This program does not reuse or modify them; it uses only the one new branch named above.

## 8. Final merge checklist

- [ ] All issues #20–#28 have met acceptance criteria or are explicitly closed as not planned with rationale.
- [ ] Canonical schemas, migrations, examples and contracts are documented.
- [ ] Offline behavior is deterministic and honestly labeled; provider behavior is tested or marked not-run.
- [ ] Genre, mood, camera, art, audio, character, movement, animation, physics, mechanics, AI, gameplay, HUD/UI/UX and input are covered by representative fixtures.
- [ ] Concept Lock, latent variation and quality validation have regression tests.
- [ ] At least one supported browser-game profile produces an actually runnable artifact and passes interaction tests.
- [ ] Existing QEngine UI, Prompt Studio handoff, generation routes, provider boundaries, security and PWA behavior pass regression tests.
- [ ] Build, typecheck, lint, unit, integration, E2E, security and relevant Lighthouse/browser checks are green or explicitly documented as unavailable.
- [ ] Rights/provenance review is complete for every imported artifact.
- [ ] README, integration contract, adapter contract, development log and this roadmap match actual implementation.
- [ ] No hosting/deployment, production server configuration, production secrets or native Android/desktop deliverables were added.
- [ ] One final PR targets `main`; no other program PR exists.

## 9. Related repository contracts

- [MungilEngine adapter contract](MUNGIL_ENGINE_ADAPTER_CONTRACT.md)
- [MungilEngine integration contract](MUNGIL_ENGINE_INTEGRATION.md)
- [QEngine web consolidation roadmap](QENGINE_WEB_CONSOLIDATION_ROADMAP.md)
- [Web Game Prompt Studio](WEB_GAME_PROMPT_STUDIO.md)
- [Development log](DEVELOPMENT_LOG.md)


## 10. Persistent development continuity, change control and handoff protocol

This section is mandatory for every future work session and contributor. Its purpose is to preserve accumulated work, reduce repeated discovery, improve targeting and make every completion claim traceable.

### 10.1 Source of truth

| Record | Owns | Update rule |
|---|---|---|
| This roadmap | Phase order, dependencies, scope, exit gates and deferred work | Update when sequencing, scope or phase disposition changes |
| Issues #20–#28 | Issue-specific acceptance criteria, evidence, blockers and next tasks | Update the affected issue in the same work batch; never close before acceptance and merge |
| PR #29 | Consolidated delivery summary, changed scope, CI/merge gate and handoff | Keep synchronized with material implementation and validation changes |
| `docs/DEVELOPMENT_LOG.md` | Chronological record of decisions, changes, tests, exact SHAs and next checkpoint | Append a dated entry after each meaningful work batch; do not erase historical results |
| `docs/MUNGIL_ENGINE_2_FINAL_ACCEPTANCE_AUDIT.md` | Evidence-based issue disposition and release decision | Update when evidence or acceptance disposition changes; preserve prior-head context |
| CI/workflow artifacts | Machine-generated test, security, performance and retention evidence | Cite exact run, commit SHA, job and artifact; never infer a pass from an in-progress run |

If records disagree, repository state and exact test evidence determine facts; reconcile all affected records in the same batch. Do not create competing status documents without a clear owner and link.

### 10.2 Mandatory session-start procedure

1. Read this roadmap, the last relevant development-log entry and the final acceptance audit before changing code.
2. Inspect the current branch HEAD and compare it with `main`; verify that the branch is still `feat/mungil-engine-2-universal-game-intelligence` and PR #29 remains the sole program PR.
3. Refresh open issues #20–#28, PR comments/reviews, unresolved review threads, current CI runs and relevant workflow artifacts.
4. Read the specific files/tests named by the last checkpoint. Reuse the verified inventory and prior decisions; do not repeat repository-wide discovery without a concrete reason.
5. Identify the highest-priority unmet acceptance criterion and its dependencies. State what is already complete, what is partial, what is blocked and what evidence is missing.

### 10.3 Mandatory work-batch procedure

1. Work in small, coherent, reviewable batches on the one program branch. No issue/phase branches and no additional PRs.
2. Before editing, record the target issue/acceptance criterion, affected components, expected behavior, compatibility/security risks and test plan.
3. Inspect existing implementation and tests first; extend or repair them rather than duplicating existing capabilities.
4. Run the narrowest relevant tests first, then broader regression/CI checks when the batch is stable. Record exact commands, outcomes and unavailable tests honestly.
5. Commit with issue references and a descriptive conventional message. Never rewrite shared branch history.
6. Update every affected issue, PR summary/checklist, roadmap status/dependency, development log and acceptance audit. Preserve previous decisions and test results as dated history.
7. End with a resumable handoff: branch, exact HEAD, completed tasks, files/commits, test evidence, pending CI, blockers, next issue/criterion and next concrete action.

### 10.4 Required evidence record

Each meaningful log entry must include: timestamp/date; issue IDs; objective; implementation or investigation performed; paths/components affected; decisions and rationale; dependencies/risks; tests/commands actually executed; exact commit SHA; workflow run IDs and per-job conclusions; artifact or review links; status (pass/fail/partial/not-run/unsupported); remaining acceptance gaps; and next checkpoint. Never fabricate a test, result, link, run ID or completion state.

### 10.5 Status and history rules

- Use explicit states: **not started**, **in progress**, **blocked**, **partial**, **verified**, **accepted**, **deferred** or **unsupported**. “Verified” requires evidence; “accepted” requires all issue gates.
- Keep acceptance checkboxes unchanged until evidence meets them. A partial foundation does not satisfy a runtime criterion.
- Treat CI as belonging to an exact commit SHA. A green run on an older SHA does not validate a newer documentation or code head.
- Preserve failed and superseded runs as historical evidence; record the corrective commit and successful rerun separately.
- Do not close issues until acceptance criteria are met and the consolidated PR is merged. Do not mark PR #29 ready or merge while release gates remain open.
- Re-run only what changed or what a required exact-head gate demands. Avoid repeating expensive tests without a reason, but never skip required final validation.
- Hosting/deployment, production server configuration/secrets and native Android/desktop builds remain out of scope.

### 10.6 Current handoff checkpoint — 2026-12-13

- Program branch: `feat/mungil-engine-2-universal-game-intelligence`; integration target: `main`; consolidated PR: #29 (draft).
- Tracking issues: #20–#28, all still open; no acceptance criteria are declared complete solely by this process update.
- Last inspected code head before adding this protocol: `602a609d8e669cfcfd3ee59a1405cd2dbbbeafff`.
- At the last CI inspection: Secret scanning passed; Prompt Studio static checks passed; Validate QEngine Web, QEngine Agent API Container and QEngine Web E2E were still in progress. Their final results must be rechecked against the new documentation commit.
- Immediate next action: inspect latest branch HEAD and exact-head workflow conclusions, update this log/audit/PR with final results, then resume the highest-priority unmet acceptance criterion from issue #20 onward. Continue from existing code and evidence; do not restart completed phases.
