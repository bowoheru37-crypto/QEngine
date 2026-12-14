import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseProjectGraph, serializeProjectGraph, validateProjectGraph } from './projectGraph';

const NOW = '2026-12-14T00:00:00.000Z';
const ASSET_ID = 'asset_12345678-1234-1234-1234-123456789012';
const asset = {
  id: ASSET_ID, name: 'sprite.png', path: `assets/image/${ASSET_ID}.png`,
  kind: 'image', format: 'png', mimeType: 'image/png', sizeBytes: 68,
  sha256: 'a'.repeat(64), importedAt: NOW, source: 'user-import', validation: 'partial',
  preview: { available: true, mode: 'image' }, dependencies: [],
};
const scene = {
  schemaVersion: 'qengine.scene/v1', id: 'scene_main', name: 'Main',
  assetIds: [ASSET_ID],
  nodes: [{
    id: 'root', name: 'Root', type: 'mesh', assetId: ASSET_ID,
    position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true,
  }],
};
function graph(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 'qengine.project-graph/v1',
    projectId: 'project_main', name: 'Demo', createdAt: NOW, updatedAt: NOW,
    revision: 0, documents: [scene],
    assetManifest: {
      schemaVersion: 'qengine.assets/v1', projectId: 'project_main', updatedAt: NOW,
      assets: [asset], references: [],
    },
    ...overrides,
  };
}

describe('QEngine project graph envelope', () => {
  it('validates a graph and derives canonical world asset references', () => {
    const result = validateProjectGraph(graph());
    assert.equal(result.documents.length, 1);
    assert.deepEqual(result.assetManifest.references, [{
      assetId: ASSET_ID, ownerType: 'scene', ownerId: 'scene_main', role: 'node:mesh',
    }]);
  });

  it('normalizes document and asset ordering for deterministic serialization', () => {
    const input = graph({
      documents: [
        { ...scene, id: 'scene_z' },
        { ...scene, id: 'scene_a' },
      ],
    });
    const serialized = serializeProjectGraph(input);
    const parsed = parseProjectGraph(serialized);
    assert.deepEqual(parsed.documents.map((document) => document.id), ['scene_a', 'scene_z']);
    assert.equal(serializeProjectGraph(parsed), serialized);
  });

  it('round-trips scene, map and level documents with canonical references', () => {
    const map = {
      schemaVersion: 'qengine.map/v1', id: 'map_main', name: 'World Map',
      width: 2, height: 2, tileSize: 16, assetIds: [],
      layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0, 1, -1, 2] }],
    };
    const level = {
      schemaVersion: 'qengine.level/v1', id: 'level_main', name: 'First Level',
      assetIds: [ASSET_ID],
      entities: [{ id: 'player', type: 'character.player', x: 0, y: 10, rotation: 0, assetId: ASSET_ID }],
    };
    const input = graph({ documents: [scene, map, level] });
    const validated = validateProjectGraph(input);
    const serialized = serializeProjectGraph(input);
    const restored = parseProjectGraph(serialized);
    assert.deepEqual(restored.documents, validated.documents);
    assert.deepEqual(restored.assetManifest.references, validated.assetManifest.references);
    assert.deepEqual(restored.documents.map((document) => document.schemaVersion), [
      'qengine.level/v1', 'qengine.map/v1', 'qengine.scene/v1',
    ]);
    assert.equal(serializeProjectGraph(restored), serialized);
  });

  it('rejects duplicate documents and unresolved asset references', () => {
    assert.throws(() => validateProjectGraph(graph({ documents: [scene, scene] })), /PROJECT_GRAPH_DOCUMENT_DUPLICATE/);
    const missing = { ...scene, assetIds: ['asset_missing'], nodes: [] };
    assert.throws(() => validateProjectGraph(graph({ documents: [missing] })), /PROJECT_WORLD_ASSET_MISSING/);
  });

  it('rejects project mismatch, invalid revision, unknown fields and unsupported schemas', () => {
    assert.throws(() => validateProjectGraph(graph({ projectId: 'project_other' })), /PROJECT_GRAPH_PROJECT_MISMATCH/);
    assert.throws(() => validateProjectGraph(graph({ revision: -1 })), /PROJECT_GRAPH_REVISION_INVALID/);
    assert.throws(() => validateProjectGraph({ ...graph(), surprise: true }), /PROJECT_GRAPH_UNKNOWN_FIELD/);
    assert.throws(() => validateProjectGraph(graph({ schemaVersion: 'qengine.project-graph/v9' })), /PROJECT_GRAPH_SCHEMA_INVALID/);
  });

  it('rejects malformed and oversized serialized envelopes', () => {
    assert.throws(() => parseProjectGraph('{'), /PROJECT_GRAPH_JSON_INVALID/);
    assert.throws(() => parseProjectGraph(' '.repeat(5 * 1024 * 1024 + 1)), /PROJECT_GRAPH_SIZE_LIMIT/);
    assert.throws(() => validateProjectGraph(graph({ name: 'x'.repeat(5 * 1024 * 1024) })), /PROJECT_GRAPH_SIZE_LIMIT/);
  });

  it('normalizes dependency ordering for stable manifests', () => {
    const withDependencies = {
      ...asset,
      dependencies: ['textures/z.png', 'textures/a.png'],
    };
    const input = graph({
      assetManifest: {
        schemaVersion: 'qengine.assets/v1', projectId: 'project_main', updatedAt: NOW,
        assets: [withDependencies], references: [],
      },
    });
    const result = validateProjectGraph(input);
    assert.deepEqual(result.assetManifest.assets[0].dependencies, ['textures/a.png', 'textures/z.png']);
  });
});
