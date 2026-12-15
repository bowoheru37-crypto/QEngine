# QEngine Market Intelligence & Product Strategy

**Research snapshot:** 2026-12-15  
**Repository:** `bowoheru37-crypto/QEngine`  
**Scope:** browser-first QEngine Web; prompt-to-playable web games; Android-browser/low-resource device compatibility.  
**Status:** strategic research and product hypotheses; not a customer survey, financial forecast, or feature-completion claim.

## Executive decision

Position QEngine as a **quality-driven AI game production workspace**, not as another generic AI code generator.

The product promise should be:

> Turn a natural-language game idea into a playable, testable, editable and exportable web game, with transparent capability limits and a deliberate low-resource Android performance budget.

The competitive advantage should come from the integrated production workflow:
1. structured game specification and prompt understanding;
2. project-aware incremental generation;
3. asset and project integrity;
4. automated runtime/gameplay validation and targeted repair;
5. browser-first preview and export;
6. provider-independent AI orchestration with user-owned credentials;
7. measurable performance profiles for low-resource mobile browsers.

Do not attempt to match every professional engine feature. Do not add a second generator, asset registry, project store, binary compiler, or runtime.

## 1. Market evidence and interpretation

### 1.1 Mobile game distribution in Southeast Asia

Sensor Tower's *Southeast Asia Mobile Game Market Insights 2025* estimates that Indonesia generated **870 million mobile game downloads in Q1 2025**, up 9% quarter over quarter. The same source estimates **US$118 million in Indonesian mobile-game IAP revenue** for that quarter. These are estimated store downloads and gross IAP, not unique players, game developers, addressable QEngine customers, or net publisher revenue.

Source: [Sensor Tower — Southeast Asia Mobile Gaming 2025](https://sensortower.com/blog/southeast-asia-mobile-gaming-2025).

**Product implication:** Indonesia is a relevant distribution and creator market to validate, but download volume must not be converted directly into QEngine TAM or customer forecasts. Local payment behavior, language, device constraints, connectivity, and creator acquisition still require primary research.

### 1.2 Developer platform preferences

JetBrains' *State of Game Development 2025* reports Android as a target platform for 60% of surveyed mid-size/indie developers and 49% of hobbyists; Web appears at 25% and 26% respectively. These are survey responses, not market shares.

Source: [JetBrains — The State of Game Development 2025](https://lp.jetbrains.com/the-state-of-gamedev-2025/).

**Product implication:** retain web as the primary creation and delivery surface while treating Android browser compatibility as a first-class validation target. This does not authorize a native Android editor or a new native runtime.

### 1.3 AI and MCP workflow adoption

Unity's 2026 game-development report describes AI use across coding assistance (62%), writing/narrative (44%), NPC behavior (40%), automated play testing (35%), concept art/assets (35%), and code QA (28%). In its 300-respondent MCP survey, 50% reported MCP use; among MCP users, 90% connected game engines/editors, 67% source control, 65% custom APIs/internal tools, and 68% used MCP for QA/testing workflows.

Sources:
- [Unity — 2026 Unity Game Development Report](https://unity.com/resources/gaming-report)
- [Unity — AI tools and MCP overview](https://unity.com/features/ai)

**Product implication:** QEngine's MCP direction is aligned with an observable workflow trend. MCP value must be demonstrated through safe, project-aware operations and evidence-producing QA, not tool-count inflation.

### 1.4 Market sizing discipline

Do not publish a single TAM/SAM/SOM number by adding third-party generative-AI, game-engine, game-development-software, and asset-generation estimates. Their definitions and revenue scopes overlap.

Before a defensible QEngine market-size estimate is published:
- define the paying customer (individual creator, indie team, studio, education);
- define the monetized product (workspace subscription, collaboration, hosted builds, optional services);
- separate game-player spending from creator-tool spending;
- obtain regional creator counts and willingness-to-pay evidence;
- model reachable users from channels and conversion, not game download counts.

Until then, label TAM/SAM/SOM as **not yet quantified** rather than inventing precision.

## 2. Competitive landscape

This is a 30-product watchlist. Deep comparisons are concentrated on the most relevant products; the remainder are adjacent alternatives or ecosystem references and must not be described as fully benchmarked.

### 2.1 Direct prompt-to-game and no/low-code creators

| Product | Competitive strength to study | QEngine response |
|---|---|---|
| Rosebud AI | Prompt-to-game, hosted play, remix, AI editing, code access/export by plan | Compete on project integrity, QA evidence, targeted repair, low-end browser validation |
| GDevelop | Open-source engine, visual events, preview/debugger, AI credits, Android/desktop publishing | Make natural-language generation and automated workflow reduce manual event authoring |
| Buildbox | Visual game creation and AI-assisted workflow | Prioritize complete playable loop and verifiable export |
| Google AI Studio | Prompt-driven application prototyping and Gemini integration | Add game-domain contracts, runtime tests, asset dependencies and gameplay validation |
| Construct 3 | Browser-based visual authoring | Study low-friction browser UX and preview loop |
| Roblox Studio | Creator tools, marketplace, community and AI-assisted creation | Study creator onboarding and distribution; do not clone platform lock-in |

### 2.2 Engines and runtime foundations

| Product | Competitive strength to study | QEngine response |
|---|---|---|
| Unity | Mature editor, profiling, platform support, project-aware AI and MCP | Learn project-aware agents and QA integration; avoid matching full editor breadth |
| Unreal Engine | High-end 3D, visual scripting, rendering and production tools | Keep advanced 3D outside the first web production acceptance |
| Godot | Open-source, 2D/3D engine, portability and export workflows | Study lightweight architecture; do not introduce a parallel Godot/native runtime into current web scope |
| GameMaker | Focused 2D creation workflow | Study genre templates and approachable iteration |
| Defold | Lightweight runtime and deployment focus | Study resource discipline and build-size control |
| Cocos Creator | Mobile-oriented 2D/3D creation | Adjacent mobile-engine benchmark |
| Phaser | Browser-native 2D game framework | Study web runtime integration and HTML5 game delivery |

### 2.3 Asset and content generation

| Product | Competitive strength to study | QEngine response |
|---|---|---|
| Ludo.ai | Game asset generation, REST API, MCP and CLI | Provider adapter; prefer file/path-oriented workflows where available |
| Scenario | Game-oriented visual asset consistency and production workflow | Preserve asset provenance, dimensions, references and import validation |
| Meshy | Text/image-to-3D generation | Optional future provider; do not claim 3D conversion until validated |
| Leonardo AI | Image and visual generation | Optional image-provider adapter |
| Layer AI | Game-art workflow | Benchmark asset-to-game handoff |
| Krea | Image/video generation and enhancement | Optional provider; not a core runtime dependency |

### 2.4 Coding and agent platforms

| Product | Competitive strength to study | QEngine response |
|---|---|---|
| Replit | Agentic coding, execution and deployment | Game-specific specification and runtime acceptance |
| Cursor | Repository-aware coding agent | Safe project context and bounded edits |
| Claude Code | Repository and terminal automation | Keep tool contracts deterministic and auditable |
| GitHub Copilot | IDE and repository integration | Source-control-aware change review |
| Firebase Studio | AI-assisted application development | Keep QEngine game-domain workflows distinct from generic app scaffolding |

### 2.5 NPC and creator distribution ecosystems

| Product | Competitive strength to study | QEngine response |
|---|---|---|
| Inworld AI | Character intelligence and NPC behavior | Optional adapter; local behavior first for lightweight games |
| Convai | Conversational NPC integration | Optional network-dependent feature, never required for core gameplay |
| Charisma.ai | Interactive narrative and characters | Study branching narrative UX |
| Fortnite UEFN | Creator tooling and distribution ecosystem | Study creator economy and publishing workflows |
| itch.io | Indie publishing and discovery | Study export/share compatibility and creator distribution |
| Game Jolt | Indie game community and distribution | Study community feedback loops |

Additional watchlist: Phaser, PixiJS, PlayCanvas, Three.js, Babylon.js, RPG Maker, GDevelop extensions, and Godot asset/plugin ecosystems. These are technology or workflow references, not all direct commercial competitors.

## 3. Verified public pricing snapshots

Prices and plan limits change frequently. The following are public-page snapshots observed on 2026-12-15; taxes, region, annual billing, promotions and eligibility may change the effective price.

| Product | Publicly displayed entry points | Notable packaging |
|---|---|---|
| GDevelop | Free; Silver US$7.99/month; Gold US$13.99/month on its individual monthly page | AI credits, cloud project limits, publishing frequency, version history and collaboration vary by plan |
| Rosebud AI | Free; Indie Dev US$15/month; 10x Dev US$30/month; Pro US$50/month; Scale US$100/month on its pricing page | Credits, private projects, commercial rights, code download and hosting differ by plan |
| Ludo.ai | API/MCP/CLI access is limited to compatible paid plans | Asset generation is credit-metered; API and automation add-on value is tied to plan access |

Sources:
- [GDevelop individual pricing](https://gdevelop.io/pricing/individual)
- [Rosebud AI pricing](https://rosebud.ai/pricing)
- [Ludo API and MCP documentation](https://ludo.ai/docs/api-mcp)
- [Ludo CLI documentation](https://ludo.ai/developers/cli)

**Pricing lesson:** competitors monetize credits, cloud capacity, publishing limits, collaboration, commercial rights and code export. QEngine should not copy credit gates blindly. Its free tier should preserve a useful core creation path, while paid plans should monetize productivity, storage, collaboration, hosted services and higher operational capacity.

## 4. QEngine's actual repository position

Repository audit snapshot:
- Main: `495c90942a0a934638d7a4b9db6159b13b4531fd`.
- Canonical integration branch: `integration/asset-workspace-mainline`.
- Integration head: `5500146ba67e44c65f81895002f7b879bff1c262`.
- PR #74: Draft, open, mergeable, 85 commits ahead / 0 behind main, 24 changed files.
- Six latest PR workflow runs on the exact integration head completed successfully: Validate, Web E2E, Agent API Container, MCP Bridge, Secret Scanning, and Pages build/artifact validation. Pages production deployment was skipped in PR context.
- Do not interpret CI success as live provider, live production deployment, physical Android, or full asset-format acceptance.

Relevant existing foundations found:
- `src/App.tsx`, existing Prompt Studio and game workflow.
- `src/data/promptPresets.ts` and regression tests.
- `src/lib/assetManifest.ts`, project asset identity/import/bundle contracts and tests.
- `src/lib/projectGraph.ts`, project graph persistence and tests.
- `src/components/QualityCenterView.tsx`.
- `src/components/AssetStudioView.tsx`.
- `src/lib/qengineBinary.ts` and QASM1/QEBN/WASM tests.
- `src/lib/mungilToolchain.ts` is a separate Mungil boundary; do not conflate its MGB1/MGB2 contracts with QASM1/QEBN.
- `services/qengine-mcp/` contains the MCP service and protocol/security tests.
- `server/geminiClient.ts` contains the Gemini client lifecycle implementation.

### Confirmed open work and external blockers

1. **Issue #36 — Web Asset Pipeline:** remains open. Remaining acceptance includes complete format-specific decode/preview evidence, GLB/glTF/FBX capability boundaries and dependency handling, full mobile import/preview/cancel/delete/export E2E, low-resource physical-device testing, runtime binding and production operational evidence. Do not claim a complete visual editor or real imported 3D renderer from metadata parsing or a procedural demo.
2. **Issue #71 — Firebase Pages configuration:** four public web-app values must be configured by the repository owner in GitHub Actions Variables/Secrets and Firebase Authorized Domains/provider settings. PR #70 only wires the configuration; it does not supply the values.
3. **Firebase user auth and Gemini BYOK for multi-user agent calls:** server-side Firebase identity verification and encrypted per-user provider-key lifecycle remain separate acceptance requirements. The machine bearer token is not end-user identity.
4. **Project revision lifecycle:** immutable revision/version history and conflict/idempotency behavior must use the canonical game repository; do not create a second project database or pretend revision tools already exist.
5. **MCP hosting and ChatGPT connection:** Worker adapter CI is not a deployed Worker, public HTTPS endpoint, production secret setup, approved plugin, or successful ChatGPT connection.
6. **Physical Android acceptance:** browser CI is not a physical-device test on the target itel A70.

## 5. Product gap register

Priorities are product recommendations, not claims of implementation.

| ID | Product gap | Priority | Canonical owner / reuse rule | Acceptance evidence |
|---|---|---:|---|---|
| G-01 | End-to-end prompt-to-playable reliability | P0 | Existing generation/refinement pipeline; no second generator | Prompt fixtures, playable artifacts, runtime tests |
| G-02 | Incremental project-aware regeneration | P0 | Existing project graph and canonical game identity | Change only affected nodes; regression tests prove unrelated nodes unchanged |
| G-03 | Quality evidence and repair loop | P0 | Extend existing Quality Center and test infrastructure | Machine-produced test report; `not_tested` never counted as pass |
| G-04 | Asset decode/preview truthfulness | P0 | Existing asset manifest, attachment pipeline and Asset Studio remain distinct | Real fixtures per advertised format; explicit unsupported/error state |
| G-05 | Safe project import/export and recovery | P0 | Existing project bundle/graph contracts; no second ZIP implementation | Deterministic round-trip, adversarial archive tests, rollback/cancel tests |
| G-06 | Low-resource mobile performance profile | P0 | Existing runtime/benchmark surfaces | Reproducible device/browser benchmarks and memory/FPS reports |
| G-07 | Firebase user identity and BYOK lifecycle | P0 | Existing Firebase Auth, Firestore and Agent API | User-bound auth, encrypted secrets, rotation/revocation and quota tests |
| G-08 | MCP project-aware operations | P1 | Existing MCP adapter and canonical Agent API | Allowlisted tools, user authorization, audit log and end-to-end tests |
| G-09 | Animation/physics authoring UX | P1 | Existing game/world contracts and current UI modules | Functional interaction tests and playable runtime proof |
| G-10 | Optional asset-provider adapters | P2 | Existing asset contracts and provider-neutral boundaries | Provider conformance tests; explicit cost/rights/limits |
| G-11 | Collaboration and immutable revisions | P2 | Existing canonical game repository and project identity | Conflict, idempotency, ownership and restore tests |
| G-12 | Marketplace, social and monetization platform | P3 | New product scope only after core PMF | User demand, legal/licensing, operational and unit-economics evidence |

### Quality Intelligence acceptance model

Do not create an AI-generated arbitrary quality score. Build evidence from actual deterministic checks and report at least:
- build and artifact integrity;
- scene/project schema validity;
- asset reference and byte/checksum integrity;
- input and touch behavior;
- gameplay objective/loop tests;
- runtime fatal errors;
- performance and memory budget;
- export/import round-trip.

Every check must carry `passed`, `failed`, `not_tested`, or `unsupported` status, with test version, timestamp, target profile and evidence reference. Only applicable passed checks contribute to an acceptance decision.

### Low-resource profile policy

Use profiles as configurable budgets, not arbitrary universal device guarantees:
- `ultra-low`, `low`, `balanced`, `high`, `desktop`.
- Measure frame time/FPS, memory, startup time, asset bytes, texture dimensions, draw calls where observable, and input latency.
- Keep 2D web games as the initial benchmark class.
- Treat 3D and heavy physics as separate workload classes.
- Physical itel A70 testing is required before claiming device acceptance.

## 6. Roadmap mapping and execution order

Preserve the existing W0–W9 / integration roadmap and the current single-branch policy. This market strategy does not create a competing roadmap.

| Order | Existing workstream | Market-driven outcome | Guard |
|---|---|---|---|
| 1 | W0/W1 governance and source-of-truth | One canonical implementation per responsibility | Reconcile ledger and exact branch/PR first |
| 2 | W2 asset/project foundation | Reliable project identity, manifest, graph and safe transfer | Preserve generator attachments separately |
| 3 | W3 user journeys | Smooth prompt, asset, preview, import/export journeys | Desktop and mobile E2E |
| 4 | W4 generator stability | Prompt-to-playable and incremental repair | Existing generation pipeline only |
| 5 | W5 security and quality | Evidence-producing quality gates | No fake pass or unsupported capabilities |
| 6 | W6 performance/accessibility | Low-resource mobile browser profiles | Physical device evidence separate from CI |
| 7 | W7 operations/integration | Auth, BYOK, API/MCP and deployment hardening | No production claim without live smoke |
| 8 | W8/W9 release/scale as defined in canonical roadmap | Controlled rollout, monitoring and capacity | Owner approval and production DoD |

Before implementation, reread `docs/INTEGRATION_GOVERNANCE.md`, `docs/WEB_EXECUTION_LEDGER.md`, `docs/GOOGLE_AI_STUDIO_WEB_DEVELOPMENT_ROADMAP.md`, and relevant GitHub issue acceptance criteria. If current branch/PR status differs from this snapshot, live GitHub state wins and this document must be updated.

## 7. Recommended product model

Use **Free Core + Paid Productivity + Optional Services**:
- Free: usable core game creation, browser preview, BYOK, and basic export within safe operational limits.
- Creator: project convenience, expanded asset workflows, history and higher productivity.
- Pro: advanced QA, profiling, larger project capacity and workflow automation.
- Studio: collaboration, shared workspace, governance and team controls.
- Optional services: hosted builds, managed AI, asset generation or deployment, with explicit quotas and cost disclosure.

Do not require a QEngine-paid AI subscription to use the core product. Do not silently fall back to paid providers. Do not subsidize unbounded AI or binary storage.

## 8. Validation plan before product-market-fit claims

Run the same five tasks in QEngine and selected comparators:
1. simple 2D platformer;
2. endless runner;
3. physics puzzle;
4. top-down game with NPC behavior;
5. targeted change to an existing game without unrelated regressions.

Record:
- time to first playable;
- successful playable rate;
- manual interventions;
- generation retries;
- critical test pass rate;
- asset/ZIP integrity;
- build size and startup time;
- memory and frame-time/FPS on named devices;
- export/import success;
- AI and infrastructure cost per successful project;
- creator satisfaction and intent to reuse.

Recruit separate cohorts: non-coders, hobbyists, indie developers, educators and small studios. Include Indonesian-language prompts and real entry-level Android devices. Do not infer product-market fit from downloads or waitlist counts alone.

## 9. Decision log

- **Adopt:** browser-first creation with Android-browser compatibility as a first-class test target.
- **Adopt:** project-aware agents, MCP/API interoperability and evidence-based QA.
- **Adopt:** incremental changes, recovery and explicit capability states.
- **Defer:** marketplace, social graph, advanced multiplayer, native editor, full professional 3D editor and custom model training.
- **Reject:** parallel generator, duplicate asset registry/store, duplicate compiler/runtime, unbounded paid fallback, and unverified performance or format claims.
- **Do not change:** canonical project identity, existing generator pipeline, Mungil MGB1/MGB2 separation, QASM1/QEBN version boundaries, Firebase security rules or production branch as a side effect of this research.

## 10. Sources and review cadence

Primary/official sources:
- Sensor Tower, [Southeast Asia Mobile Gaming 2025](https://sensortower.com/blog/southeast-asia-mobile-gaming-2025).
- JetBrains, [The State of Game Development 2025](https://lp.jetbrains.com/the-state-of-gamedev-2025/).
- Unity, [2026 Unity Game Development Report](https://unity.com/resources/gaming-report).
- Unity, [AI tools and MCP](https://unity.com/features/ai).
- GDevelop, [Individual pricing](https://gdevelop.io/pricing/individual).
- Rosebud AI, [Pricing](https://rosebud.ai/pricing).
- Ludo.ai, [API and MCP](https://ludo.ai/docs/api-mcp), [CLI](https://ludo.ai/developers/cli).
- Godot, [Official site](https://godotengine.org/).
- Roblox, [Creator Hub](https://create.roblox.com/).
- Scenario, [Official site](https://www.scenario.com/).
- Meshy, [Official site](https://www.meshy.ai/).
- Inworld, [Official site](https://inworld.ai/).
- Convai, [Official site](https://www.convai.com/).
- Replit, [Official site](https://replit.com/).
- Cursor, [Official site](https://cursor.com/).

Review pricing and feature claims at least quarterly and before any packaging decision. Review market assumptions after each user-research cohort or meaningful change in target segment. Record date, evidence, confidence and decision changes; preserve historical decisions rather than silently rewriting them.
