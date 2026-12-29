# QEngine documentation index

This index is the navigation map for repository documentation. Keep one canonical owner for each subject; update the owning document instead of creating another status, architecture, policy, or checklist file.

**Live handoff (2026-12-28):** PR #122 is the only open integration PR; branch `integration/qengine-pr119-pr120-reconcile`; code/test checkpoint `9e91c2e4aafdfd671637c679ac4ac6d96960f089`; all six exact-head workflows passed. PRs #119/#120 closed as superseded with history retained. `main` unchanged. The Web Execution Ledger is authoritative for current evidence and blockers.

## Current operating authority

| Purpose | Canonical document | Ownership boundary |
|---|---|---|
| Live execution state | [Web Execution Ledger](WEB_EXECUTION_LEDGER.md) | Current branch/PR/issue state, exact-head evidence, accepted work, blockers and next actions. Historical entries are explicitly superseded. |
| Integration and merge policy | [Integration Governance](INTEGRATION_GOVERNANCE.md) | Branch ownership, PR sequencing, promotion, merge and release controls. |
| System architecture | [Ecosystem Architecture](QENGINE_ECOSYSTEM_ARCHITECTURE.md) | Component ownership, layer boundaries, dependency direction and cross-component contracts. |
| Web scope and staged roadmap | [Web Consolidation Roadmap](QENGINE_WEB_CONSOLIDATION_ROADMAP.md) | Product scope, work-package order, architectural decisions and release gates. |
| Acceptance criteria | [Web Completion Checklist](QENGINE_WEB_COMPLETION_CHECKLIST.md) | Testable W0–W7 criteria and completion definitions; not a second live status ledger. |
| Repository audit snapshot | [Repository Audit — 2026-12-15](REPOSITORY_AUDIT_2026-12-15.md) | Immutable point-in-time inventory, findings, PR/issue disposition and governance risks. Refresh with a new dated audit rather than silently rewriting historical evidence. |
| Historical development record | [Development Log](DEVELOPMENT_LOG.md) | Chronological implementation, test, deployment and handoff history. Do not duplicate current status tables here. |

## Product, workflow and market

| Subject | Canonical document | Ownership boundary |
|---|---|---|
| Prompt Studio product | [Web Game Prompt Studio](WEB_GAME_PROMPT_STUDIO.md) | Product definition, user-facing capability and product acceptance direction. |
| Repository-aware agent workflow | [Repository-Aware Prompt Workflow](REPOSITORY_AWARE_PROMPT_WORKFLOW.md) | Prompt execution algorithm, repository capability discovery and agent constraints. |
| Google AI Studio workflow | [Google AI Studio Web Roadmap](GOOGLE_AI_STUDIO_WEB_DEVELOPMENT_ROADMAP.md) | AI Studio-specific operating workflow and task prompt; does not replace the project roadmap. |
| Market and competitors | [Market Intelligence and Product Strategy](MARKET_INTELLIGENCE_AND_PRODUCT_STRATEGY.md) | Sourced market signals, competitor watchlist, pricing snapshots and product hypotheses. |

## Architecture contracts and integrations

| Subject | Canonical document | Ownership boundary |
|---|---|---|
| Scene, map and level schemas | [World Document Contracts](WORLD_DOCUMENT_CONTRACTS.md) | Browser-side versioned document contracts and validation boundaries. |
| MungilEngine adapter | [MungilEngine Adapter Contract](MUNGIL_ENGINE_ADAPTER_CONTRACT.md) | QEngine-owned headless adapter request/response, security and capability boundary. |
| MungilEngine adoption | [MungilEngine Integration](MUNGIL_ENGINE_INTEGRATION.md) | Integration strategy, ownership mapping, provenance and adoption gates. |
| Mungil language and WASM | [Mungil Language/WASM Toolchain](MUNGIL_LANGUAGE_WASM_TOOLCHAIN.md) | Language, bytecode and WebAssembly toolchain direction. |
| Mungil language development handoff | [Mungil Language Handoff](MUNGIL_LANGUAGE_HANDOFF.md) | Current implementation map, exact-head evidence, active integration PR and remaining reconciliation work. |
| Typed Mungil functions | [Mungil Typed Functions](MUNGIL_TYPED_FUNCTIONS.md) | Experimental bounded f64/bool typed frontend; interpreter-only and separate from production MGB1/MGB2/WASM32 ABI. |
| AI providers and ChatGPT | [AI Provider and ChatGPT Integration](AI_PROVIDER_AND_CHATGPT_INTEGRATION.md) | Provider routing, capability boundaries and integration status. |
| Local AI and generation | [Local AI and Generation Contract](LOCAL_AI_GENERATION_CONTRACT.md) | Prompt/generator ownership, seed semantics, local memory, offline/online boundaries, character/camera constraints and measurable quality gates. |
| Procedural PBR texture baker | [bakeTextures.ts](../src/lib/bakeTextures.ts) | Seeded CPU maps: albedo, tangent normal, ORM, curvature, weathering and height; preset-aware Godot StandardMaterial3D template. |
| Visual Lexicon v2 | [Visual Lexicon v2](QENGINE_VISUAL_LEXICON_V2.md) | Canonical 170-term visual vocabulary, prompt/runtime partition, conflict groups, tier costs and scene presets. |
| Agent API schema | [Agent API OpenAPI](QENGINE_AGENT_API_OPENAPI.yaml) | Machine-readable HTTP API contract; update alongside implementation and contract tests. |
| MCP service | [MCP Deployment](QENGINE_MCP_DEPLOYMENT.md) | Optional MCP deployment reference; not proof of a hosted service. |

## Operations, security and device evidence

| Subject | Canonical document | Ownership boundary |
|---|---|---|
| GitHub Pages and Firebase setup | [GitHub Pages/Firebase Deployment](DEPLOYMENT_GITHUB_PAGES_FIREBASE.md) | Static hosting configuration and public Firebase client configuration. |
| Render deployment | [Render Deployment](DEPLOYMENT_RENDER.md) | Render staging blueprint and server deployment instructions. |
| Firebase security operations | [Firebase Security](SECURITY_FIREBASE.md) | Credential exposure, rotation and operator actions. |
| Firestore security invariants | [Firestore Security Specification](../security_spec.md) | Rules-level data invariants and adversarial access expectations. |
| AI agent resource-abuse audit | [AI Agent Resource-Abuse Audit](security/AI_AGENT_RESOURCE_ABUSE_AUDIT.md) | Limited static review and operational follow-up; not a production-clean certification. |
| Runtime security baseline | [QEngine Runtime Security Baseline](security/RUNTIME_SECURITY_BASELINE.md) | Secrets, authentication, response headers, artifact integrity, CI/CD and deployment validation; operator controls remain unverified. |
| Mobile audit and recovery history | [Mobile Device Audit — 2026-12-15](MOBILE_DEVICE_AUDIT_2026-12-15.md) | Consolidated device evidence, production white-screen recovery, runtime fallback follow-up and physical-device acceptance limits. |

## Decision records and working artifacts

- [ADR-0001 — Preserve Directory Layout](adr/0001-preserve-directory-layout.md): accepted QDAS-001 decision; do not restructure `src/`, `apps/` or `engine/` for cosmetic reasons.
- [ChatGPT–QEngine integration design](superpowers/specs/2026-12-15-chatgpt-qengine-integration-design.md): design specification.
- [ChatGPT–QEngine integration plan](superpowers/plans/2026-12-15-qengine-chatgpt-integration.md): execution plan derived from that specification.\n- [Visual Lexicon Ecosystem v1 execution plan](superpowers/plans/2026-12-28-visual-lexicon-ecosystem-v1.md): staged implementation, integration, test and acceptance plan; the live status remains in the Web Execution Ledger.

## Reuse and compatibility evidence

- [Open Generative AI compatibility audit](OPEN_GENERATIVE_AI_COMPATIBILITY_AUDIT_2026-12-16.md)
- [Open-source reuse registry](OPEN_SOURCE_REUSE_REGISTRY_2026-12-16.md)

## Documentation maintenance rules

1. Search this index and the current owner document before creating a new document.
2. Add new material to the existing canonical owner when the subject and responsibility are the same.
3. Keep separate documents only when they own distinct contracts, audiences, workflows or immutable evidence.
4. A dated audit or historical log is evidence, not a live source of truth. Never let an older snapshot override the live ledger or GitHub state.
5. Do not copy current branch/PR/status tables into the roadmap, checklist, development log and audit simultaneously. Link to the ledger instead.
6. Before retiring a document, merge all unique facts, decisions, commands, constraints and evidence into its canonical owner; update every inbound link and reference; then verify the target document and repository-wide references before deletion.
7. Do not remove files solely because their bytes match. Vendored upstream files, app-specific assets, generated fixtures and platform resources may intentionally be identical.
8. Preserve QDAS-001 directory layout, vendored Godot provenance, source archives, licenses, and historical Git/PR/issue evidence.



## Current development continuity — 2026-12-27

- Active implementation and review: [PR #116](../pull/116), branch `feat/art-style-intelligence-foundation`.
- Start/resume from [Development Log](DEVELOPMENT_LOG.md), [Web Execution Ledger](WEB_EXECUTION_LEDGER.md), [Local AI Generation Contract](LOCAL_AI_GENERATION_CONTRACT.md), and [Open Source Reference Audit](LOCAL_AI_OPEN_SOURCE_REFERENCE_AUDIT.md). These records preserve ownership, provenance, exact-head test evidence and remaining acceptance gates.
- Current handoff: Visual Lexicon v2 is integrated and validated on PR #116; the CPU PBR baker produces raw RGBA maps and a Godot material template. Remaining work is PNG/WebP encoding, canonical asset-store/package wiring, Godot import/round-trip validation, perceptual eight-view review, live user-owned local-model inference and physical low-entry Android profiling. The exact-head six-workflow CI evidence is recorded in the Web Execution Ledger.

- Asset-format capability and staged acceptance: [QEngine Asset Format Acceptance Matrix](QENGINE_ASSET_FORMAT_ACCEPTANCE_MATRIX.md) — distinguishes parser recognition, typed contracts, Project Asset Library intake, ZIP bundle support and Godot scene export.
