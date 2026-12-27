import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCAL_DIFFUSION_URL,
  DEFAULT_LOCAL_LANGUAGE_MODEL_URL,
  getDefaultLocalAiSettings,
  loadLocalAiSettings,
  LOCAL_AI_SETTINGS_STORAGE_KEY,
  resetLocalAiSettings,
  resolveLocalDiffusionBudget,
  saveLocalAiSettings,
  sanitizeLocalAiSettings,
} from './localAiSettings.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('getDefaultLocalAiSettings applies offline-first AI Studio defaults and rejects public URLs', () => {
  const defaults = getDefaultLocalAiSettings({
    lowRam: true,
    env: {
      VITE_LOCAL_AI_MODE: 'offline-first',
      VITE_LOCAL_DIFFUSION_URL: 'https://evil-public.example.com/api',
      VITE_LOCAL_DIFFUSION_DEFAULT_STEPS: '12',
      VITE_LOCAL_DIFFUSION_MAX_SIZE: '512',
      VITE_LOCAL_AI_MEMORY_ENABLED: 'true',
    },
  });
  assert.equal(defaults.mode, 'offline-first');
  assert.equal(defaults.diffusionBaseUrl, DEFAULT_LOCAL_DIFFUSION_URL);
  assert.equal(defaults.languageModelBaseUrl, DEFAULT_LOCAL_LANGUAGE_MODEL_URL);
  assert.equal(defaults.lowRamMode, true);
  assert.equal(defaults.defaultSteps, 12);
  assert.equal(defaults.defaultRefinement, 'off');
  assert.equal(defaults.maxImageSize, 384);
  assert.equal(defaults.localMemoryEnabled, true);
});

test('save/load/reset localAiSettings handles valid updates and corrupted JSON safely', () => {
  const storage = createMemoryStorage();
  const saved = saveLocalAiSettings(
    {
      ...getDefaultLocalAiSettings({ lowRam: false }),
      mode: 'local-diffusion-server',
      diffusionBaseUrl: 'http://192.168.1.25:8368/',
      languageModelBaseUrl: 'http://localhost:9988/',
      defaultSteps: 8,
      defaultRefinement: 'detail',
      defaultRole: 'scene',
      defaultCameraView: 'top-down-orthographic',
      autoFallbackToOffline: false,
      localMemoryEnabled: false,
      negativePromptPreset: 'blurry, text',
    },
    storage
  );
  assert.equal(saved.diffusionBaseUrl, 'http://192.168.1.25:8368');
  assert.equal(saved.languageModelBaseUrl, 'http://localhost:9988');

  const loaded = loadLocalAiSettings({ storage, lowRam: false });
  assert.equal(loaded.mode, 'local-diffusion-server');
  assert.equal(loaded.languageModelBaseUrl, 'http://localhost:9988');
  assert.equal(loaded.defaultRole, 'scene');
  assert.equal(loaded.defaultCameraView, 'top-down-orthographic');
  assert.equal(loaded.localMemoryEnabled, false);
  assert.equal(loaded.negativePromptPreset, 'blurry, text');

  // Corrupt storage recovers cleanly to defaults
  storage.setItem(LOCAL_AI_SETTINGS_STORAGE_KEY, '{not-json');
  const recovered = loadLocalAiSettings({ storage, lowRam: false });
  assert.equal(recovered.mode, 'offline-first');
  assert.equal(recovered.diffusionBaseUrl, DEFAULT_LOCAL_DIFFUSION_URL);
  assert.equal(recovered.languageModelBaseUrl, DEFAULT_LOCAL_LANGUAGE_MODEL_URL);

  const reset = resetLocalAiSettings({ storage, lowRam: false });
  assert.equal(reset.mode, 'offline-first');
  assert.equal(storage.getItem(LOCAL_AI_SETTINGS_STORAGE_KEY), null);
});

test('sanitizeLocalAiSettings enforces Low-RAM image cap and rejects invalid role/steps', () => {
  const fallback = getDefaultLocalAiSettings({ lowRam: false });
  const sanitized = sanitizeLocalAiSettings(
    {
      lowRamMode: true,
      maxImageSize: 512,
      defaultSteps: 99,
      defaultRefinement: 'ultra',
      defaultRole: 'nonexistent',
      diffusionBaseUrl: 'http://8.8.8.8:8368',
      languageModelBaseUrl: 'https://evil.example:9931',
    },
    fallback
  );
  assert.equal(sanitized.diffusionBaseUrl, DEFAULT_LOCAL_DIFFUSION_URL);
  assert.equal(sanitized.languageModelBaseUrl, DEFAULT_LOCAL_LANGUAGE_MODEL_URL);
  assert.equal(sanitized.defaultSteps, 4);
  assert.equal(sanitized.defaultRefinement, 'off');
  assert.equal(sanitized.defaultRole, 'character');
  assert.equal(resolveLocalDiffusionBudget(sanitized).imageSize, 384);
  assert.equal(resolveLocalDiffusionBudget(sanitized).videoSize, 256);
});
