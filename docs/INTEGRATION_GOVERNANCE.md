# QEngine Integration Governance

**Status:** Active delivery policy  
**Integration branch:** `integration/ready-for-main`  
**Release target:** `main`

## Branch ownership

Use one long-lived branch per work category. Do not create temporary branches for individual fixes, phases, or small tasks.

| Permanent branch | Scope |
|---|---|
| `dev/mungil-language` | Mungil language, compiler, bytecode, WASM and developer tooling |
| `dev/game-intelligence` | Game DNA, semantic understanding, embeddings, variation and design intelligence |
| `dev/asset-pipeline` | Asset generation, upload, import, preview, conversion and export |
| `dev/physics-runtime` | Character state, movement, animation, collision and physics |
| `dev/gameplay-runtime` | Gameplay systems, AI, world simulation and progression |
| `dev/editor-workspace` | Editor UI, UX, workspace, scene/level/map authoring and accessibility |
| `dev/web-runtime` | Browser runtime, rendering, build, PWA and deployment-facing web integration |
| `dev/quality-engineering` | Tests, security, performance, reliability, observability and CI |

## Promotion flow

1. Implement and commit related work on its permanent category branch. Do not create a new branch for each task.
2. Before starting, inspect the latest branch HEAD, related issues, existing files, tests and the development log. Continue from the last verified checkpoint; do not repeat completed discovery or reimplement an existing capability.
3. When a coherent category batch is complete, open or reuse a PR targeting `integration/ready-for-main`, not `main`. Keep PR count low: one active category PR per coherent batch, not one PR per minor change.
4. Merge into the integration branch only after code review, conflict checks, relevant regression tests, security checks and all required CI workflows pass on the exact PR head.
5. The integration branch is the only branch that may open a release PR to `main`. That single final PR must contain all accepted category work and pass the full required CI suite on its exact head.
6. After the final PR is merged, synchronize the integration and category branches with the new `main` baseline before further work. Preserve the permanent branch names.

## Acceptance and evidence rules

- A passing build or unit test does not prove a feature is complete. Distinguish implemented, partial, provider-dependent, unsupported and not evaluated.
- Never promote work with open mandatory acceptance gates, unverified third-party rights, missing runtime evidence, or unresolved security concerns.
- Every accepted batch records: issue IDs, objective, changed paths, exact commit SHA, design decisions, commands/tests, workflow run IDs and per-job conclusions, performance measurements, blockers and next action.
- CI evidence is valid only for the exact commit SHA tested. Any code change invalidates prior exact-head validation.
- Preserve failed and superseded test results. Retries may diagnose nondeterminism, but must not erase failures or weaken thresholds merely to obtain a green result.
- Avoid redundant work: consult this policy, the issue acceptance checklist, `docs/DEVELOPMENT_LOG.md`, roadmap and acceptance audit before implementing. Reuse existing helpers and tests; add only missing coverage.
- Prefer deterministic tests, bounded resource usage, explicit cancellation/timeouts, safe import/export validation, and measurable performance budgets.
- Keep credentials, provider calls, untrusted files and imported executable content behind explicit security boundaries.

## Current integration checkpoint

- PR #31 (Mungil Toolchain v0.1) is already merged into `main`.
- PR #32 (Universal Game DNA v1) passed all four required workflows on exact head `288bdb860f40f2440159fdc27e2eed41e7e0fa93` and was squash-merged into this integration branch as `657d646d2a532eec7f14a9ab101ade07eb9f62ad`. It was deliberately not merged directly into `main`.
- PR #29 remains a draft legacy workstream. Its own acceptance audit records P0 rights clearance and P2–P8 runtime/provider evidence as incomplete. Do not merge it wholesale or treat its CI pass as proof those features are complete. Extract only independently complete, non-conflicting work with evidence.
- The final integration PR has not yet been opened. Open it only after the remaining category batches are complete and the integration branch passes exact-head CI.

## External editor synchronization (Google AI Studio and similar tools)

- Treat every external-editor push as an unreviewed source change, not as an accepted release. Do not push directly to `main` or the integration branch from an external editor.
- Synchronize external-editor work into the matching permanent category branch, then inspect the full commit/file diff against current `main` and the last verified category checkpoint.
- Before promotion, verify package manifest/lockfile consistency, imports for generated or applet configuration files, secret handling, server runtime dependencies copied into Docker images, and all affected test/workflow paths.
- Reconcile overlapping files with the current `main` baseline before merging; never merge an old category or integration branch wholesale when it is behind or diverged.
- If an external push has already broken `main`, a narrowly scoped emergency hotfix PR directly to `main` is permitted only to restore a known-good build/runtime contract. It must still pass all required workflows on the exact final PR head. Record the exception in the development log, then rebase the permanent category and integration branches onto the repaired `main`.
- A green build alone is insufficient: browser/mobile E2E, production Docker/API smoke tests, secret scanning, and measured Lighthouse thresholds remain mandatory. Any code or test change invalidates prior exact-head CI evidence.


## Web-only scope lock and no-repeat execution policy (owner decision, 2026-12-14)

- Until QEngine web production Definition of Done is accepted, web/PWA/API/product UX, assets, security, quality, hosting and operations are the only active development scope.
- Native Android/iOS/desktop, native Godot engine builds, APK/AAB, ARM64 assembly/native binary toolchains and unrelated engine expansion are deferred. Do not create parallel implementation branches or PRs for them during the web release effort.
- Godot Web/browser-facing features remain eligible only when they are an agreed part of the web product acceptance criteria.
- Before starting a task, read `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md`, `docs/DEVELOPMENT_LOG.md`, this governance file, the related issue checklist and current branch/PR state. Search for existing implementations and tests before writing code.
- Reuse one canonical implementation in the active root app. Do not fork behavior into `apps/qengine-prompt-studio/`; it remains a fallback until explicit migration/retirement acceptance.
- Every issue must have observable acceptance criteria and evidence links. Use `NOT STARTED`, `IN PROGRESS`, `BLOCKED`, `IMPLEMENTED`, `TESTED`, `ACCEPTED`; only `ACCEPTED` means done. Record exact SHA, test names, workflow IDs, failures and owner actions.
- Close each batch by synchronizing issue checklist, PR, roadmap and development log. Preserve failed/superseded attempts. A new code commit invalidates previous exact-head CI evidence.
- The later native/platform roadmap may be re-baselined only after W0–W7 web production sign-off. Reuse the web project's mature APIs, schemas, auth, asset contracts, design system, provider boundaries, security controls and test fixtures rather than rebuilding them.


## Integration checkpoint — 2026-12-14 (authoritative current snapshot)

- Main: `4631ca71bffdbfcd383db572dc72e0e634355f82`.
- PR #37 remains OPEN + DRAFT at `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; current compare is 86 ahead / 5 behind, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`; GitHub reports `mergeable=false`.
- PR #43 post-merge validation completed successfully (Validate QEngine Web run `49161109001`, Secret scanning run `49161109003`). This validates that documentation merge baseline, not the integration branch or production release.
- Do not replace current mainline App/Auth/Asset Studio/generator attachment code with older integration snapshots. Preserve the two distinct asset subsystems. Reconcile the asset-specific modules through a fresh branch based on current main and narrowly adapt App/StudioDrawer integration.
- Issue #36 stays open until all acceptance criteria, including 3D rendering/dependency handling, archive cancellation and adversarial security coverage, browser journeys and exact-head CI, are evidenced.

### Post-audit documentation release — 2026-12-14

- PR #44 (current web-first audit, integration status and issue #36 acceptance gaps) was squash-merged to `main`: `66c77674dd2a6bd46e0671e46705d3484f97015a`.
- Current main baseline is now `66c77674dd2a6bd46e0671e46705d3484f97015a`; this is a documentation-only merge after the previously recorded PR #43 baseline.
- No push-triggered workflows were returned for this documentation-only merge; no application test or deployment is claimed from this commit.
- PR #37 remains open/draft at `0f0294262f9e53d4ac19a4d4c8491afcf1018851`; compare now reports 86 ahead / 6 behind, 24 changed paths, merge base `2e911f7402cf060fef4313582c91eee4264b97ec`, and `mergeable=false`. Keep it out of main until a fresh-main selective integration and exact-head acceptance are complete.
