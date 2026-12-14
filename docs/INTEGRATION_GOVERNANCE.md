# QEngine Integration Governance

**Current policy:** one long-lived QEngine Web integration branch; promote independently completed work units incrementally through one open PR at a time.  
**Canonical live status:** [`docs/WEB_EXECUTION_LEDGER.md`](WEB_EXECUTION_LEDGER.md)  
**Current branch:** `integration/asset-workspace-mainline`  
**Current PR:** [#48 — asset bundle ZIP](https://github.com/bowoheru37-crypto/QEngine/pull/48)  
**Release target:** `main`

## 1. Single-branch ownership

- All QEngine Web implementation, tests, fixes, security work, performance work and documentation updates MUST be committed to `integration/asset-workspace-mainline`.
- Keep one active Web PR at a time. Do not create a new branch per activity or parallel PRs for minor code, test, security or documentation tasks. Batch closely related work into a coherent acceptance unit.
- Do not commit directly to `main`. Merge an independently complete unit once its scoped acceptance, relevant security/performance tests and exact-head CI pass. W0–W7 remain the full production/release definition of done, not a global blocker for each safe incremental merge.
- PR #37 is closed without merge and is superseded. Preserve its branch and discussion as historical evidence; do not reopen or merge it. Selectively recover a file only after comparing it against current main and adding tests on the active branch.
- Merged PRs #42, #43, #44 and #45 are historical completed documentation/governance batches. Do not repeat them absent changed requirements or new failures.
- Do not delete or rewrite historical branches/commits merely to make the branch list look clean. The policy is one active workstream, not destruction of audit history.

## 2. Current exact verified checkpoint

- Current main baseline: `e612241ce7a4d81436458b1f3da1a4fb59efd53a`.
- Long-lived branch: `integration/asset-workspace-mainline`.
- Sole active Web PR: [#48 — secure project asset bundle ZIP import/export](https://github.com/bowoheru37-crypto/QEngine/pull/48).
- PR #46 merged Project Asset Studio MVP and canonical world-document contracts (`bc6df4aa7bc6e030910a4e0e9a3a0e0a3e57a915`).
- PR #47 merged strict PNG/WebP/MP3/OGG/WAV structural intake (`e612241ce7a4d81436458b1f3da1a4fb59efd53a`). Exact tested head `cf20dad72b26d93401b961e0f47400bc76675168` passed Validate `49204091207`, Web E2E `49204091234`, Secret Scanning `49204091231`, associated check-runs and three Lighthouse audits (median Performance 100, LCP 1,677.56 ms, CLS 0.00406, TBT 0 ms).
- PR #48 adds a bounded asset-only ZIP parser/importer/exporter and atomic IndexedDB batch storage. Its pre-documentation head was `fa69aeea65d891cc56e2a4e04ecaf7364e02d923`; documentation synchronization creates a new head and requires fresh CI. PR #48 is not yet accepted or merged.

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
