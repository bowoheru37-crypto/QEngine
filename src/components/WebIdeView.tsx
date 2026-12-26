import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  FileCode2,
  FolderTree,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { preparePlayableHtml } from '../lib/playableHtml';
import {
  DEFAULT_MUNGIL_SOURCE,
  DEFAULT_QASM_SOURCE,
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  applyWorkspaceEditToGame,
  buildWorkspaceFiles,
  compileAndRunMungilWasm,
  disassembleMgbBytecode,
  emitMungilPortableC99,
  emitMungilWebAudiovisualBundle,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebWavBytes,
  formatMungilVersionBanner,
  minifyMungilSource,
  parseGodotSceneNodes,
  runStaticDiagnostics,
  updateGodotSceneNodeProperty,
  type ConsoleLogEntry,
  type MungilWebAudiovisualBundle,
  type UniversalGameDnaDocument,
} from '../lib/workspaceAdapter';
import { compileAndVerifyQasmWasm } from '../lib/qengineBinary';
import type { QEngineWorldDocumentV1 } from '../lib/worldDocuments';
import type { GeneratedGame } from '../types/game';

interface WebIdeViewProps {
  activeGame: GeneratedGame;
  customDna?: UniversalGameDnaDocument;
  worldDocuments?: QEngineWorldDocumentV1[];
  consoleLogs: ConsoleLogEntry[];
  onClearLogs: () => void;
  onAddLog: (entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => void;
  onUpdateGame: (updated: GeneratedGame) => void;
  onLoadStarter: () => Promise<void>;
  onAiDebugFix: (instruction: string) => Promise<void>;
  refining: boolean;
}

type IdePanel = 'editor' | 'hierarchy' | 'preview' | 'console';

export const WebIdeView: React.FC<WebIdeViewProps> = ({
  activeGame,
  customDna,
  worldDocuments,
  consoleLogs,
  onClearLogs,
  onAddLog,
  onUpdateGame,
  onLoadStarter,
  onAiDebugFix,
  refining,
}) => {
  const [mungilSource, setMungilSource] = useState(DEFAULT_MUNGIL_SOURCE);
  const [qasmSource, setQasmSource] = useState(DEFAULT_QASM_SOURCE);
  const [openTabs, setOpenTabs] = useState<string[]>(['index.html', 'scenes/main.tscn', 'scripts/main.gd', 'logic.mgl', 'logic.qasm']);
  const [activeFilePath, setActiveFilePath] = useState<string>('index.html');
  const [mobilePanel, setMobilePanel] = useState<IdePanel>('editor');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [newPropKey, setNewPropKey] = useState('');
  const [newPropVal, setNewPropVal] = useState('');
  const [previewKey, setPreviewKey] = useState(1);
  const [wasmOutput, setWasmOutput] = useState<{
    ok: boolean;
    message: string;
    hexPreview?: string;
    instructions?: number;
    vmResult?: number;
    wasmResult?: number | null;
    sizeSummary?: string;
    portabilityLine?: string;
    disassembly?: string[];
    compactBytes?: Uint8Array;
    wasmBytes?: Uint8Array;
    c99Text?: string;
    avBundle?: MungilWebAudiovisualBundle;
    wavBytes?: Uint8Array;
    surroundWavBytes?: Uint8Array;
    pngBytes?: Uint8Array;
  } | null>(null);
  const [mungilParams, setMungilParams] = useState<string>('1.0471975511965976, 0.25');
  const [debugPrompt, setDebugPrompt] = useState('');

  const hasProject = Boolean(activeGame.htmlGame?.trim());

  const files = useMemo(
    () => buildWorkspaceFiles(activeGame, mungilSource, customDna, qasmSource, worldDocuments),
    [activeGame, mungilSource, customDna, qasmSource, worldDocuments]
  );

  const currentFile = useMemo(
    () => files.find((f) => f.path === activeFilePath) || files[0],
    [files, activeFilePath]
  );

  const sceneNodes = useMemo(
    () => parseGodotSceneNodes(activeGame.godotMainScene),
    [activeGame.godotMainScene]
  );

  const activeNode = useMemo(
    () => sceneNodes.find((n) => n.id === selectedNodeId) || sceneNodes[0] || null,
    [sceneNodes, selectedNodeId]
  );

  const diagnostics = useMemo(() => runStaticDiagnostics(activeGame), [activeGame]);
  const safeHtml = useMemo(
    () =>
      preparePlayableHtml(activeGame.htmlGame, {
        projectId: activeGame.projectId,
        worldDocuments,
        dna: customDna,
      }),
    [activeGame.htmlGame, activeGame.projectId, worldDocuments, customDna]
  );

  const openFileTab = (path: string) => {
    setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path].slice(-6)));
    setActiveFilePath(path);
    setMobilePanel('editor');
  };

  const closeFileTab = (path: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    setOpenTabs((prev) => {
      const next = prev.filter((p) => p !== path);
      if (activeFilePath === path && next.length > 0) {
        setActiveFilePath(next[next.length - 1]);
      }
      return next.length ? next : ['index.html'];
    });
  };

  const handleFileChange = (value: string) => {
    if (!currentFile?.editable) return;
    if (currentFile.path === 'logic.mgl') {
      setMungilSource(value);
      return;
    }
    if (currentFile.path === 'logic.qasm') {
      setQasmSource(value);
      return;
    }
    onUpdateGame(applyWorkspaceEditToGame(activeGame, currentFile.path, value));
  };

  const parseParamsInput = (raw: string): number[] =>
    raw
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => Number(part))
      .filter((num) => Number.isFinite(num));

  const downloadBinaryBlob = (bytes: Uint8Array, fileName: string, mime: string) => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRunMungil = async () => {
    try {
      const params = parseParamsInput(mungilParams);
      const res = await compileAndRunMungilWasm(mungilSource, {
        compact: true,
        optimize: true,
        format: 'mgb2',
        params,
      });
      const hexPreview = Array.from(res.compiled.compactBytecode.slice(0, 18))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      const disasm = disassembleMgbBytecode(res.compiled.compactBytecode);
      const mgb2Bytes = res.compiled.compactBytecode.byteLength;
      const c99Text = emitMungilPortableC99(mungilSource, { includeFuelCheck: true });
      const c99Bytes = new TextEncoder().encode(c99Text).byteLength;
      const avBundle = emitMungilWebAudiovisualBundle(mungilSource, { params });
      const wavBytes = emitMungilWebWavBytes(mungilSource, { mod: params[1] ?? 0.75 });
      const surroundWavBytes = emitMungilWebSurroundWavBytes(mungilSource, { mod: params[1] ?? 0.75, durationSec: 3.0 });
      const pngBytes = emitMungilWebPngBytes(mungilSource, { mod: params[1] ?? 0.8 });
      const capText = res.compiled.capabilities.length
        ? `caps: ${res.compiled.capabilities.join(', ')}`
        : 'zero-cap pure math';
      const targets = res.compiled.targetMatrix
        .filter((t) => t.compatible)
        .map((t) => t.target)
        .join(' · ');
      const message = `${formatMungilVersionBanner()} · VM=${res.vmResult}${res.wasmSupported ? ` · WASM=${res.wasmResult}` : ''} (${res.compiled.compactInstructionCount} ops, fuel ${res.compiled.fuelUsed})`;
      const sizeSummary = `MGB2 ${mgb2Bytes} B vs MGB1 ~${res.compiled.mgb1EquivalentBytes} B (-${res.compiled.sizeSavingsPct}%) · Min ${res.compiled.minifiedSourceBytes} B · WASM32 ${res.compiled.wasmBytes} B · C99 ${c99Bytes} B · JS ${avBundle.meta.jsBytes} B · 3D Audio ${avBundle.meta.spatialAudio3dBytes} B · GLSL ${avBundle.meta.shader2dBytes + avBundle.meta.shader3dBytes} B · 3D WAV ${surroundWavBytes.byteLength} B · PNG ${pngBytes.byteLength} B`;
      const portabilityLine = `Portabilitas: ${targets} · c99-freestanding · webgl-2d/3d · web-audio-3d/hrtf/wav · web-image/svg/webp/png · web-video/webm/vtt · ${capText}`;
      setWasmOutput({
        ok: true,
        message,
        hexPreview,
        instructions: res.compiled.compactInstructionCount,
        vmResult: res.vmResult,
        wasmResult: res.wasmResult,
        sizeSummary,
        portabilityLine,
        disassembly: disasm.lines.slice(0, 32),
        compactBytes: res.compiled.compactBytecode,
        wasmBytes: res.compiled.wasm,
        c99Text,
        avBundle,
        wavBytes,
        surroundWavBytes,
        pngBytes,
      });
      onAddLog({ level: 'info', source: 'wasm', message: `${message} | ${sizeSummary}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kompilasi Mungil gagal.';
      setWasmOutput({ ok: false, message: msg });
      onAddLog({ level: 'error', source: 'wasm', message: msg });
    }
  };

  const handleImportMungilOrBinary = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.mgl')) {
        const text = await file.text();
        setMungilSource(text);
        openFileTab('logic.mgl');
        setWasmOutput(null);
        onAddLog({ level: 'info', source: 'wasm', message: `Sumber Mungil ${file.name} dimuat ke editor.` });
        return;
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      const disasm = disassembleMgbBytecode(buf);
      const { inspectMungilBytecode } = await import('../lib/mungilToolchain');
      const params = parseParamsInput(mungilParams);
      const inspected = inspectMungilBytecode(buf, { params });
      const hexPreview = Array.from(buf.slice(0, 18))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      setWasmOutput({
        ok: true,
        message: `Inspeksi Biner ${file.name} (${inspected.magic} v${inspected.version}) · VM=${inspected.result} · fuel ${inspected.fuelUsed}`,
        hexPreview,
        sizeSummary: `${inspected.byteLength} B · ${inspected.constPoolCount} consts · ${inspected.instructionCount}B code`,
        portabilityLine: inspected.capabilities.length ? `Capabilities: ${inspected.capabilities.join(', ')}` : 'Zero host capabilities',
        disassembly: disasm.lines.slice(0, 32),
        compactBytes: buf,
      });
      onAddLog({ level: 'info', source: 'wasm', message: `Biner ${file.name} (${inspected.magic}) diverifikasi: VM=${inspected.result}` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file Mungil/MGB.';
      setWasmOutput({ ok: false, message: msg });
      onAddLog({ level: 'error', source: 'wasm', message: msg });
    }
  };

  const handleRunQasm = async () => {
    try {
      const res = await compileAndVerifyQasmWasm(qasmSource, [452310.75]);
      const hexPreview = Array.from(res.bytecode.slice(0, 18))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
      const message = `QASM1 / QEBN v${res.binaryVersion} (CRC ${res.checksumHex}) · VM=${res.vmResult}${res.wasmSupported ? ` · WASM=${res.wasmResult}` : ''}`;
      setWasmOutput({
        ok: true,
        message,
        hexPreview,
        instructions: res.instructionCount,
        vmResult: res.vmResult,
        wasmResult: res.wasmResult,
      });
      onAddLog({ level: 'info', source: 'wasm', message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kompilasi QASM1 gagal.';
      setWasmOutput({ ok: false, message: msg });
      onAddLog({ level: 'error', source: 'wasm', message: msg });
    }
  };

  const handleUpdateNodeProp = (key: string, val: string) => {
    if (!activeNode) return;
    const nextScene = updateGodotSceneNodeProperty(activeGame.godotMainScene, activeNode.id, key, val);
    onUpdateGame({ ...activeGame, godotMainScene: nextScene });
  };

  const handleAddNodeProp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNode || !newPropKey.trim() || !newPropVal.trim()) return;
    handleUpdateNodeProp(newPropKey.trim(), newPropVal.trim());
    setNewPropKey('');
    setNewPropVal('');
  };

  const handleAiDiagnose = async () => {
    const errors = consoleLogs.filter((l) => l.level === 'error').map((l) => l.message);
    const warns = diagnostics.filter((d) => d.severity !== 'ok').map((d) => `${d.title}: ${d.detail}`);
    const composed =
      debugPrompt.trim() ||
      [
        'Perbaiki dan optimalkan game aktif agar bebas error di mobile & desktop.',
        errors.length ? `Error runtime: ${errors.slice(-3).join(' | ')}` : '',
        warns.length ? `Temuan diagnostik: ${warns.slice(0, 3).join(' | ')}` : '',
      ]
        .filter(Boolean)
        .join(' ');
    onAddLog({ level: 'info', source: 'ai', message: `AI Debug dikirim: ${composed.slice(0, 120)}` });
    await onAiDebugFix(composed);
    setPreviewKey((k) => k + 1);
  };

  if (!hasProject) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c] grid place-items-center">
          <Code2 className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold">QEngine Web IDE Siap Digunakan</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Belum ada proyek aktif di workspace. Buat game lewat tab Generator, buka dari Arcade, atau muat proyek starter 3D ke IDE sekarang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onLoadStarter()}
          className="min-h-[44px] px-5 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-2 hover:opacity-90"
        >
          <Play className="w-4 h-4" />
          <span>Muat Starter Game ke Workspace</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Workspace Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#a4f36c]/20 text-emerald-700 dark:text-[#a4f36c]">
              {activeGame.dimension || '2D'}
            </span>
            <h2 className="text-base font-bold truncate">{activeGame.title}</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {files.length} file proyek · {sceneNodes.length} node Godot · {formatMungilVersionBanner()}
          </p>
        </div>

        {/* Mobile panel switcher */}
        <div className="flex items-center gap-1 overflow-x-auto w-full lg:w-auto">
          {(
            [
              ['editor', 'Editor', Code2],
              ['hierarchy', 'Scene & Inspector', Layers],
              ['preview', 'Preview', Play],
              ['console', 'Console & Debug', Terminal],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMobilePanel(id)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                mobilePanel === id
                  ? 'bg-[#a4f36c] text-[#09121e]'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Responsive IDE Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* File Explorer */}
        <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3 space-y-2">
          <div className="flex items-center gap-2 px-1 pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
            <FolderTree className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
            <span>File Explorer</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1">
            {files.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => openFileTab(file.path)}
                className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                  activeFilePath === file.path
                    ? 'bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c] font-semibold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate font-mono">{file.path}</span>
                </span>
                <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                  {(file.bytes / 1024).toFixed(1)}K
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Multi-Tab Editor OR Scene/Inspector/Preview/Console depending on mobilePanel & desktop */}
        <section
          className={`lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] overflow-hidden ${
            mobilePanel === 'editor' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Open Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto px-2 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18]">
            {openTabs.map((tabPath) => (
              <div
                key={tabPath}
                className={`min-h-[36px] rounded-md text-xs font-mono inline-flex items-center shrink-0 ${
                  activeFilePath === tabPath
                    ? 'bg-white dark:bg-[#0e1625] border border-slate-200 dark:border-slate-700 font-semibold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFilePath(tabPath)}
                  className="px-2.5 py-1.5 truncate max-w-[140px] text-left"
                >
                  {tabPath}
                </button>
                {openTabs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Tutup tab ${tabPath}`}
                    onClick={(e) => closeFileTab(tabPath, e)}
                    className="mr-1 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                {currentFile?.label} {!currentFile?.editable ? '(Read-Only Adapter)' : ''}
              </span>
              {currentFile?.path === 'logic.mgl' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(DEFAULT_MUNGIL_SOURCE);
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Preset v0.1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V2_SHOWCASE);
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Preset v0.2 Compact
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V3_PHYSICS_PRESET);
                      setMungilParams('1.0471975511965976, 0.25');
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Preset v0.3 Trig &amp; Physics
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V4_UNIVERSAL_PRESET);
                      setMungilParams('1, 4');
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-emerald-500/40 text-[11px] font-semibold text-emerald-700 dark:text-[#a4f36c] hover:bg-emerald-500/10"
                  >
                    Preset v0.4 Universal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V4_AV_PRESET);
                      setMungilParams('0.75, 0.8');
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-sky-500/40 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 whitespace-nowrap"
                  >
                    Preset v0.4 AV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V4_WEBGL_3D_PRESET);
                      setMungilParams('0.75, 0.8');
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-violet-500/40 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/10 whitespace-nowrap"
                  >
                    Preset v0.4 GL3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMungilSource(MUNGIL_V4_SURROUND_3D_PRESET);
                      setMungilParams('0.75, 0.85');
                      setWasmOutput(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-cyan-500/40 text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10 whitespace-nowrap"
                  >
                    Preset v0.4 3D Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        setMungilSource(minifyMungilSource(mungilSource));
                        setWasmOutput(null);
                      } catch {
                        // Ignore minify syntax error until compile
                      }
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Minify .mgl
                  </button>
                  <label className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Impor .mgl/.mgb</span>
                    <input
                      type="file"
                      aria-label="Impor sumber Mungil atau biner MGB"
                      accept=".mgl,.mgb,.mgb1,.mgb2"
                      onChange={(e) => void handleImportMungilOrBinary(e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleRunMungil()}
                    className="min-h-[36px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] font-bold inline-flex items-center gap-1.5"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Compile MGB2 + WASM</span>
                  </button>
                </div>
              )}
              {currentFile?.path === 'logic.qasm' && (
                <button
                  type="button"
                  onClick={() => void handleRunQasm()}
                  className="min-h-[36px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] font-bold inline-flex items-center gap-1.5"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Compile QEBN + WASM</span>
                </button>
              )}
            </div>

            {currentFile?.path === 'logic.mgl' && (
              <label className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="shrink-0 font-semibold">Argumen main(...)</span>
                <input
                  type="text"
                  aria-label="Parameter input Mungil"
                  value={mungilParams}
                  onChange={(e) => setMungilParams(e.target.value)}
                  placeholder="mis. 1.047, 0.25"
                  className="flex-1 min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-2.5 font-mono text-xs"
                />
              </label>
            )}

            <textarea
              aria-label={`Editor kode ${currentFile?.path || 'file'}`}
              value={currentFile?.content || ''}
              readOnly={!currentFile?.editable}
              onChange={(e) => handleFileChange(e.target.value)}
              rows={15}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 font-mono text-xs leading-relaxed focus:outline-none focus:border-[#a4f36c]"
            />

            {(currentFile?.path === 'logic.mgl' || currentFile?.path === 'logic.qasm') && wasmOutput && (
              <div
                className={`rounded-xl border p-3 text-xs space-y-2 ${
                  wasmOutput.ok
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-[#a4f36c]'
                    : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div className="font-bold">{wasmOutput.message}</div>
                {wasmOutput.sizeSummary && (
                  <div className="font-mono text-[11px]">{wasmOutput.sizeSummary}</div>
                )}
                {wasmOutput.portabilityLine && (
                  <div className="text-[11px] opacity-90">{wasmOutput.portabilityLine}</div>
                )}
                {wasmOutput.hexPreview && (
                  <div className="font-mono text-[11px] opacity-80">Binary Hex: {wasmOutput.hexPreview}</div>
                )}
                {wasmOutput.ok && (wasmOutput.compactBytes || wasmOutput.wasmBytes) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {wasmOutput.compactBytes && (
                      <button
                        type="button"
                        onClick={() => downloadBinaryBlob(wasmOutput.compactBytes!, 'logic.mgb2', 'application/octet-stream')}
                        className="min-h-[32px] px-2.5 rounded-lg border border-emerald-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Unduh .mgb2</span>
                      </button>
                    )}
                    {wasmOutput.wasmBytes && (
                      <button
                        type="button"
                        onClick={() => downloadBinaryBlob(wasmOutput.wasmBytes!, 'logic.wasm', 'application/wasm')}
                        className="min-h-[32px] px-2.5 rounded-lg border border-emerald-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Unduh .wasm</span>
                      </button>
                    )}
                    {wasmOutput.c99Text && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadBinaryBlob(
                            new TextEncoder().encode(wasmOutput.c99Text),
                            'mungil_kernel.h',
                            'text/x-c-header;charset=utf-8'
                          )
                        }
                        className="min-h-[32px] px-2.5 rounded-lg border border-emerald-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Unduh .h (C99)</span>
                      </button>
                    )}
                    {wasmOutput.avBundle && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBinaryBlob(
                              new TextEncoder().encode(wasmOutput.avBundle!.files['logic.js']),
                              'logic.js',
                              'text/javascript;charset=utf-8'
                            )
                          }
                          className="min-h-[32px] px-2.5 rounded-lg border border-sky-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Unduh .js</span>
                        </button>
                        {wasmOutput.wavBytes && (
                          <button
                            type="button"
                            onClick={() => downloadBinaryBlob(wasmOutput.wavBytes!, 'sample.wav', 'audio/wav')}
                            className="min-h-[32px] px-2.5 rounded-lg border border-sky-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>Unduh .wav</span>
                          </button>
                        )}
                        {wasmOutput.surroundWavBytes && (
                          <button
                            type="button"
                            onClick={() => downloadBinaryBlob(wasmOutput.surroundWavBytes!, 'surround-3d.wav', 'audio/wav')}
                            className="min-h-[32px] px-2.5 rounded-lg border border-cyan-500/40 text-[11px] font-bold text-cyan-700 dark:text-cyan-300 inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>Unduh 3D .wav</span>
                          </button>
                        )}
                        {wasmOutput.pngBytes && (
                          <button
                            type="button"
                            onClick={() => downloadBinaryBlob(wasmOutput.pngBytes!, 'visual.png', 'image/png')}
                            className="min-h-[32px] px-2.5 rounded-lg border border-sky-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>Unduh .png</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const bundle = wasmOutput.avBundle!;
                            void import('../lib/exportTargets').then(({ downloadMungilWebAvZip }) =>
                              downloadMungilWebAvZip(bundle, {
                                wasm: wasmOutput.wasmBytes,
                                mgb2: wasmOutput.compactBytes,
                                c99Header: wasmOutput.c99Text,
                                wav: wasmOutput.wavBytes,
                                surroundWav: wasmOutput.surroundWavBytes,
                                png: wasmOutput.pngBytes,
                              })
                            );
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg border border-sky-500/40 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>Web AV .zip</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
                {wasmOutput.disassembly && wasmOutput.disassembly.length > 0 && (
                  <details className="pt-1">
                    <summary className="cursor-pointer text-[11px] font-semibold">
                      Disassembly Bytecode ({wasmOutput.disassembly.length} baris)
                    </summary>
                    <pre className="mt-1.5 max-h-36 overflow-auto rounded-lg bg-[#070b14] text-slate-200 p-2 text-[10px] font-mono leading-relaxed">
                      {wasmOutput.disassembly.join('\n')}
                    </pre>
                  </details>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Scene Hierarchy + Inspector + Live Preview */}
        <div
          className={`lg:col-span-4 space-y-4 ${
            mobilePanel === 'hierarchy' || mobilePanel === 'preview' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Scene Hierarchy & Inspector */}
          <div
            className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3 space-y-3 ${
              mobilePanel === 'hierarchy' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>Scene Hierarchy (.tscn)</span>
              </span>
              <span className="text-[11px] text-slate-400">{sceneNodes.length} nodes</span>
            </div>

            {sceneNodes.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Tidak ada node scene Godot pada mode browser-only.
              </p>
            ) : (
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {sceneNodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`w-full min-h-[36px] px-2.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 ${
                      activeNode?.id === node.id
                        ? 'bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c] font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate font-mono">
                      {node.parent === '(root)' ? '' : '↳ '}
                      {node.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {node.type}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Node Inspector */}
            {activeNode && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Sliders className="w-3.5 h-3.5 text-sky-400" />
                  <span>Inspector: {activeNode.name}</span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {Object.entries(activeNode.properties).map(([k, v]) => (
                    <div key={k} className="flex items-center gap-2 text-xs">
                      <span className="w-24 truncate font-mono text-slate-500">{k}</span>
                      <input
                        aria-label={`Properti ${k}`}
                        value={v}
                        onChange={(e) => handleUpdateNodeProp(k, e.target.value)}
                        className="flex-1 min-h-[34px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddNodeProp} className="flex flex-wrap items-center gap-1.5 pt-1">
                  <input
                    value={newPropKey}
                    onChange={(e) => setNewPropKey(e.target.value)}
                    placeholder="properti"
                    className="flex-1 min-w-[84px] min-h-[36px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs"
                  />
                  <input
                    value={newPropVal}
                    onChange={(e) => setNewPropVal(e.target.value)}
                    placeholder="nilai"
                    className="flex-1 min-w-[84px] min-h-[36px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-2.5 rounded-md bg-slate-200 dark:bg-slate-800 text-xs font-bold shrink-0"
                  >
                    + Set
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Embedded Preview */}
          <div
            className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3 space-y-2 ${
              mobilePanel === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Live HTML5 Preview</span>
              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload</span>
              </button>
            </div>
            <div className="h-64 rounded-xl overflow-hidden bg-[#070b14] border border-slate-800">
              <iframe
                key={previewKey}
                title={`IDE Preview ${activeGame.title}`}
                srcDoc={safeHtml}
                sandbox="allow-scripts"
                className="w-full h-full border-0 block"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Console, Diagnostics & AI-Assisted Debugging */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-4 ${
          mobilePanel === 'console' ? 'grid' : 'hidden lg:grid'
        }`}
      >
        {/* Runtime Console */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
              <span>Runtime Console ({consoleLogs.length})</span>
            </span>
            <button
              type="button"
              onClick={onClearLogs}
              className="min-h-[34px] px-2 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bersihkan</span>
            </button>
          </div>
          <div className="h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 space-y-1 font-mono text-[11px]">
            {consoleLogs.length === 0 ? (
              <div className="text-slate-400 py-4 text-center">Belum ada log runtime atau compile.</div>
            ) : (
              consoleLogs.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.level === 'error'
                      ? 'text-rose-500'
                      : entry.level === 'warn'
                      ? 'text-amber-500'
                      : 'text-slate-600 dark:text-slate-300'
                  }
                >
                  [{entry.timestamp}] [{entry.source}] {entry.message}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Diagnostics */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 space-y-2.5">
          <div className="text-xs font-bold inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
            <span>Diagnostics Proyek</span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {diagnostics.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-xs flex items-start gap-2"
              >
                {item.severity === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                ) : item.severity === 'error' ? (
                  <Bug className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold">{item.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Module C: AI-Assisted Debugging */}
        <div className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 space-y-2.5">
          <div className="text-xs font-bold inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
            <span>AI-Assisted Debugging</span>
          </div>
          <textarea
            rows={3}
            value={debugPrompt}
            onChange={(e) => setDebugPrompt(e.target.value)}
            placeholder="Jelaskan bug atau biarkan kosong untuk auto-diagnosa log & diagnostik..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-2.5 text-xs focus:outline-none focus:border-[#a4f36c]"
          />
          <button
            type="button"
            disabled={refining}
            onClick={() => void handleAiDiagnose()}
            className="w-full min-h-[44px] rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bug className="w-4 h-4" />}
            <span>{refining ? 'Memperbaiki...' : 'Diagnosa & Perbaiki AI'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default WebIdeView;
