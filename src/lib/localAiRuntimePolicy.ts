/**
 * Conservative browser-local model execution policy.
 *
 * This module only plans execution. It never downloads models, imports a runtime,
 * contacts a provider, or claims neural inference is installed.
 */

export type LocalAiModelTask =
  | 'language-model'
  | 'embedding'
  | 'vision'
  | 'audio';

export type LocalAiExecutionProvider = 'webgpu' | 'wasm' | 'rules-only';

export interface LocalAiDeviceSignals {
  /** Coarse browser estimate in GiB; intentionally treated conservatively. */
  deviceMemoryGiB?: number;
  hardwareConcurrency?: number;
  webGpuAvailable: boolean;
  /** WebGPU is never selected unless the user explicitly opts in for this task. */
  preferWebGpu?: boolean;
  saveData?: boolean;
  lowRamMode?: boolean;
}

export interface LocalAiNavigatorLike {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
  gpu?: { requestAdapter?: () => Promise<unknown | null> };
}

/** Read only coarse local hardware signals; nothing is transmitted or persisted. */
export async function detectLocalAiDeviceSignals(
  source?: LocalAiNavigatorLike,
  options: { probeWebGpu?: boolean } = {},
): Promise<LocalAiDeviceSignals> {
  const candidate = source ?? (typeof navigator === 'undefined'
    ? undefined
    : navigator as Navigator & LocalAiNavigatorLike);
  if (!candidate) return { webGpuAvailable: false };

  // Avoid activating/probing the GPU during ordinary device detection. A caller
  // must explicitly request a capability probe after a user action.
  let webGpuAvailable = false;
  if (options.probeWebGpu === true) {
    try {
      webGpuAvailable = Boolean(await candidate.gpu?.requestAdapter?.());
    } catch {
      webGpuAvailable = false;
    }
  }

  return {
    deviceMemoryGiB: finitePositive(candidate.deviceMemory),
    hardwareConcurrency: finitePositive(candidate.hardwareConcurrency),
    webGpuAvailable,
    saveData: candidate.connection?.saveData === true,
  };
}

export interface LocalAiModelRequest {
  task: LocalAiModelTask;
  /** Exact total bytes for the locally available model bundle. */
  modelBytes: number;
  modelAvailableLocally: boolean;
}

export interface LocalAiExecutionPlan {
  provider: LocalAiExecutionProvider;
  allowed: boolean;
  maxModelBytes: number;
  maxOutputTokens: number;
  workerConcurrency: 1 | 2;
  requiresModelAlreadyLocal: true;
  allowModelDownload: false;
  allowRemoteModels: false;
  allowExternalNetwork: false;
  serviceFee: 'none';
  reason: string;
}

const MIB = 1024 * 1024;

function finitePositive(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function modelBudget(task: LocalAiModelTask, memoryGiB: number | undefined): number {
  const base = memoryGiB === undefined
    ? 128 * MIB
    : memoryGiB <= 2
      ? 0
      : memoryGiB <= 4
        ? 128 * MIB
        : memoryGiB <= 6
          ? 384 * MIB
          : 768 * MIB;

  const taskFactor: Record<LocalAiModelTask, number> = {
    'language-model': 1,
    embedding: 0.5,
    vision: 0.75,
    audio: 0.5,
  };
  return Math.floor(base * taskFactor[task]);
}

/**
 * Produce a fail-closed resource plan. Unknown RAM never enables a large model,
 * and model files must already be present locally before execution is allowed.
 */
export function resolveLocalAiExecutionPlan(
  device: LocalAiDeviceSignals,
  request: LocalAiModelRequest,
): LocalAiExecutionPlan {
  const memory = finitePositive(device.deviceMemoryGiB);
  const cores = Math.floor(finitePositive(device.hardwareConcurrency) ?? 2);
  // RAM pressure takes precedence over logical CPU count. Android browsers can
  // report many cores while sharing a small physical-memory budget.
  const workerConcurrency: 1 | 2 = device.lowRamMode === true || (memory !== undefined && memory <= 4) || cores <= 4
    ? 1
    : 2;
  const budget = device.lowRamMode
    ? Math.min(modelBudget(request.task, memory), 64 * MIB)
    : modelBudget(request.task, memory);

  const safeBytes = Number.isSafeInteger(request.modelBytes) && request.modelBytes >= 0;
  const sizeFits = safeBytes && request.modelBytes > 0 && request.modelBytes <= budget;

  let reason: string;
  if (device.lowRamMode && budget === 0) {
    reason = 'Low-RAM profile has no neural-model budget; use deterministic local features.';
  } else if (budget === 0) {
    reason = 'Reported device memory is too limited for neural inference; use deterministic local features.';
  } else if (!safeBytes || request.modelBytes <= 0) {
    reason = 'Model size is missing or invalid; inference is blocked until a verified local model manifest is available.';
  } else if (!sizeFits) {
    reason = 'Model exceeds the conservative device budget; choose a smaller quantized model.';
  } else if (!request.modelAvailableLocally) {
    reason = 'Model is not present locally; automatic downloads and remote model access are disabled.';
  } else if (device.preferWebGpu === true && device.webGpuAvailable && !device.saveData && (memory ?? 0) > 4) {
    reason = 'Use explicitly opted-in local WebGPU for this task; retain WASM as the default compatibility path.';
  } else {
    reason = 'Use local WASM/CPU by default; GPU execution requires explicit opt-in and no remote fallback is permitted.';
  }

  const allowed = sizeFits && request.modelAvailableLocally && budget > 0;
  return {
    provider: allowed
      ? device.preferWebGpu === true && device.webGpuAvailable && !device.saveData && (memory ?? 0) > 4
        ? 'webgpu'
        : 'wasm'
      : 'rules-only',
    allowed,
    maxModelBytes: budget,
    maxOutputTokens: memory === undefined ? 96 : memory <= 4 ? 96 : memory <= 6 ? 160 : 256,
    workerConcurrency,
    requiresModelAlreadyLocal: true,
    allowModelDownload: false,
    allowRemoteModels: false,
    allowExternalNetwork: false,
    serviceFee: 'none',
    reason,
  };
}
