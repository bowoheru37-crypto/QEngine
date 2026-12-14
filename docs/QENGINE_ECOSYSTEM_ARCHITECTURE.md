# QEngine Ecosystem Architecture

**Status:** Architecture baseline / implementation guidance  
**Decision:** QDAS-001 = PRESERVE existing physical directory layout  
**Decision date:** 2026-12-14  
**Scope:** Browser-first QEngine Web, its API, project/asset workflows and supporting engine integration  
**Authority:** This document describes the intended boundaries. It does not claim every proposed adapter, gate or workflow is already implemented.

## 1. Executive decision

Preserve the current physical paths and names. Do not rename `apps/` to `app/`, do not rename `engine/` to `Engine/`, and do not move the root web application out of `src/`. The user's terms are treated as logical roles:

- **Main source / `src/`:** primary browser application, UI, browser-side domain logic and shared frontend types.
- **Application / `apps/`:** separately deployable or legacy application surfaces. The existing `apps/qengine-prompt-studio/` remains the static fallback and current GitHub Pages target as documented in README.
- **Supporting engine / `engine/`:** vendored/reference engine source. Current inventory includes `engine/godot/`; this is not the same thing as the TypeScript engine architecture model.
- **Engine architecture model:** `src/lib/engineArchitecture.ts` and `server/engineArchitectureApi.ts` define application-side engine profiles, systems and API behavior. Keep this distinction explicit.
- **Backend/API:** root `server.ts` plus `server/`.
- **External/service integration:** `services/`, Firebase integration and AI provider adapters.

The logical application surface may be referred to as “app” in product/design discussions, but no new root `app/` directory is required by this decision.

## 2. Repository topology (observed baseline)

```text
/
├── src/                         # Primary Vite/React browser application
│   ├── components/              # UI views and interactive components
│   ├── data/                    # Browser application data
│   ├── lib/                     # Browser-side logic, adapters, schemas and stores
│   ├── types/                   # Shared frontend/domain TypeScript contracts
│   ├── App.tsx
│   ├── main.tsx
│   └── firebase.ts
├── server.ts                    # Express application entry point
├── server/                      # API, auth, AI providers, orchestration and server tests
├── apps/
│   └── qengine-prompt-studio/   # Static legacy/fallback Prompt Studio
├── engine/
│   └── godot/                   # Godot source/reference snapshot
├── services/                    # Separately scoped integration services (e.g. MCP)
├── public/                      # PWA/static browser assets
├── tests/                       # Browser/E2E and supporting test harness
├── scripts/                     # Build, audit and maintenance scripts
├── docs/                        # Architecture, security, operations and decision records
├── .github/workflows/           # CI, E2E, security and deployment workflows
├── package.json / bun.lock      # Root dependency and script authority
├── vite.config.ts / tsconfig.json
├── Dockerfile / Dockerfile.agent
└── render.yaml / firebase.json / firestore.rules
```

This inventory is a point-in-time baseline, not a promise that every optional path always exists. New folders require a clear ownership boundary and should be introduced only when they reduce coupling or improve discoverability.

## 3. Layered ecosystem model

```mermaid
flowchart TB
  U[User / Browser / PWA]
  UI[src/components + src/App.tsx]
  APP[Application workflows and view models]
  DOMAIN[Domain contracts: Game DNA, Project Graph, Assets, World Documents]
  ADAPTER[Adapters: workspace, provider, engine, persistence]
  API[server.ts + server/* API and orchestration]
  SERVICES[services/* and external providers]
  ENGINE[engine/godot reference source]
  DATA[IndexedDB / Firebase / project storage]
  SEC[Cross-cutting security, validation, telemetry and audit]
  CI[GitHub Actions: build, tests, E2E, secret scan, deploy]

  U --> UI --> APP --> DOMAIN
  APP --> ADAPTER
  ADAPTER --> API
  API --> SERVICES
  ADAPTER --> DATA
  ADAPTER -. capability/reference only .-> ENGINE
  SEC -. applies to .-> UI
  SEC -. applies to .-> APP
  SEC -. applies to .-> API
  SEC -. applies to .-> DATA
  CI --> UI
  CI --> API
  CI --> DOMAIN
```

### Layer responsibilities

| Layer | Current homes | Responsibility | Must not own |
|---|---|---|---|
| Presentation | `src/components/`, `src/App.tsx` | Rendering, navigation, user input, accessible states | Provider secrets, direct database policy, archive trust decisions |
| Application workflows | UI orchestration and focused `src/lib/*Adapter.ts` modules | Coordinate user journeys, cancellation, progress and error mapping | Duplicated domain schemas |
| Domain/contracts | `src/types/`, `src/lib/worldDocuments.ts`, `projectGraph.ts`, `assetManifest.ts` | Stable IDs, schemas, invariants, serialization rules | UI framework or provider SDK imports |
| Browser infrastructure | `src/lib/`, `src/firebase.ts` | IndexedDB, browser APIs, PWA integration, client persistence | Server credentials or privileged authorization |
| API/application services | `server.ts`, `server/` | Authentication, authorization, request lifecycle, provider routing, server validation | Trusting browser-supplied identity or raw imported content |
| External adapters | `services/`, provider-specific modules | Isolate provider protocols, retries, timeouts and capability differences | Leaking provider-specific payloads into UI/domain |
| Supporting engine source | `engine/godot/` | Reference/source material and explicitly integrated engine components | Browser UI or unreviewed runtime execution |
| Delivery/operations | `.github/workflows/`, Dockerfiles, hosting config | Reproducible validation, deployment and operational checks | Silent bypass of required quality gates |

## 4. Ownership map for important existing modules

| Path | Canonical responsibility | Integration rule |
|---|---|---|
| `src/lib/gameAssets.ts` | Generator attachment / generated-game asset capability | Keep distinct from project asset library storage |
| `server/assetPipeline.ts` | Server-side asset pipeline and validation boundary | Validate server-side; do not trust browser validation alone |
| `src/lib/assetStore.ts` | Browser project asset bytes/metadata persistence | IndexedDB only for binary payloads; quota and cleanup errors visible |
| `src/lib/assetManifest.ts`, `src/types/assets.ts` | Typed asset metadata and manifest contract | Version schemas; migrate legacy values explicitly |
| `src/lib/projectGraph.ts`, `projectGraphStore.ts` | Project graph, revision and graph persistence | Enforce stable IDs, revision/CAS semantics and referential integrity |
| `src/lib/projectGraphBundle.ts`, `projectAssetBundle.ts` | Project graph / asset transfer envelopes | Deterministic serialization, checksum, bounded archive parsing |
| `src/lib/worldDocuments.ts` | Canonical Scene/Map/Level document validation | Do not fork validation rules in editors/importers |
| `src/lib/workspaceAdapter.ts` | Workspace representation and toolchain-facing adapter types | Keep parser/capability claims explicit |
| `src/lib/engineArchitecture.ts` | Engine profiles, system model and browser-side simulation helpers | Treat profiles as declared behavior; verify runtime claims independently |
| `server/engineArchitectureApi.ts` | Server-facing engine architecture API/telemetry | Authenticate and bound input; do not expose internal secrets |
| `server/aiProvider.ts`, `geminiClient.ts` | Server-side AI provider boundary | Provider keys stay server-only; normalize errors and timeouts |
| `server/agentAuth.ts`, `requestLifecycle.ts` | Agent/API authorization and request lifecycle | Deny by default; bounded requests and cancellation |
| `apps/qengine-prompt-studio/` | Static legacy/fallback web surface | Treat as separate app; avoid importing root app internals |
| `engine/godot/` | Godot source/reference snapshot | No implicit claim that all source is compiled or shipped to browser |

**Important separation:** Generator attachments and the general project asset library are complementary capabilities. They may share validated contracts/helpers where compatible, but must not share storage quotas, identity namespaces or lifecycle assumptions without an explicit migration and tests.

## 5. Dependency direction and import policy

Allowed direction (high-level):

1. UI may depend on application workflows and public domain contracts.
2. Application workflows may depend on domain contracts and declared adapter interfaces.
3. Browser/server adapters may implement those interfaces using their respective platform APIs.
4. Server services may depend on server-side domain contracts and provider adapters.
5. Domain contracts must not depend on UI frameworks, browser globals, Express, Firebase SDKs, provider SDKs or the Godot source tree.
6. Engine/reference code must not import UI components.
7. The static `apps/qengine-prompt-studio/` must not become a hidden dependency of the root application.
8. Shared code across browser and server must be platform-neutral and must not transitively import Node-only or browser-only modules.

### Dependency rules

- No circular imports between architectural layers. Detect cycles in CI before adopting a new dependency-analysis tool.
- Prefer existing packages and native platform APIs. A new dependency requires a documented need, maintenance/security review, license check, bundle/runtime impact, alternative assessment and owner approval when it changes cost, licensing or data exposure.
- Keep one lockfile authority for the root app (`bun.lock`); do not hand-edit dependency resolutions.
- Lazy-load heavy preview/editor/runtime dependencies at the feature boundary.
- Pin or constrain versions consistently; review direct and transitive vulnerabilities and provenance.
- Do not copy implementation between `src/`, `server/`, `apps/` and `services/`; extract a neutral contract/helper only after verifying runtime compatibility.
- Import paths must remain case-correct for Linux CI/deployment.
- No secret, service-account credential or privileged token may enter `src/`, `public/`, `apps/` static output, source maps or client environment variables.

## 6. Cross-component contracts

Every integration should document: owner, caller, input schema, output schema, version, authorization, size/time limits, failure behavior, cancellation behavior, observability and tests.

| Boundary | Contract / invariant | Verification |
|---|---|---|
| UI → application workflow | Typed commands and explicit loading/success/partial/error states | Component and workflow tests |
| Browser → API | Versioned JSON/HTTP contract; validated payload; explicit auth | API integration tests and negative authorization tests |
| API → AI provider | Normalized provider request/result, timeout, retry budget and redacted errors | Provider adapter tests and request lifecycle tests |
| Project → asset library | Stable project/asset IDs, manifest schema, references and checksums | Import/export round-trip and migration tests |
| Project Graph → Scene/Map/Level | Canonical schema and revision-aware writes | Schema, graph integrity, CAS and deterministic serialization tests |
| Workspace → engine | Capability negotiation and explicit unsupported/partial result | Contract tests and real target runtime evidence |
| App → persistence | Transaction boundaries, quota handling and recovery | Storage tests, multi-tab and quota E2E |
| CI → release | Exact commit SHA and required workflow outcomes | Workflow/check-run evidence on final PR head |

### Error contract

Errors must be typed or mapped into stable categories (validation, authorization, not-found, conflict/stale-revision, quota, unsupported-capability, provider-timeout, cancellation, internal). User-visible messages must be actionable but must not reveal secrets, stack traces, provider credentials or sensitive server details.

### Versioning and migration

- Version persisted manifests and transferable project envelopes.
- Reject unknown major schema versions safely; do not silently reinterpret them.
- Provide explicit migration functions with fixtures for supported legacy inputs.
- Preserve unknown legacy references for repair; never silently discard user project data.
- Use deterministic serialization for content whose checksum or revision is used for integrity.
- Treat multi-store operations (e.g. IndexedDB graph metadata plus Blob records) as compensating transactions unless a true atomic transaction boundary is demonstrated. Document partial-commit recovery.

## 7. End-to-end workflows

### 7.1 Generate / refine a game

1. User action enters through the primary web UI.
2. Application workflow validates the command and current project context.
3. Domain contracts establish Game DNA, constraints and target capability requirements.
4. Browser sends a bounded request to the server API.
5. Server authenticates/authorizes the caller, validates payload and starts a cancellable request lifecycle.
6. Provider adapter invokes configured AI provider using server-only credentials and normalized output contracts.
7. Artifact validation checks required structure, safe output and supported runtime capability.
8. Project/workspace stores the artifact and exposes provenance, warnings and actionable errors.
9. E2E verifies the user-visible result and failure/cancellation paths.

### 7.2 Import / organize / bind project assets

1. Select files or a project archive; enforce file-count and size limits before expensive processing.
2. Detect format using content signatures and parser checks, not extension or browser MIME alone.
3. Reject traversal, malformed archives, excessive expansion, unsupported executables and unsafe embedded resources.
4. Create stable asset identities and versioned manifest entries; compute/verify checksums.
5. Persist bytes and metadata with explicit quota/error handling.
6. Validate graph references against existing project assets; retain unresolved legacy entries for user repair.
7. Preview only formats with verified decoders; label partial/unsupported capabilities truthfully.
8. Export deterministically and re-import to verify IDs, bytes, metadata and references.

### 7.3 Engine capability / runtime handoff

1. Project declares required and preferred capabilities.
2. Engine adapter reports supported, partial or unsupported capabilities for a target.
3. Validator compares requirements with the declared capability matrix.
4. Missing capability yields a visible warning or hard block according to severity.
5. Runtime integration is only marked verified after a real target runtime test; architecture diagrams, schemas or mock benchmarks alone are not runtime proof.

### 7.4 Change-to-release workflow

1. Inspect issue acceptance criteria, current `main`, active integration branch and current PR.
2. Choose one bounded change with observable acceptance criteria.
3. Implement on the governed integration branch; preserve existing branch/PR policy.
4. Run focused tests, typecheck/lint/build, API/integration, desktop/mobile E2E, security scan and relevant performance checks.
5. Review changed dependency graph, secrets exposure, data migration and rollback behavior.
6. Record exact SHA, commands, workflow IDs and outcomes in the canonical ledger.
7. A new commit invalidates previous exact-head evidence.
8. Merge only the bounded slice with passing exact-head checks; production readiness remains a separate W0-W7 decision.

## 8. Validation, verification and security gates

| Gate | Minimum checks | Evidence |
|---|---|---|
| G0 Scope | Issue/PR ownership, acceptance criteria, change impact | Linked issue and reviewable diff |
| G1 Static | TypeScript, lint, schema/type consistency, import/cycle review | CI logs |
| G2 Unit | Domain invariants, parser boundaries, migrations, error mapping | Deterministic tests |
| G3 Integration | UI/API/provider/storage/engine contract tests | Integration tests |
| G4 Security | Secret scan, authz, input bounds, archive traversal/expansion, SVG/script safety, SSRF/URL policy, dependency audit | Security workflows and adversarial fixtures |
| G5 UX/performance | Desktop/mobile E2E, accessibility, lazy-load, bundle budgets, memory/quota, Lighthouse where applicable | Browser artifacts and performance report |
| G6 Release | Exact-head CI, deployment smoke, health checks, monitoring and rollback evidence | SHA-linked release record |

### Security baseline

- Treat all user files, archives, provider outputs and imported project data as untrusted.
- Never `eval`, dynamically execute or run imported HTML/JS/WASM/shaders/scripts in the application origin.
- Enforce server-side authentication and authorization for protected actions; client checks are UX only.
- Keep AI provider secrets and privileged credentials server-only. `VITE_*` values are public browser configuration.
- Apply request size limits, timeouts, rate limits and bounded concurrency.
- Restrict outbound network fetches; defend against SSRF and unsafe redirects if remote resources are ever supported.
- Normalize archive paths and reject traversal, symlinks where unsafe, duplicate path ambiguity, excessive entry counts and decompression bombs.
- Sanitize SVG with a parser-based allow-list policy before preview; regex-only filtering is insufficient.
- Verify checksums and media/container structure; a header check alone is not a complete decoder or malware scan.
- Apply CSP, safe iframe isolation and restrictive postMessage origin/source checks to generated game previews.
- Redact tokens, secrets, personal data and provider payloads from logs; bound telemetry retention and opt-in.
- Define retention, deletion, export and recovery behavior for local and cloud project data.

## 9. Dependency and supply-chain review

For every new or upgraded dependency, record:

- Why the dependency is needed and which layer owns it.
- Direct/transitive tree and whether it is browser, server, build or test only.
- License compatibility and maintenance health.
- Known vulnerabilities, release provenance and update strategy.
- Browser bundle impact, cold-start cost, memory footprint and lazy-loading behavior.
- Whether an existing platform API or package already in the lockfile is sufficient.

Required release hygiene: frozen-lockfile installation, dependency vulnerability review, secret scanning, no unexpected lockfile churn, and review of build output for accidental server-only code or secrets.

## 10. QDAS — Decision and Approval System

**QDAS is a proposed governance capability, not yet a claim of an implemented notification UI.**

### Notification classes

- `INFO`: completed work, test evidence or non-blocking observation. No approval required.
- `APPROVAL`: owner decision required before an irreversible, costly, externally visible or architecture-breaking action.
- `BLOCKER`: progress requires a credential, permission, provider setup or external dependency.
- `VERIFIED`: evidence-backed completion of a specific scope and SHA.
- `WARNING`: risk or degraded capability that may proceed only within documented bounds.

### Decision record fields

Each decision request must contain: stable ID; affected issue/PR/files; context and reason; options; recommended option; trade-offs; security/data/cost/compatibility impact; reversibility; default safe behavior; owner response; timestamp; implementation commit and verification evidence.

### Approval triggers

Ask the owner before:
- Renaming/moving directories or changing the physical repository topology.
- Breaking public/persisted schemas or discarding/migrating user data.
- Introducing a paid provider, external storage, telemetry collection or a new data processor.
- Changing authentication, authorization, secrets handling or public network exposure.
- Adding a major dependency with material licensing, security, size or cost impact.
- Deleting historical branches, tags, releases, data or user content.
- Deploying publicly or changing production domains/credentials when owner authorization is required.

Do not ask for approval for routine, reversible, low-risk refactors that preserve contracts and pass tests. Batch related decisions to avoid notification fatigue.

### State machine

```text
DRAFT -> PENDING_OWNER -> APPROVED -> IMPLEMENTING -> VERIFIED
                    |          |              |
                    |          +-> REJECTED    +-> BLOCKED
                    +-> EXPIRED / WITHDRAWN
```

No approval means no execution of the gated action. A timeout must never be interpreted as approval. Store decision history in version-controlled ADRs or an auditable project record; do not store secrets in decision logs.

## 11. Operational readiness and observability

Before production claims, verify:
- Build and deployment target, environment variable inventory and secret provisioning.
- Health/readiness checks and API smoke tests against the deployed host.
- Authentication and provider integration with real configured credentials.
- Structured, redacted logs; request correlation IDs; bounded telemetry and actionable alerts.
- Database/storage quota, backup/export, restore drill and data retention.
- Rollback procedure for app, API, schema and data migrations.
- Mobile/low-resource browser behavior, memory pressure, offline and reconnect paths.
- Ownership and incident response procedure.

A green CI run proves the tested commit under CI conditions; it does not by itself prove production hosting, credentials, provider readiness, backups or live operations.

## 12. Definition of done for an ecosystem change

A change is complete only when all applicable items are true:

- [ ] Correct owning layer and existing canonical implementation identified.
- [ ] Inputs, outputs, schema/version and dependency direction documented.
- [ ] Authorization, trust boundaries and data lifecycle reviewed.
- [ ] Validation, failure, cancellation and recovery behavior defined.
- [ ] Unit and integration tests cover normal, boundary and adversarial cases.
- [ ] Desktop/mobile UX and accessibility covered where user-facing.
- [ ] Performance and bundle impact measured where relevant.
- [ ] Exact-head CI evidence recorded; prior SHA results are not reused.
- [ ] Documentation, issue/PR and ledger status synchronized.
- [ ] Owner approval recorded for any QDAS-triggering decision.

## 13. Immediate implementation sequence

1. Preserve current paths and establish this architecture/ADR as the reference.
2. Reconcile the live ledger and governance docs against current `main` and the active integration branch.
3. Inventory actual import/dependency edges and classify browser-only, server-only, shared and legacy modules.
4. Add automated checks incrementally: import-cycle detection, secret scanning, dependency review and contract tests. Do not add tools until the need and CI cost are justified.
5. Define stable API and engine capability contracts before expanding runtime integration.
6. Close high-risk asset parser, SVG, archive and recovery gaps with adversarial tests.
7. Complete user journeys and production operations evidence before declaring release readiness.

## 14. Non-goals and guardrails

- This document does not authorize directory renames or broad code movement.
- It does not claim that every listed adapter/interface already exists.
- It does not claim full GLB/glTF/FBX preview/conversion, full visual editor, physics runtime or engine execution without target evidence.
- It does not authorize a new paid service or external binary-storage provider.
- Native Godot/Android/Desktop expansion remains outside the active Web-first delivery scope until the Web production definition of done is accepted.
