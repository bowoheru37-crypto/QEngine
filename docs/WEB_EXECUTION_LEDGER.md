# QEngine Web — Single-Branch Execution Ledger

**Authority:** This is the canonical live status register for web-project work. Read it before picking up any task. Historical logs remain append-only evidence; when a historical snapshot conflicts with this ledger, this ledger wins.

**Last verified:** 2026-12-14  
**Current main:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Only active web integration branch:** `integration/asset-workspace-mainline`  
**Only active web integration PR:** [#46](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Current PR head:** `e94fedb3edcf563537bcbed38c7be9c87b95ff04`  
**Latest verified exact-head SHA before this implementation batch:** `e94fedb3edcf563537bcbed38c7be9c87b95ff04`  
**PR #37:** CLOSED without merge; historical branch retained for audit.

## 1. Non-negotiable branch policy

1. All QEngine Web implementation, fixes, tests and documentation updates go to `integration/asset-workspace-mainline`.
2. PR #46 is the only active web integration/release PR. Do not create another web branch or PR.
3. Do not commit directly to `main`; do not merge the active PR until the agreed web release gates are complete and the owner authorizes the release.
4. Do not reopen or merge PR #37. Its 86-ahead/7-behind divergent snapshot has been superseded. Preserve its branch and discussion as read-only history; selectively recover a file only after comparison against current main and tests.
5. Documentation, issue checklists, test fixes and application changes all use the same branch and PR. No parallel documentation-only PRs.
6. A new commit invalidates exact-head CI evidence. Re-run the required suite on the final head before calling the PR merge-ready.
7. If a GitHub operation unexpectedly requires another branch, stop and reconcile the workflow; do not silently create a second active integration branch.

## 2. Verified branch and CI state

PR #46 is open, non-draft, mergeable, 11 commits ahead and 0 behind its recorded base. Current PR head before this batch: `e94fedb3edcf563537bcbed38c7be9c87b95ff04`.

Its current diff against main contains 10 files:
- `.github/workflows/validate-qengine.yml`
- `package.json`
- `src/lib/worldDocuments.ts`
- `src/lib/worldDocuments.test.ts`
- `docs/DEVELOPMENT_LOG.md`
- `docs/INTEGRATION_GOVERNANCE.md`
- `docs/QENGINE_WEB_COMPLETION_CHECKLIST.md`
- `docs/QENGINE_WEB_CONSOLIDATION_ROADMAP.md`
- `docs/WEB_EXECUTION_LEDGER.md`
- `docs/WORLD_DOCUMENT_CONTRACTS.md`

Exact-head CI for `e94fedb3edcf563537bcbed38c7be9c87b95ff04` — all four workflows and all five check-runs completed successfully:
| Check | Workflow run | Result |
|---|---:|---|
| Root build/typecheck, PWA, lint, planning adapter, world-document tests and Docker smoke | `49173782953` | PASS |
| Chromium desktop/mobile E2E and Lighthouse checks | `49173782956` | PASS |
| Headless API container | `49173782955` | PASS |
| Secret scanning | `49173782986` | PASS |

The exact SHA passed the full current workflow suite. This is a foundation CI checkpoint only; it does not prove issue #36 acceptance, dependency-alert clearance, production hosting, or production readiness.

## 3. Work clearance register

Statuses: `ACCEPTED` means the defined slice passed its evidence; `IN PROGRESS` means active; `BLOCKED` requires an external decision/dependency; `DEFERRED` is out of the current web scope; `NOT STARTED` has no implementation evidence yet.

| ID | Work item | Status | Clearance / evidence |
|---|---|---|---|
| W0 | Scope, branch ownership, baseline and no-repeat governance | ACCEPTED | Single branch/PR policy; PR #37 closed without merge; this ledger is canonical |
| W1 | Repository, route, API, data and workflow inventory | IN PROGRESS | Continue from current main and current issue records; do not repeat old audits without a changed SHA or new failure |
| W2-A | Canonical scene/map/level contracts | ACCEPTED (foundation slice) | PR #46 exact-head CI; `src/lib/worldDocuments.test.ts` |
| W2-B | Asset library/storage/upload/preview/transfer integration | IN PROGRESS | Existing mainline Asset Studio and candidate Asset Workspace are distinct; integrate only after file-level review |
| W3 | Complete user journeys and responsive UX | IN PROGRESS | Existing Chromium desktop/mobile suite is a baseline, not complete issue #36 coverage |
| W4 | Security, privacy, abuse and adversarial validation | IN PROGRESS | SVG, ZIP, IndexedDB quota/races, object URL lifecycle and dependency-resolution tests remain |
| W5 | Performance, bundle and reliability | IN PROGRESS | Three-run Lighthouse CI passes on PR #46; still require feature-integrated budgets and real field/production evidence |
| W6 | Hosting, provider, production operations and recovery | BLOCKED / IN PROGRESS | Live hosting/provider/configuration and production smoke must be verified; do not claim deployment from CI |
| W7 | Final release acceptance and consolidation | NOT STARTED | Requires every mandatory web criterion accepted on one final exact SHA |

## 4. Issue and PR clearance

- [Issue #36 — Web Asset Pipeline](https://github.com/bowoheru37-crypto/QEngine/issues/36): OPEN. Do not close until its original acceptance criteria have evidence.
- [PR #46](https://github.com/bowoheru37-crypto/QEngine/pull/46): the sole active integration PR.
- [PR #37](https://github.com/bowoheru37-crypto/QEngine/pull/37): CLOSED without merge; superseded. No duplicate pickup.
- PRs #44 and #45: merged documentation history. Do not reopen or recreate their work.
- PRs #42 and #43: merged web-first governance/checklist history. Do not repeat their work unless the underlying requirements or repository state change.

## 5. Asset subsystem boundaries and known gaps

Preserve two separate capabilities:
1. Mainline generator attachments / Asset Studio: `src/lib/gameAssets.ts`, `server/assetPipeline.ts`, lazy Asset Studio UI.
2. General project asset library: the historical candidate paths `src/lib/assetPipeline.ts`, `src/lib/assetStore.ts`, `src/lib/assetBundle.ts`, `src/components/AssetWorkspace.tsx`, and `src/types/assets.ts` are NOT present on `main` or `integration/asset-workspace-mainline` at the audited baseline. Do not treat the retired `dev/asset-pipeline` / `integration/ready-for-main` implementation as integrated. Recover selectively only after inspecting its exact commits/diffs and reconciling against current main.

They are complementary, not duplicate implementations. Do not merge quotas or replace one with the other. The world-document validator added by PR #46 is the canonical schema authority for scene/map/level data.

Outstanding evidence-backed gaps:
- Real GLB/glTF/FBX rendering and safe project-relative glTF dependency packaging/resolution.
- Actual image/audio/video/model decoder fixtures and malformed-file handling.
- ZIP import cancellation, transaction/rollback behavior and adversarial archive tests; private JSZip `_data.uncompressedSize` usage must be reviewed for version brittleness.
- SVG sanitizer parser-grade/adversarial tests; regex-based sanitization is not accepted as a complete security boundary.
- IndexedDB quota enforcement under multi-tab/concurrent writes and object URL cleanup.
- Complete desktop/mobile Playwright coverage for upload, preview, import, cancel, delete, download and export.
- Feature-integrated bundle budgets, performance evidence, production deployment and live-provider smoke where authorized.
- Scene/map/level validation is structural data validation only; do not describe it as a visual editor, renderer, physics simulation or runtime binding.

## 6. No-repeat execution protocol

Before work:
1. Read this ledger, the current PR #46 diff, the related issue checklist and the exact current main/head SHA.
2. Search existing source, tests and commit history for the requested capability. Record the file/function/test already responsible.
3. Select one uncovered acceptance criterion. If already accepted on the current code SHA, do not repeat it.
4. Write the expected behavior, failure cases, security constraints and one targeted test before implementation.

During work:
1. Make the smallest coherent change on the one active branch.
2. Reuse canonical modules and schemas; no parallel helper or duplicate UI.
3. Run targeted tests once after the change; fix failures at source.
4. Update the same issue/PR and ledger. Never create a second tracking PR for the same work.

At clearance:
1. Record exact SHA, changed paths, test command, workflow run IDs, per-check conclusions and remaining blockers.
2. Mark only the passed criterion `ACCEPTED`; do not promote `IMPLEMENTED` or `TESTED` to accepted without evidence.
3. Run the full required CI once on the final coherent batch. Any later commit requires a fresh exact-head run.
4. Merge to main only after W0–W7 required gates and owner release authorization.

## 7. Immediate next actions (ordered)

1. Keep all changes on `integration/asset-workspace-mainline`; do not create another branch.
2. Review candidate Asset Workspace modules individually against mainline, record keep/adapt/reject decisions and preserve current App/Auth/Asset Studio behavior.
3. Integrate the asset data/storage layer behind the accepted world-document contracts; add tests for quotas, concurrency, import/export round trips and cancellation before UI wiring.
4. Harden SVG and ZIP security and replace reliance on private ZIP metadata where a public, bounded validation strategy is available.
5. Add real decoder/model preview capability only with pinned, maintained dependencies and fixtures; explicitly reject unsupported formats rather than showing misleading previews.
6. Expand browser journeys, accessibility, bundle and performance checks; then verify deployment, provider, operations and rollback.
7. Update this ledger and issue #36 after every meaningful batch; keep issue #36 open until all required evidence is accepted.

## 8. Deferred scope

Until W0–W7 web production acceptance is complete, defer native Godot/Android/iOS/desktop, ARM64/native assembly, broader Mungil compiler/bytecode/WASM expansion and other non-web initiatives. Reuse the mature web contracts later rather than building parallel systems now.


## 9. Fresh execution checkpoint — 2026-12-14

**Audited repository:** `bowoheru37-crypto/QEngine`  
**Main:** `70129c3572738895812a901c0da77ff7310c8c0d`  
**Single web branch / PR:** `integration/asset-workspace-mainline` / [#46](https://github.com/bowoheru37-crypto/QEngine/pull/46)  
**Audited branch head before this documentation commit:** `7f767945698f6c334f09754dcc4d31703bc5f294`.

### Exact-head workflow evidence at 7f767

All four latest PR workflow runs completed successfully on the same SHA:
- Validate QEngine Web: `49162688800` — success.
- QEngine Agent API Container: `49162688778` — success.
- Secret scanning: `49162688776` — success.
- QEngine Web E2E: `49162688764` — success.

Older cancelled runs on prior SHAs are superseded by these successful exact-head runs. This is CI evidence for the current foundation only, not a production acceptance claim.

### Source-level reconciliation

The live branch was checked directly. `src/lib/gameAssets.ts` and `server/assetPipeline.ts` exist on both main and the integration branch and implement generator-attachment ingestion. `src/App.tsx` and `package.json` also exist on both. The following general-purpose project asset workspace files do not exist on either audited ref: `src/lib/assetPipeline.ts`, `src/lib/assetStore.ts`, `src/lib/assetBundle.ts`, `src/components/AssetWorkspace.tsx`, and `src/types/assets.ts`.

Therefore the old issue #36 narrative describing a typed persistent asset library, IndexedDB store, Asset Workspace and ZIP asset bundle on the retired integration line is historical evidence only; it is not current mainline functionality. Do not count it as shipped or repeat it as an accepted capability. The current PR #46 diff is limited to the world-document contract foundation and governance/build wiring. Its scene/map/level schema validation is not a visual editor, media preview, renderer or physics runtime.

### Corrected clearance

- W0 governance / single-branch control: ACCEPTED.
- W2-A canonical world-document contracts: ACCEPTED foundation slice.
- Generator attachment ingestion: PRESENT on main and integration; bounded attachment workflow only, not a project asset library.
- Persistent project asset registry/storage, workspace UI, general import/export and per-format previews: NOT PRESENT on audited mainline.
- GLB/glTF/FBX loading/rendering and dependency packaging: NOT PRESENT / NOT ACCEPTED.
- ZIP archive validation/cancellation, SVG parser-grade sanitization, IndexedDB quota/concurrency/object URL lifecycle: NOT ACCEPTED on audited mainline.
- Issue #36, W1–W7, and production readiness: OPEN.

### Immediate work order

1. Recover the retired asset-pipeline work as evidence, not as a branch merge: inspect commits `3ceffca7a2d3f78beebdae44d956e72147568555` and `a6dd635d014aa28da2d03fc3a51c2c371557fd05`, compare each changed file against current main, and port only non-conflicting, testable pieces to this branch.
2. First establish the typed asset/project contracts and storage invariants; test size/count limits, content signatures, checksum, IndexedDB quota, concurrent writes, cancellation and deterministic export/import round trips before adding UI.
3. Add secure ZIP/SVG handling and adversarial fixtures; do not depend on ZIP library private fields as a security boundary.
4. Add lazy real decoders/previews only for formats with maintained dependencies and real fixtures. Explicitly distinguish parsed, previewable, convertible and unsupported.
5. Wire the workspace to existing app navigation without replacing generator attachments, saved games, Godot ZIP export, or offline behavior. Add desktop/mobile journeys and budgets.
6. Keep Mungil compiler/bytecode/WASM expansion and native/engine breadth deferred until the web production gates are accepted. Preserve existing MGB1 v0.1 code and tests; do not imply a broad toolchain or runtime already exists.

Any change after this checkpoint creates a new head and invalidates the exact-head evidence above. Re-run the required workflows after the documentation commit and record their new SHA/run IDs before promoting any status.


## 10. Asset contract implementation batch — 2026-12-14

- Live re-audit confirmed that `AssetStudioView`, `src/lib/gameAssets.ts`, and `server/assetPipeline.ts` are the existing generator/game-attachment path. They must remain intact; the project asset library is a separate capability and must not duplicate or replace that path.
- The retired `dev/asset-pipeline` candidate is not safe to promote wholesale. Its `assetBundle.ts` relies on JSZip private `_data.uncompressedSize` fields and disables CRC checking during import; treat that as unaccepted until replaced with documented bounded-entry/decompression checks and adversarial fixtures.
- New batch scope: introduce `qengine.assets/v1` typed manifest contracts, strict allow-listed runtime validation, size/count/reference/path/MIME/checksum/dimension/duration/dependency validation, legacy `string[]` migration and deterministic serialization. No binary storage, upload UI, ZIP import/export or 3D renderer is claimed by this batch.
- Added focused contract tests and wired them into the root validation workflow. Clearance remains pending until the new commit's exact-head CI completes successfully.
- Security basis: OWASP recommends allow-listed file types, layered validation, safe filenames and size controls; signatures alone are not sufficient. JSZip documents path sanitization in newer versions, but it does not establish an application-specific expansion budget.
