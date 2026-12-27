import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import JSZip from 'jszip';
import {
  createProjectGraphBundle,
  parseProjectGraphBundle,
} from './projectGraphBundle';
import { createProjectAssetBundle } from './projectAssetBundle';
import { validateProjectGraph } from './projectGraph';
import type { QEngineAssetRecord } from '../types/assets';

const PNG = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
));
const ASSET_ID = 'asset_12345678-1234-1234-1234-123456789012';
const NOW = '2026-12-14T00:00:00.000Z';

async function sha256(bytes: Uint8Array): Promise<string> {
  const owned = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(owned).set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', owned);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

async function fixture() {
  const asset: QEngineAssetRecord = {
    id: ASSET_ID, name: 'sprite.png', path: `assets/image/${ASSET_ID}.png`,
    kind: 'image', format: 'png', mimeType: 'image/png', sizeBytes: PNG.byteLength,
    sha256: await sha256(PNG), importedAt: NOW, source: 'user-import', validation: 'partial',
    preview: { available: true, mode: 'image' }, dependencies: [], width: 1, height: 1,
  };
  const graph = validateProjectGraph({
    schemaVersion: 'qengine.project-graph/v1',
    projectId: 'project_bundle_test', name: 'Bundle Test', createdAt: NOW, updatedAt: NOW,
    revision: 2,
    documents: [
      {
        schemaVersion: 'qengine.scene/v1', id: 'scene_main', name: 'Main',
        assetIds: [ASSET_ID],
        nodes: [{
          id: 'root', name: 'Root', type: 'mesh', assetId: ASSET_ID,
          position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true,
        }],
      },
      {
        schemaVersion: 'qengine.map/v1', id: 'map_main', name: 'World Map',
        width: 2, height: 2, tileSize: 16, assetIds: [],
        layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: [0, 1, -1, 2] }],
      },
      {
        schemaVersion: 'qengine.level/v1', id: 'level_main', name: 'First Level',
        assetIds: [ASSET_ID],
        entities: [{ id: 'player', type: 'character.player', x: 0, y: 10, rotation: 0, assetId: ASSET_ID }],
      },
    ],
    assetManifest: {
      schemaVersion: 'qengine.assets/v1', projectId: 'project_bundle_test', updatedAt: NOW,
      assets: [asset], references: [],
    },
  });
  return { graph, asset, blob: new Blob([PNG], { type: 'image/png' }) };
}

describe('QEngine project graph archive round-trip', () => {
  it('preserves graph documents, canonical references, asset metadata and exact bytes', async () => {
    const { graph, asset, blob } = await fixture();
    const archive = await createProjectGraphBundle(graph, new Map([[asset.id, blob]]));
    const parsed = await parseProjectGraphBundle(archive);
    assert.equal(parsed.graph.projectId, graph.projectId);
    assert.deepEqual(parsed.graph.documents.map((document) => document.id), ['level_main', 'map_main', 'scene_main']);
    assert.deepEqual(parsed.graph.assetManifest.references, graph.assetManifest.references);
    assert.equal(parsed.files.length, 1);
    assert.equal(parsed.files[0].asset.id, asset.id);
    assert.equal(parsed.files[0].asset.sha256, asset.sha256);
    assert.equal(parsed.files[0].asset.source, 'user-import');
    assert.deepEqual(
      Array.from(new Uint8Array(await parsed.files[0].blob.arrayBuffer())),
      Array.from(PNG),
    );
  });

  it('rejects missing or corrupt binary payloads before returning a graph', async () => {
    const { graph, asset } = await fixture();
    await assert.rejects(
      () => createProjectGraphBundle(graph, new Map()),
      /PROJECT_GRAPH_BUNDLE_FILE_INVALID/,
    );
    const wrongBytes = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
    await assert.rejects(
      () => createProjectGraphBundle(graph, new Map([[asset.id, wrongBytes]])),
      /PROJECT_GRAPH_BUNDLE_FILE_INVALID/,
    );
  });

  it('rejects an archive whose separate asset manifest differs from the graph envelope', async () => {
    const { graph, asset, blob } = await fixture();
    const zip = new JSZip();
    zip.file('qengine-assets.json', JSON.stringify(graph.assetManifest), { createFolders: false });
    zip.file('qengine-project.json', JSON.stringify({ ...graph, assetManifest: { ...graph.assetManifest, updatedAt: '2026-12-15T00:00:00.000Z' } }), { createFolders: false });
    zip.file(asset.path, blob, { createFolders: false });
    const archive = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    await assert.rejects(
      () => parseProjectGraphBundle(archive),
      /PROJECT_GRAPH_BUNDLE_MANIFEST_MISMATCH/,
    );
  });

  it('does not mistake an asset-only ZIP for a complete project graph archive', async () => {
    const { graph, asset, blob } = await fixture();
    const assetOnlyManifest = { ...graph.assetManifest, references: [] };
    const assetOnly = await createProjectAssetBundle(assetOnlyManifest, new Map([[asset.id, blob]]));
    await assert.rejects(
      () => parseProjectGraphBundle(assetOnly),
      /PROJECT_GRAPH_BUNDLE_GRAPH_MISSING/,
    );
  });

  it('honors cancellation before export or archive parsing begins', async () => {
    const { graph, asset, blob } = await fixture();
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      () => createProjectGraphBundle(graph, new Map([[asset.id, blob]]), { signal: controller.signal }),
      /PROJECT_GRAPH_BUNDLE_ABORTED/,
    );
    await assert.rejects(
      () => parseProjectGraphBundle(blob, { signal: controller.signal }),
      /PROJECT_GRAPH_BUNDLE_ABORTED/,
    );
  });

  it('round-trips PBR set metadata and game-role references in a project graph ZIP', async () => {
    const { graph, asset, blob } = await fixture();
    const roles = ['albedo', 'normal', 'orm', 'curvature', 'weathering', 'height'];
    const embeddedManifest = {
      schemaVersion: 'qengine.assets/v1' as const,
      projectId: graph.projectId,
      updatedAt: NOW,
      assets: [asset],
      references: roles.map((role) => ({
        assetId: asset.id,
        ownerType: 'game' as const,
        ownerId: 'game_pbr_fixture',
        role: `pbr.stone.desertRace.42.${role}`,
      })),
    };
    const metadataBytes = new TextEncoder().encode(JSON.stringify(embeddedManifest));
    const metadataSha = await sha256(metadataBytes);
    const metadataId = `asset_${metadataSha.slice(0, 32)}`;
    const metadataAsset: QEngineAssetRecord = {
      id: metadataId,
      name: 'qengine-pbrset-stone-desertRace-42.json',
      path: `assets/project/${metadataId}.json`,
      kind: 'project',
      format: 'json',
      mimeType: 'application/json',
      sizeBytes: metadataBytes.byteLength,
      sha256: metadataSha,
      importedAt: NOW,
      source: 'generated',
      validation: 'validated',
      preview: { available: true, mode: 'json' },
      dependencies: [],
    };
    const pbrReferences = roles.map((role) => ({
      assetId: asset.id,
      ownerType: 'game' as const,
      ownerId: 'game_pbr_fixture',
      role: `pbr.${role}`,
    }));
    const pbrGraph = validateProjectGraph({
      ...graph,
      assetManifest: {
        ...graph.assetManifest,
        assets: [asset, metadataAsset],
        references: pbrReferences,
      },
    });
    const metadataBlob = new Blob([metadataBytes], { type: 'application/json' });
    const archive = await createProjectGraphBundle(
      pbrGraph,
      new Map([[asset.id, blob], [metadataAsset.id, metadataBlob]]),
    );
    const parsed = await parseProjectGraphBundle(archive);
    assert.equal(parsed.files.length, 2);
    assert.equal(parsed.graph.assetManifest.references.filter((reference) => reference.role.startsWith('pbr.')).length, 6);
    assert.ok(parsed.files.some((file) => file.asset.id === metadataId && file.asset.kind === 'project'));
  });

});