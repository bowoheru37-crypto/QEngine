import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import { runMungilGenerationWorkflow } from './mungilGenerationWorkflow.ts';

function fixture() {
  const dna = createEmptyUniversalGameDNA('workflow-1', 'Browser prototype', 'source-checksum');
  dna.runtime.platform = 'web';
  dna.runtime.dimension = '2D';
  return dna;
}

test('assembles deterministic provider context and explicitly awaits a generation provider', () => {
  const dna = fixture();
  const before = JSON.stringify(dna);
  const result = runMungilGenerationWorkflow(dna);
  assert.equal(result.schemaVersion, 'qengine.mungil-generation-workflow/v1');
  assert.equal(result.sourceChecksum, 'source-checksum');
  assert.equal(result.status, 'ready-with-warnings');
  assert.ok(result.providerContext);
  assert.equal(result.providerContext?.schemaVersion, 'qengine.provider-generation-context/v1');
  assert.equal(result.artifact.status, 'not-generated');
  assert.equal(result.tasks.find((task) => task.id === 'generate-web-artifact')?.status, 'awaiting-provider');
  assert.equal(result.tasks.find((task) => task.id === 'validate-web-artifact')?.status, 'not-started');
  assert.ok(result.qualityGates.some((item) => item.id === 'runtime-capabilities' && item.status === 'not-evaluated'));
  assert.equal(JSON.stringify(dna), before);
});

test('blocks invalid DNA before composing provider context', () => {
  const dna = fixture();
  dna.identity.name = '';
  const result = runMungilGenerationWorkflow(dna);
  assert.equal(result.status, 'blocked');
  assert.equal(result.providerContext, null);
  assert.equal(result.artifact.status, 'not-generated');
  assert.ok(result.qualityGates.some((item) => item.id === 'dna-schema' && item.status === 'failed'));
});

test('blocks non-web runtime targets for the browser-first workflow', () => {
  const dna = fixture();
  dna.runtime.platform = 'mobile';
  const result = runMungilGenerationWorkflow(dna);
  assert.equal(result.status, 'blocked');
  assert.equal(result.providerContext, null);
  assert.ok(result.qualityGates.some((item) => item.id === 'web-runtime' && item.status === 'failed'));
});

test('blocks unavailable required runtime capabilities and retains explicit preferred fallbacks', () => {
  const dna = fixture();
  dna.runtime.capabilities = [
    { id: 'render.webgl2', status: 'required' },
    { id: 'audio.spatial', status: 'preferred', fallback: 'Use stereo audio.' },
  ];
  const result = runMungilGenerationWorkflow(dna, { availableCapabilities: [] });
  assert.equal(result.status, 'blocked');
  const gate = result.qualityGates.find((item) => item.id === 'runtime-capabilities');
  assert.equal(gate?.status, 'failed');
  assert.ok(gate?.details.some((detail) => detail.includes('render.webgl2')));
});

test('reports optional character runtime failures as warnings without hiding them', () => {
  const dna = fixture();
  dna.characters = [{
    id: 'hero',
    physics: { mode: 'rigid-body', collision: 'capsule', determinism: 'best-effort' },
  }];
  const result = runMungilGenerationWorkflow(dna, { availableCapabilities: [] });
  assert.notEqual(result.status, 'blocked');
  assert.equal(result.status, 'ready-with-warnings');
  assert.ok(result.qualityGates.some((item) => item.id === 'character-profiles' && item.status === 'failed' && !item.required));
});

test('blocks malformed required interface contracts instead of generating around them', () => {
  const dna = fixture();
  dna.interface.hud = [
    { id: 'health', purpose: 'health', priority: 1 },
    { id: 'health', purpose: 'duplicate health', priority: 2 },
  ];
  const result = runMungilGenerationWorkflow(dna);
  assert.equal(result.status, 'blocked');
  assert.ok(result.qualityGates.some((item) => item.id === 'interface-accessibility' && item.status === 'failed' && item.required));
});

test('accepts a fully declared web runtime capability set', () => {
  const dna = fixture();
  dna.runtime.capabilities = [
    { id: 'render.webgl2', status: 'required' },
    { id: 'audio.spatial', status: 'preferred', fallback: 'Use stereo audio.' },
  ];
  const result = runMungilGenerationWorkflow(dna, { availableCapabilities: ['render.webgl2'] });
  assert.equal(result.qualityGates.find((item) => item.id === 'runtime-capabilities')?.status, 'warning');
  assert.equal(result.status, 'ready-with-warnings');
});
