import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_MAP_TOTAL_TILE_CELLS, serializeWorldDocument, validateLevelDocument, validateMapDocument, validateSceneDocument, validateWorldDocument } from './worldDocuments';

describe('QEngine world document contracts', () => {
  const scene = () => ({
    schemaVersion: 'qengine.scene/v1', id: 'scene_main', name: 'Main',
    assetIds: ['asset_mesh'],
    nodes: [
      { id: 'root', name: 'Root', type: 'node', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true },
      { id: 'mesh', name: 'Mesh', type: 'mesh', parentId: 'root', assetId: 'asset_mesh', position: [1, 2, 3], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true },
    ],
  });
  it('validates a scene graph and normalizes defaults', () => {
    const result = validateSceneDocument(scene());
    assert.equal(result.nodes.length, 2);
    assert.equal(result.nodes[0].visible, true);
    assert.equal(result.nodes[1].parentId, 'root');
  });
  it('rejects duplicate node IDs, missing parents, cycles and unresolved assets', () => {
    const duplicate: any = scene(); duplicate.nodes.push({ ...duplicate.nodes[0] });
    assert.throws(() => validateSceneDocument(duplicate), /SCENE_NODE_DUPLICATE/);
    const missing: any = scene(); missing.nodes[1].parentId = 'unknown';
    assert.throws(() => validateSceneDocument(missing), /SCENE_PARENT_MISSING/);
    const cycle: any = scene(); cycle.nodes[0].parentId = 'mesh';
    assert.throws(() => validateSceneDocument(cycle), /SCENE_PARENT_CYCLE/);
    const asset: any = scene(); asset.nodes[1].assetId = 'missing';
    assert.throws(() => validateSceneDocument(asset), /SCENE_ASSET_MISSING/);
  });
  it('validates bounded tile maps and exact layer dimensions', () => {
    const map = { schemaVersion: 'qengine.map/v1', id: 'map_main', name: 'Map', width: 2, height: 2, tileSize: 16, assetIds: [], layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0, 1, -1, 2] }] };
    assert.equal(validateMapDocument(map).layers[0].tiles.length, 4);
    assert.throws(() => validateMapDocument({ ...map, width: 3000, height: 2000, layers: [] }), /MAP_DIMENSIONS_INVALID/);
    assert.throws(() => validateMapDocument({ ...map, layers: [{ ...map.layers[0], tiles: [0] }] }), /MAP_TILES_INVALID/);
  });
  it('bounds aggregate tile allocations across all map layers', () => {
    const width = Math.floor(MAX_MAP_TOTAL_TILE_CELLS / 2) + 1;
    const tiles = new Array<number>(width).fill(0);
    const map = {
      schemaVersion: 'qengine.map/v1', id: 'map_large', name: 'Large Map',
      width, height: 1, tileSize: 16, assetIds: [],
      layers: [
        { id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles },
        { id: 'details', name: 'Details', visible: true, opacity: 1, tiles },
      ],
    };
    assert.throws(() => validateMapDocument(map), /MAP_TOTAL_TILE_LIMIT/);
  });
  it('validates level entities, transforms and asset references', () => {
    const level = { schemaVersion: 'qengine.level/v1', id: 'level_1', name: 'Level 1', assetIds: ['asset_sprite'], entities: [{ id: 'player', type: 'character.player', x: 0, y: 10, rotation: 0, assetId: 'asset_sprite' }] };
    assert.equal(validateLevelDocument(level).entities[0].type, 'character.player');
    assert.throws(() => validateLevelDocument({ ...level, entities: [{ ...level.entities[0], x: Infinity }] }), /LEVEL_ENTITY_TRANSFORM_INVALID/);
    assert.throws(() => validateLevelDocument({ ...level, entities: [{ ...level.entities[0], assetId: 'missing' }] }), /LEVEL_ASSET_MISSING/);
  });
  it('dispatches supported world schemas and serializes deterministically', () => {
    const input = scene();
    assert.deepEqual(validateWorldDocument(input), validateSceneDocument(input));
    assert.equal(serializeWorldDocument(input), serializeWorldDocument(input));
    assert.throws(() => validateWorldDocument({ schemaVersion: 'qengine.unknown/v9' }), /WORLD_SCHEMA_UNSUPPORTED/);
  });

  it('validates high-cardinality scene and level asset references efficiently', () => {
    const assetIds = Array.from({ length: 10_000 }, (_, index) => 'asset_' + String(index).padStart(5, '0'));
    const lastAssetId = assetIds[assetIds.length - 1];
    const nodes = Array.from({ length: 5_000 }, (_, index) => ({
      id: 'node_' + index,
      name: 'Node ' + index,
      type: 'mesh',
      assetId: lastAssetId,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      visible: true,
    }));
    const entities = Array.from({ length: 5_000 }, (_, index) => ({
      id: 'entity_' + index,
      type: 'prop',
      x: index,
      y: 0,
      rotation: 0,
      assetId: lastAssetId,
    }));

    const validatedScene = validateSceneDocument({
      schemaVersion: 'qengine.scene/v1',
      id: 'scene_large',
      name: 'Large Scene',
      assetIds,
      nodes,
    });
    const validatedLevel = validateLevelDocument({
      schemaVersion: 'qengine.level/v1',
      id: 'level_large',
      name: 'Large Level',
      assetIds,
      entities,
    });

    assert.equal(validatedScene.nodes.length, 5_000);
    assert.equal(validatedLevel.entities.length, 5_000);
    assert.equal(validatedScene.nodes[4_999].assetId, lastAssetId);
    assert.equal(validatedLevel.entities[4_999].assetId, lastAssetId);
  });
});
