# Asset Document Validation Implementation Plan

> **For agentic workers:** Use the native in-session execution workflow. Steps use checkbox syntax for tracking.

**Goal:** Make asset import enforce the canonical QEngine scene/map/level contracts and prevent malformed world documents from entering the asset store or project bundle.

**Architecture:** Keep `worldDocuments.ts` as the single schema authority. The asset pipeline dispatches world JSON through `validateWorldDocument`, then derives asset kind and ID from the normalized result. Project manifests remain a separate schema.

**Tech Stack:** TypeScript, Node test runner with tsx, existing QEngine world-document validators, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-14-asset-document-validation-design.md` (issue #36).

## Global Constraints

- Permanent implementation branch: `dev/asset-pipeline`.
- Maximum single asset: 50 MiB; project total: 200 MiB; project count: 200.
- No external resource fetches or imported code execution.
- Scene/map/level preview is structural JSON, not runtime simulation.
- Preserve the existing Preact bundle and Lighthouse gates.
- Do not force-push, discard commits, or merge the divergent branch wholesale.

## Review Focus

- Canonical scene uses `nodes`, not the stale `objects` field: test valid scene import and malformed node transforms.
- Map dimensions and tile arrays must satisfy exact bounded dimensions: test mismatch and oversized map.
- Asset references must resolve: test missing scene/level asset references.
- Unknown world schema must fail with a bounded error.
- Project JSON remains separate and does not bypass world validation.

---

### Task 1: Route world JSON through canonical validators

**Files:**
- Modify: `src/lib/assetPipeline.ts`
- Test: `src/lib/assetPipeline.test.ts`
- Reference: `src/lib/worldDocuments.ts`

**Interfaces:**
- Consume: `validateWorldDocument(value: unknown): QEngineWorldDocumentV1`.
- Produce: validated `kind` and `id` for `QEngineAssetRecord`; retain existing `validateImportedAsset` public signature.

- [ ] **Step 1: Add regression tests first**
  - Replace the stale scene fixture using `objects` with a canonical `nodes` scene containing `name`, `assetIds`, and complete node transforms.
  - Add malformed scene test expecting `SCENE_POSITION_INVALID`.
  - Add malformed map test expecting `MAP_TILES_INVALID`.
  - Add level test expecting `LEVEL_ASSET_MISSING`.
  - Assert valid scene/map/level assets are classified to their matching asset kinds and structural JSON preview.

- [ ] **Step 2: Run focused tests to verify RED**
  - Run: `bun run test:asset-pipeline`
  - Expected: canonical valid scene fails under the stale `objects` check; malformed scene/map/level fixtures are incorrectly accepted or fail with the wrong code.

- [ ] **Step 3: Implement the minimal canonical dispatch**
  - Import `validateWorldDocument`.
  - For scene/map/level schemas, validate and normalize with the canonical dispatcher.
  - Derive the `kind` from the returned schema version and retain the validated document ID.
  - Keep project-manifest validation separate and preserve existing public error codes where possible.

- [ ] **Step 4: Run focused tests to verify GREEN**
  - Run: `bun run test:asset-pipeline`
  - Expected: all asset pipeline and world-document tests pass.

- [ ] **Step 5: Run full project validation**
  - Run: `bun run build`, `bun run lint`, `bun run test:planning-adapter`, and the repository's Playwright/Lighthouse workflow.
  - Expected: no regression; exact commit SHA recorded.

### Task 2: Reconcile the asset branch with the latest mainline

**Files:** `.github/workflows/validate-qengine.yml`, `package.json`, `src/App.tsx`, `docs/DEVELOPMENT_LOG.md`, `docs/INTEGRATION_GOVERNANCE.md`, plus any overlapping files discovered during the merge.

- [ ] Compare exact branch heads and preserve all 75 asset-pipeline commits.
- [ ] Preserve mainline `gameAssets.ts` / `server/assetPipeline.ts` / `AssetStudioView` as the generator attachment and Gemini/Godot bundled-asset subsystem; preserve branch `assetPipeline.ts` / `assetStore.ts` / `assetBundle.ts` / `AssetWorkspace` as the general persistent project asset library. Integrate both in the existing Assets experience without conflating their 350 KiB × 8 generator limits with the 50 MiB / 200 MiB workspace limits.
- [ ] Reconcile mainline's 35 changed paths since baseline `2e911f7402cf060fef4313582c91eee4264b97ec`; nine paths overlap the asset branch. Preserve the Google AI Studio Asset Studio/Gemini/Godot behavior while retaining the new project workspace. Do not choose one side wholesale.
- [ ] Bring the mainline commits into the permanent branch without force-push; resolve conflicts by retaining the hotfix behavior and the asset feature behavior.
- [ ] Verify package lock, lazy Firebase startup, production Docker copies, workflow thresholds, and documentation.
- [ ] Run all required workflows on the reconciled exact head.

### Task 3: Continue issue #36 in independently testable batches

- [ ] Audit ZIP import expansion limits, entry count, path normalization, checksum validation, and rollback behavior.
- [ ] Add missing real-file decode fixtures and SVG adversarial tests.
- [ ] Implement and verify lazy GLB/glTF preview and safe bundled-relative dependency resolution.
- [ ] Keep FBX marked partial until a real parser/preview path is verified; do not claim lossless conversion.
- [ ] Expand Playwright coverage for upload, cancel, delete, download, export/import round-trip, desktop and mobile.
- [ ] Re-run bundle budget and three-run Lighthouse gates.

### Task 4: Promotion and issue bookkeeping

- [ ] Stage only a coherent, green batch in `integration/ready-for-main`.
- [ ] Update `docs/DEVELOPMENT_LOG.md` with exact SHA, paths, tests, workflow IDs, performance results, and remaining capability gaps.
- [ ] Update issue #36 checklist only for acceptance criteria proven by code and tests.
- [ ] Release through the governed integration PR; never close #36 while mandatory acceptance criteria remain open.
