import assert from 'node:assert/strict';
import test from 'node:test';
import { detectLocalAiDeviceSignals, resolveLocalAiExecutionPlan } from './localAiRuntimePolicy.ts';

const MiB = 1024 * 1024;

test('unknown hardware receives a conservative WASM plan and no network permission', () => {
  const plan = resolveLocalAiExecutionPlan(
    { webGpuAvailable: false },
    { task: 'language-model', modelBytes: 96 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, true);
  assert.equal(plan.provider, 'wasm');
  assert.equal(plan.maxModelBytes, 128 * MiB);
  assert.equal(plan.workerConcurrency, 1);
  assert.equal(plan.allowModelDownload, false);
  assert.equal(plan.allowRemoteModels, false);
  assert.equal(plan.allowExternalNetwork, false);
});

test('low-memory devices fail closed for neural models', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 2, hardwareConcurrency: 8, webGpuAvailable: true },
    { task: 'language-model', modelBytes: 32 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, false);
  assert.equal(plan.provider, 'rules-only');
  assert.equal(plan.maxModelBytes, 0);
  assert.equal(plan.workerConcurrency, 1);
});

test('low-RAM mode clamps model budget even when the device reports more memory', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 8, hardwareConcurrency: 8, webGpuAvailable: true, lowRamMode: true },
    { task: 'language-model', modelBytes: 80 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, false);
  assert.equal(plan.maxModelBytes, 64 * MiB);
  assert.equal(plan.provider, 'rules-only');
});

test('WebGPU is selected only for supported higher-memory devices with local models', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 8, hardwareConcurrency: 8, webGpuAvailable: true, preferWebGpu: true },
    { task: 'language-model', modelBytes: 500 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, true);
  assert.equal(plan.provider, 'webgpu');
  assert.equal(plan.workerConcurrency, 2);
});

test('save-data and unsupported WebGPU use CPU WASM', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 6, hardwareConcurrency: 6, webGpuAvailable: true, saveData: true },
    { task: 'embedding', modelBytes: 64 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, true);
  assert.equal(plan.provider, 'wasm');
  assert.equal(plan.workerConcurrency, 1);
});

test('remote-only models are never fetched implicitly', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 8, webGpuAvailable: true },
    { task: 'vision', modelBytes: 100 * MiB, modelAvailableLocally: false },
  );
  assert.equal(plan.allowed, false);
  assert.equal(plan.provider, 'rules-only');
  assert.match(plan.reason, /automatic downloads and remote model access are disabled/i);
});

test('invalid and zero-byte model manifests are rejected', () => {
  for (const modelBytes of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY]) {
    const plan = resolveLocalAiExecutionPlan(
      { deviceMemoryGiB: 8, webGpuAvailable: true },
      { task: 'audio', modelBytes, modelAvailableLocally: true },
    );
    assert.equal(plan.allowed, false);
    assert.equal(plan.provider, 'rules-only');
  }
});

test('embedding and audio receive tighter budgets than language models', () => {
  const device = { deviceMemoryGiB: 8, webGpuAvailable: true };
  const embedding = resolveLocalAiExecutionPlan(device, {
    task: 'embedding', modelBytes: 300 * MiB, modelAvailableLocally: true,
  });
  const language = resolveLocalAiExecutionPlan(device, {
    task: 'language-model', modelBytes: 300 * MiB, modelAvailableLocally: true,
  });
  assert.ok(embedding.maxModelBytes < language.maxModelBytes);
  assert.equal(embedding.allowed, true);
  assert.equal(language.allowed, true);
});


test('device detection uses local signals only and handles missing WebGPU', async () => {
  const signals = await detectLocalAiDeviceSignals({
    deviceMemory: 4,
    hardwareConcurrency: 4,
    connection: { saveData: true },
    gpu: { requestAdapter: async () => null },
  });
  assert.equal(signals.deviceMemoryGiB, 4);
  assert.equal(signals.hardwareConcurrency, 4);
  assert.equal(signals.webGpuAvailable, false);
  assert.equal(signals.saveData, true);
});

test('device detection does not probe or activate GPU unless explicitly requested', async () => {
  let probeCount = 0;
  const source = {
    deviceMemory: 8,
    hardwareConcurrency: 8,
    gpu: { requestAdapter: async () => { probeCount += 1; return {}; } },
  };
  const passive = await detectLocalAiDeviceSignals(source);
  assert.equal(passive.webGpuAvailable, false);
  assert.equal(probeCount, 0);

  const probed = await detectLocalAiDeviceSignals(source, { probeWebGpu: true });
  assert.equal(probed.webGpuAvailable, true);
  assert.equal(probeCount, 1);
  assert.equal(probed.deviceMemoryGiB, 8);
});

test('CPU/WASM remains the default even when WebGPU is available', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 8, hardwareConcurrency: 8, webGpuAvailable: true },
    { task: 'language-model', modelBytes: 500 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, true);
  assert.equal(plan.provider, 'wasm');
  assert.match(plan.reason, /WASM\/CPU by default/i);
});


test('low-RAM mode caps worker concurrency regardless of reported CPU cores', () => {
  const plan = resolveLocalAiExecutionPlan(
    { deviceMemoryGiB: 8, hardwareConcurrency: 16, webGpuAvailable: true, lowRamMode: true },
    { task: 'language-model', modelBytes: 32 * MiB, modelAvailableLocally: true },
  );
  assert.equal(plan.allowed, true);
  assert.equal(plan.workerConcurrency, 1);
});
