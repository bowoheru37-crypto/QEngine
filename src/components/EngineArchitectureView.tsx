import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CloudUpload,
  Compass,
  Cpu,
  HardDrive,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { getApiUrl } from '../lib/apiBase';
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
  type ColorBlindMode,
  type FrameGraphBenchmarkReport,
  type QualityPresetId,
  type UserEngineSettings,
} from '../lib/engineArchitecture';
import {
  QASM_PRESETS,
  compileAndVerifyQasmWasm,
  type QasmPresetId,
} from '../lib/qengineBinary';

interface EngineArchitectureViewProps {
  settings: UserEngineSettings;
  onUpdateSettings: (next: UserEngineSettings) => void;
  isSignedIn: boolean;
  onSyncCloudSettings: () => Promise<void>;
  onLoadCloudSettings: () => Promise<void>;
  onSignIn: () => void;
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

type EngineSubTab = 'layers' | 'assembly' | 'kernels' | 'settings';

export const EngineArchitectureView: React.FC<EngineArchitectureViewProps> = ({
  settings,
  onUpdateSettings,
  isSignedIn,
  onSyncCloudSettings,
  onLoadCloudSettings,
  onSignIn,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<EngineSubTab>('layers');
  const [selectedLayerFilter, setSelectedLayerFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // QASM1 / QEBN / WASM Workbench state
  const [qasmPresetId, setQasmPresetId] = useState<QasmPresetId>('origin_rebase_step');
  const [qasmSource, setQasmSource] = useState(QASM_PRESETS.origin_rebase_step.source);
  const [qasmParamsText, setQasmParamsText] = useState(
    QASM_PRESETS.origin_rebase_step.defaultParams.join(', ')
  );
  const [qasmResult, setQasmResult] = useState<{
    ok: boolean;
    message: string;
    checksumHex?: string;
    bytecodeHex?: string;
    bytecodeBytes?: number;
    wasmBytes?: number;
    vmResult?: number;
    wasmResult?: number | null;
    parityOk?: boolean;
    disassembly?: string[];
  } | null>(null);
  const [serverVerifying, setServerVerifying] = useState(false);

  // Layer 0.1 - 0.3 & 2 interactive kernel simulators
  const [worldX, setWorldX] = useState(452310.75);
  const [worldZ, setWorldZ] = useState(-129840.25);
  const [extraMeshAllocs, setExtraMeshAllocs] = useState(0);
  const [benchmark, setBenchmark] = useState<FrameGraphBenchmarkReport>(() =>
    runFrameGraphBenchmark(settings.qualityPreset)
  );
  const [syncingCloud, setSyncingCloud] = useState(false);

  const activePreset = QUALITY_PRESETS[settings.qualityPreset];

  const filteredLayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ENGINE_LAYERS.filter((layer) =>
      selectedLayerFilter === 'all' ? true : layer.layer === selectedLayerFilter
    )
      .map((layer) => ({
        ...layer,
        systems: layer.systems.filter((sys) => {
          if (!q) return true;
          return (
            sys.id.toLowerCase().includes(q) ||
            sys.name.toLowerCase().includes(q) ||
            sys.features.toLowerCase().includes(q) ||
            sys.mobileStrategy.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((layer) => layer.systems.length > 0);
  }, [selectedLayerFilter, searchQuery]);

  const worldSim = useMemo(
    () =>
      stepWorldSimulationSnapshot({
        worldX,
        worldY: 24,
        worldZ,
        velocityX: 72,
        velocityZ: -38,
      }),
    [worldX, worldZ]
  );

  const jobSchedule = useMemo(
    () => JobTaskGraphScheduler.schedule(DEFAULT_ENGINE_TASK_GRAPH, activePreset.workerLanes),
    [activePreset.workerLanes]
  );

  const memorySnapshot = useMemo(() => {
    const alloc = new MemoryBudgetAllocator(settings.qualityPreset);
    alloc.allocate('sky-virtual-tiles', 'textures', 12 * 1024 * 1024, true);
    alloc.allocate('hero-rig-lod0', 'mesh', 10 * 1024 * 1024, false);
    alloc.allocate('sfx-bank-stream', 'audio', 4 * 1024 * 1024, false);
    alloc.allocate('world-chunk-grid', 'simulation', 6 * 1024 * 1024, true);
    alloc.allocate('gl-compat-shaders', 'shaders', 3 * 1024 * 1024, true);
    for (let i = 1; i <= extraMeshAllocs; i += 1) {
      alloc.allocate(`stream-prop-chunk-${i}`, 'mesh', 14 * 1024 * 1024, false);
    }
    return alloc.snapshot();
  }, [settings.qualityPreset, extraMeshAllocs]);

  const parsedQasmParams = useMemo(
    () =>
      qasmParamsText
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n))
        .slice(0, 8),
    [qasmParamsText]
  );

  const runLocalQasmVerify = async (source = qasmSource, params = parsedQasmParams) => {
    try {
      const res = await compileAndVerifyQasmWasm(source, params);
      const bytecodeHex = Array.from(res.bytecode.slice(0, 24))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      setQasmResult({
        ok: true,
        message: `QEBN v${res.binaryVersion} (${res.instructionCount} ops) · VM=${res.vmResult}${res.wasmSupported ? ` · WASM=${res.wasmResult}` : ''} · Parity ${res.parityOk ? 'OK' : 'MISMATCH'}`,
        checksumHex: res.checksumHex,
        bytecodeHex,
        bytecodeBytes: res.bytecode.byteLength,
        wasmBytes: res.wasm.byteLength,
        vmResult: res.vmResult,
        wasmResult: res.wasmResult,
        parityOk: res.parityOk,
        disassembly: res.disassembly,
      });
    } catch (err) {
      setQasmResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Kompilasi QASM1 gagal.',
      });
    }
  };

  useEffect(() => {
    void runLocalQasmVerify(QASM_PRESETS.origin_rebase_step.source, QASM_PRESETS.origin_rebase_step.defaultParams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setBenchmark(runFrameGraphBenchmark(settings.qualityPreset));
  }, [settings.qualityPreset]);

  const handleServerVerify = async () => {
    setServerVerifying(true);
    try {
      const res = await fetch(getApiUrl('/api/engine/verify-binary'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: settings.qualityPreset,
          qasmPreset: qasmPresetId,
          qasmSource,
          params: parsedQasmParams,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        qebn?: { checksumHex: string; vmResult: number; wasmResult: number | null; parityOk: boolean };
      };
      if (!res.ok || !data.ok || !data.qebn) {
        onNotify('err', data.error || 'Verifikasi server gagal.');
      } else {
        onNotify(
          'ok',
          `Server verify OK · CRC ${data.qebn.checksumHex} · Parity ${data.qebn.parityOk ? 'PASS' : 'FAIL'}`
        );
      }
    } catch {
      onNotify('err', 'Gagal menghubungi /api/engine/verify-binary.');
    } finally {
      setServerVerifying(false);
    }
  };

  const handleRebaseStep = () => {
    const kernel = new WorldScaleKernel(1000);
    const next = kernel.rebaseOrigin(worldX + 640.5, 24, worldZ - 480.25);
    setWorldX(Math.round((worldX + 640.5) * 100) / 100);
    setWorldZ(Math.round((worldZ - 480.25) * 100) / 100);
    onNotify('ok', `Rebase sel (${next.cellX}, ${next.cellZ}) -> lokal ${next.localX.toFixed(1)}m`);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold">Arsitektur QEngine 11 Layer &amp; Runtime Biner Mobile</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {ENGINE_LAYERS.length} Layer (0–10) · {TOTAL_ENGINE_SYSTEMS} Sistem · Preset aktif: {activePreset.label} ({activePreset.totalBudgetMb} MiB)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['layers', 'Arsitektur 0–10', Layers],
              ['assembly', 'QASM1 / WASM', Cpu],
              ['kernels', 'Kernel & Profiler', Activity],
              ['settings', 'Preset & Akses', Sliders],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                subTab === id
                  ? 'bg-[#a4f36c] text-[#09121e]'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: 11-LAYER 51-SYSTEM MATRIX */}
      {subTab === 'layers' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sistem (mis. Origin Rebasing, Nanite, PBR+, HRTF, Anti Cheat)..."
                aria-label="Cari sistem arsitektur"
                className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs focus:outline-none focus:border-[#a4f36c]"
              />
              <button
                type="button"
                onClick={() => setSelectedLayerFilter('all')}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold ${
                  selectedLayerFilter === 'all'
                    ? 'bg-[#a4f36c] text-[#09121e]'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Semua ({TOTAL_ENGINE_SYSTEMS})
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {ENGINE_LAYERS.map((layer) => (
                <button
                  key={layer.layer}
                  type="button"
                  onClick={() => setSelectedLayerFilter(layer.layer)}
                  className={`min-h-[40px] shrink-0 px-3 rounded-lg text-xs font-semibold ${
                    selectedLayerFilter === layer.layer
                      ? 'bg-[#a4f36c] text-[#09121e]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  L{layer.layer}: {layer.title}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredLayers.map((layer) => (
              <section
                key={layer.layer}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h3 className="text-sm font-bold">
                    {layer.code}: {layer.title} — {layer.motto}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {layer.systems.length} sistem
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {layer.systems.map((sys) => (
                    <div
                      key={sys.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#090d18] p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-emerald-700 dark:text-[#a4f36c] mr-1.5">{sys.id}</span>
                          {sys.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 truncate max-w-[140px]">
                          {sys.runtimeKernel}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-sky-700 dark:text-sky-300">{sys.features}</div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{sys.whyRealistic}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Optimasi Mobile: {sys.mobileStrategy}
                      </p>
                      <div className="text-[10px] font-mono text-slate-400 truncate">{sys.godotReference}</div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: QASM1 PORTABLE ASSEMBLY -> QEBN v1 + WASM MVP */}
      {subTab === 'assembly' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">QASM1 Portable Assembly Compiler</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kompilasi instruksi deterministik ke biner QEBN v1 + WebAssembly MVP (exec() -&gt; f64).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.keys(QASM_PRESETS) as QasmPresetId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      const next = QASM_PRESETS[pid];
                      setQasmPresetId(pid);
                      setQasmSource(next.source);
                      setQasmParamsText(next.defaultParams.join(', '));
                      void runLocalQasmVerify(next.source, next.defaultParams);
                    }}
                    className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold ${
                      qasmPresetId === pid
                        ? 'bg-[#a4f36c] text-[#09121e]'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {pid === 'origin_rebase_step'
                      ? 'Origin Rebase'
                      : pid === 'lod_budget_select'
                      ? 'Mobile LOD'
                      : 'Ballistic Energy'}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              {QASM_PRESETS[qasmPresetId].description}
            </div>

            <textarea
              aria-label="Sumber assembly QASM1"
              rows={10}
              value={qasmSource}
              onChange={(e) => setQasmSource(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 font-mono text-xs leading-relaxed focus:outline-none focus:border-[#a4f36c]"
            />

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-500" htmlFor="qasm-params-input">
                Param[0..N]:
              </label>
              <input
                id="qasm-params-input"
                value={qasmParamsText}
                onChange={(e) => setQasmParamsText(e.target.value)}
                className="flex-1 min-w-[140px] min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => void runLocalQasmVerify()}
                className="min-h-[44px] px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Compile &amp; Run WASM</span>
              </button>
              <button
                type="button"
                disabled={serverVerifying}
                onClick={() => void handleServerVerify()}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{serverVerifying ? 'Memverifikasi...' : 'Verifikasi Server'}</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <h3 className="text-sm font-bold">Inspektor Biner QEBN v1 &amp; Disassembly</h3>
            {qasmResult ? (
              <div className="space-y-3 text-xs">
                <div
                  className={`rounded-xl border p-3 ${
                    qasmResult.ok
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-[#a4f36c]'
                      : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <div className="font-bold tabular-nums">{qasmResult.message}</div>
                  {qasmResult.checksumHex && (
                    <div className="font-mono text-[11px] mt-1 opacity-85">
                      CRC32/FNV1a: {qasmResult.checksumHex} · QEBN {qasmResult.bytecodeBytes} B · WASM {qasmResult.wasmBytes} B
                    </div>
                  )}
                </div>

                {qasmResult.bytecodeHex && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">Header + Bytecode Hex</div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 font-mono text-[11px] break-all">
                      {qasmResult.bytecodeHex}
                    </div>
                  </div>
                )}

                {qasmResult.disassembly && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500">Disassembly Terdekode</div>
                    <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 font-mono text-[11px] space-y-0.5">
                      {qasmResult.disassembly.map((line, i) => (
                        <div key={`${i}-${line}`}>{line}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Menunggu kompilasi QASM1...</p>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: LIVE KERNELS & FRAME GRAPH PROFILER */}
      {subTab === 'kernels' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Layer 0.1 + 2.1/2.2 World Scale & Streaming */}
          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Compass className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>World Scale (1000km²) &amp; Streaming 500m</span>
              </div>
              <button
                type="button"
                onClick={handleRebaseStep}
                className="min-h-[40px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold"
              >
                Simulasi Pindah Sel
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5">
                <div className="text-slate-500">Koordinat Dunia (m)</div>
                <div className="font-mono font-bold tabular-nums mt-0.5">
                  X {worldX.toFixed(1)} · Z {worldZ.toFixed(1)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5">
                <div className="text-slate-500">Sel 1km &amp; Lokal Bebas Jitter</div>
                <div className="font-mono font-bold tabular-nums mt-0.5 text-emerald-700 dark:text-[#a4f36c]">
                  ({worldSim.rebasedPlayer.cellX}, {worldSim.rebasedPlayer.cellZ}) · ({worldSim.rebasedPlayer.localX.toFixed(1)}, {worldSim.rebasedPlayer.localZ.toFixed(1)})m
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Iklim &amp; Ekosistem (Layer 2.2–2.3): {worldSim.season} · {worldSim.timeOfDayHours}j · Suhu {worldSim.temperatureC}°C · Angin {worldSim.windMetersPerSec} m/s · Flora {worldSim.ecosystem.floraBiomass} · Herbivora {worldSim.ecosystem.herbivores} · Predator {worldSim.ecosystem.predators}
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
              {worldSim.activeChunks500m.map((c) => (
                <div
                  key={`${c.cx}:${c.cz}`}
                  className={`rounded-lg border px-2 py-1.5 text-center tabular-nums ${
                    c.priority === 'prefetch'
                      ? 'border-sky-400/50 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18]'
                  }`}
                >
                  Chunk {c.cx},{c.cz} · {c.priority}
                </div>
              ))}
            </div>
          </section>

          {/* Layer 0.2 & 0.3 Job System + Memory Budget Allocator */}
          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <HardDrive className="w-4 h-4 text-sky-400" />
                <span>Memory Budget &amp; Task Graph ({activePreset.workerLanes} Lane)</span>
              </div>
              <button
                type="button"
                onClick={() => setExtraMeshAllocs((c) => c + 1)}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#a4f36c]"
              >
                +14 MB Mesh (Uji Auto-Evict)
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              {memorySnapshot.pools.map((pool) => (
                <div key={pool.pool} className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums text-[11px]">
                    <span className="uppercase">{pool.pool} ({pool.entries} objek)</span>
                    <span>
                      {pool.usedMb} / {pool.budgetMb} MiB ({pool.utilizationPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#a4f36c]"
                      style={{ width: `${Math.min(100, pool.utilizationPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {memorySnapshot.evictedIds.length > 0 && (
              <div className="text-[11px] font-mono text-amber-500">
                Auto-Evict LRU aktif: {memorySnapshot.evictedIds.join(', ')}
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <div className="font-semibold tabular-nums">
                Job Graph Speedup: {jobSchedule.parallelSpeedup}x ({jobSchedule.criticalPathMs} ms vs {jobSchedule.serialCostMs} ms serial across {jobSchedule.waves.length} waves)
              </div>
            </div>
          </section>

          {/* Layer 9.3 Frame Graph Profiler */}
          <section className="lg:col-span-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Profiler Super Deep — Frame Graph Passes (Layer 9.3)</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Total kernel frame: {benchmark.totalDurationMs} ms / {benchmark.frameBudgetMs} ms budget · Estimasi {benchmark.estimatedFps} FPS ({benchmark.preset})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBenchmark(runFrameGraphBenchmark(settings.qualityPreset))}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Jalankan Benchmark Ulang</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {benchmark.passes.map((pass) => (
                <div
                  key={pass.pass}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="font-bold">{pass.pass}</span>
                    <span className={pass.withinBudget ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-rose-500'}>
                      {pass.durationMs} ms / {pass.budgetMs} ms
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={pass.withinBudget ? 'h-full bg-[#a4f36c]' : 'h-full bg-rose-500'}
                      style={{ width: `${Math.min(100, Math.round((pass.durationMs / pass.budgetMs) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: QUALITY PRESET (10.3) & ACCESSIBILITY (10.2) + FIREBASE SYNC */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <h3 className="text-sm font-bold">Quality Preset Target (Layer 10.3)</h3>
            <div className="space-y-2">
              {(Object.keys(QUALITY_PRESETS) as QualityPresetId[]).map((pid) => {
                const prof = QUALITY_PRESETS[pid];
                const selected = settings.qualityPreset === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, qualityPreset: pid, targetFps: prof.targetFps })}
                    className={`w-full min-h-[54px] rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#a4f36c] bg-[#a4f36c]/10'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span>{prof.label}</span>
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-[#a4f36c]">
                        {prof.totalBudgetMb} MiB · {prof.workerLanes} Lane
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {prof.targetDevice} · DPR &le; {prof.maxDpr} · {prof.rendererBackend} · MSAA {prof.msaa3d}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <h3 className="text-sm font-bold">Aksesibilitas &amp; Sinkronisasi Cloud (Layer 10.2 &amp; 8.2)</h3>

            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 cursor-pointer">
                <span className="font-medium">Kurangi Gerak / Animasi (Reduced Motion)</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ ...settings, reducedMotion: e.target.checked })}
                  className="w-5 h-5 accent-[#a4f36c]"
                />
              </label>

              <label className="flex items-center justify-between min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 cursor-pointer">
                <span className="font-medium">Mode Kontras Tinggi (High Contrast HUD)</span>
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) => onUpdateSettings({ ...settings, highContrast: e.target.checked })}
                  className="w-5 h-5 accent-[#a4f36c]"
                />
              </label>

              <label className="flex items-center justify-between min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 cursor-pointer">
                <span className="font-medium">Telemetri Crash &amp; Performa Anonim (Layer 0.5)</span>
                <input
                  type="checkbox"
                  checked={settings.telemetryOptIn}
                  onChange={(e) => onUpdateSettings({ ...settings, telemetryOptIn: e.target.checked })}
                  className="w-5 h-5 accent-[#a4f36c]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1" htmlFor="cb-mode-select">
                    Filter Buta Warna
                  </label>
                  <select
                    id="cb-mode-select"
                    value={settings.colorBlindMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        colorBlindMode: e.target.value as ColorBlindMode,
                      })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs"
                  >
                    <option value="none">Normal (None)</option>
                    <option value="protanopia">Protanopia</option>
                    <option value="deuteranopia">Deuteranopia</option>
                    <option value="tritanopia">Tritanopia</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1" htmlFor="target-fps-select">
                    Target Frame Rate
                  </label>
                  <select
                    id="target-fps-select"
                    value={settings.targetFps}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        targetFps: Number(e.target.value) === 30 ? 30 : 60,
                      })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs"
                  >
                    <option value={60}>60 FPS (Smooth)</option>
                    <option value={30}>30 FPS (Hemat Baterai)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {isSignedIn ? (
                <>
                  <button
                    type="button"
                    disabled={syncingCloud}
                    onClick={() => {
                      setSyncingCloud(true);
                      void onSyncCloudSettings().finally(() => setSyncingCloud(false));
                    }}
                    className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <CloudUpload className="w-4 h-4" />
                    <span>{syncingCloud ? 'Menyinkronkan...' : 'Simpan Profil ke Cloud Firestore'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onLoadCloudSettings()}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    Muat Cloud
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[44px] w-full px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold"
                >
                  Masuk Google untuk Sinkronkan Profil ke Cloud
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default EngineArchitectureView;
