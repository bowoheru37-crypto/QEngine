# QEngine Web — Google AI Studio Development Roadmap

**Status:** Proposed execution contract  
**Scope:** QEngine Web only  
**Primary repository:** `bowoheru37-crypto/QEngine`  
**Implementation authority:** repository source, tests, CI and current integration governance — never AI Studio chat history alone.

> This document is a planning and execution contract. It does not claim that any unimplemented feature is complete, that CI has passed, or that production deployment is available.

## 1. Mission and non-goals

Complete, stabilize and improve the existing browser-first QEngine Web application through Google AI Studio without creating parallel implementations, duplicate files, duplicate constructors, duplicate state, duplicate variables, conflicting schemas, redundant dependencies or repeated work.

Preserve existing working behavior and architectural decisions. Extend the canonical implementation in place. Prefer the smallest independently testable change.

This roadmap does not authorize:
- Rebuilding existing features merely because AI Studio proposes a new implementation.
- Merging legacy or experimental branches wholesale.
- Creating parallel generators, asset pipelines, project stores, auth systems, API clients or design systems.
- Native Android/iOS/desktop/Godot expansion or broader Mungil compiler/runtime work.
- Adding paid services, cloud storage, credentials, secrets or production deployment resources without explicit approval.
- Claiming unsupported file formats, conversion, rendering, runtime execution or provider capabilities.

## 2. Source-of-truth hierarchy

Resolve disagreements in this order:

1. Current `main` source and tests.
2. Current approved integration branch and its active PR, as specified by `docs/INTEGRATION_GOVERNANCE.md`.
3. Canonical contracts, architecture and execution ledger referenced by that governance document.
4. Open issue acceptance criteria and verified exact-head CI evidence.
5. Historical PRs, branches, chat history and AI Studio generated suggestions (reference only).

Before each task, inspect current governance and ledger. If their stated branch/PR is stale or missing, stop promotion and reconcile governance against GitHub's actual open PRs and branches before creating another integration path. Never infer that a historic branch or PR remains active.

## 3. Work packages and order

### W0 — Repository baseline and continuity

- Record current `main` SHA, integration branch SHA, active PR, open issues, workflows and latest successful exact-head CI.
- Read `docs/INTEGRATION_GOVERNANCE.md`, the canonical web execution ledger, development log and relevant issue acceptance criteria.
- Inspect the working tree and changed-file list before editing.
- Map existing features to their actual source modules, contracts, API routes, storage, UI entry points and tests.
- Classify each item as: implemented and verified; implemented but unverified; partial; missing; unsupported; blocked; deferred.
- Preserve historical evidence; do not repeat completed work or treat old CI as proof for a newer SHA.

**Exit gate:** a dated baseline with exact SHAs, canonical owners, outstanding criteria, blockers and test commands.

### W1 — Canonical architecture and ownership map

Maintain one authoritative owner for each responsibility. Confirm actual paths before editing; examples below are known boundaries, not permission to create replacements.

| Responsibility | Canonical boundary / rule |
|---|---|
| Main application and navigation | Existing `src/App.tsx`; extend current routes/views |
| Generator attachments | Preserve `src/lib/gameAssets.ts`, `server/assetPipeline.ts` and existing Asset Studio |
| Project asset library | Preserve existing project Asset Workspace / asset pipeline and IndexedDB store |
| World documents | `src/lib/worldDocuments.ts` is canonical scene/map/level validation |
| Godot Web ZIP | Reuse `src/lib/godotZip.ts`; do not create another ZIP exporter |
| API and provider secrets | Existing server routes/adapters; secrets remain server-side |
| Authentication and user settings | Reuse existing Firebase/Auth integration and Firestore rules |
| UI and design system | Extend existing components and styles; no parallel component library |
| Tests and CI | Extend existing scripts, fixtures, Playwright suites and workflows |

Create or update a compact ownership registry only if the existing ledger does not already provide it. Every new module must state its single responsibility, public API, owner, dependencies and test location.

**Exit gate:** no overlapping owners, no competing schemas or stores, and documented dependency direction.

### W2 — Duplicate and conflict prevention

Before writing code, search the repository and history for:
- Existing function, class, constructor, hook, component, schema, type, interface and constant names.
- Equivalent behavior under different names.
- Existing API endpoints, storage keys, IndexedDB stores, event names and validation functions.
- Existing dependencies and utilities that already solve the requirement.
- Existing tests/fixtures that can be extended.

For each proposed addition, record: existing implementation found; reuse/extend decision; why a new abstraction is necessary if no reuse is possible.

Required controls:
- One canonical implementation per behavior and one canonical schema per domain contract.
- No shadow copies such as `*New`, `*V2`, `*Final`, duplicate helpers or parallel stores without an approved migration.
- No repeated literals for shared limits, routes, keys or capability declarations; centralize only genuinely shared values.
- No second state source when existing application state or persistence already owns the value.
- No unnecessary package/dependency or version drift.
- No broad rename/refactor mixed into a feature task.
- Remove dead code only when usage search and tests prove it is safe.
- Avoid speculative abstractions and premature generic frameworks.

**Exit gate:** duplicate scan and ownership review attached to the task record; no unexplained duplicate responsibility.

### W3 — Google AI Studio operating workflow

Use AI Studio as a coding assistant, not as the repository's source of truth.

For every bounded task:
1. Give AI Studio the current repository context, relevant files, architecture rules and exact issue acceptance criteria.
2. Ask it to inspect before proposing edits. Require a list of files it intends to change and existing implementations it found.
3. Require a plan with behavior, edge cases, risks, tests and explicit non-goals.
4. Approve only the smallest coherent patch. Reject broad rewrites and generated files that duplicate existing modules.
5. Apply changes to the governed repository branch; do not let AI Studio create an alternate architecture or overwrite unrelated files.
6. Review the complete diff, not only the generated summary. Check imports, exports, call sites, types, dependency graph and lockfile.
7. Run focused tests, then relevant full validation. Fix root causes; never silence a failing test or lower a quality threshold to get a green build.
8. Record exact commit SHA, changed paths, commands, results, workflow IDs, failures and remaining work.
9. Continue from the latest verified commit. Re-read the ledger after context changes; do not restart from a generic prompt.

AI Studio must be told explicitly: do not create duplicate files/functions/classes/constructors/variables; do not replace existing working logic without proof; do not invent APIs, packages, environment variables or test results; do not claim completion without evidence.

### W4 — Web application and generator stability

- Preserve existing Prompt Studio and generation endpoints; extend existing orchestration instead of creating a second generator.
- Verify request/response contracts, streaming cancellation, retries, timeout behavior, validation and provider failure handling.
- Preserve existing game/project data and backward compatibility.
- Ensure deterministic planning fallbacks are labeled honestly and are not represented as model-generated output.
- Verify loading, empty, error, partial, retry and success states.
- Keep UI responsive and accessible on desktop and mobile browsers.

**Exit gate:** focused unit/integration tests and existing generator regression suites pass.

### W5 — Project assets, workspace and formats

Continue the open asset acceptance work without replacing the two distinct existing asset systems.

- Complete legacy `assetManifest` migration with idempotency and rollback tests.
- Verify preview/decode for every format actually advertised as supported.
- Keep unsupported formats disabled or explicitly marked unsupported.
- Build a GLB/glTF/FBX capability matrix separating signature parsing, structural validation, preview, dependency resolution and conversion.
- Resolve relative GLTF dependencies safely; block external network references by default.
- Strengthen SVG sanitization with parser-grade handling and adversarial fixtures.
- Add GIF and video preview only when implemented and tested; do not imply editing/encoding capability.
- Cover upload, preview, import, cancellation, delete, download and export on desktop and mobile.
- Test quota errors, multi-tab contention, object URL cleanup, archive expansion limits, cancellation and recovery.
- Preserve project isolation, checksums, provenance and stable IDs.

**Exit gate:** format-specific fixtures, round-trip tests, desktop/mobile E2E and bounded resource tests pass.

### W6 — Security, privacy and dependency integrity

- Keep API keys, provider credentials and privileged operations on the server.
- Validate all untrusted input at trust boundaries; never execute imported JS, HTML, WASM or embedded scripts.
- Enforce auth/authorization on server routes and Firestore rules; test deny-by-default cases.
- Apply rate limits, request size/time limits, safe error messages and abuse controls.
- Validate archive paths, expansion ratios, file counts, content signatures and parser boundaries.
- Audit dependency provenance, license, vulnerabilities, lockfile integrity and transitive additions.
- Prevent secrets and sensitive prompt content from leaking into logs, telemetry, client bundles or artifacts.
- Add negative tests for malformed input, unauthorized access, replay, oversized payloads and provider outages.

**Exit gate:** security tests and secret scanning pass on exact candidate SHA; no unreviewed secret or unsafe dependency.

### W7 — Performance, accessibility and reliability

- Preserve Preact startup/bundle budgets and lazy-load expensive preview/rendering code.
- Measure cold and warm startup, route transitions, large project behavior and mobile memory pressure.
- Keep heavy parsing and previews bounded; provide cancellation and progress where supported.
- Verify keyboard navigation, focus management, labels, contrast, touch targets, reduced motion and screen-reader states.
- Run existing three-run Lighthouse gates and compare against the accepted baseline.
- Test offline/PWA, storage quota, reload recovery and browser compatibility.
- Avoid speculative caching or concurrency changes without measurement.

**Exit gate:** enforced bundle/Lighthouse thresholds and relevant mobile/desktop regression tests pass.

### W8 — Operational readiness (separate release gate)

- Verify hosting and deployment provider availability, cost and required account setup before creating resources.
- Keep free-tier constraints explicit; do not request or add a payment method without authorization.
- Define environment-variable inventory and validation without exposing values.
- Add health/readiness checks, structured safe logs, monitoring and actionable alerts.
- Document backup/restore, migration recovery, rollback and incident procedure.
- Run staging smoke tests only when an authorized staging environment exists.
- Never claim deployment, monitoring, backup or restore readiness without executed evidence.

**Exit gate:** owner-approved operational evidence. This gate is not a reason to block unrelated locally testable improvements.

### W9 — Integration and release

- Work only through the current integration governance; one active Web PR at a time.
- Batch only coherent, independently verifiable acceptance units.
- Reconcile integration with the latest `main` deliberately; preserve unrelated Google AI Studio, Firebase, Docker and security changes.
- Never force-push, merge stale branches wholesale, commit directly to `main` or merge a draft/unverified PR.
- Run required checks on the exact final PR head: build/typecheck, lint, unit/integration, desktop/mobile browser E2E, security/secret scanning, container checks and performance gates as applicable.
- Any new commit invalidates prior exact-head evidence.
- Update the issue, ledger and development log with exact SHA and workflow run IDs.
- Merge only after scoped acceptance and governance requirements pass; close issues only when their own criteria are genuinely complete.

## 4. Required task record

Every task must use this record in the issue or canonical ledger:

- **ID / package:**
- **Acceptance criterion:**
- **Current state and evidence:**
- **Canonical implementation paths:**
- **Existing behavior to reuse:**
- **Files allowed to change:**
- **Files explicitly out of scope:**
- **Dependencies / prerequisites:**
- **Behavior and edge cases:**
- **Security and performance constraints:**
- **Tests to add or extend:**
- **Commands executed and results:**
- **Commit SHA / workflow run IDs:**
- **Known failures / blockers:**
- **Remaining work / next smallest task:**

Do not mark a task complete based on generated code alone.

## 5. Standard AI Studio task prompt

Use this prompt for each individual task, filling in the bracketed fields:

> You are modifying the existing QEngine Web repository. Follow `docs/INTEGRATION_GOVERNANCE.md`, this roadmap and the current execution ledger. Task: [one bounded acceptance criterion]. Before editing, inspect the current source, tests, history and call sites. Identify the canonical implementation and all existing equivalent functions, constructors, variables, schemas, components, API routes and storage. Reuse or extend them; do not create duplicates. Do not create a second source of truth, parallel pipeline, shadow file, speculative abstraction or unnecessary dependency. Preserve existing behavior and backward compatibility. First return: (1) current implementation/evidence, (2) files to change, (3) smallest implementation plan, (4) risks and edge cases, (5) tests. Do not edit until the plan is internally consistent. After approval, change only the listed files unless a necessary dependency is explained. Add/update tests. Never invent results, APIs, secrets or capabilities. Report the complete diff, commands actually run, exact outcomes, unresolved issues and next task. If repository state or ownership is ambiguous, stop and ask rather than guessing.

## 6. Definition of done

A work item is done only when:
- Its acceptance behavior exists in the canonical implementation.
- No duplicate implementation or conflicting source of truth was introduced.
- Types/contracts, migration and backward compatibility are verified where relevant.
- Positive, negative, boundary and failure-path tests pass.
- Security, performance and accessibility implications are addressed.
- Existing regressions remain green.
- The exact final commit has the required CI evidence.
- Documentation and ledger reflect the actual state.
- Unsupported, blocked and deferred work remains clearly labeled.

The overall Web project is not production-ready until every mandatory release gate and owner authorization is complete. A green build alone is not proof of product completeness or playability.

## 7. Immediate execution order

1. Reconcile actual GitHub branch/PR state with `docs/INTEGRATION_GOVERNANCE.md` and the canonical ledger.
2. Establish current `main` and integration exact SHAs; inspect the latest merged PR and open issue #36.
3. Finish one small, high-confidence acceptance unit at a time, starting with asset migration and real format preview/decoder evidence.
4. Add duplicate/ownership review to every AI Studio task before implementation.
5. Expand desktop/mobile cancellation and low-resource coverage.
6. Close remaining security, accessibility, performance and operational gates with exact evidence.
7. Promote through the single governed Web integration PR; never create competing release paths.

---
**Change policy:** update this roadmap when a verified architectural decision changes. Preserve the prior decision and explain the replacement; do not silently rewrite history.

## 8. Workspace progress snapshot — 2026-12-16

> Live CI/branch state lives in `docs/WEB_EXECUTION_LEDGER.md`. Table below summarizes module completion inside the current `/app/applet` workspace (`2026-12-16`).

| Package | Workspace Status | Verified Evidence / Remaining Gate |
|---|---|---|
| W0 — Baseline & continuity | Verified | Canonical ownership mapped in `docs/INDEX.md`; `docs/WEB_EXECUTION_LEDGER.md` reconciled through `2026-12-16`; no duplicate doc/code owners introduced. |
| W1 — Architecture & ownership | Verified | Single owners preserved (`src/App.tsx`, `src/firebaseAuth.ts`, `src/lib/gameAssets.ts`, `src/lib/worldDocuments.ts`, `server/universalGameDNA.ts`, `server/sessionCookie.ts`, `src/lib/authSessionPersistence.ts`). |
| W2 — Duplicate & conflict control | Verified | Shared MIME/format/auth-error/API-base helpers centralized; consolidated doc cleanup verified (`25` top-level `docs/*.md` + 3 subdirs). |
| W3 — AI Studio workflow | Verified | FASE 1–4 + Auth/Pages hardening delivered incrementally with before/after verification (`272/272` unit/integration tests pass). |
| W4 — Web app & generator stability | Implemented & locally tested | `AuthPromptModal` mobile responsive fix + `authErrors.ts`, `PromptStudioView` undo/redo + validation, `server/aiSchemaValidator.ts`, `qengine-hot-reload`, `Batal`/timeout cleanup pass locally. |
| W5 — Assets, workspace & formats | Partial (core paths tested) | Embedded GLB 3D preview, DOMPurify SVG zoom, animated GIF toggle, visual Scene/Map/Level drag-drop, legacy migration tests & multi-target ZIP exporters pass; full MP4/WebM/FBX geometry decoding & external `.gltf` dependency resolution remain open. |
| W6 — Security & privacy | Hardened locally; live check open | RS256 ID token check, HMAC-SHA256 API keys & `HttpOnly` `qengine_session` cookie, strict CSRF `Origin` guard, SVG CSS sanitizer, GLB bounds, `eslint firestore.rules` pass. Live deployed Firebase/Cloud Run check open. |
| W7 — Performance, a11y & reliability | Locally checked; CI/device open | Entry bundle `98,112 B` (Auth/Firestore/exporters lazy-split); `playwright-cli` verified zero card overflow `280px`–`1440px`. Exact-head 3-run Lighthouse & physical `itel A70` retest remain open. |
| W8 — Operational readiness | Partial / external gate | Static GitHub Pages `/QEngine/` build (`404.html`, `sw.js` `v3`) verified; optional `VITE_QENGINE_API_BASE_URL` + `CORS_ALLOW_GITHUB_PAGES` documented. External server/Upstash/monitoring provisioning remains owner-managed. |
| W9 — Integration & release | Pending push | Workspace has no `.git` remote; requires commit, push, green exact-head CI, live browser & physical-device acceptance before release closure. |

