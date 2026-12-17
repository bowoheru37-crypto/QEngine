import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHotReloadMessagePayload, preparePlayableHtml } from './playableHtml.ts';

test('preparePlayableHtml embeds sandbox shim and initial QEngineWorld/QEngineDNA runtime script', () => {
  const html = '<!doctype html><html><head><title>Demo</title></head><body><canvas></canvas></body></html>';
  const prepared = preparePlayableHtml(html, {
    projectId: 'proj_123',
    worldDocuments: [
      {
        schemaVersion: 'qengine.level/v1',
        id: 'lvl_1',
        name: 'Stage 1',
        assetIds: [],
        entities: [{ id: 'p1', type: 'player-spawn', x: 10, y: 20, rotation: 0 }],
      },
    ],
  });

  assert.match(prepared, /__qengineApplyRuntimeState/);
  assert.match(prepared, /qengine-hot-reload/);
  assert.match(prepared, /proj_123/);
  assert.match(prepared, /lvl_1/);
});

test('buildHotReloadMessagePayload produces bounded structured postMessage payload', () => {
  const docs = Array.from({ length: 40 }, (_, i) => ({
    schemaVersion: 'qengine.level/v1' as const,
    id: `lvl_${i}`,
    name: `Stage ${i}`,
    assetIds: [],
    entities: [],
  }));
  const payload = buildHotReloadMessagePayload({
    projectId: 'proj_hot',
    worldDocuments: docs,
  });

  assert.equal(payload.type, 'qengine-hot-reload');
  assert.equal(payload.projectId, 'proj_hot');
  assert.equal(payload.worldDocuments.length, 32);
  assert.equal(payload.dna, null);
});
