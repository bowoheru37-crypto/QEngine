# Asset Document Validation Design

**Date:** 2026-12-14  
**Status:** Proposed execution baseline for issue #36  
**Scope:** Correctness and security of scene/map/level JSON ingestion on `dev/asset-pipeline`.

## Intent

Ensure files imported as QEngine scene, map, or level documents are accepted only when they satisfy the canonical versioned contracts already used by the editor. A file must not be accepted by a weaker, duplicate schema check that disagrees with the world-document validators.

## Current evidence

- `src/lib/worldDocuments.ts` defines canonical `validateSceneDocument`, `validateMapDocument`, `validateLevelDocument`, and `validateWorldDocument` validators.
- `src/lib/assetPipeline.ts` currently uses a separate shallow `validateStructuredJson` check. It expects scene `objects`, while the canonical scene contract uses `nodes`; it accepts a scene with only an ID and an empty `objects` array without validating names, transforms, parent cycles, or asset references.
- `docs/WORLD_DOCUMENT_CONTRACTS.md` explicitly documents the canonical scene/map/level schemas and their validation boundaries.

## Approaches

1. **Keep duplicate validation logic:** smallest diff, but leaves two schema authorities that can drift. Rejected.
2. **Use the canonical world-document validators from the asset pipeline:** one source of truth, preserves existing schema and deterministic normalization. Recommended.
3. **Introduce a new project-wide schema package now:** potentially useful later, but unnecessary for this defect and increases migration/conflict risk.

## Design

- Route `qengine.scene/v1`, `qengine.map/v1`, and `qengine.level/v1` JSON through `validateWorldDocument`.
- Derive the asset kind and document ID from the validated canonical result.
- Keep `qengine.project/v1` as a distinct project-manifest contract; do not pretend it is a world document.
- Add regression tests for valid canonical scene/map/level files and malformed scene transforms, map dimensions/layer lengths, and unresolved level asset references.
- Preserve existing file-size limits, signature checks, checksums, preview capability labels, IndexedDB behavior, bundle compatibility, and legacy string-array manifests.

## Constraints and non-goals

- Do not add cloud binary storage or external network fetching.
- Do not execute imported content.
- Do not claim scene/map/level runtime simulation; preview remains structural JSON.
- Do not change the canonical world-document schemas in this slice.
- Keep work on permanent branch `dev/asset-pipeline`; do not merge the 75-commit branch wholesale into `main`.
- Exact-head CI and relevant asset/browser tests are required before promotion.

## Mainline coexistence discovered during reconciliation

The current mainline also contains `src/lib/gameAssets.ts`, `server/assetPipeline.ts`, and lazy `src/components/AssetStudioView.tsx`. These are the generator-facing attachment and Gemini/Godot bundled-asset path (including atlas/MIDI and compact prompt payloads); they are not a persistent general-purpose asset library. The category branch adds a separate project asset registry, IndexedDB blob storage, and ZIP transfer workspace. Preserve both responsibilities. Integrate the workspace into the existing Assets experience through a clear library/workspace surface rather than replacing the generator attachment pipeline.

Mainline's attached-asset limit (350 KiB per item, 8 attachments) and workspace limits (50 MiB per file, 200 MiB per project, 200 records) serve different workloads; do not silently unify or relax these limits. Reuse low-level parsing only after compatibility and security tests establish a safe shared contract.
