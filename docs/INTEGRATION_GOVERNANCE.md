# QEngine Integration Governance

**Current policy:** one long-lived QEngine Web integration branch; promote independently completed work units incrementally through one open PR at a time.  
**Canonical live status:** [`docs/WEB_EXECUTION_LEDGER.md`](WEB_EXECUTION_LEDGER.md)  
**Current branch:** `integration/asset-workspace-mainline`  
**Current PR:** [#46](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Release target:** `main`

## 1. Single-branch ownership

- All QEngine Web implementation, tests, fixes, security work, performance work and documentation updates MUST be committed to `integration/asset-workspace-mainline`.
- Keep one active Web PR at a time. Do not create a new branch per activity or parallel PRs for minor code, test, security or documentation tasks. Batch closely related work into a coherent acceptance unit.
- Do not commit directly to `main`. Merge an independently complete unit once its scoped acceptance, relevant security/performance tests and exact-head CI pass. W0–W7 remain the full production/release definition of done, not a global blocker for each safe incremental merge.
- PR #37 is closed without merge and is superseded. Preserve its branch and discussion as historical evidence; do not reopen or merge it. Selectively recover a file only after comparing it against current main and adding tests on the active branch.
- Merged PRs #42, #43, #44 and #45 are historical completed documentation/governance batches. Do not repeat them absent changed requirements or new failures.
- Do not delete or rewrite historical branches/commits merely to make the branch list look clean. The policy is one active workstream, not destruction of audit history.

## 2. Current exact verified checkpoint

- Main baseline: `70129c3572738895812a901c0da77ff7310c8c0d`.
- Active PR #46 head: `7f4907b85e834f0af637c0e3783b7f43fe2579e5`.
- PR #46 changes five files: canonical world-document module/tests, its package test command, CI test step and contract documentation.
- All five exact-head CI checks passed:
  - Root React production build/PWA (run `49161755720`), including build/typecheck, lint/security validation, planning adapter, world-document contract tests and Docker smoke.
  - Prompt Studio static checks (run `49161755720`).
  - Headless QEngine API container (run `49161755740`).
  - Secret scan (run `49161755721`).
  - Chromium desktop/mobile E2E and three Lighthouse audits/threshold enforcement (run `49161755746`).
- This accepts only the world-document contract foundation slice. It does not close issue #36 or prove production readiness.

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
