import {
  createLocalDiffusionSeed,
  normalizeLocalDiffusionBaseUrl,
  buildLocalDiffusionVisualDirection,
  buildLocalDiffusionNegativePrompt,
  type LocalDiffusionAssetRole,
} from './localDiffusion';
import { VISUAL_LEXICON, type VisualTier } from './visualLexicon';
import {
  base64ToBytes,
  inspectVideoContainer,
  isGameAssetBytesMatchingFormat,
  MAX_SINGLE_ASSET_BYTES,
} from './gameAssets';

export interface LocalVideoDiffusionOptions {
  baseUrl: string;
  prompt: string;
  negativePrompt?: string;
  /** Optional first-frame conditioning; PNG/WebP data URL, bounded to the mobile asset limit. */
  initImageDataUrl?: string;
  /** Optional final-frame conditioning; PNG/WebP data URL, bounded to the mobile asset limit. */
  endImageDataUrl?: string;
  width?: number;
  height?: number;
  videoFrames?: number;
  fps?: number;
  steps?: number;
  /** Request a native high-noise video stage when the loaded model advertises it. */
  preferNativeHighNoise?: boolean;
  seed?: number;
  visualTier?: VisualTier;
  maxWaitMs?: number;
  pollIntervalMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  onProgress?: (status: 'queued' | 'loading' | 'generating', detail?: string) => void;
}

export interface LocalVideoDiffusionResult {
  bytes: Uint8Array;
  seed: number;
  width: number;
  height: number;
  requestedFrames: number;
  frameCount: number;
  fps: number;
  durationSec: number;
  mimeType: 'video/webm';
  jobId: string;
  highNoiseRefinementApplied: boolean;
  initImageConditioningApplied: boolean;
  endImageConditioningApplied: boolean;
}

const MAX_PROMPT_LENGTH = 12_000;
const MAX_NEGATIVE_PROMPT_LENGTH = 4_000;
const DEFAULT_MAX_WAIT_MS = 240_000;
const DEFAULT_POLL_INTERVAL_MS = 900;
const MAX_JOB_ID_LENGTH = 128;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

async function responseError(response: Response): Promise<string> {
  const raw = await response.text().catch(() => '');
  try {
    const parsed = record(JSON.parse(raw));
    const error = record(parsed?.error);
    const detail = typeof error?.message === 'string'
      ? error.message
      : typeof parsed?.message === 'string' ? parsed.message : raw;
    return `LOCAL_VIDEO_HTTP_${response.status}: ${detail.slice(0, 240)}`;
  } catch {
    return `LOCAL_VIDEO_HTTP_${response.status}: ${raw.slice(0, 240)}`;
  }
}

function decodeBase64(value: string): Uint8Array {
  if (value.length === 0 || value.length > Math.ceil(MAX_SINGLE_ASSET_BYTES / 3) * 4 + 8
    || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new Error('LOCAL_VIDEO_BASE64_INVALID_OR_TOO_LARGE');
  }
  return base64ToBytes(value);
}

function normalizeVideoImageDataUrl(value: string | undefined, field: 'init' | 'end'): string | undefined {
  if (value === undefined) return undefined;
  const match = value.match(/^data:image\/(png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) throw new Error(`LOCAL_VIDEO_${field.toUpperCase()}_IMAGE_INVALID`);
  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(match[2]!);
  } catch {
    throw new Error(`LOCAL_VIDEO_${field.toUpperCase()}_IMAGE_INVALID_OR_TOO_LARGE`);
  }
  const format = match[1]!.toLowerCase() as 'png' | 'webp';
  if (!isGameAssetBytesMatchingFormat(format, bytes)) {
    throw new Error(`LOCAL_VIDEO_${field.toUpperCase()}_IMAGE_FORMAT_MISMATCH`);
  }
  return `data:image/${format};base64,${match[2]}`;
}

function supportsVideoImageField(
  capabilities: Record<string, unknown>,
  field: 'init_image' | 'end_image',
): boolean {
  const modes = record(capabilities.features_by_mode);
  const videoFeatures = record(modes?.vid_gen);
  return videoFeatures?.[field] === true;
}

function waitForPoll(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(new DOMException('Video generation cancelled', 'AbortError'));
  return new Promise((resolve, reject) => {
    const handle = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(handle);
      signal?.removeEventListener('abort', onAbort);
      reject(new DOMException('Video generation cancelled', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function checkLocalVideoDiffusionServer(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  const base = normalizeLocalDiffusionBaseUrl(baseUrl);
  const response = await fetchImpl(`${base}/sdcpp/v1/capabilities`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(await responseError(response));
  const capabilities = record(await response.json());
  if (!capabilities) throw new Error('LOCAL_VIDEO_CAPABILITIES_INVALID');

  const modelName = record(capabilities.model)?.name;
  if (typeof modelName !== 'string' || !modelName.trim()) {
    throw new Error('LOCAL_VIDEO_MODEL_NOT_LOADED');
  }
  const supportedModes = capabilities.supported_modes;
  if (!Array.isArray(supportedModes) || !supportedModes.includes('vid_gen')) {
    throw new Error('LOCAL_VIDEO_GENERATION_UNSUPPORTED');
  }
  const formatsByMode = record(capabilities.output_formats_by_mode);
  const videoFormats = formatsByMode?.vid_gen;
  if (!Array.isArray(videoFormats) || !videoFormats.includes('webm')) {
    throw new Error('LOCAL_VIDEO_WEBM_UNSUPPORTED');
  }
  return capabilities;
}

export function supportsLocalVideoHighNoise(capabilities: Record<string, unknown>): boolean {
  const modes = record(capabilities.features_by_mode);
  const videoFeatures = record(modes?.vid_gen);
  return videoFeatures?.high_noise === true;
}

export async function generateLocalDiffusionVideo(
  options: LocalVideoDiffusionOptions
): Promise<LocalVideoDiffusionResult> {
  const base = normalizeLocalDiffusionBaseUrl(options.baseUrl);
  const prompt = options.prompt.normalize('NFC').trim();
  const role: LocalDiffusionAssetRole = /\b(character|humanoid|person|warrior|knight|mage|hero|ranger|archer|paladin|assassin|npc|avatar|creature|monster)\b/i.test(prompt)
    ? 'character'
    : 'scene';
  const lexiconBudget = Math.max(0, Math.min(900, MAX_PROMPT_LENGTH - prompt.length - 160));
  const visualTier = options.visualTier ?? 'balanced';
  const visualDirection = buildLocalDiffusionVisualDirection(prompt, role, visualTier, lexiconBudget);
  const conditionedPrompt = visualDirection.positive
    ? `${prompt}\\n\\nVisual Lexicon v${VISUAL_LEXICON.version} (${visualTier}; ${visualDirection.presetId ?? 'scene-adaptive'} preset; ${lexiconBudget}-character token budget): ${visualDirection.positive}`
    : prompt;
  const negativePrompt = buildLocalDiffusionNegativePrompt(prompt, role, options.negativePrompt ?? '', visualTier, MAX_NEGATIVE_PROMPT_LENGTH);
  const width = options.width ?? 256;
  const height = options.height ?? 256;
  const videoFrames = options.videoFrames ?? 9;
  const fps = options.fps ?? 8;
  const steps = options.steps;
  const seed = options.seed ?? createLocalDiffusionSeed();
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const initImage = normalizeVideoImageDataUrl(options.initImageDataUrl, 'init');
  const endImage = normalizeVideoImageDataUrl(options.endImageDataUrl, 'end');

  if (!prompt || conditionedPrompt.length > MAX_PROMPT_LENGTH) throw new Error('LOCAL_VIDEO_PROMPT_INVALID');
  if (negativePrompt.length > MAX_NEGATIVE_PROMPT_LENGTH) throw new Error('LOCAL_VIDEO_NEGATIVE_PROMPT_INVALID');
  if (!Number.isInteger(width) || !Number.isInteger(height)
    || width < 128 || height < 128 || width > 512 || height > 512
    || width % 64 !== 0 || height % 64 !== 0) {
    throw new Error('LOCAL_VIDEO_DIMENSIONS_INVALID');
  }
  if (!Number.isInteger(videoFrames) || videoFrames < 5 || videoFrames > 81) {
    throw new Error('LOCAL_VIDEO_FRAME_COUNT_INVALID');
  }
  if (!Number.isInteger(fps) || fps < 1 || fps > 30) throw new Error('LOCAL_VIDEO_FPS_INVALID');
  if (steps !== undefined && (!Number.isInteger(steps) || steps < 1 || steps > 30)) {
    throw new Error('LOCAL_VIDEO_STEPS_INVALID');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('LOCAL_VIDEO_SEED_INVALID');
  if (!Number.isInteger(maxWaitMs) || maxWaitMs < 1_000 || maxWaitMs > 600_000) {
    throw new Error('LOCAL_VIDEO_TIMEOUT_INVALID');
  }
  if (!Number.isInteger(pollIntervalMs) || pollIntervalMs < 250 || pollIntervalMs > 5_000) {
    throw new Error('LOCAL_VIDEO_POLL_INTERVAL_INVALID');
  }
  if (options.signal?.aborted) throw new DOMException('Video generation cancelled', 'AbortError');

  const fetchImpl = options.fetchImpl ?? fetch;
  const capabilities = await checkLocalVideoDiffusionServer(base, fetchImpl, options.signal);
  const modelName = String(record(capabilities.model)?.name ?? 'local model');
  if (initImage && !supportsVideoImageField(capabilities, 'init_image')) {
    throw new Error('LOCAL_VIDEO_INIT_IMAGE_UNSUPPORTED');
  }
  if (endImage && !supportsVideoImageField(capabilities, 'end_image')) {
    throw new Error('LOCAL_VIDEO_END_IMAGE_UNSUPPORTED');
  }
  const highNoiseRefinementApplied = options.preferNativeHighNoise === true && supportsLocalVideoHighNoise(capabilities);
  const response = await fetchImpl(`${base}/sdcpp/v1/vid_gen`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      prompt: [
        conditionedPrompt,
        'Create one coherent temporal shot. Preserve subject identity, silhouette, palette, material response, world layout, camera lens and lighting across frames.',
        'Use clear temporal progression, stable geometry, consistent camera motion, no abrupt scene cuts unless requested, no captions or watermark unless requested.',
      ].join('\n\n'),
      negative_prompt: negativePrompt,
      width,
      height,
      video_frames: videoFrames,
      fps,
      seed,
      init_image: initImage ?? null,
      end_image: endImage ?? null,
      ...(steps === undefined ? {} : { sample_params: { sample_steps: steps } }),
      ...(highNoiseRefinementApplied ? { high_noise_sample_params: { sample_steps: steps ?? 6 } } : {}),
      output_format: 'webm',
      output_compression: 80,
      preview: 'none',
    }),
    signal: options.signal,
  });
  if (response.status !== 202) {
    if (!response.ok) throw new Error(await responseError(response));
    throw new Error('LOCAL_VIDEO_JOB_NOT_ACCEPTED');
  }

  const submitted = record(await response.json());
  const jobId = submitted?.id;
  if (submitted?.kind !== 'vid_gen' || typeof jobId !== 'string'
    || jobId.length === 0 || jobId.length > MAX_JOB_ID_LENGTH
    || !/^[A-Za-z0-9_-]+$/.test(jobId)) {
    throw new Error('LOCAL_VIDEO_JOB_RESPONSE_INVALID');
  }
  const jobUrl = `${base}/sdcpp/v1/jobs/${encodeURIComponent(jobId)}`;
  let cancelRequested = false;
  const requestCancel = () => {
    if (cancelRequested) return;
    cancelRequested = true;
    void fetchImpl(`${base}/sdcpp/v1/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    }).catch(() => undefined);
  };
  options.signal?.addEventListener('abort', requestCancel, { once: true });
  const startedAt = Date.now();
  let terminalStatus = false;

  try {
    options.onProgress?.('queued', `${modelName} · antrean video lokal`);
    while (Date.now() - startedAt <= maxWaitMs) {
      if (options.signal?.aborted) throw new DOMException('Video generation cancelled', 'AbortError');
      const poll = await fetchImpl(jobUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: options.signal,
      });
      if (!poll.ok) throw new Error(await responseError(poll));
      const job = record(await poll.json());
      if (!job || job.id !== jobId || job.kind !== 'vid_gen' || typeof job.status !== 'string') {
        throw new Error('LOCAL_VIDEO_JOB_STATUS_INVALID');
      }
      if (job.status === 'queued' || job.status === 'loading' || job.status === 'generating') {
        options.onProgress?.(job.status, typeof record(job.progress)?.detail === 'string'
          ? String(record(job.progress)?.detail).slice(0, 160)
          : `${job.status}: ${Math.round(Date.now() - startedAt) / 1000}s`);
        await waitForPoll(pollIntervalMs, options.signal);
        continue;
      }
      if (job.status === 'cancelled') {
        terminalStatus = true;
        throw new DOMException('Video generation cancelled by local runtime', 'AbortError');
      }
      if (job.status === 'failed') {
        terminalStatus = true;
        const error = record(job.error);
        throw new Error(`LOCAL_VIDEO_GENERATION_FAILED: ${String(error?.message ?? error?.code ?? 'unknown').slice(0, 220)}`);
      }
      if (job.status !== 'completed') throw new Error('LOCAL_VIDEO_JOB_STATUS_UNSUPPORTED');
      terminalStatus = true;

      const result = record(job.result);
      if (!result || result.output_format !== 'webm' || result.mime_type !== 'video/webm'
        || typeof result.b64_json !== 'string') {
        throw new Error('LOCAL_VIDEO_RESULT_FORMAT_INVALID');
      }
      const bytes = decodeBase64(result.b64_json);
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_SINGLE_ASSET_BYTES
        || !isGameAssetBytesMatchingFormat('webm', bytes)) {
        throw new Error('LOCAL_VIDEO_OUTPUT_INVALID_OR_EXCEEDS_MOBILE_LIMIT');
      }
      const videoInfo = inspectVideoContainer(bytes, 'webm');
      if (!videoInfo.hasVideoTrack) throw new Error('LOCAL_VIDEO_TRACK_MISSING');
      const frameCount = result.frame_count;
      const actualFps = result.fps;
      if (!Number.isInteger(frameCount) || Number(frameCount) < 1 || Number(frameCount) > 512
        || !Number.isInteger(actualFps) || Number(actualFps) < 1 || Number(actualFps) > 120) {
        throw new Error('LOCAL_VIDEO_TIMING_METADATA_INVALID');
      }
      return {
        bytes,
        seed,
        width,
        height,
        requestedFrames: videoFrames,
        frameCount: Number(frameCount),
        fps: Number(actualFps),
        durationSec: Number((Number(frameCount) / Number(actualFps)).toFixed(3)),
        mimeType: 'video/webm',
        jobId,
        highNoiseRefinementApplied,
        initImageConditioningApplied: initImage !== undefined,
        endImageConditioningApplied: endImage !== undefined,
      };
    }
    requestCancel();
    throw new Error('LOCAL_VIDEO_GENERATION_TIMEOUT');
  } catch (error) {
    if (!terminalStatus) requestCancel();
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', requestCancel);
  }
}
