import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_AI_CAPABILITIES,
  getLocalAiCapability,
  resolveLocalAiTask,
} from './localAiCapabilities.ts';

test('local capability registry distinguishes built-in, companion and missing runtimes', () => {
  const builtIn = LOCAL_AI_CAPABILITIES.filter((item) => item.status === 'built-in');
  const companions = LOCAL_AI_CAPABILITIES.filter((item) => item.status === 'optional-local-companion');
  const missing = LOCAL_AI_CAPABILITIES.filter((item) => item.status === 'not-integrated');

  assert.ok(builtIn.length >= 6);
  assert.equal(companions.length, 3);
  assert.ok(missing.length >= 4);
  for (const capability of LOCAL_AI_CAPABILITIES) {
    assert.equal(capability.externalNetworkAllowed, false);
    assert.equal(capability.serviceFee, 'none');
  }
});

test('built-in local tasks resolve in-process without model weights or local services', () => {
  for (const task of ['memory', 'art-direction', 'procedural-assets', 'audio', 'video'] as const) {
    const result = resolveLocalAiTask(task);
    assert.equal(result.available, true, task);
    assert.equal(result.executionBoundary, 'in-process', task);
    assert.equal(result.requiresLocalService, false, task);
    assert.equal(result.externalNetworkAllowed, false, task);
  }
});

test('image inference is opt-in and never silently falls back to a remote provider', () => {
  const disabled = resolveLocalAiTask('image-generation');
  assert.equal(disabled.available, false);
  assert.equal(disabled.executionBoundary, 'none');
  assert.equal(disabled.requiresLocalService, false);
  assert.match(disabled.reason, /no remote fallback/i);

  const enabled = resolveLocalAiTask('image-generation', { allowLocalCompanion: true });
  assert.equal(enabled.available, true);
  assert.equal(enabled.executionBoundary, 'loopback-companion');
  assert.equal(enabled.requiresLocalService, true);
  assert.equal(enabled.externalNetworkAllowed, false);
});

test('neural video generation is an opt-in local companion, distinct from procedural offline animation', () => {
  const procedural = resolveLocalAiTask('video');
  assert.equal(procedural.available, true);
  assert.equal(procedural.executionBoundary, 'in-process');

  const disabled = resolveLocalAiTask('neural-video-generation');
  assert.equal(disabled.available, false);
  assert.equal(disabled.executionBoundary, 'none');
  assert.match(disabled.reason, /no remote fallback/i);

  const enabled = resolveLocalAiTask('neural-video-generation', { allowLocalCompanion: true });
  assert.equal(enabled.available, true);
  assert.equal(enabled.executionBoundary, 'loopback-companion');
  assert.equal(enabled.requiresLocalService, true);
  assert.equal(enabled.externalNetworkAllowed, false);

  const capability = getLocalAiCapability('local-video-inference');
  assert.equal(capability.owner, 'src/lib/localVideoDiffusion.ts');
  assert.match(capability.evidenceBoundary, /loaded, compatible video model/i);
});

test('unintegrated model capabilities remain unavailable instead of being simulated', () => {
  for (const task of ['speech-to-text', 'text-to-speech', 'computer-vision'] as const) {
    const result = resolveLocalAiTask(task);
    assert.equal(result.available, false, task);
    assert.equal(result.executionBoundary, 'none', task);
    assert.match(result.reason, /not integrated/i);
  }
});

test('neural language generation is opt-in through a local GGUF companion only', () => {
  const llm = getLocalAiCapability('local-neural-llm');
  const disabled = resolveLocalAiTask('language-generation');
  assert.equal(llm.status, 'optional-local-companion');
  assert.equal(llm.executionBoundary, 'loopback-companion');
  assert.equal(llm.owner, 'src/lib/localLlmCompanion.ts');
  assert.equal(disabled.available, false);
  assert.equal(disabled.executionBoundary, 'none');
  assert.match(disabled.reason, /no remote fallback/i);

  const enabled = resolveLocalAiTask('language-generation', { allowLocalCompanion: true });
  assert.equal(enabled.available, true);
  assert.equal(enabled.executionBoundary, 'loopback-companion');
  assert.equal(enabled.requiresLocalService, true);
  assert.equal(enabled.externalNetworkAllowed, false);
  assert.match(llm.evidenceBoundary, /mocked adapter tests do not prove live inference/i);
});

test('lexical memory is not mislabeled as embedding semantic search', () => {
  const memory = getLocalAiCapability('user-scoped-learning-memory');
  const embeddings = getLocalAiCapability('embedding-retrieval');
  assert.match(memory.evidenceBoundary, /keyword-based/i);
  assert.equal(embeddings.status, 'not-integrated');
  assert.equal(resolveLocalAiTask('semantic-search').available, false);
  assert.equal(resolveLocalAiTask('memory').available, true);
});


test('app-process analysis is excluded from strict no-server mode unless explicitly allowed', () => {
  const localOnly = resolveLocalAiTask('reasoning');
  assert.equal(localOnly.available, false);
  assert.equal(localOnly.executionBoundary, 'none');
  assert.match(localOnly.reason, /strict no-server mode/i);

  const appProcess = resolveLocalAiTask('reasoning', { allowAppProcess: true });
  assert.equal(appProcess.available, true);
  assert.equal(appProcess.executionBoundary, 'app-process');
});
