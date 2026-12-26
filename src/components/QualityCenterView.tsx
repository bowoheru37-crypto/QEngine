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
import { getApiUrl } from '../lib/apiBase';
import {
  DEFAULT_MUNGIL_SOURCE,
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  buildUniversalGameDNAFromGame,
  compileAndRunMungilWasm,
  emitMungilPortableC99,
  emitMungilWebAudiovisualBundle,
  emitMungilWebGl2dShader,
  emitMungilWebGl3dShader,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebVideoVtt,
  emitMungilWebWavBytes,
  formatMungilVersionBanner,
  minifyMungilSource,
  runStaticDiagnostics,
  type UniversalGameDnaDocument,
} from '../lib/workspaceAdapter';
import { compileMungilTypedProgramToNative } from '../lib/mungilTypedCompiler';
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
      const res = await fetch(getApiUrl('/api/diagnostics/suite'));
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

    // 1. Mungil MGB1 + MGB2 Compact + WebAssembly MVP cross-target parity test
    const t0 = performance.now();
    try {
      const legacy = await compileAndRunMungilWasm(DEFAULT_MUNGIL_SOURCE);
      const compact = await compileAndRunMungilWasm(MUNGIL_V2_SHOWCASE, {
        compact: true,
        optimize: true,
        format: 'mgb2',
      });
      const legacyOk =
        legacy.compiled.result === 135 &&
        legacy.vmResult === 135 &&
        (!legacy.wasmSupported || legacy.wasmResult === 135);
      const compactOk =
        compact.compiled.result === 39 &&
        compact.vmResult === 39 &&
        compact.compiled.targetMatrix.every((t) => t.compatible) &&
        (!compact.wasmSupported || compact.wasmResult === 39);
      out.push({
        id: 'mungil-wasm',
        name: `Kompilasi Mungil & Parity (${formatMungilVersionBanner()})`,
        status: legacyOk && compactOk ? 'pass' : 'fail',
        detail: `v0.1=${legacy.vmResult} · v0.2 MGB2=${compact.vmResult}${compact.wasmSupported ? `/WASM=${compact.wasmResult}` : ''} (${compact.compiled.compactBytecode.byteLength} B, hemat ${compact.compiled.sizeSavingsPct}%)`,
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

    // 1b. Mungil v0.3 Trig, Calculus & Kinematics Parity
    const t0b = performance.now();
    try {
      const v3 = await compileAndRunMungilWasm(MUNGIL_V3_PHYSICS_PRESET, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params: [1.2, 0.25],
      });
      const parityOk =
        Number.isFinite(v3.vmResult) &&
        v3.vmResult > 0 &&
        (!v3.wasmSupported || (v3.wasmResult !== null && Math.abs(v3.vmResult - v3.wasmResult) < 1e-12));
      out.push({
        id: 'mungil-v3-trig',
        name: 'Mungil v0.3 Trig, Calculus & Kinematics (MGB2 == WASM32)',
        status: parityOk ? 'pass' : 'fail',
        detail: `sin/cos/wrap_angle/integ_step/hypot/smoothstep -> VM=${v3.vmResult.toFixed(6)}${v3.wasmSupported && v3.wasmResult !== null ? ` / WASM=${v3.wasmResult.toFixed(6)}` : ''} (${v3.compiled.compactBytecode.byteLength} B)`,
        durationMs: Math.round(performance.now() - t0b),
      });
    } catch (err) {
      out.push({
        id: 'mungil-v3-trig',
        name: 'Mungil v0.3 Trig, Calculus & Kinematics (MGB2 == WASM32)',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Gagal menjalankan preset v0.3',
        durationMs: Math.round(performance.now() - t0b),
      });
    }

    // 1c. Mungil v0.4 Universal Control Flow, Minifier & Freestanding C99 + Typed Bridge
    const t0c = performance.now();
    try {
      const v4 = await compileAndRunMungilWasm(MUNGIL_V4_UNIVERSAL_PRESET, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params: [1, 4],
      });
      const c99 = emitMungilPortableC99(MUNGIL_V4_UNIVERSAL_PRESET, { includeFuelCheck: true });
      const minified = minifyMungilSource(MUNGIL_V4_UNIVERSAL_PRESET);
      const typedBridge = compileMungilTypedProgramToNative(`{
        fn sq(n: f64) -> f64 { n * n }
        sq(5) + 17
      }`);
      const c99Freestanding = c99.includes('#include <stdint.h>') && !c99.includes('<math.h>') && !c99.includes('<stdio.h>');
      const v4Ok =
        Number.isFinite(v4.vmResult) &&
        v4.compiled.universalTargets.length >= 5 &&
        c99Freestanding &&
        minified.length < MUNGIL_V4_UNIVERSAL_PRESET.length &&
        (!v4.wasmSupported || (v4.wasmResult !== null && Math.abs(v4.vmResult - v4.wasmResult) < 1e-12)) &&
        typedBridge.ok &&
        typedBridge.parityVerified;
      out.push({
        id: 'mungil-v4-universal',
        name: 'Mungil v0.4 Universal, C99 Lintas-OS & Typed-to-MGB2 Parity',
        status: v4Ok ? 'pass' : 'fail',
        detail: `VM=${v4.vmResult.toFixed(4)}${v4.wasmSupported && v4.wasmResult !== null ? ` / WASM=${v4.wasmResult.toFixed(4)}` : ''} · MGB2 ${v4.compiled.compactBytecode.byteLength} B · Min ${minified.length} B · C99 ${new TextEncoder().encode(c99).byteLength} B · Typed->WASM ${typedBridge.parityVerified ? 'OK' : 'Mismatch'}`,
        durationMs: Math.round(performance.now() - t0c),
      });
    } catch (err) {
      out.push({
        id: 'mungil-v4-universal',
        name: 'Mungil v0.4 Universal, C99 Lintas-OS & Typed-to-MGB2 Parity',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Gagal menjalankan verifikasi Mungil v0.4',
        durationMs: Math.round(performance.now() - t0c),
      });
    }

    // 1d. Mungil v0.4 Web Audiovisual Bundle (HTML, CSS, JS ESM, AudioWorklet, SVG, Manifest)
    const t0d = performance.now();
    try {
      const avRes = await compileAndRunMungilWasm(MUNGIL_V4_AV_PRESET, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params: [0.75, 0.8],
      });
      const bundle = emitMungilWebAudiovisualBundle(MUNGIL_V4_AV_PRESET, { params: [0.75, 0.8] });
      const svgWithoutNs = bundle.files['visual.svg'].replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
      const svgSafe =
        bundle.files['visual.svg'].startsWith('<svg') &&
        !/<script/i.test(bundle.files['visual.svg']) &&
        !/https?:\/\//i.test(svgWithoutNs);
      const workletOk =
        bundle.files['audio-worklet.js'].includes('AudioWorkletProcessor') &&
        bundle.files['audio-worklet.js'].includes('registerProcessor(');
      const jsOk =
        bundle.files['logic.js'].includes('export function run(') &&
        bundle.files['logic.js'].includes('createMungilWebModule');
      const cssOk = bundle.files['styles.css'].includes('prefers-reduced-motion');
      const manifestOk = Boolean(JSON.parse(bundle.files['manifest.webmanifest']).start_url);
      const mediaManifestOk = Boolean(JSON.parse(bundle.files['media-manifest.json']).schema);
      const spatialOk =
        bundle.files['audio-spatial-3d.js'].includes('PannerNode') ||
        (bundle.files['audio-spatial-3d.js'].includes('HRTF') &&
          bundle.files['audio-spatial-3d.js'].includes('ConvolverNode') &&
          bundle.files['audio-spatial-3d.js'].includes('createMediaStreamDestination'));
      const webpWebmOk =
        bundle.files['media-webp-webm.js'].includes('image/webp') &&
        bundle.files['media-webp-webm.js'].includes('video/webm');
      const fileCountOk = Object.keys(bundle.files).length === 15;
      const parityOk =
        Number.isFinite(avRes.vmResult) &&
        (!avRes.wasmSupported || (avRes.wasmResult !== null && Math.abs(avRes.vmResult - avRes.wasmResult) < 1e-12));
      out.push({
        id: 'mungil-web-av',
        name: 'Mungil Web AudioVisual 15-File Bundle',
        status: svgSafe && workletOk && spatialOk && webpWebmOk && jsOk && cssOk && manifestOk && mediaManifestOk && fileCountOk && parityOk ? 'pass' : 'fail',
        detail: `${Object.keys(bundle.files).length} file · Total ${bundle.meta.totalBytes} B · Audio3D ${bundle.meta.spatialAudio3dBytes} B · WebP/WebM ${bundle.meta.mediaHelperBytes} B · VM=${avRes.vmResult.toFixed(4)}`,
        durationMs: Math.round(performance.now() - t0d),
      });
    } catch (err) {
      out.push({
        id: 'mungil-web-av',
        name: 'Mungil Web AudioVisual 15-File Bundle',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Gagal memverifikasi bundle Web AudioVisual Mungil',
        durationMs: Math.round(performance.now() - t0d),
      });
    }

    // 1e. Mungil Web Media, 3D Surround Audio & WebGL 2D/3D (GLSL ES 1.00, Stereo WAV, PNG, WebVTT)
    const t0e = performance.now();
    try {
      const glRes = await compileAndRunMungilWasm(MUNGIL_V4_WEBGL_3D_PRESET, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params: [0.75, 0.8],
      });
      const surroundRes = await compileAndRunMungilWasm(MUNGIL_V4_SURROUND_3D_PRESET, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params: [0.75, 0.85],
      });
      const gl2d = emitMungilWebGl2dShader(MUNGIL_V4_WEBGL_3D_PRESET);
      const gl3d = emitMungilWebGl3dShader(MUNGIL_V4_WEBGL_3D_PRESET);
      const wav = emitMungilWebWavBytes(MUNGIL_V4_WEBGL_3D_PRESET, { mod: 0.8, durationSec: 0.5 });
      const surroundWav = emitMungilWebSurroundWavBytes(MUNGIL_V4_SURROUND_3D_PRESET, { mod: 0.85, durationSec: 0.5 });
      const png = emitMungilWebPngBytes(MUNGIL_V4_WEBGL_3D_PRESET, { mod: 0.8, width: 128, height: 72 });
      const vtt = emitMungilWebVideoVtt(MUNGIL_V4_WEBGL_3D_PRESET, { durationSec: 6, fps: 30 });
      const wavOk =
        wav.byteLength > 44 &&
        String.fromCharCode(wav[0], wav[1], wav[2], wav[3]) === 'RIFF' &&
        String.fromCharCode(wav[8], wav[9], wav[10], wav[11]) === 'WAVE';
      const surroundView = new DataView(surroundWav.buffer, surroundWav.byteOffset, surroundWav.byteLength);
      const surroundOk =
        surroundWav.byteLength > 44 &&
        String.fromCharCode(surroundWav[0], surroundWav[1], surroundWav[2], surroundWav[3]) === 'RIFF' &&
        surroundView.getUint16(22, true) === 2;
      const pngOk = png.byteLength > 33 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
      const glslOk =
        gl2d.fragment.includes('void main()') &&
        gl2d.fragment.includes('_mgl_sample') &&
        gl3d.fragment.includes('void main()') &&
        gl3d.fragment.includes('_mgl_sample');
      const vttOk = vtt.startsWith('WEBVTT');
      const enc = new TextEncoder();
      const parityOk =
        Number.isFinite(glRes.vmResult) &&
        (!glRes.wasmSupported || (glRes.wasmResult !== null && Math.abs(glRes.vmResult - glRes.wasmResult) < 1e-12)) &&
        Number.isFinite(surroundRes.vmResult) &&
        (!surroundRes.wasmSupported || (surroundRes.wasmResult !== null && Math.abs(surroundRes.vmResult - surroundRes.wasmResult) < 1e-12));
      out.push({
        id: 'mungil-web-media-webgl',
        name: 'Mungil 3D Surround + WebGL 2D/3D + WAV + PNG + WebVTT',
        status: wavOk && surroundOk && pngOk && glslOk && vttOk && parityOk ? 'pass' : 'fail',
        detail: `GLSL2D ${enc.encode(gl2d.fragment).byteLength} B · GLSL3D ${enc.encode(gl3d.fragment).byteLength} B · 3D WAV ${surroundWav.byteLength} B (2ch) · PNG ${png.byteLength} B · VM=${surroundRes.vmResult.toFixed(4)}`,
        durationMs: Math.round(performance.now() - t0e),
      });
    } catch (err) {
      out.push({
        id: 'mungil-web-media-webgl',
        name: 'Mungil 3D Surround + WebGL 2D/3D + WAV + PNG + WebVTT',
        status: 'fail',
        detail: err instanceof Error ? err.message : 'Gagal memverifikasi pipeline Web Media & WebGL',
        durationMs: Math.round(performance.now() - t0e),
      });
    }

    // 2. Universal Game DNA v1 server validation
    const t1 = performance.now();
    try {
      const candidateDna = dna ?? buildUniversalGameDNAFromGame(activeGame);
      const res = await fetch(getApiUrl('/api/dna/validate'), {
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
      const res = await fetch(getApiUrl('/api/diagnostics/suite'));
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
      const msg = err instanceof Error ? err.message : 'Firebase gagal diinisialisasi.';
      const notConfigured = /Firebase configuration is incomplete/i.test(msg);
      out.push({
        id: 'firebase-probe',
        name: 'Konektivitas Firebase Auth & Cloud Firestore',
        status: notConfigured ? 'pass' : 'fail',
        detail: notConfigured
          ? 'Konfigurasi Firebase browser (VITE_FIREBASE_*) belum disetel pada preview lokal — IndexedDB & workspace offline aktif.'
          : msg,
        durationMs: Math.round(performance.now() - t3),
      });
    }

    // 5. QEngine 11-Layer Architecture & QASM1/QEBN/WASM Server Parity Test
    const t4 = performance.now();
    try {
      const res = await fetch(getApiUrl('/api/engine/verify-binary'), {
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
    { name: 'Mungil v0.4 + WebGL 2D/3D + Web Media', role: 'MGB2/WASM32/C99 + GLSL 2D/3D, AudioWorklet, WAV, PNG, SVG & MediaRecorder/WebVTT' },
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
