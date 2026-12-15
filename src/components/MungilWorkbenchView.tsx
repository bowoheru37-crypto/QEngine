import React, { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, Code2, Play, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { compileMungil, inspectMungilBytecode, runMungilBytecode, type MungilCompileResult } from '../lib/mungilToolchain';
import { compileMungilTypedProgramSource, runMungilTypedProgramSource } from '../lib/mungilTypedCompiler';
import {
  deserializeTypedProgram,
  runTypedProgram,
  serializeTypedProgram,
  type TypedProgram,
} from '../lib/mungilTypedFunctions';

type WorkbenchMode = 'bytecode' | 'typed';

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

export const MungilWorkbenchView: React.FC = () => {
  const [mode, setMode] = useState<WorkbenchMode>('bytecode');
  const [source, setSource] = useState(STARTER);
  const [typedSource, setTypedSource] = useState(TYPED_STARTER);
  const [compiled, setCompiled] = useState<MungilCompileResult | null>(null);
  const [result, setResult] = useState<number | null>(null);
  const [typedProgram, setTypedProgram] = useState<TypedProgram | null>(null);
  const [typedResult, setTypedResult] = useState<{ value: number | boolean; type: string; steps: number; irJson: string } | null>(null);
  const [diagnostic, setDiagnostic] = useState('Siap. Tulis program Mungil lalu pilih Compile & Run.');
  const [busy, setBusy] = useState(false);
  const [importName, setImportName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const activeSource = mode === 'bytecode' ? source : typedSource;
  const sourceBytes = useMemo(() => new TextEncoder().encode(activeSource).byteLength, [activeSource]);

  const compile = () => {
    setBusy(true);
    try {
      if (mode === 'bytecode') {
        const output = compileMungil(source);
        setCompiled(output);
        setResult(runMungilBytecode(output.bytecode));
        setDiagnostic(`Compile berhasil · ${output.instructionCount} instruksi · bytecode MGB${output.bytecodeVersion} · WASM MVP tersedia.`);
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
        setTypedProgram(compiledProgram.optimizedProgram);
        setTypedResult({
          value: execResult.value,
          type: execResult.type,
          steps: execResult.steps,
          irJson,
        });
        setDiagnostic(
          `Compile Typed IR berhasil · ${compiledProgram.optimizedProgram.functions.length} fungsi · tipe ${execResult.type} · ${execResult.steps} langkah VM.`
        );
      }
    } catch (error) {
      if (mode === 'bytecode') {
        setCompiled(null);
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
      if (ext === 'mungil') {
        const text = await file.text();
        setMode('bytecode');
        setSource(text);
        const output = compileMungil(text);
        setCompiled(output);
        setResult(runMungilBytecode(output.bytecode));
        setDiagnostic(`Import source berhasil: ${file.name}. Compile dan preview berhasil.`);
      } else if (ext === 'mbc') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspected = inspectMungilBytecode(bytes);
        setMode('bytecode');
        setCompiled(null);
        setResult(inspected.result);
        setDiagnostic(`Import bytecode tervalidasi: ${inspected.instructionCount} instruksi. Source tidak tersedia dari bytecode.`);
      } else if (ext === 'wasm') {
        const bytes = await file.arrayBuffer();
        await WebAssembly.compile(bytes);
        setMode('bytecode');
        setCompiled(null);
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
        setMode('typed');
        setTypedProgram(parsed.program);
        setTypedResult({
          value: execResult.value,
          type: execResult.type,
          steps: execResult.steps,
          irJson: canonicalJson,
        });
        setDiagnostic(
          `Import Typed JSON IR berhasil: ${parsed.program.functions.length} fungsi · hasil ${String(execResult.value)} (${execResult.type}).`
        );
      } else {
        throw new Error('Format tidak didukung. Gunakan .mungil, .mbc, .wasm, atau .typed-ir.json.');
      }
    } catch (error) {
      if (mode === 'bytecode') {
        setCompiled(null);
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
        ? 'Mode Bytecode VM & WASM aktif. Klik Compile & Run untuk menghasilkan MGB1/MGB2 dan WASM MVP.'
        : 'Mode Typed Functions (f64/bool) & JSON IR aktif. Klik Compile & Run untuk memvalidasi tipe dan mengeksekusi IR.'
    );
  };

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold"><Code2 className="h-5 w-5 text-emerald-500" /> Mungil Language Workbench</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Source → AST → Binary Bytecode (MGB1/MGB2) &amp; Typed Functions IR → WebAssembly MVP</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Mode compiler Mungil" className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] p-1 gap-1">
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
          <span className="rounded-full border border-emerald-500/30 px-3 py-1 text-[11px] font-semibold text-emerald-600">Language v0.3.0 · Experimental</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0e1625]">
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
            <button type="button" onClick={compile} disabled={busy || sourceBytes > 16384} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#a4f36c] px-4 text-xs font-bold text-[#09121e] disabled:opacity-40"><Play className="h-4 w-4" /> Compile & Run</button>
            <button
              type="button"
              onClick={() => {
                if (mode === 'bytecode') {
                  setSource(STARTER);
                  setCompiled(null);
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
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"><Upload className="h-4 w-4" /> Import</button>
            <input ref={fileRef} type="file" accept=".mungil,.mbc,.wasm,.json,.typed-ir.json" className="hidden" onChange={(event) => void importFile(event.target.files?.[0])} />
          </div>
        </div>

        <aside className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="flex items-center gap-2 text-xs font-bold"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Runtime preview</div>
            <div className="mt-4 rounded-xl bg-slate-950 p-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Program result</div>
              <div className="mt-2 break-all font-mono text-3xl font-bold text-[#a4f36c]">
                {mode === 'bytecode'
                  ? (result === null ? '—' : String(result))
                  : (typedResult ? String(typedResult.value) : '—')}
              </div>
              <div className="mt-2 text-[10px] text-slate-500">
                {mode === 'bytecode'
                  ? 'Deterministic numeric VM · bounded stack'
                  : typedResult
                  ? `Typed IR (${typedResult.type}) · ${typedResult.steps} runtime steps`
                  : 'Bounded f64/bool typechecker · fuel-limited evaluator'}
              </div>
            </div>
            <div role="status" aria-live="polite" className="mt-3 min-h-12 rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">{diagnostic}</div>
            {importName && <p className="mt-2 truncate text-[10px] text-slate-500">Last import: {importName}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="text-xs font-bold">Export artifacts</div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Compile source terlebih dahulu untuk menghasilkan artefak.</p>
            {mode === 'bytecode' ? (
              <div className="mt-3 grid grid-cols-1 gap-2">
                <button type="button" disabled={!compiled} onClick={() => downloadBytes('main.mungil', new TextEncoder().encode(source), 'text/plain;charset=utf-8')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Source · .mungil</span><ArrowDownToLine className="h-4 w-4" /></button>
                <button type="button" disabled={!compiled} onClick={() => compiled && downloadBytes('main.mbc', compiled.bytecode, 'application/octet-stream')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Binary bytecode · .mbc</span><ArrowDownToLine className="h-4 w-4" /></button>
                <button type="button" disabled={!compiled} onClick={() => compiled && downloadBytes('main.wasm', compiled.wasm, 'application/wasm')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>WebAssembly · .wasm</span><ArrowDownToLine className="h-4 w-4" /></button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2">
                <button type="button" disabled={!typedProgram} onClick={() => downloadBytes('typed-functions.mungil', new TextEncoder().encode(typedSource), 'text/plain;charset=utf-8')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Typed Source · .mungil</span><ArrowDownToLine className="h-4 w-4" /></button>
                <button type="button" disabled={!typedResult} onClick={() => typedResult && downloadBytes('typed-program.typed-ir.json', new TextEncoder().encode(typedResult.irJson), 'application/json')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Canonical IR · .typed-ir.json</span><ArrowDownToLine className="h-4 w-4" /></button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
            <strong>Execution boundary:</strong> programs run through the bounded Mungil VM. Imported WASM is validation-only and is never instantiated by this workbench. Host capabilities remain explicit and constrained by the compiler/runtime contract.
          </div>
        </aside>
      </div>

      {mode === 'bytecode' && compiled && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Bytecode', `${compiled.bytecode.byteLength} B`],
            ['WASM', `${compiled.wasm.byteLength} B`],
            ['Instructions', String(compiled.instructionCount)],
            ['Result', String(compiled.result)],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0e1625]"><div className="text-[10px] text-slate-500">{label}</div><div className="mt-1 font-mono text-sm font-bold">{value}</div></div>)}
        </div>
      )}

      {mode === 'typed' && typedResult && typedProgram && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-[#0e1625]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span>Serialized Typed Program IR ({typedProgram.functions.length} fungsi · return {typedResult.type})</span>
            <span className="font-mono text-[11px] text-slate-500">{new TextEncoder().encode(typedResult.irJson).byteLength} B JSON</span>
          </div>
          <pre className="max-h-52 overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-200">{typedResult.irJson}</pre>
        </div>
      )}
    </section>
  );
};

