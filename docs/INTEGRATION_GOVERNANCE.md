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

- PR #31 (Mungil Toolchain v0.1) is merged into main; merge commit: 71cdf74afbf1c7e07ffe1b163462602f83aa716c.
- PR #32 (Universal Game DNA v1) was squash-merged into integration as 657d646d2a532eec7f14a9ab101ade07eb9f62ad and delivered to main through PR #33; PR #33 merge commit: 5f273278a00f44ed250d642bff2bee1682fd2690.
- PR #35 (web runtime performance optimization) is merged into main; merge commit: 2e911f7402cf060fef4313582c91eee4264b97ec. Issue #34 is closed after three independent Lighthouse runs and all exact-head workflows passed.
- All eight permanent category branches and integration/ready-for-main were synchronized to 2e911f7402cf060fef4313582c91eee4264b97ec after the release.
- PR #29 remains a draft legacy workstream with 196 commits. Its P0 rights clearance and P2–P8 runtime/provider evidence remain incomplete. Do not merge it wholesale or treat its CI pass as proof those features are complete. Extract only independently complete, non-conflicting work with exact-head evidence.
- Current web project follow-up: issue #36 (safe asset upload/import/preview/export) is assigned to the permanent dev/asset-pipeline branch. Keep the web/PWA project as the active scope until its requested capabilities and release gates are complete.
- The next repo-wide Mungil baseline/rights audit remains tracked in issue #20 on dev/quality-engineering. It must not be marked complete until every acceptance item has evidence.
