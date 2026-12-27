/**
 * Canonical settings and persistence for QEngine Local AI & Local Diffusion Studio.
 * Tailored for offline-first environments (Google AI Studio cloud preview and
 * low-RAM Android devices) where no local GPU / sd-server binary is running.
 *
 * Security boundary:
 * - Only loopback/private-LAN URLs are accepted for `diffusionBaseUrl`.
 * - No cloud API keys or secrets are ever read or stored here.
 */

import {
  normalizeLocalDiffusionBaseUrl,
  type LocalDiffusionAssetRole,
  type LocalDiffusionCameraView,
} from './localDiffusion';
import { CAMERA_VIEW_PRESETS } from './cameraDirections';
import { MAX_SINGLE_ASSET_BYTES } from './gameAssets';
import { DEFAULT_LOCAL_LLM_URL, normalizeLocalLlmBaseUrl } from './localLlmCompanion';

export type LocalAiRuntimeMode = 'offline-first' | 'auto' | 'local-diffusion-server';
export type LocalDiffusionSteps = 4 | 8 | 12 | 20;
export type LocalDiffusionRefinementMode = 'off' | 'balanced' | 'detail';

export interface LocalAiSettings {
  schemaVersion: 1;
  mode: LocalAiRuntimeMode;
  diffusionBaseUrl: string;
  /** Optional local GGUF language model endpoint; loopback only. */
  languageModelBaseUrl: string;
  lowRamMode: boolean;
  defaultSteps: LocalDiffusionSteps;
  defaultRefinement: LocalDiffusionRefinementMode;
  defaultRole: LocalDiffusionAssetRole;
  defaultCameraView: LocalDiffusionCameraView;
  maxImageSize: 384 | 512;
  autoFallbackToOffline: boolean;
  localMemoryEnabled: boolean;
  negativePromptPreset: string;
  videoWidth: 256;
  videoHeight: 256;
  videoFrames: 9;
  videoFps: 6;
}

export interface LocalAiStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const LOCAL_AI_SETTINGS_STORAGE_KEY = 'qengine-local-ai-settings-v1';
export const DEFAULT_LOCAL_DIFFUSION_URL = 'http://127.0.0.1:8368';
export const DEFAULT_LOCAL_LANGUAGE_MODEL_URL = DEFAULT_LOCAL_LLM_URL;
export const DEFAULT_LOCAL_NEGATIVE_PROMPT =
  'blurry, malformed anatomy, extra limbs, fused hands, broken attachments, inconsistent costume, cropped limbs, text, watermark, logo';

const VALID_MODES = new Set<LocalAiRuntimeMode>([
  'offline-first',
  'auto',
  'local-diffusion-server',
]);
const VALID_STEPS = new Set<LocalDiffusionSteps>([4, 8, 12, 20]);
const VALID_REFINEMENTS = new Set<LocalDiffusionRefinementMode>(['off', 'balanced', 'detail']);
const VALID_ROLES = new Set<LocalDiffusionAssetRole>([
  'scene',
  'character',
  'prop',
  'hud',
  'parallax',
  'texture',
  'sprite',
  'spritesheet',
  'tile',
  'atlas',
  'vfx',
]);
const VALID_CAMERA_VIEWS = new Set<LocalDiffusionCameraView>(
  CAMERA_VIEW_PRESETS.map((preset) => preset.value)
);

function readMetaEnv(): Record<string, string | undefined> {
  try {
    return (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  } catch {
    return {};
  }
}

function browserLocalStorage(): LocalAiStorageLike | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function sanitizeLocalDiffusionUrl(raw: unknown, fallback = DEFAULT_LOCAL_DIFFUSION_URL): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return normalizeLocalDiffusionBaseUrl(raw);
  } catch {
    return fallback;
  }
}

export function sanitizeLocalLanguageModelUrl(
  raw: unknown,
  fallback = DEFAULT_LOCAL_LANGUAGE_MODEL_URL,
): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return normalizeLocalLlmBaseUrl(raw);
  } catch {
    return fallback;
  }
}

function parseMode(raw: unknown): LocalAiRuntimeMode {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase() as LocalAiRuntimeMode;
    if (VALID_MODES.has(normalized)) return normalized;
  }
  return 'offline-first';
}

function parseSteps(raw: unknown, lowRam: boolean): LocalDiffusionSteps {
  const num = Number(raw);
  if (VALID_STEPS.has(num as LocalDiffusionSteps)) {
    return num as LocalDiffusionSteps;
  }
  return lowRam ? 4 : 8;
}

function parseMaxImageSize(raw: unknown, lowRam: boolean): 384 | 512 {
  const num = Number(raw);
  if (num === 384 || lowRam) return 384;
  if (num === 512) return 512;
  return lowRam ? 384 : 512;
}

export function getDefaultLocalAiSettings(options?: {
  lowRam?: boolean;
  env?: Record<string, string | undefined>;
}): LocalAiSettings {
  const env = options?.env ?? readMetaEnv();
  const lowRamMode = Boolean(options?.lowRam);
  const diffusionBaseUrl = sanitizeLocalDiffusionUrl(
    env.VITE_LOCAL_DIFFUSION_URL,
    DEFAULT_LOCAL_DIFFUSION_URL
  );
  const mode = parseMode(env.VITE_LOCAL_AI_MODE);
  const defaultSteps = parseSteps(env.VITE_LOCAL_DIFFUSION_DEFAULT_STEPS, lowRamMode);
  const maxImageSize = parseMaxImageSize(env.VITE_LOCAL_DIFFUSION_MAX_SIZE, lowRamMode);
  const localMemoryEnabled = env.VITE_LOCAL_AI_MEMORY_ENABLED !== 'false';
  const languageModelBaseUrl = sanitizeLocalLanguageModelUrl(env.VITE_LOCAL_LLM_URL);

  return {
    schemaVersion: 1,
    mode,
    diffusionBaseUrl,
    languageModelBaseUrl,
    lowRamMode,
    defaultSteps,
    defaultRefinement: lowRamMode ? 'off' : 'balanced',
    defaultRole: 'character',
    defaultCameraView: 'front-right-45',
    maxImageSize,
    autoFallbackToOffline: true,
    localMemoryEnabled,
    negativePromptPreset: DEFAULT_LOCAL_NEGATIVE_PROMPT,
    videoWidth: 256,
    videoHeight: 256,
    videoFrames: 9,
    videoFps: 6,
  };
}

export function sanitizeLocalAiSettings(
  raw: unknown,
  fallback: LocalAiSettings
): LocalAiSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  const lowRamMode = typeof obj.lowRamMode === 'boolean' ? obj.lowRamMode : fallback.lowRamMode;
  const mode = VALID_MODES.has(obj.mode as LocalAiRuntimeMode)
    ? (obj.mode as LocalAiRuntimeMode)
    : fallback.mode;
  const defaultSteps = VALID_STEPS.has(obj.defaultSteps as LocalDiffusionSteps)
    ? (obj.defaultSteps as LocalDiffusionSteps)
    : lowRamMode
      ? 4
      : fallback.defaultSteps;
  const defaultRefinement = VALID_REFINEMENTS.has(obj.defaultRefinement as LocalDiffusionRefinementMode)
    ? (obj.defaultRefinement as LocalDiffusionRefinementMode)
    : lowRamMode
      ? 'off'
      : fallback.defaultRefinement;
  const defaultRole = VALID_ROLES.has(obj.defaultRole as LocalDiffusionAssetRole)
    ? (obj.defaultRole as LocalDiffusionAssetRole)
    : fallback.defaultRole;
  const defaultCameraView = VALID_CAMERA_VIEWS.has(obj.defaultCameraView as LocalDiffusionCameraView)
    ? (obj.defaultCameraView as LocalDiffusionCameraView)
    : fallback.defaultCameraView;
  const maxImageSize = obj.maxImageSize === 384 || lowRamMode ? 384 : fallback.maxImageSize;
  const negativePromptPreset =
    typeof obj.negativePromptPreset === 'string' && obj.negativePromptPreset.trim().length > 0
      ? obj.negativePromptPreset.trim().slice(0, 1200)
      : fallback.negativePromptPreset;

  return {
    schemaVersion: 1,
    mode,
    diffusionBaseUrl: sanitizeLocalDiffusionUrl(obj.diffusionBaseUrl, fallback.diffusionBaseUrl),
    languageModelBaseUrl: sanitizeLocalLanguageModelUrl(obj.languageModelBaseUrl, fallback.languageModelBaseUrl),
    lowRamMode,
    defaultSteps,
    defaultRefinement,
    defaultRole,
    defaultCameraView,
    maxImageSize,
    autoFallbackToOffline:
      typeof obj.autoFallbackToOffline === 'boolean'
        ? obj.autoFallbackToOffline
        : fallback.autoFallbackToOffline,
    localMemoryEnabled:
      typeof obj.localMemoryEnabled === 'boolean'
        ? obj.localMemoryEnabled
        : fallback.localMemoryEnabled,
    negativePromptPreset,
    videoWidth: 256,
    videoHeight: 256,
    videoFrames: 9,
    videoFps: 6,
  };
}

export function loadLocalAiSettings(options?: {
  lowRam?: boolean;
  storage?: LocalAiStorageLike;
  env?: Record<string, string | undefined>;
}): LocalAiSettings {
  const defaults = getDefaultLocalAiSettings({ lowRam: options?.lowRam, env: options?.env });
  const storage = options?.storage ?? browserLocalStorage();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(LOCAL_AI_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeLocalAiSettings(parsed, defaults);
  } catch {
    return defaults;
  }
}

export function saveLocalAiSettings(
  settings: LocalAiSettings,
  storage: LocalAiStorageLike | undefined = browserLocalStorage()
): LocalAiSettings {
  const clean = sanitizeLocalAiSettings(settings, getDefaultLocalAiSettings({ lowRam: settings.lowRamMode }));
  if (storage) {
    try {
      storage.setItem(LOCAL_AI_SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore quota or restricted WebView storage errors cleanly.
    }
  }
  return clean;
}

export function resetLocalAiSettings(options?: {
  lowRam?: boolean;
  storage?: LocalAiStorageLike;
  env?: Record<string, string | undefined>;
}): LocalAiSettings {
  const defaults = getDefaultLocalAiSettings({ lowRam: options?.lowRam, env: options?.env });
  const storage = options?.storage ?? browserLocalStorage();
  if (storage) {
    try {
      if (storage.removeItem) {
        storage.removeItem(LOCAL_AI_SETTINGS_STORAGE_KEY);
      } else {
        storage.setItem(LOCAL_AI_SETTINGS_STORAGE_KEY, JSON.stringify(defaults));
      }
    } catch {
      // Ignore storage cleanup errors cleanly.
    }
  }
  return defaults;
}

export function resolveLocalDiffusionBudget(settings: LocalAiSettings): {
  imageSize: 384 | 512;
  videoSize: 256;
  maxAssetBytes: number;
} {
  return {
    imageSize: settings.lowRamMode ? 384 : settings.maxImageSize,
    videoSize: 256,
    maxAssetBytes: MAX_SINGLE_ASSET_BYTES,
  };
}
