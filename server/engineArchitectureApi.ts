import {
  DEFAULT_ENGINE_TASK_GRAPH,
  ENGINE_LAYERS,
  JobTaskGraphScheduler,
  MemoryBudgetAllocator,
  QUALITY_PRESETS,
  TOTAL_ENGINE_SYSTEMS,
  WorldScaleKernel,
  runFrameGraphBenchmark,
  stepWorldSimulationSnapshot,
  validateMobileAssetBudget,
  type QualityPresetId,
} from '../src/lib/engineArchitecture.ts';
import {
  QASM_PRESETS,
  compileAndVerifyQasmWasm,
  type QasmPresetId,
} from '../src/lib/qengineBinary.ts';

export interface EngineTelemetryEntry {
  id: string;
  recordedAt: string;
  kind: 'runtime-error' | 'perf-sample' | 'asset-reject' | 'binary-verify';
  preset: QualityPresetId;
  fps?: number;
  frameMs?: number;
  source: string;
  message: string;
}

const MAX_TELEMETRY_ENTRIES = 32;
const telemetryRing: EngineTelemetryEntry[] = [];

export function parseQualityPreset(raw: unknown): QualityPresetId {
  if (raw === 'mid-mobile' || raw === 'desktop-ultra' || raw === 'low-entry-android') {
    return raw;
  }
  return 'low-entry-android';
}

export function buildGeminiQualityPresetDirective(
  preset: QualityPresetId,
  dimension: '2D' | '3D',
  requestedTargetFps?: 30 | 60
): string {
  const prof = QUALITY_PRESETS[preset];
  const targetFps = requestedTargetFps === 30 || requestedTargetFps === 60 ? requestedTargetFps : prof.targetFps;
  const worldScaleHint =
    dimension === '3D'
      ? '- Layer 0.1 World Scale: Keep camera/player coordinates origin-rebased within a 1000m local cell ([-500, +500]) to eliminate 32-bit float vertex jitter on mobile GPUs.\n'
      : '';

  return [
    `ENGINE QUALITY PROFILE (${prof.label} · ${prof.targetDevice}):`,
    `- Target FPS: ${targetFps}, Max DPR: ${prof.maxDpr}, Max Pooled Particles: ${prof.maxPooledParticles}, Renderer Backend: ${prof.rendererBackend}, MSAA 3D: ${prof.msaa3d}.`,
    `- Memory Budget: ${prof.totalBudgetMb} MiB total (${prof.poolBudgetsMb.textures} MiB textures, ${prof.poolBudgetsMb.mesh} MiB mesh, ${prof.poolBudgetsMb.audio} MiB audio). Zero per-frame object allocation in hot loops.`,
    `${worldScaleHint}- Layer 0.4 Deterministic Loop: Clamp delta-time (dt = Math.min((now - last) / 1000, 0.05)) and avoid unseeded drift in physics.`,
    '- Layer 10.2 Accessibility: Respect prefers-reduced-motion, legible HUD contrast, and >= 44px touch targets on 320px-360px portrait phones.',
  ].join('\n');
}

export function recordEngineTelemetry(raw: Record<string, unknown>): EngineTelemetryEntry {
  const kindRaw = raw.kind;
  const kind: EngineTelemetryEntry['kind'] =
    kindRaw === 'runtime-error' ||
    kindRaw === 'perf-sample' ||
    kindRaw === 'asset-reject' ||
    kindRaw === 'binary-verify'
      ? kindRaw
      : 'perf-sample';

  const preset = parseQualityPreset(raw.preset);
  const fpsRaw = typeof raw.fps === 'number' && Number.isFinite(raw.fps) ? Math.round(raw.fps) : undefined;
  const frameMsRaw =
    typeof raw.frameMs === 'number' && Number.isFinite(raw.frameMs)
      ? Number(Math.max(0, Math.min(5000, raw.frameMs)).toFixed(2))
      : undefined;
  const source =
    typeof raw.source === 'string' && raw.source.trim()
      ? raw.source.trim().replace(/[^\w.\-/]/g, '').slice(0, 40) || 'studio'
      : 'studio';
  const message =
    typeof raw.message === 'string' && raw.message.trim()
      ? raw.message.trim().slice(0, 220)
      : 'Telemetry event';

  const entry: EngineTelemetryEntry = {
    id: `tel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    recordedAt: new Date().toISOString(),
    kind,
    preset,
    fps: fpsRaw !== undefined ? Math.max(0, Math.min(240, fpsRaw)) : undefined,
    frameMs: frameMsRaw,
    source,
    message,
  };

  telemetryRing.push(entry);
  if (telemetryRing.length > MAX_TELEMETRY_ENTRIES) {
    telemetryRing.splice(0, telemetryRing.length - MAX_TELEMETRY_ENTRIES);
  }
  return entry;
}

export function getEngineTelemetrySummary() {
  const recent = telemetryRing.slice(-12).reverse();
  const errorCount = telemetryRing.filter((item) => item.kind === 'runtime-error').length;
  return {
    totalStored: telemetryRing.length,
    maxCapacity: MAX_TELEMETRY_ENTRIES,
    errorCount,
    recent,
  };
}

export function buildEngineArchitectureManifest(preset: QualityPresetId = 'low-entry-android') {
  const profile = QUALITY_PRESETS[preset];
  const jobSchedule = JobTaskGraphScheduler.schedule(DEFAULT_ENGINE_TASK_GRAPH, profile.workerLanes);
  const benchmark = runFrameGraphBenchmark(preset);
  const worldSample = stepWorldSimulationSnapshot({
    worldX: 452310.75,
    worldY: 28.5,
    worldZ: -129840.25,
    velocityX: 85,
    velocityZ: -35,
  });

  const alloc = new MemoryBudgetAllocator(preset);
  alloc.allocate('env-sky-tiles', 'textures', 4 * 1024 * 1024, true);
  alloc.allocate('hero-ship-lod0', 'mesh', 2 * 1024 * 1024, true);
  alloc.allocate('procedural-sfx-bank', 'audio', 1 * 1024 * 1024, false);
  alloc.allocate('world-sim-state', 'simulation', 2 * 1024 * 1024, true);
  alloc.allocate('gl-compat-shaders', 'shaders', 1 * 1024 * 1024, true);

  return {
    ok: true,
    layerCount: ENGINE_LAYERS.length,
    systemCount: TOTAL_ENGINE_SYSTEMS,
    activePreset: profile,
    presets: Object.values(QUALITY_PRESETS),
    layers: ENGINE_LAYERS,
    jobSchedule,
    memorySnapshot: alloc.snapshot(),
    worldSample,
    benchmark,
    telemetry: getEngineTelemetrySummary(),
  };
}

export async function verifyEngineBinaryAndKernels(input: {
  preset?: unknown;
  qasmPreset?: unknown;
  qasmSource?: unknown;
  params?: unknown;
}) {
  const preset = parseQualityPreset(input.preset);
  const profile = QUALITY_PRESETS[preset];
  const qasmPresetId: QasmPresetId =
    input.qasmPreset === 'lod_budget_select' ||
    input.qasmPreset === 'ballistic_penetration' ||
    input.qasmPreset === 'origin_rebase_step'
      ? input.qasmPreset
      : 'origin_rebase_step';

  const fallbackPreset = QASM_PRESETS[qasmPresetId];
  const source =
    typeof input.qasmSource === 'string' && input.qasmSource.trim()
      ? input.qasmSource
      : fallbackPreset.source;
  const params = Array.isArray(input.params)
    ? input.params.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)).slice(0, 8)
    : fallbackPreset.defaultParams;

  const qebn = await compileAndVerifyQasmWasm(source, params);
  const scaleCheck = new WorldScaleKernel(1000).rebaseOrigin(452310.75, 14, -912040.5);
  const assetCheck = validateMobileAssetBudget({
    name: 'RuntimeHeroMesh',
    triangleCount: 4200,
    textureSizePx: 1024,
    worldExtentMeters: 3.5,
    uvMinU: 0.02,
    uvMaxU: 0.98,
    uvMinV: 0.02,
    uvMaxV: 0.98,
    fileSizeBytes: 420_000,
    preset,
  });

  const entry = recordEngineTelemetry({
    kind: 'binary-verify',
    preset,
    source: 'engine-verify',
    message: `QEBN ${qebn.checksumHex} (${qebn.instructionCount} ops) VM=${qebn.vmResult} parity=${qebn.parityOk}`,
  });

  return {
    ok: true,
    preset: profile.id,
    qebn: {
      languageVersion: qebn.languageVersion,
      binaryVersion: qebn.binaryVersion,
      instructionCount: qebn.instructionCount,
      constantCount: qebn.constantCount,
      bytecodeBytes: qebn.bytecode.byteLength,
      wasmBytes: qebn.wasm.byteLength,
      checksumHex: qebn.checksumHex,
      vmResult: qebn.vmResult,
      wasmResult: qebn.wasmResult,
      wasmSupported: qebn.wasmSupported,
      parityOk: qebn.parityOk,
      disassembly: qebn.disassembly,
    },
    worldScaleOk: scaleCheck.maxLocalMagnitude <= 500,
    assetValidation: assetCheck,
    benchmark: runFrameGraphBenchmark(preset),
    telemetryEntry: entry,
  };
}
