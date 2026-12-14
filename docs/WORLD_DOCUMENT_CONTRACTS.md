# QEngine Scene, Map and Level Contracts

This module defines browser-side, versioned data contracts. It validates and serializes authoring documents; it is **not** a renderer, physics simulation, terrain generator or runtime.

## Schemas

- `qengine.scene/v1`: bounded scene graph with stable node IDs, parent links, transforms, visibility and optional asset references. Parent cycles, missing parents, duplicate IDs and unresolved assets are rejected.
- `qengine.map/v1`: bounded tile map with dimensions, tile size and ordered layers. Each layer must contain exactly width × height tile indices, opacity is in [0, 1], and total cells are capped at four million.
- `qengine.level/v1`: bounded entity list with stable IDs, type identifiers, 2D transforms and optional asset references.

All IDs are restricted to ASCII letters, digits, underscore and hyphen. Numeric transforms must be finite and bounded. Names and collections have explicit limits. Asset references must resolve against the document's declared `assetIds` list.

## API

- `validateSceneDocument`, `validateMapDocument`, `validateLevelDocument`: validate and return normalized typed data.
- `validateWorldDocument`: dispatch by schema version.
- `serializeWorldDocument`: deterministic JSON serialization of the normalized document, suitable for stable diffs and reproducible exports.

Tests: `node --import tsx --test src/lib/worldDocuments.test.ts`.

## Capability boundary

This is a schema and validation foundation only. Scene rendering, 2D/3D editing, terrain generation, animation, physics, runtime binding, and conversion remain separate implementation milestones.
