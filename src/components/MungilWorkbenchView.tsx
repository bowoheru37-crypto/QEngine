import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, Code2, Minimize2, Play, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import {
  MUNGIL_LANGUAGE_VERSION,
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  compileMungil,
  disassembleMgbBytecode,
  emitMungilPortableC99,
  emitMungilWebAudiovisualBundle,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebWavBytes,
  inspectMungilBytecode,
  minifyMungilSource,
  runMungilBytecode,
  type MungilCompileResult,
  type MungilWebAudiovisualBundle,
} from '../lib/mungilToolchain';
import {
  compileMungilTypedProgramSource,
  compileMungilTypedProgramToNative,
  runMungilTypedProgramSource,
  type MungilTypedNativeBridgeResult,
} from '../lib/mungilTypedCompiler';
import {
  deserializeTypedProgram,
  runTypedProgram,
  serializeTypedProgram,
  type TypedProgram,
} from '../lib/mungilTypedFunctions';

type WorkbenchMode = 'bytecode' | 'typed';
type InspectTab = 'disasm' | 'c99' | 'js' | 'worklet' | 'audio3d' | 'webpwebm' | 'glsl2d' | 'glsl3d' | 'svg' | 'media' | 'avpreview' | 'targets';

const STARTER = `// Mungil Language v0.1 — arithmetic VM / WASM starter
fn main() -> f64 {
  return (12 + 8) * 2 - 6 / 3;
}`;

const TYPED_STARTER = `{
  fn square(n: f64) -> f64 {
    n * n
  }
  fn dist_sq(dx: f64, dy: f64) -> f64 {
    square(dx) + square(dy)
  }
  {
    let threshold: f64 = 30;
    dist_sq(3, 4) < threshold && true
  }
}`;

const TYPED_FACTORIAL_PRESET = `{
  fn fact(n: f64) -> f64 {
    (n == 0) && true;
    1
  }
  fn weighted_sum(a: f64, b: f64) -> f64 {
    let base: f64 = a * 2 + b;
    base + fact(0)
  }
  weighted_sum(14, 7)
}`;

const MAX_IMPORT_BYTES = 64 * 1024;

function downloadBytes(name: string, bytes: Uint8Array, type: string) {
  const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function parseHostParams(raw: string): number[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  return trimmed.split(',').map((part) => {
    const val = Number(part.trim());
    if (!Number.isFinite(val)) throw new Error(`Parameter "${part.trim()}" harus angka finite.`);
    return val;
  });
}

export const MungilWorkbenchView: React.FC = () => {
  const [mode, setMode] = useState<WorkbenchMode>('bytecode');
  const [source, setSource] = useState(STARTER);
  const [hostParamsInput, setHostParamsInput] = useState('');
  const [typedSource, setTypedSource] = useState(TYPED_STARTER);
  const [compiled, setCompiled] = useState<MungilCompileResult | null>(null);
  const [c99Source, setC99Source] = useState<string | null>(null);
  const [avBundle, setAvBundle] = useState<MungilWebAudiovisualBundle | null>(null);
  const [wavBytes, setWavBytes] = useState<Uint8Array | null>(null);
  const [surroundWavBytes, setSurroundWavBytes] = useState<Uint8Array | null>(null);
  const [pngBytes, setPngBytes] = useState<Uint8Array | null>(null);
  const [wasmResult, setWasmResult] = useState<number | null>(null);
  const [result, setResult] = useState<number | null>(null);
  const [inspectTab, setInspectTab] = useState<InspectTab>('disasm');
  const [typedProgram, setTypedProgram] = useState<TypedProgram | null>(null);
  const [typedResult, setTypedResult] = useState<{
    value: number | boolean;
    type: string;
    steps: number;
    irJson: string;
    nativeBridge: MungilTypedNativeBridgeResult;
  } | null>(null);
  const [diagnostic, setDiagnostic] = useState('Siap. Tulis program Mungil lalu pilih Compile & Run.');
  const [busy, setBusy] = useState(false);
  const [importName, setImportName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const activeSource = mode === 'bytecode' ? source : typedSource;
  const sourceBytes = useMemo(() => new TextEncoder().encode(activeSource).byteLength, [activeSource]);

  const disassembly = useMemo(() => {
    if (!compiled) return null;
    return disassembleMgbBytecode(compiled.bytecode);
  }, [compiled]);

  const c99Bytes = useMemo(() => (c99Source ? new TextEncoder().encode(c99Source).byteLength : 0), [c99Source]);

  const wavUrl = useMemo(() => {
    if (!wavBytes) return null;
    return URL.createObjectURL(new Blob([wavBytes.slice().buffer as ArrayBuffer], { type: 'audio/wav' }));
  }, [wavBytes]);

  const surroundWavUrl = useMemo(() => {
    if (!surroundWavBytes) return null;
    return URL.createObjectURL(new Blob([surroundWavBytes.slice().buffer as ArrayBuffer], { type: 'audio/wav' }));
  }, [surroundWavBytes]);

  const pngUrl = useMemo(() => {
    if (!pngBytes) return null;
    return URL.createObjectURL(new Blob([pngBytes.slice().buffer as ArrayBuffer], { type: 'image/png' }));
  }, [pngBytes]);

  useEffect(() => {
    return () => {
      if (wavUrl) URL.revokeObjectURL(wavUrl);
    };
  }, [wavUrl]);

  useEffect(() => {
    return () => {
      if (surroundWavUrl) URL.revokeObjectURL(surroundWavUrl);
    };
  }, [surroundWavUrl]);

  useEffect(() => {
    return () => {
      if (pngUrl) URL.revokeObjectURL(pngUrl);
    };
  }, [pngUrl]);

  const verifyWasmParity = async (wasmBytes: Uint8Array, params: number[]) => {
    try {
      if (typeof WebAssembly === 'undefined' || typeof WebAssembly.instantiate !== 'function') {
        setWasmResult(null);
        return;
      }
      const copy = new Uint8Array(wasmBytes.length);
      copy.set(wasmBytes);
      const { instance } = await WebAssembly.instantiate(copy.buffer, {});
      const runFn = (instance.exports as { run?: (...args: number[]) => number }).run;
      if (typeof runFn === 'function') {
        setWasmResult(runFn(...params));
      } else {
        setWasmResult(null);
      }
    } catch {
      setWasmResult(null);
    }
  };

  const compile = () => {
    setBusy(true);
    try {
      if (mode === 'bytecode') {
        const params = parseHostParams(hostParamsInput);
        const output = compileMungil(source, { params });
        const emittedC99 = emitMungilPortableC99(source, { includeFuelCheck: true });
        const nextAvBundle = emitMungilWebAudiovisualBundle(source, { params });
        const nextWavBytes = emitMungilWebWavBytes(source, { mod: params[1] ?? 0.75 });
        const nextSurroundWavBytes = emitMungilWebSurroundWavBytes(source, { mod: params[1] ?? 0.75, durationSec: 3.0 });
        const nextPngBytes = emitMungilWebPngBytes(source, { mod: params[1] ?? 0.8 });
        setCompiled(output);
        setC99Source(emittedC99);
        setAvBundle(nextAvBundle);
        setWavBytes(nextWavBytes);
        setSurroundWavBytes(nextSurroundWavBytes);
        setPngBytes(nextPngBytes);
        setResult(runMungilBytecode(output.bytecode, { params }));
        setDiagnostic(`Compile berhasil · ${output.instructionCount} instruksi · bytecode MGB${output.bytecodeVersion} · WASM MVP + Audio 3D HRTF + WebGL 2D/3D + WebP/WebM siap.`);
        void verifyWasmParity(output.wasm, params);
      } else {
        const compiledProgram = compileMungilTypedProgramSource(typedSource);
        if (!compiledProgram.ok || !compiledProgram.optimizedProgram) {
          const msg = compiledProgram.diagnostics.map((d) => `${d.code}: ${d.message}`).join(' | ') || 'Compile typed gagal.';
          throw new Error(msg);
        }
        const execResult = runMungilTypedProgramSource(typedSource);
        if (!execResult.ok || execResult.value === undefined || !execResult.type || execResult.steps === undefined) {
          const msg = execResult.diagnostics.map((d) => `${d.code}: ${d.message}`).join(' | ') || 'Eksekusi typed gagal.';
          throw new Error(msg);
        }
        const irJson = serializeTypedProgram(compiledProgram.optimizedProgram);
        const nativeBridge = compileMungilTypedProgramToNative(typedSource);
        setTypedProgram(compiledProgram.optimizedProgram);
        setTypedResult({
          value: execResult.value,
          type: execResult.type,
          steps: execResult.steps,
          irJson,
          nativeBridge,
        });
        setDiagnostic(
          nativeBridge.ok && nativeBridge.nativeCompile
            ? `Compile Typed IR berhasil · ${compiledProgram.optimizedProgram.functions.length} fungsi · tipe ${execResult.type} · MGB2 ${nativeBridge.nativeCompile.compactBytecode.byteLength} B · WASM ${nativeBridge.nativeCompile.wasmBytes} B.`
            : `Compile Typed IR berhasil · ${compiledProgram.optimizedProgram.functions.length} fungsi · tipe ${execResult.type} · ${execResult.steps} langkah VM.`
        );
      }
    } catch (error) {
      if (mode === 'bytecode') {
        setCompiled(null);
        setC99Source(null);
        setAvBundle(null);
        setWavBytes(null);
        setSurroundWavBytes(null);
        setPngBytes(null);
        setWasmResult(null);
        setResult(null);
      } else {
        setTypedProgram(null);
        setTypedResult(null);
      }
      setDiagnostic(error instanceof Error ? error.message : 'Compile gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleMinifySource = () => {
    try {
      const minified = minifyMungilSource(source);
      const before = new TextEncoder().encode(source).byteLength;
      const after = new TextEncoder().encode(minified).byteLength;
      setSource(minified);
      setCompiled(null);
      setC99Source(null);
      setAvBundle(null);
      setWavBytes(null);
      setSurroundWavBytes(null);
      setPngBytes(null);
      setResult(null);
      setWasmResult(null);
      setDiagnostic(`Source diperkecil dari ${before} B menjadi ${after} B (${before > 0 ? Math.round(((before - after) / before) * 100) : 0}% lebih ringkas).`);
    } catch (error) {
      setDiagnostic(error instanceof Error ? error.message : 'Minify source gagal.');
    }
  };

  const applyBytecodePreset = (nextSource: string, nextParams: string, label: string) => {
    setMode('bytecode');
    setSource(nextSource);
    setHostParamsInput(nextParams);
    setCompiled(null);
    setC99Source(null);
    setAvBundle(null);
    setWavBytes(null);
    setSurroundWavBytes(null);
    setPngBytes(null);
    setResult(null);
    setWasmResult(null);
    setDiagnostic(`Preset ${label} dimuat. Klik Compile & Run untuk verifikasi MGB2, WASM32, C99, WebGL 2D/3D, WAV, PNG & WebVTT.`);
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setDiagnostic('File terlalu besar. Batas import adalah 64 KiB.');
      return;
    }
    setBusy(true);
    setImportName(file.name);
    try {
      const lower = file.name.toLowerCase();
      const ext = lower.split('.').pop();
      if (ext === 'mungil' || ext === 'mgl') {
        const text = await file.text();
        const params = parseHostParams(hostParamsInput);
        setMode('bytecode');
        setSource(text);
        const output = compileMungil(text, { params });
        setCompiled(output);
        setC99Source(emitMungilPortableC99(text, { includeFuelCheck: true }));
        setAvBundle(emitMungilWebAudiovisualBundle(text, { params }));
        setWavBytes(emitMungilWebWavBytes(text, { mod: params[1] ?? 0.75 }));
        setPngBytes(emitMungilWebPngBytes(text, { mod: params[1] ?? 0.8 }));
        setResult(runMungilBytecode(output.bytecode, { params }));
        setDiagnostic(`Import source berhasil: ${file.name}. Compile dan preview berhasil.`);
      } else if (ext === 'mbc' || ext === 'mgb2' || ext === 'mgb1') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const params = parseHostParams(hostParamsInput);
        const inspected = inspectMungilBytecode(bytes, { params });
        setMode('bytecode');
        setCompiled(null);
        setC99Source(null);
        setWasmResult(null);
        setResult(inspected.result);
        setDiagnostic(`Import bytecode tervalidasi: ${inspected.instructionCount} instruksi. Source tidak tersedia dari bytecode.`);
      } else if (ext === 'wasm') {
        const bytes = await file.arrayBuffer();
        await WebAssembly.compile(bytes);
        setMode('bytecode');
        setCompiled(null);
        setC99Source(null);
        setWasmResult(null);
        setResult(null);
        setDiagnostic('Modul WASM berhasil divalidasi oleh WebAssembly.compile. Preview eksekusi file WASM impor dinonaktifkan demi keamanan.');
      } else if (ext === 'json') {
        const text = await file.text();
        const parsed = deserializeTypedProgram(text);
        if (!parsed.ok) {
          throw new Error(`Validasi Typed IR gagal (${parsed.error}).`);
        }
        const execResult = runTypedProgram(parsed.program);
        const canonicalJson = serializeTypedProgram(parsed.program);
        const nativeBridge = compileMungilTypedProgramToNative(typedSource);
        setMode('typed');
        setTypedProgram(parsed.program);
        setTypedResult({
          value: execResult.value,
          type: execResult.type,
          steps: execResult.steps,
          irJson: canonicalJson,
          nativeBridge,
        });
        setDiagnostic(
          `Import Typed JSON IR berhasil: ${parsed.program.functions.length} fungsi · hasil ${String(execResult.value)} (${execResult.type}).`
        );
      } else {
        throw new Error('Format tidak didukung. Gunakan .mungil, .mgl, .mbc, .wasm, atau .typed-ir.json.');
      }
    } catch (error) {
      if (mode === 'bytecode') {
        setCompiled(null);
        setC99Source(null);
        setWasmResult(null);
        setResult(null);
      } else {
        setTypedProgram(null);
        setTypedResult(null);
      }
      setDiagnostic(error instanceof Error ? error.message : 'Import gagal.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleModeChange = (nextMode: WorkbenchMode) => {
    setMode(nextMode);
    setDiagnostic(
      nextMode === 'bytecode'
        ? 'Mode Bytecode VM & WASM aktif. Klik Compile & Run untuk menghasilkan MGB1/MGB2, WASM32, dan C99.'
        : 'Mode Typed Functions (f64/bool) & JSON IR aktif. Klik Compile & Run untuk memvalidasi tipe dan menurunkan ke MGB2/WASM32.'
    );
  };

  return (
    <section className="mx-auto max-w-6xl space-y-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Code2 className="h-5 w-5 shrink-0 text-emerald-500" />
            <span>Mungil Language Workbench</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Language v{MUNGIL_LANGUAGE_VERSION} · MGB1 / MGB2 Stack VM · Zero-Import WASM32 · Freestanding C99
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div
            role="group"
            aria-label="Mode compiler Mungil"
            className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] p-1 gap-1"
          >
            <button
              type="button"
              onClick={() => handleModeChange('bytecode')}
              aria-pressed={mode === 'bytecode'}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                mode === 'bytecode'
                  ? 'bg-[#a4f36c] text-[#09121e]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Bytecode VM + WASM
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('typed')}
              aria-pressed={mode === 'typed'}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                mode === 'typed'
                  ? 'bg-[#a4f36c] text-[#09121e]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Typed Functions (f64/bool · IR)
            </button>
          </div>
        </div>
      </div>

      {/* Preset & host argument toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-[#0e1625]">
        {mode === 'bytecode' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyBytecodePreset(STARTER, '', 'v0.1 Arithmetic')}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              v0.1 Arithmetic
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V2_SHOWCASE, '', 'v0.2 Physics')}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              v0.2 Physics
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V3_PHYSICS_PRESET, '1.0471975511965976, 0.25', 'v0.3 Trig & Orbit')}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              v0.3 Trig &amp; Orbit
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V4_UNIVERSAL_PRESET, '1, 4', 'v0.4 Universal')}
              className="min-h-[32px] rounded-lg border border-emerald-500/40 px-2.5 text-[11px] font-semibold text-emerald-700 dark:text-[#a4f36c] hover:bg-emerald-500/10"
            >
              v0.4 Universal
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V4_AV_PRESET, '0.75, 0.8', 'v0.4 AudioVisual')}
              className="min-h-[32px] rounded-lg border border-sky-500/40 px-2.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 whitespace-nowrap"
            >
              v0.4 AudioVisual
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V4_WEBGL_3D_PRESET, '0.75, 0.8', 'v0.4 WebGL 3D')}
              className="min-h-[32px] rounded-lg border border-violet-500/40 px-2.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/10 whitespace-nowrap"
            >
              v0.4 WebGL 3D
            </button>
            <button
              type="button"
              onClick={() => applyBytecodePreset(MUNGIL_V4_SURROUND_3D_PRESET, '0.75, 0.85', 'v0.4 Surround 3D')}
              className="min-h-[32px] rounded-lg border border-cyan-500/40 px-2.5 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10 whitespace-nowrap"
            >
              v0.4 Surround 3D
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTypedSource(TYPED_STARTER);
                setTypedProgram(null);
                setTypedResult(null);
              }}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Distance Squared (f64/bool)
            </button>
            <button
              type="button"
              onClick={() => {
                setTypedSource(TYPED_FACTORIAL_PRESET);
                setTypedProgram(null);
                setTypedResult(null);
              }}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Weighted Fn Graph
            </button>
          </div>
        )}

        {mode === 'bytecode' && (
          <label className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 min-w-0 flex-1 sm:flex-initial">
            <span className="shrink-0 font-semibold">Params:</span>
            <input
              type="text"
              aria-label="Host parameters untuk main"
              value={hostParamsInput}
              onChange={(event) => setHostParamsInput(event.target.value)}
              placeholder="opsional, mis. 1, 4"
              className="w-full sm:w-44 min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2.5 font-mono text-xs"
            />
          </label>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)]">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0e1625]">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold">{mode === 'bytecode' ? 'main.mungil' : 'typed-functions.mungil'}</span>
            <span className="text-[10px] tabular-nums text-slate-500">{sourceBytes.toLocaleString()} / 16,384 bytes</span>
          </div>
          <textarea
            aria-label="Mungil source editor"
            spellCheck={false}
            value={activeSource}
            onChange={(event) => {
              if (mode === 'bytecode') {
                setSource(event.target.value);
                setCompiled(null);
                setC99Source(null);
                setAvBundle(null);
                setWavBytes(null);
                setPngBytes(null);
                setWasmResult(null);
                setResult(null);
              } else {
                setTypedSource(event.target.value);
                setTypedProgram(null);
                setTypedResult(null);
              }
            }}
            className="min-h-[300px] w-full resize-y bg-slate-950 p-4 font-mono text-sm leading-6 text-emerald-100 outline-none"
          />
          <div className="flex flex-wrap gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
            <button
              type="button"
              onClick={compile}
              disabled={busy || sourceBytes > 16384}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#a4f36c] px-4 text-xs font-bold text-[#09121e] disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> Compile &amp; Run
            </button>
            {mode === 'bytecode' && (
              <button
                type="button"
                onClick={handleMinifySource}
                disabled={busy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
              >
                <Minimize2 className="h-3.5 w-3.5" /> Minify .mgl
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (mode === 'bytecode') {
                  setSource(STARTER);
                  setHostParamsInput('');
                  setCompiled(null);
                  setC99Source(null);
                  setAvBundle(null);
                  setWavBytes(null);
                  setPngBytes(null);
                  setWasmResult(null);
                  setResult(null);
                } else {
                  setTypedSource(TYPED_STARTER);
                  setTypedProgram(null);
                  setTypedResult(null);
                }
                setDiagnostic('Contoh program dipulihkan.');
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
            >
              <RefreshCw className="h-4 w-4" /> Reset
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
            >
              <Upload className="h-4 w-4" /> Import
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".mungil,.mgl,.mbc,.mgb1,.mgb2,.wasm,.json,.typed-ir.json"
              className="hidden"
              onChange={(event) => void importFile(event.target.files?.[0])}
            />
          </div>
        </div>

        <aside className="min-w-0 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="flex items-center gap-2 text-xs font-bold">
              <ShieldCheck className="h-4 w-4 text-emerald-500" /> Runtime preview
            </div>
            <div className="mt-4 rounded-xl bg-slate-950 p-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Program result</div>
              <div className="mt-2 break-all font-mono text-3xl font-bold tabular-nums text-[#a4f36c]">
                {mode === 'bytecode'
                  ? (result === null ? '—' : String(result))
                  : (typedResult ? String(typedResult.value) : '—')}
              </div>
              <div className="mt-2 text-[10px] text-slate-400">
                {mode === 'bytecode'
                  ? wasmResult !== null && result !== null
                    ? `VM=${result} · WASM32=${wasmResult} · ${Math.abs(wasmResult - result) < 1e-12 ? 'Parity 100%' : 'Delta detected'}`
                    : 'Deterministic numeric VM · bounded stack & fuel'
                  : typedResult
                  ? `Typed IR (${typedResult.type}) · ${typedResult.steps} steps${
                      typedResult.nativeBridge.parityVerified ? ' · MGB2/WASM32 parity OK' : ''
                    }`
                  : 'Bounded f64/bool typechecker · lowers to MGB2 + WASM32'}
              </div>
            </div>
            <div
              role="status"
              aria-live="polite"
              className="mt-3 min-h-12 rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300"
            >
              {diagnostic}
            </div>
            {importName && <p className="mt-2 truncate text-[10px] text-slate-500">Last import: {importName}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="text-xs font-bold">Export artifacts</div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              Compile source terlebih dahulu untuk menghasilkan artefak multi-target.
            </p>
            {mode === 'bytecode' ? (
              <div className="mt-3 grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={!compiled}
                  onClick={() => downloadBytes('main.mungil', new TextEncoder().encode(source), 'text/plain;charset=utf-8')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Source · .mungil</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!compiled}
                  onClick={() =>
                    downloadBytes('main.min.mgl', new TextEncoder().encode(minifyMungilSource(source)), 'text/plain;charset=utf-8')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Minified Source · .min.mgl</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!compiled}
                  onClick={() => compiled && downloadBytes('main.mbc', compiled.bytecode, 'application/octet-stream')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Binary bytecode · .mbc</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!compiled}
                  onClick={() => compiled && downloadBytes('main.wasm', compiled.wasm, 'application/wasm')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>WebAssembly · .wasm</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!c99Source}
                  onClick={() => c99Source && downloadBytes('mungil_kernel.h', new TextEncoder().encode(c99Source), 'text/x-c-header;charset=utf-8')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Freestanding C99 · .h</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle}
                  onClick={() =>
                    avBundle &&
                    downloadBytes('logic.js', new TextEncoder().encode(avBundle.files['logic.js']), 'text/javascript;charset=utf-8')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Web ES Module · .js</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle}
                  onClick={() =>
                    avBundle &&
                    downloadBytes(
                      'audio-worklet.js',
                      new TextEncoder().encode(avBundle.files['audio-worklet.js']),
                      'text/javascript;charset=utf-8'
                    )
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>AudioWorklet DSP · .js</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle}
                  onClick={() =>
                    avBundle &&
                    downloadBytes('visual.svg', new TextEncoder().encode(avBundle.files['visual.svg']), 'image/svg+xml;charset=utf-8')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Vector Wave · .svg</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle}
                  onClick={() =>
                    avBundle &&
                    downloadBytes('shader-2d.glsl', new TextEncoder().encode(avBundle.files['shader-2d.glsl']), 'text/plain;charset=utf-8')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>WebGL 2D · .glsl</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle}
                  onClick={() =>
                    avBundle &&
                    downloadBytes('shader-3d.glsl', new TextEncoder().encode(avBundle.files['shader-3d.glsl']), 'text/plain;charset=utf-8')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>WebGL 3D · .glsl</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!wavBytes}
                  onClick={() => wavBytes && downloadBytes('sample.wav', wavBytes, 'audio/wav')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Procedural Audio · .wav</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!surroundWavBytes}
                  onClick={() => surroundWavBytes && downloadBytes('surround-3d.wav', surroundWavBytes, 'audio/wav')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-cyan-500/40 px-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300 disabled:opacity-40"
                >
                  <span>3D Surround Stereo · .wav</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!pngBytes}
                  onClick={() => pngBytes && downloadBytes('visual.png', pngBytes, 'image/png')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Procedural Image · .png</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!avBundle || !compiled}
                  onClick={() => {
                    if (!avBundle || !compiled) return;
                    void import('../lib/exportTargets')
                      .then(({ downloadMungilWebAvZip }) =>
                        downloadMungilWebAvZip(avBundle, {
                          wasm: compiled.wasm,
                          mgb2: compiled.compactBytecode,
                          c99Header: c99Source ?? undefined,
                          wav: wavBytes ?? undefined,
                          surroundWav: surroundWavBytes ?? undefined,
                          png: pngBytes ?? undefined,
                        })
                      )
                      .then(() => setDiagnostic('Paket 15-file Audio 3D, WebP/WebM & WebGL (.zip) berhasil diunduh.'))
                      .catch((error: unknown) =>
                        setDiagnostic(error instanceof Error ? error.message : 'Gagal mengekspor paket Web AV.')
                      );
                  }}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 text-xs font-bold text-sky-700 dark:text-sky-300 disabled:opacity-40"
                >
                  <span>Web AV Bundle · .zip</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={!typedProgram}
                  onClick={() => downloadBytes('typed-functions.mungil', new TextEncoder().encode(typedSource), 'text/plain;charset=utf-8')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Typed Source · .mungil</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!typedResult}
                  onClick={() => typedResult && downloadBytes('typed-program.typed-ir.json', new TextEncoder().encode(typedResult.irJson), 'application/json')}
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Canonical IR · .typed-ir.json</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!typedResult?.nativeBridge.nativeCompile}
                  onClick={() =>
                    typedResult?.nativeBridge.nativeCompile &&
                    downloadBytes('typed-program.mbc', typedResult.nativeBridge.nativeCompile.compactBytecode, 'application/octet-stream')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Lowered MGB2 · .mbc</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!typedResult?.nativeBridge.nativeCompile}
                  onClick={() =>
                    typedResult?.nativeBridge.nativeCompile &&
                    downloadBytes('typed-program.wasm', typedResult.nativeBridge.nativeCompile.wasm, 'application/wasm')
                  }
                  className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
                >
                  <span>Lowered WASM32 · .wasm</span>
                  <ArrowDownToLine className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
            <strong>Execution boundary:</strong> zero ambient OS syscalls, explicit <code>cap</code> declarations, fuel-metered loops, dan arsitektur silang MGB2 / WASM32 / freestanding C99.
          </div>
        </aside>
      </div>

      {mode === 'bytecode' && compiled && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Minified .mgl', `${compiled.minifiedSourceBytes} B`],
              ['MGB2 Bytecode', `${compiled.compactBytecode.byteLength} B`],
              ['Hemat vs MGB1', `-${compiled.sizeSavingsPct}%`],
              ['WASM32 MVP', `${compiled.wasmBytes} B`],
              ['Freestanding C99', `${c99Bytes} B`],
              ['Fuel / Cap', `${compiled.fuelUsed} · ${compiled.capabilityProfile}`],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0e1625]"
              >
                <div className="text-[10px] text-slate-500">{label}</div>
                <div className="mt-1 truncate font-mono text-sm font-bold tabular-nums">{value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-700 p-1">
                {(
                  [
                    ['disasm', `Disassembly (${disassembly?.lines.length ?? 0})`],
                    ['c99', `C99 (${c99Bytes} B)`],
                    ['js', `JS Module (${avBundle?.meta.jsBytes ?? 0} B)`],
                    ['worklet', `AudioWorklet (${avBundle?.meta.workletBytes ?? 0} B)`],
                    ['audio3d', `Audio 3D (${avBundle?.meta.spatialAudio3dBytes ?? 0} B)`],
                    ['webpwebm', `WebP/WebM (${avBundle?.meta.mediaHelperBytes ?? 0} B)`],
                    ['glsl2d', `GLSL 2D (${avBundle?.meta.shader2dBytes ?? 0} B)`],
                    ['glsl3d', `GLSL 3D (${avBundle?.meta.shader3dBytes ?? 0} B)`],
                    ['svg', `SVG (${avBundle?.meta.svgBytes ?? 0} B)`],
                    ['media', 'Media (3D WAV/PNG/VTT)'],
                    ['avpreview', 'Web AV Preview'],
                    ['targets', `Targets (${compiled.universalTargets.length})`],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={inspectTab === tabId}
                    onClick={() => setInspectTab(tabId)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      inspectTab === tabId
                        ? 'bg-[#a4f36c] text-[#09121e]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Ops: {compiled.instructionCount} · Caps: {compiled.capabilities.length ? compiled.capabilities.join(', ') : 'none'}
              </span>
            </div>

            {inspectTab === 'disasm' && disassembly && (
              <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                {disassembly.lines.join('\n')}
              </pre>
            )}

            {inspectTab === 'c99' && c99Source && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-100">
                {c99Source}
              </pre>
            )}

            {inspectTab === 'js' && avBundle && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-100">
                {avBundle.files['logic.js']}
              </pre>
            )}

            {inspectTab === 'worklet' && avBundle && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-amber-100">
                {avBundle.files['audio-worklet.js']}
              </pre>
            )}

            {inspectTab === 'audio3d' && avBundle && (
              <div className="space-y-2">
                {surroundWavUrl && (
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-cyan-700 dark:text-cyan-300">
                      <span>Preview Stereo Binaural 3D Surround · surround-3d.wav</span>
                      <span className="font-mono text-[10px] tabular-nums">{surroundWavBytes?.byteLength ?? 0} B</span>
                    </div>
                    <audio controls src={surroundWavUrl} className="w-full" />
                  </div>
                )}
                <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-100">
                  {avBundle.files['audio-spatial-3d.js']}
                </pre>
              </div>
            )}

            {inspectTab === 'webpwebm' && avBundle && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-100">
                {avBundle.files['media-webp-webm.js']}
              </pre>
            )}

            {inspectTab === 'glsl2d' && avBundle && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-100">
                {avBundle.files['shader-2d.glsl']}
              </pre>
            )}

            {inspectTab === 'glsl3d' && avBundle && (
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-violet-100">
                {avBundle.files['shader-3d.glsl']}
              </pre>
            )}

            {inspectTab === 'svg' && avBundle && (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#070c16] p-2">
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(avBundle.files['visual.svg'])}`}
                    alt="Kurva gelombang prosedural Mungil"
                    className="block h-auto w-full rounded-lg"
                  />
                </div>
                <pre className="max-h-48 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-200">
                  {avBundle.files['visual.svg']}
                </pre>
              </div>
            )}

            {inspectTab === 'media' && avBundle && (
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Web Image · visual.png</span>
                    <span className="font-mono text-[10px] tabular-nums text-slate-500">
                      {pngBytes?.byteLength ?? 0} B
                    </span>
                  </div>
                  {pngUrl && (
                    <img
                      src={pngUrl}
                      alt="Tekstur prosedural PNG hasil Mungil"
                      className="block h-44 w-full rounded-lg border border-slate-800 bg-[#070b14] object-contain"
                    />
                  )}
                </div>
                <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Web Audio 3D Surround · surround-3d.wav</span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500">
                        {surroundWavBytes?.byteLength ?? 0} B
                      </span>
                    </div>
                    {surroundWavUrl && <audio controls src={surroundWavUrl} className="w-full" />}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Web Audio Mono · sample.wav</span>
                      <span className="font-mono text-[10px] tabular-nums text-slate-500">
                        {wavBytes?.byteLength ?? 0} B
                      </span>
                    </div>
                    {wavUrl && <audio controls src={wavUrl} className="w-full" />}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold">Web Video · video-timeline.vtt</div>
                    <pre className="max-h-28 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] leading-relaxed text-emerald-100">
                      {avBundle.files['video-timeline.vtt']}
                    </pre>
                  </div>
                </div>
                <div className="md:col-span-2 space-y-1">
                  <div className="text-xs font-bold">Media Manifest · media-manifest.json</div>
                  <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] leading-relaxed text-sky-100">
                    {avBundle.files['media-manifest.json']}
                  </pre>
                </div>
              </div>
            )}

            {inspectTab === 'avpreview' && avBundle && (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Studio interaktif Audio 3D HRTF (360° Orbit / Front Stage / Dome Ambient + Reverb) + WebGL 3D/2D + Canvas 2D + SVG + Snapshot WebP/PNG + Rekam WebM (Audio+Video mux) berjalan di dalam iframe sandboxed.
                </p>
                <div className="h-[460px] overflow-hidden rounded-xl border border-slate-800 bg-[#070b14]">
                  <iframe
                    title="Mungil Web AudioVisual Live Preview"
                    srcDoc={avBundle.previewHtml}
                    sandbox="allow-scripts"
                    className="block h-full w-full border-0"
                  />
                </div>
              </div>
            )}

            {inspectTab === 'targets' && (
              <div className="grid gap-2 md:grid-cols-2">
                {compiled.universalTargets.map((target) => (
                  <div
                    key={target.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="font-mono">{target.id}</span>
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-[#a4f36c]">
                        {target.artifactFormat}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {target.platforms}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">{target.architectures}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{target.notes}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {mode === 'typed' && typedResult && typedProgram && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span>Serialized Typed Program IR ({typedProgram.functions.length} fungsi · return {typedResult.type})</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {new TextEncoder().encode(typedResult.irJson).byteLength} B JSON
              </span>
            </div>
            <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
              {typedResult.irJson}
            </pre>
          </div>

          {typedResult.nativeBridge.ok && typedResult.nativeBridge.nativeCompile && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-[#0e1625]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                <span>Native MGB2 + WASM32 Lowering</span>
                <span className="font-mono text-[11px] tabular-nums text-emerald-600 dark:text-[#a4f36c]">
                  MGB2 {typedResult.nativeBridge.nativeCompile.compactBytecode.byteLength} B · WASM{' '}
                  {typedResult.nativeBridge.nativeCompile.wasmBytes} B ·{' '}
                  {typedResult.nativeBridge.parityVerified ? 'Parity OK' : 'Parity Mismatch'}
                </span>
              </div>
              <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-100">
                {typedResult.nativeBridge.loweredMungilSource}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
