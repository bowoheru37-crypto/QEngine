import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Loader2,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_MUNGIL_SOURCE,
  buildUniversalGameDNAFromGame,
  compileAndRunMungilWasm,
  formatMungilVersionBanner,
  runStaticDiagnostics,
  type UniversalGameDnaDocument,
} from '../lib/workspaceAdapter';
import type { GeneratedGame } from '../types/game';

interface QualityCenterViewProps {
  activeGame: GeneratedGame;
  dna?: UniversalGameDnaDocument;
}

interface DiagnosticsSuitePayload {
  ok: boolean;
  timestamp: string;
  uptimeSeconds: number;
  nodeVersion: string;
  godot: {
    available: boolean;
    totalFiles: number;
    headerFiles: number;
    cppFiles: number;
    glslShaders: number;
    editorIcons: number;
    subsystemCount: number;
  };
  gemini: {
    configured: boolean;
    groundingCooldownActive: boolean;
    embeddingCache: {
      docVectorsCached: number;
      queryVectorsCached: number;
      cooldownActive: boolean;
    };
    ttsCacheEntries: number;
    assistCacheEntries?: number;
  };
  providers?: {
    mode: string;
    activeProvider: string;
  };
  engine?: {
    layers: number;
    systems: number;
    isa: string;
    telemetry: {
      totalStored: number;
      errorCount: number;
    };
  };
  endpoints: Array<{ method: string; path: string; purpose: string }>;
}

interface AutomatedCheckResult {
  id: string;
  name: string;
  status: 'pass' | 'fail' | 'idle';
  detail: string;
  durationMs?: number;
}

export const QualityCenterView: React.FC<QualityCenterViewProps> = ({ activeGame, dna }) => {
  const [suite, setSuite] = useState<DiagnosticsSuitePayload | null>(null);
  const [loadingSuite, setLoadingSuite] = useState(false);
  const [runningTests, setRunningTests] = useState(false);
  const [testResults, setTestResults] = useState<AutomatedCheckResult[]>([]);
  const [fpsEstimate, setFpsEstimate] = useState<number | null>(null);
  const [godotFileCount, setGodotFileCount] = useState<number | null>(null);
  const [monitorActive, setMonitorActive] = useState(false);

  const staticDiagnostics = useMemo(() => runStaticDiagnostics(activeGame), [activeGame]);
  const htmlKb = useMemo(
    () => (new TextEncoder().encode(activeGame.htmlGame || '').byteLength / 1024).toFixed(1),
    [activeGame.htmlGame]
  );

  const loadDiagnosticsSuite = async () => {
    setLoadingSuite(true);
    try {
      const res = await fetch('/api/diagnostics/suite');
      if (res.ok) {
        setSuite((await res.json()) as DiagnosticsSuitePayload);
      }
    } catch {
      // ignore background telemetry fetch failures
    } finally {
      setLoadingSuite(false);
    }
  };

  useEffect(() => {
    void loadDiagnosticsSuite();
  }, []);

  useEffect(() => {
    void fetch(`${import.meta.env.BASE_URL}data/godot-ecosystem.json`, { cache: 'force-cache' })
      .then((response) => response.ok ? response.json() as Promise<{ totalFiles?: number }> : null)
      .then((data) => { if (typeof data?.totalFiles === 'number') setGodotFileCount(data.totalFiles); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!monitorActive) return;
    let frames = 0;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      frames += 1;
      if (now - last >= 1000) {
        setFpsEstimate(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [monitorActive]);

  const runSelfTests = async () => {
    setRunningTests(true);
    const out: AutomatedCheckResult[] = [];

    // 1. Mungil MGB1 + WebAssembly MVP parity test
    const t0 = performance.now();
    try {
      const res = await compileAndRunMungilWasm(DEFAULT_MUNGIL_SOURCE);
      const parityOk =
        res.compiled.result === 135 &&
        res.vmResult === 135 &&
        (!res.wasmSupported || res.wasmResult === 135);
      out.push({
        id: 'mungil-wasm',
        name: `Kompilasi Mungil & Parity (${formatMungilVersionBanner()})`,
        status: parityOk ? 'pass' : 'fail',
        detail: `AST=${res.compiled.result}, VM=${res.vmResult}${res.wasmSupported ? `, WASM=${res.wasmResult}` : ''}`,
        durationMs: Math.round(performance.now() - t0),
      });
    } catch (err) {
      out.push({
        id: 'mungil-wasm',
        name: 'Kompilasi Mungil & WASM Parity',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Gagal',
        durationMs: Math.round(performance.now() - t0),
      });
    }

    // 2. Universal Game DNA v1 server validation
    const t1 = performance.now();
    try {
      const candidateDna = dna ?? buildUniversalGameDNAFromGame(activeGame);
      const res = await fetch('/api/dna/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dna: candidateDna }),
      });
      const data = (await res.json()) as { valid?: boolean; byteLength?: number; issues?: unknown[] };
      out.push({
        id: 'dna-validate',
        name: 'Validasi Kontrak Universal Game DNA v1',
        status: res.ok && data.valid ? 'pass' : 'fail',
        detail: data.valid
          ? `Skema valid (${data.byteLength} bytes canonical JSON)`
          : `Validasi gagal (${(data.issues || []).length} issue)`,
        durationMs: Math.round(performance.now() - t1),
      });
    } catch {
      out.push({
        id: 'dna-validate',
        name: 'Validasi Kontrak Universal Game DNA v1',
        status: 'fail',
        detail: 'Endpoint /api/dna/validate tidak terjangkau.',
        durationMs: Math.round(performance.now() - t1),
      });
    }

    // 3. Server Diagnostics & Godot Ecosystem
    const t2 = performance.now();
    try {
      const res = await fetch('/api/diagnostics/suite');
      const data = (await res.json()) as DiagnosticsSuitePayload;
      setSuite(data);
      out.push({
        id: 'server-godot',
        name: 'Ekosistem Server, Gemini Quota Cache & engine/godot/',
        status: res.ok && data.ok && data.godot.available ? 'pass' : 'fail',
        detail: `${data.godot.totalFiles} file Godot · Embedding ${data.gemini.embeddingCache.docVectorsCached}/${data.gemini.embeddingCache.queryVectorsCached} · Assist ${data.gemini.assistCacheEntries ?? 0} · TTS ${data.gemini.ttsCacheEntries}`,
        durationMs: Math.round(performance.now() - t2),
      });
    } catch {
      out.push({
        id: 'server-godot',
        name: 'Ekosistem Server & engine/godot/',
        status: 'fail',
        detail: 'Gagal memuat /api/diagnostics/suite.',
        durationMs: Math.round(performance.now() - t2),
      });
    }

    // 4. Firebase Connectivity Probe
    const t3 = performance.now();
    try {
      const fb = await import('../firebase');
      const health = await fb.getFirebaseHealth();
      out.push({
        id: 'firebase-probe',
        name: 'Konektivitas Firebase Auth & Cloud Firestore',
        status: health.reachable ? 'pass' : 'fail',
        detail: `Project ${health.projectId} · DB ${health.databaseId} (${health.reachable ? 'terhubung' : 'offline'})`,
        durationMs: Math.round(performance.now() - t3),
      });
    } catch (err) {
      out.push({
        id: 'firebase-probe',
        name: 'Konektivitas Firebase Auth & Cloud Firestore',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Firebase gagal diinisialisasi.',
        durationMs: Math.round(performance.now() - t3),
      });
    }

    // 5. QEngine 11-Layer Architecture & QASM1/QEBN/WASM Server Parity Test
    const t4 = performance.now();
    try {
      const res = await fetch('/api/engine/verify-binary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: 'low-entry-android',
          qasmPreset: 'origin_rebase_step',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        worldScaleOk?: boolean;
        qebn?: { checksumHex: string; vmResult: number; wasmResult: number | null; parityOk: boolean };
        benchmark?: { estimatedFps: number; totalDurationMs: number };
      };
      const ok = Boolean(res.ok && data.ok && data.worldScaleOk && data.qebn?.parityOk);
      out.push({
        id: 'qengine-binary-11layer',
        name: 'Arsitektur QEngine 11 Layer & QEBN/WASM Parity',
        status: ok ? 'pass' : 'fail',
        detail: data.qebn
          ? `CRC ${data.qebn.checksumHex} · VM=${data.qebn.vmResult} · Benchmark ${data.benchmark?.totalDurationMs ?? 0}ms (${data.benchmark?.estimatedFps ?? 60} FPS)`
          : 'Verifikasi /api/engine/verify-binary gagal.',
        durationMs: Math.round(performance.now() - t4),
      });
    } catch {
      out.push({
        id: 'qengine-binary-11layer',
        name: 'Arsitektur QEngine 11 Layer & QEBN/WASM Parity',
        status: 'fail',
        detail: 'Endpoint /api/engine/verify-binary tidak terjangkau.',
        durationMs: Math.round(performance.now() - t4),
      });
    }

    setTestResults(out);
    setRunningTests(false);
  };

  const dependencies = [
    { name: 'Preact Compat UI', role: 'Minimal initial entry bundle (< 250 KB) untuk Android entry-level' },
    { name: 'QEngine 11-Layer Core + QASM1/QEBN', role: '51 sistem (Layer 0-10), Origin Rebase 1km, Job Graph, Memory Evict & WASM MVP' },
    { name: 'Mungil Language + MGB1 + WASM', role: 'Deterministic numeric DSL compiler & VM (zero eval)' },
    { name: 'Universal Game DNA v1', role: 'Kontrak skema komposisional genre-independen' },
    { name: 'Google Gemini (@google/genai)', role: 'gemini-4-hydrogen, gemini-embedding-2, gemini-3.8-flash-lite-tts' },
    { name: 'Firebase Auth & Firestore', role: 'Google OAuth + Cloud Arcade / Leaderboard / UserEngineSettings sync' },
    { name: 'Godot 4 Ecosystem (engine/godot/)', role: 'Jumlah file dihitung dari indeks sumber saat build; GL Compatibility + ZIP Project Packager' },
  ];

  return (
    <div className="space-y-4 pb-8">
      {/* Header + Action */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Developer Quality Center</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pengujian otomatis, telemetri performa, analisis ketergantungan modul, dan dokumentasi kontrak API/SDK.
          </p>
        </div>

        <button
          type="button"
          disabled={runningTests}
          onClick={() => void runSelfTests()}
          className="min-h-[42px] px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
        >
          {runningTests ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          <span>{runningTests ? 'Menjalankan Suite...' : 'Jalankan Automated Self-Tests'}</span>
        </button>
      </div>

      {/* KPI Strip: Performance & Runtime Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5">
          <div className="text-[11px] text-slate-500 flex items-center justify-between">
            <span>FPS Browser (monitor)</span>
            <button
              type="button"
              onClick={() => setMonitorActive((m) => !m)}
              className="text-[10px] font-bold text-emerald-600 dark:text-[#a4f36c]"
            >
              {monitorActive ? 'Jeda' : 'Aktifkan'}
            </button>
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{fpsEstimate === null ? "Belum diukur" : `${fpsEstimate} FPS`}</div>
          <div className="mt-1 text-[10px] text-slate-500">Target preset Low-Entry: 30 FPS · bukan FPS game</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5">
          <div className="text-[11px] text-slate-500">Ukuran HTML5 Aktif</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">{htmlKb} KB</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5">
          <div className="text-[11px] text-slate-500">Godot Source Files</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">
            {suite?.godot.totalFiles ?? godotFileCount ?? (loadingSuite ? '...' : '—')}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5">
          <div className="text-[11px] text-slate-500">Gemini Cache (Emb/AI/TTS)</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums">
            {suite
              ? `${suite.gemini.embeddingCache.queryVectorsCached}/${suite.gemini.assistCacheEntries ?? 0}/${suite.gemini.ttsCacheEntries}`
              : 'Backend tidak tersedia'}
          </div>
        </div>
      </div>

      {/* Automated Test Results & Static Regression Checks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
          <div className="text-xs font-bold inline-flex items-center gap-1.5">
            <FlaskConical className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
            <span>Automated & Regression Self-Tests</span>
          </div>

          {testResults.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Klik &ldquo;Jalankan Automated Self-Tests&rdquo; untuk menguji Mungil WASM, Universal Game DNA v1, Gemini cache, Godot index, dan koneksi Firebase Firestore.
            </p>
          ) : (
            <div className="space-y-2">
              {testResults.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {item.status === 'pass' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold">{item.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 break-words">{item.detail}</div>
                    </div>
                  </div>
                  {item.durationMs !== undefined && (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{item.durationMs} ms</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="text-xs font-bold inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>Audit Proyek Aktif ({staticDiagnostics.length} cek)</span>
            </div>
            {staticDiagnostics.map((d) => (
              <div key={d.id} className="text-[11px] flex items-center justify-between gap-2">
                <span className="truncate">{d.title}</span>
                <span
                  className={
                    d.severity === 'ok'
                      ? 'text-emerald-500 font-bold'
                      : d.severity === 'warn'
                      ? 'text-amber-500 font-bold'
                      : 'text-rose-500 font-bold'
                  }
                >
                  {d.severity.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Dependency Analysis & API/SDK Documentation */}
        <section className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-2.5">
            <div className="text-xs font-bold inline-flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
              <span>Dependency & Core Architecture Analysis</span>
            </div>
            <div className="space-y-1.5">
              {dependencies.map((dep) => (
                <div key={dep.name} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                  <div className="font-semibold">{dep.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{dep.role}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-2.5">
            <div className="text-xs font-bold inline-flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-sky-400" />
              <span>API & SDK Documentation</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {(suite?.endpoints || []).map((ep) => (
                <div key={ep.path} className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-xs">
                  <div className="font-mono font-bold text-emerald-600 dark:text-[#a4f36c]">
                    {ep.method} {ep.path}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{ep.purpose}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-[#090d18] border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-1">
              <div className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" />
                <span>Iframe SDK Contracts</span>
              </div>
              <div>window.parent.postMessage(&#123; type: &apos;qengine-score&apos;, score &#125;, &apos;*&apos;)</div>
              <div>window.parent.postMessage(&#123; type: &apos;qengine-runtime-error&apos;, message &#125;, &apos;*&apos;)</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default QualityCenterView;
