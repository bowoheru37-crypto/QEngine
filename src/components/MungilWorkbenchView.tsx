import React, { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, CheckCircle2, Code2, FileUp, Play, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { compileMungil, inspectMungilBytecode, runMungilBytecode, type MungilCompileResult } from '../lib/mungilToolchain';

const STARTER = `// Mungil Language v0.1 — arithmetic VM / WASM starter
fn main() -> f64 {
  return (12 + 8) * 2 - 6 / 3;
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
  const [source, setSource] = useState(STARTER);
  const [compiled, setCompiled] = useState<MungilCompileResult | null>(null);
  const [result, setResult] = useState<number | null>(null);
  const [diagnostic, setDiagnostic] = useState('Siap. Tulis program Mungil lalu pilih Compile & Run.');
  const [busy, setBusy] = useState(false);
  const [importName, setImportName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const sourceBytes = useMemo(() => new TextEncoder().encode(source).byteLength, [source]);

  const compile = () => {
    setBusy(true);
    try {
      const output = compileMungil(source);
      setCompiled(output);
      setResult(runMungilBytecode(output.bytecode));
      setDiagnostic(`Compile berhasil · ${output.instructionCount} instruksi · bytecode MGB1 · WASM MVP validasi tersedia.`);
    } catch (error) {
      setCompiled(null);
      setResult(null);
      setDiagnostic(error instanceof Error ? error.message : 'Compile gagal.');
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) { setDiagnostic('File terlalu besar. Batas import adalah 64 KiB.'); return; }
    setBusy(true);
    setImportName(file.name);
    try {
      const ext = file.name.toLowerCase().split('.').pop();
      if (ext === 'mungil') {
        const text = await file.text();
        setSource(text);
        const output = compileMungil(text);
        setCompiled(output);
        setResult(runMungilBytecode(output.bytecode));
        setDiagnostic(`Import source berhasil: ${file.name}. Compile dan preview berhasil.`);
      } else if (ext === 'mbc') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspected = inspectMungilBytecode(bytes);
        setCompiled(null);
        setResult(inspected.result);
        setDiagnostic(`Import bytecode tervalidasi: ${inspected.instructionCount} instruksi. Source tidak tersedia dari bytecode.`);
      } else if (ext === 'wasm') {
        const bytes = await file.arrayBuffer();
        await WebAssembly.compile(bytes);
        setCompiled(null);
        setResult(null);
        setDiagnostic('Modul WASM berhasil divalidasi oleh WebAssembly.compile. Preview eksekusi file WASM impor dinonaktifkan demi keamanan.');
      } else {
        throw new Error('Format tidak didukung. Gunakan .mungil, .mbc, atau .wasm.');
      }
    } catch (error) {
      setCompiled(null);
      setResult(null);
      setDiagnostic(error instanceof Error ? error.message : 'Import gagal.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold"><Code2 className="h-5 w-5 text-emerald-500" /> Mungil Language Workbench</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Source → AST → Binary Bytecode (MGB1) → WebAssembly MVP</p>
        </div>
        <span className="rounded-full border border-emerald-500/30 px-3 py-1 text-[11px] font-semibold text-emerald-600">Language v0.1.0 · Experimental</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0e1625]">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
            <span className="text-xs font-semibold">main.mungil</span>
            <span className="text-[10px] tabular-nums text-slate-500">{sourceBytes.toLocaleString()} / 16,384 bytes</span>
          </div>
          <textarea
            aria-label="Mungil source editor"
            spellCheck={false}
            value={source}
            onChange={(event) => { setSource(event.target.value); setCompiled(null); setResult(null); }}
            className="min-h-[300px] w-full resize-y bg-slate-950 p-4 font-mono text-sm leading-6 text-emerald-100 outline-none"
          />
          <div className="flex flex-wrap gap-2 border-t border-slate-200 p-3 dark:border-slate-800">
            <button type="button" onClick={compile} disabled={busy || sourceBytes > 16384} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#a4f36c] px-4 text-xs font-bold text-[#09121e] disabled:opacity-40"><Play className="h-4 w-4" /> Compile & Run</button>
            <button type="button" onClick={() => { setSource(STARTER); setCompiled(null); setResult(null); setDiagnostic('Contoh program dipulihkan.'); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"><RefreshCw className="h-4 w-4" /> Reset</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"><Upload className="h-4 w-4" /> Import</button>
            <input ref={fileRef} type="file" accept=".mungil,.mbc,.wasm" className="hidden" onChange={(event) => void importFile(event.target.files?.[0])} />
          </div>
        </div>

        <aside className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="flex items-center gap-2 text-xs font-bold"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Runtime preview</div>
            <div className="mt-4 rounded-xl bg-slate-950 p-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Program result</div>
              <div className="mt-2 break-all font-mono text-3xl font-bold text-[#a4f36c]">{result === null ? '—' : String(result)}</div>
              <div className="mt-2 text-[10px] text-slate-500">Deterministic numeric VM · bounded stack</div>
            </div>
            <div role="status" aria-live="polite" className="mt-3 min-h-12 rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">{diagnostic}</div>
            {importName && <p className="mt-2 truncate text-[10px] text-slate-500">Last import: {importName}</p>}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1625]">
            <div className="text-xs font-bold">Export artifacts</div>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">Compile source terlebih dahulu untuk menghasilkan artefak.</p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              <button type="button" disabled={!compiled} onClick={() => downloadBytes('main.mungil', new TextEncoder().encode(source), 'text/plain;charset=utf-8')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Source · .mungil</span><ArrowDownToLine className="h-4 w-4" /></button>
              <button type="button" disabled={!compiled} onClick={() => compiled && downloadBytes('main.mbc', compiled.bytecode, 'application/octet-stream')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>Binary bytecode · .mbc</span><ArrowDownToLine className="h-4 w-4" /></button>
              <button type="button" disabled={!compiled} onClick={() => compiled && downloadBytes('main.wasm', compiled.wasm, 'application/wasm')} className="flex min-h-10 items-center justify-between rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"><span>WebAssembly · .wasm</span><ArrowDownToLine className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
            <strong>Scope v0.1:</strong> arithmetic expressions, f64 constants and operators only. No loops, memory access, filesystem, networking, imports or arbitrary host calls. Full game scripting, physics and asset APIs are later compiler/runtime phases.
          </div>
        </aside>
      </div>
      {compiled && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Bytecode', `${compiled.bytecode.byteLength} B`],
            ['WASM', `${compiled.wasm.byteLength} B`],
            ['Instructions', String(compiled.instructionCount)],
            ['Result', String(compiled.result)],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0e1625]"><div className="text-[10px] text-slate-500">{label}</div><div className="mt-1 font-mono text-sm font-bold">{value}</div></div>)}
        </div>
      )}
    </section>
  );
};
