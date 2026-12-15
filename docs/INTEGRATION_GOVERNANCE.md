# QEngine Integration Governance

> **LIVE REPOSITORY RECONCILIATION — 2026-12-15 10:53 WIB**
>
> This block supersedes older live-status statements below; those statements remain historical evidence and must not be treated as current state.
>
> - Default/release branch: `main` at `495c90942a0a934638d7a4b9db6159b13b4531fd`.
> - Canonical Web integration: `integration/asset-workspace-mainline` at `d74f506c4fb4efc72d7c22d321186bf56b51960d`, 94 commits ahead / 0 behind `main`.
> - Mainline promotion PR: #74, Draft, base `main`; latest inspected E2E run `49431391363` failed one Project Asset Studio locator assertion. Do not merge until corrected and all exact-head gates pass.
> - Stacked DNA PR: #75, Draft, base `integration/asset-workspace-mainline`; current inspected Validate `49457114964`, E2E `49457114976`, Secret Scanning `49457115086` all pass on head `91831b8a9a6d033611c0dec1709f0e693146f8c9`. It must not be promoted independently of its base.
> - Separate Mungil/test PRs: #73 (E2E failure on recorded head), #38 (Draft, historical checks pass), #29 (Draft, historical checks pass). They remain separate workstreams; do not fold them into Web PR #74 without explicit scope/dependency review.
> - Live inventory: 43 branches, 61 PRs (48 merged, 8 closed unmerged, 5 open), 12 open non-PR issues, 8 workflow files, 7,693 Git tree entries.
> - Five `dev/*` branches share the same full SHA `13200e3725db4c6ddc6fec792238c7e0557db79e`; preserve them pending reference audit.
> - All 43 branch entries report `protected: false`; repository rulesets endpoint returned an empty list. Direct branch-protection details were inaccessible (HTTP 403). Owner/admin action is required to configure and verify protection for `main` and the integration branch.
> - Open owner blocker: Issue #71 Firebase web configuration/provider/authorized domain. Asset and Mungil roadmap issues remain open as listed in [the repository audit](REPOSITORY_AUDIT_2026-12-15.md).
> - Full inventory, exact run IDs, E2E diagnostics, branch list and release gates: [Repository Audit 2026-12-15](REPOSITORY_AUDIT_2026-12-15.md).
>
> **Promotion policy:** keep one mainline Web PR to `main` at a time. A stacked PR may target the integration branch only when its dependency is explicit and its merge order is documented. Independent Mungil/test workstreams remain separate. Never merge a draft, stale-head or failed-check candidate; every new commit invalidates prior exact-head evidence.


**Current policy:** one long-lived QEngine Web integration branch; promote independently completed work units incrementally through one open PR at a time.  
**Canonical live status:** [`docs/WEB_EXECUTION_LEDGER.md`](WEB_EXECUTION_LEDGER.md)  
**Current branch:** `integration/asset-workspace-mainline`  
**Current PR:** none open at the 2026-12-15 reconciliation checkpoint; open one only after a bounded unit is ready and exact-head checks can run.  
**Release target:** `main`

## 1. Single-branch ownership

- All QEngine Web implementation, tests, fixes, security work, performance work and documentation updates MUST be committed to `integration/asset-workspace-mainline`.
- Keep one active Web PR at a time. Do not create a new branch per activity or parallel PRs for minor code, test, security or documentation tasks. Batch closely related work into a coherent acceptance unit.
- Do not commit directly to `main`. Merge an independently complete unit once its scoped acceptance, relevant security/performance tests and exact-head CI pass. W0–W7 remain the full production/release definition of done, not a global blocker for each safe incremental merge.
- PR #37 is closed without merge and is superseded. Preserve its branch and discussion as historical evidence; do not reopen or merge it. Selectively recover a file only after comparing it against current main and adding tests on the active branch.
- Merged PRs #42, #43, #44 and #45 are historical completed documentation/governance batches. Do not repeat them absent changed requirements or new failures.
- Do not delete or rewrite historical branches/commits merely to make the branch list look clean. The policy is one active workstream, not destruction of audit history.

## 2. Current exact verified checkpoint

- Current main baseline: `17d75d052b4b90639c84c40595c9e8b6c345bffe`.
- Long-lived branch: `integration/asset-workspace-mainline`, restored from current main on 2026-12-15 after the prior ref was found absent.
- No active Web PR at this checkpoint. PR #48 (secure asset bundle ZIP) and PR #51 (project graph plus enabled-binary ZIP round-trip and Scene/Map/Level schema authoring) are merged.
- Issue #36 remains OPEN. Outstanding work is listed in the live ledger and issue acceptance criteria; merged slices do not close the umbrella issue.
- Exact-main push checks on the baseline SHA: Validate `49276512897` PASS; QEngine Web E2E `49276512889` PASS; Secret Scanning `49276512892` PASS. These runs do not validate any later integration commit.
- PR #62 is closed without merge. Its Google AI Studio roadmap has been consolidated into the canonical integration branch; do not create a parallel documentation PR.

Older checkpoints below are historical evidence only.

## 3. Work promotion and clearance

1. Before work, inspect the canonical ledger, issue acceptance criteria, current PR diff and exact `main` / head SHA.
2. Search source, tests and history for an existing canonical implementation before adding code.
3. Select one bounded unmet acceptance criterion and define observable behavior, edge cases, security/performance constraints and executable tests.
4. Implement the smallest coherent unit on `integration/asset-workspace-mainline`. Reuse schemas/helpers; do not duplicate pipelines or add dependencies without need.
5. Run focused tests, then the required repository CI matrix. Fix failures at source; never weaken tests or thresholds.
6. Record paths, exact SHA, commands, workflow IDs, per-job outcomes, failures and remaining gaps in the ledger and issue.
7. A new commit invalidates earlier exact-head evidence. Merge decisions use only checks attached to the exact PR head.
8. Use `ACCEPTED` only for the specific scope whose criteria and evidence are complete. A parent issue/work package may remain `IN PROGRESS` while a sub-slice is accepted.
9. Merge one accepted, internally coherent unit at a time. Do not include unrelated or unfinished work merely because it shares the same long-lived branch.
10. GitHub closes a PR after merge. Reuse the same long-lived integration branch; synchronize it with the new `main` baseline after merge. Open the next PR only when another meaningful acceptance unit is ready. This keeps PR count low without trying to reuse a closed PR.
11. W0–W7 and owner release authorization are mandatory before declaring the overall web project production-ready or closing its umbrella issue; they are not required for a bounded unit whose own acceptance is complete.

## 4. Asset architecture boundaries

Preserve both complementary systems:
- Mainline generator attachments / Asset Studio: `src/lib/gameAssets.ts`, `server/assetPipeline.ts`, lazy Asset Studio UI.
- General project asset library candidate: `src/lib/assetPipeline.ts`, `src/lib/assetStore.ts`, `src/lib/assetBundle.ts`, `src/components/AssetWorkspace.tsx`, `src/types/assets.ts`.

Do not merge their quotas or replace one with the other. Use `src/lib/worldDocuments.ts` as the canonical scene/map/level schema validator. Structural validation is not a visual editor, renderer, physics simulation or runtime binding.

## 5. Known open acceptance/security work

- Real GLB/glTF/FBX rendering and safe relative dependency resolution/packaging.
- Actual decoder fixtures and malformed-file handling.
- ZIP cancellation/transactional rollback and adversarial archive coverage; review private JSZip `_data.uncompressedSize` reliance.
- Parser-grade SVG sanitization/adversarial tests; regex sanitization alone is not accepted.
- IndexedDB quota and multi-tab concurrency, object URL cleanup.
- Complete desktop/mobile upload, preview, import, cancel, delete, download and export E2E.
- Feature-integrated bundle/performance budgets, production deployment/live-provider smoke, monitoring and rollback evidence.
- Issue #36 remains open until all original criteria are evidenced.

## 6. Scope lock

Until web production Definition of Done is accepted, defer native Godot/Android/iOS/desktop, ARM64/native assembly, broader Mungil compiler/bytecode/WASM and unrelated engine expansion. Reuse the mature web APIs, auth, schemas, asset contracts, design system, security controls and test fixtures later.

## 7. Historical policy

Older multi-category branch and integration-branch procedures below/elsewhere in repository history are superseded by this single-branch policy. Preserve their commit/PR history, but do not follow their former branch names or promotion sequence for current QEngine Web work.


## Live status reconciliation — 2026-12-15

- Verified main baseline: `17d75d052b4b90639c84c40595c9e8b6c345bffe`.
- PR #48 (secure asset bundle ZIP) and PR #51 (project graph + enabled-binary ZIP round-trip and Scene/Map/Level schema authoring) are MERGED. They are historical completed units, not active PRs.
- Issue #36 remains OPEN. Outstanding scope includes legacy migration, decoder-grade preview/capability evidence, GLB/glTF/FBX and dependency policy, complete desktop/mobile asset journeys and cancellation, visual editor/runtime binding, low-resource device testing, and production operations evidence.
- The previously mandated `integration/asset-workspace-mainline` branch was absent from the live branch search. It has now been restored at the exact current main SHA above; no competing integration branch was created.
- The Google AI Studio roadmap is being consolidated into this governed branch. PR #62 remains closed without merge; its work is not being repeated as a separate PR.
- Exact-main push workflows on `17d75d052b4b90639c84c40595c9e8b6c345bffe`: Validate `49276512897` PASS; QEngine Web E2E `49276512889` PASS; Secret Scanning `49276512892` PASS. These results apply to that main SHA only, not to subsequent integration commits.
- No Web PR was active at the time this branch was restored. All future Web changes must use this single branch and one PR at a time.

This is a live-state correction. Earlier checkpoint sections below are retained as historical evidence and must not override this section.


## 3.1 Canonical ownership and duplicate resolution

- Each domain contract, schema, validation rule, serialization format and shared constant has one canonical owner. Consumers import or adapt that owner; they do not maintain parallel copies.
- Similar-looking models are not automatically duplicates. Preserve intentionally different lifecycle, trust boundary, compatibility, storage, media semantics and resource budgets; document the distinction where overlap is easy to misread.
- Before deleting or merging a candidate, search all imports, exports, tests, workflows, runtime consumers and historical compatibility paths. Replace consumers first, add regression coverage, then remove only unreachable duplicate implementation.
- Compatibility names may remain as type aliases or thin adapters. They must not introduce a second validator, serializer, factory, registry, constant table or state owner.
- Keep the physical directory layout under ADR-0001. Prefer consolidation inside existing modules; any topology change requires a new ADR and full impact/rollback review.
- Keep feature-specific documentation as contracts. Use the execution ledger for live status and the development log for chronology; do not copy status tables or implementation details into multiple documents.
