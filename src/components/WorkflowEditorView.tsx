import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitBranch,
  Link2,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  StepForward,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  MUNGIL_V3_PHYSICS_PRESET,
  buildUniversalGameDNAFromGame,
  prepareMungilWasmRunner,
  type PreparedMungilWasmRunner,
  slugifyId,
  type UniversalDnaCrossModalEventLike,
  type UniversalDnaNodeLike,
  type UniversalGameDnaDocument,
} from '../lib/workspaceAdapter';
import type { GeneratedGame } from '../types/game';

interface WorkflowEditorViewProps {
  activeGame: GeneratedGame;
  dna: UniversalGameDnaDocument | undefined;
  onChangeDna: (next: UniversalGameDnaDocument) => void;
  onNotify: (type: 'ok' | 'err', text: string) => void;
  onSendPrototypePrompt?: (promptText: string) => void;
}

export const WorkflowEditorView: React.FC<WorkflowEditorViewProps> = ({
  activeGame,
  dna,
  onChangeDna,
  onNotify,
  onSendPrototypePrompt,
}) => {
  const effectiveDna = useMemo(
    () => dna ?? buildUniversalGameDNAFromGame(activeGame),
    [dna, activeGame]
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    effectiveDna.gameplay.mechanics[0]?.id || ''
  );
  const [newNodeId, setNewNodeId] = useState('');
  const [newNodeType, setNewNodeType] = useState('reward-trigger');
  const [edgeFrom, setEdgeFrom] = useState(effectiveDna.gameplay.mechanics[0]?.id || '');
  const [edgeTo, setEdgeTo] = useState(effectiveDna.gameplay.mechanics[1]?.id || '');
  const [edgeEvent, setEdgeEvent] = useState('on_trigger');

  const [newTrigger, setNewTrigger] = useState('player.combo_milestone');
  const [newCueAction, setNewCueAction] = useState('flash-rim-light');
  const [newCueChannel, setNewCueChannel] = useState<'vfx' | 'sound-effect' | 'camera' | 'lighting'>('vfx');

  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    issues: Array<{ path: string; code: string; message: string }>;
    byteLength?: number;
    canonicalJson?: string;
  } | null>(null);

  const mechanics = effectiveDna.gameplay.mechanics;
  const edges = effectiveDna.gameplay.mechanicEdges || [];
  const crossModalEvents = effectiveDna.audioVisual.events || [];

  const [simTick, setSimTick] = useState(0);
  const simTickRef = useRef(0);
  const [runtimeRunner, setRuntimeRunner] = useState<PreparedMungilWasmRunner | null>(null);
  const [simAutoPlay, setSimAutoPlay] = useState(false);
  const [simTickRateHz, setSimTickRateHz] = useState<number>(
    effectiveDna.world.simulation?.tickRateHz || 60
  );
  const [simState, setSimState] = useState<{
    tick: number;
    vmResult: number;
    wasmResult: number | null;
    fuelUsed: number;
    activeNodeId: string;
    activeEdgeLabel: string;
    firedCueId: string;
    firedCueText: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void prepareMungilWasmRunner(MUNGIL_V3_PHYSICS_PRESET, {
      compact: true,
      optimize: true,
      format: 'mgb2',
      params: [0, 1 / 60],
    })
      .then((runner) => {
        if (!cancelled) setRuntimeRunner(runner);
      })
      .catch((err) => {
        if (!cancelled) {
          setSimAutoPlay(false);
          onNotify('err', err instanceof Error ? err.message : 'Persiapan runtime Mungil gagal.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [onNotify]);

  const stepSimulation = useCallback(
    (targetTick: number, runner: PreparedMungilWasmRunner) => {
      try {
        const dt = Number((1 / Math.max(15, Math.min(120, simTickRateHz))).toFixed(4));
        const angle = Number((targetTick * 0.35).toFixed(3));
        const res = runner.run([angle, dt]);
        const nodeIdx = mechanics.length > 0 ? targetTick % mechanics.length : 0;
        const activeNode = mechanics[nodeIdx];
        const edge = activeNode
          ? edges.find((e) => e.from === activeNode.id) || edges[targetTick % Math.max(1, edges.length)]
          : undefined;
        const cueEv =
          crossModalEvents.length > 0 ? crossModalEvents[targetTick % crossModalEvents.length] : undefined;

        if (activeNode) setSelectedNodeId(activeNode.id);
        setSimState({
          tick: targetTick,
          vmResult: res.vmResult,
          wasmResult: res.wasmResult,
          fuelUsed: res.inspection.fuelUsed,
          activeNodeId: activeNode?.id || 'main',
          activeEdgeLabel: edge ? `${edge.from} -[${edge.event || 'flow'}]-> ${edge.to}` : 'single-node-loop',
          firedCueId: cueEv?.id || '',
          firedCueText: cueEv
            ? `${cueEv.trigger} -> ${cueEv.cues.map((c) => `${c.channel}:${c.action}`).join(' + ')}`
            : 'Standby (belum ada cross-modal cue)',
        });
      } catch (err) {
        setSimAutoPlay(false);
        onNotify('err', err instanceof Error ? err.message : 'Simulasi Mungil workflow gagal.');
      }
    },
    [crossModalEvents, edges, mechanics, onNotify, simTickRateHz]
  );

  useEffect(() => {
    if (!simAutoPlay || !runtimeRunner) return;
    const id = window.setInterval(() => {
      const next = simTickRef.current + 1;
      simTickRef.current = next;
      setSimTick(next);
      stepSimulation(next, runtimeRunner);
    }, 650);
    return () => window.clearInterval(id);
  }, [runtimeRunner, simAutoPlay, stepSimulation]);

  const handleSaveRuntimeBinding = () => {
    updateDna((cur) => ({
      ...cur,
      world: {
        ...cur.world,
        simulation: {
          mode: 'event-driven',
          timeModel: 'tick-based',
          tickRateHz: simTickRateHz,
          determinism: 'strict',
          ...(cur.world.simulation?.systems ? { systems: cur.world.simulation.systems } : {}),
        },
      },
    }));
    onNotify('ok', `Binding runtime (${simTickRateHz} Hz deterministic + ${mechanics.length} node) disimpan ke Game DNA.`);
  };

  const updateDna = (updater: (cur: UniversalGameDnaDocument) => UniversalGameDnaDocument) => {
    const next = updater(effectiveDna);
    onChangeDna(next);
    setValidationResult(null);
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = slugifyId(newNodeId || `${newNodeType}-${mechanics.length + 1}`, `node-${mechanics.length + 1}`);
    if (mechanics.some((m) => m.id === cleanedId)) {
      onNotify('err', `Node "${cleanedId}" sudah ada.`);
      return;
    }
    const nextNode: UniversalDnaNodeLike = {
      id: cleanedId,
      type: newNodeType,
      inputs: ['trigger_in'],
      outputs: ['signal_out'],
    };
    updateDna((cur) => ({
      ...cur,
      gameplay: {
        ...cur.gameplay,
        mechanics: [...cur.gameplay.mechanics, nextNode],
      },
    }));
    setSelectedNodeId(cleanedId);
    setNewNodeId('');
  };

  const handleRemoveNode = (id: string) => {
    updateDna((cur) => ({
      ...cur,
      gameplay: {
        ...cur.gameplay,
        mechanics: cur.gameplay.mechanics.filter((m) => m.id !== id),
        mechanicEdges: (cur.gameplay.mechanicEdges || []).filter((edge) => edge.from !== id && edge.to !== id),
      },
    }));
  };

  const handleAddEdge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) {
      onNotify('err', 'Pilih node asal dan tujuan yang berbeda.');
      return;
    }
    updateDna((cur) => ({
      ...cur,
      gameplay: {
        ...cur.gameplay,
        mechanicEdges: [
          ...(cur.gameplay.mechanicEdges || []),
          { from: edgeFrom, to: edgeTo, event: edgeEvent.trim() || 'on_event' },
        ],
      },
    }));
  };

  const handleAddCrossModalEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrigger.trim() || !newCueAction.trim()) return;
    const evId = slugifyId(`ev-${newTrigger}-${crossModalEvents.length + 1}`, `ev-${Date.now()}`);
    const nextEvent: UniversalDnaCrossModalEventLike = {
      id: evId,
      trigger: newTrigger.trim().slice(0, 140),
      cues: [
        {
          channel: newCueChannel,
          action: newCueAction.trim().slice(0, 140),
          intensity: 0.75,
          durationMs: 200,
        },
      ],
    };
    updateDna((cur) => ({
      ...cur,
      audioVisual: {
        ...cur.audioVisual,
        events: [...(cur.audioVisual.events || []), nextEvent].slice(0, 64),
      },
    }));
  };

  const handleValidateContract = async () => {
    setValidating(true);
    try {
      const res = await fetch('/api/dna/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dna: effectiveDna }),
      });
      const data = (await res.json()) as {
        valid: boolean;
        issues?: Array<{ path: string; code: string; message: string }>;
        byteLength?: number;
        canonicalJson?: string;
        error?: string;
      };
      if (!res.ok) {
        onNotify('err', data.error || 'Gagal memvalidasi Game DNA.');
        return;
      }
      setValidationResult({
        valid: data.valid,
        issues: data.issues || [],
        byteLength: data.byteLength,
        canonicalJson: data.canonicalJson,
      });
      onNotify(
        data.valid ? 'ok' : 'err',
        data.valid ? 'Kontrak Universal Game DNA v1 valid!' : `Ditemukan ${(data.issues || []).length} issue DNA.`
      );
    } catch {
      onNotify('err', 'Gagal menghubungi validator Game DNA.');
    } finally {
      setValidating(false);
    }
  };

  const handleExportContract = () => {
    const content = validationResult?.canonicalJson || JSON.stringify(effectiveDna, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${effectiveDna.identity.id}-workflow.dna.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSendPrototype = () => {
    if (!onSendPrototypePrompt) return;
    const nodeList = mechanics.map((m) => `${m.id} (${m.type})`).join(', ');
    const edgeList = edges.map((e) => `${e.from} -[${e.event}]-> ${e.to}`).join('; ');
    const cueList = crossModalEvents
      .map((ev) => `${ev.trigger} => ${ev.cues.map((c) => `${c.channel}:${c.action}`).join('+')}`)
      .join('; ');
    const dim = activeGame.dimension || '2D';
    const title = effectiveDna.identity.name || activeGame.title || 'QEngine Prototype';
    const genre = activeGame.genre || effectiveDna.identity.pillars[0] || 'Arcade';
    const promptText = [
      `Buat game ${dim} "${title}" (${genre}).`,
      `Mechanic nodes: ${nodeList}.`,
      edgeList ? `Event graph edges: ${edgeList}.` : '',
      cueList ? `Cross-modal scene cues: ${cueList}.` : '',
      'Optimalkan untuk kontrol sentuh portrait Android + keyboard desktop.',
    ]
      .filter(Boolean)
      .join(' ');
    onSendPrototypePrompt(promptText);
  };

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    mechanics.forEach((m, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      map.set(m.id, { x: 86 + col * 155, y: 46 + row * 78 });
    });
    return map;
  }, [mechanics]);

  const svgHeight = Math.max(150, Math.ceil(mechanics.length / 3) * 86 + 24);

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Visual Workflow & Event Graph Editor</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Graf logika mekanik & event lintas-modal terikat langsung ke kontrak <span className="font-mono">qengine.universal-game-dna/v1</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={validating}
            onClick={() => void handleValidateContract()}
            className="min-h-[40px] px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5"
          >
            {validating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>Validasi Kontrak DNA</span>
          </button>
          {onSendPrototypePrompt && (
            <button
              type="button"
              onClick={handleSendPrototype}
              className="min-h-[40px] px-3.5 rounded-xl border border-emerald-400/50 text-emerald-700 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#a4f36c]/10"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Buat Prototype</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportContract}
            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor DNA</span>
          </button>
        </div>
      </div>

      {/* Live Workflow + Mungil v0.3 Runtime Simulator */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3" aria-label="Simulasi Runtime Workflow dan Mungil">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold inline-flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-sky-400" />
              <span>Simulasi Runtime Workflow + Mungil v0.3 (MGB2 / WASM32)</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Jalankan tick kinematika Mungil terhadap node mekanik &amp; event lintas-modal DNA secara deterministik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-semibold inline-flex items-center gap-1.5">
              <span>Tick Hz:</span>
              <input
                type="number"
                min={15}
                max={120}
                value={simTickRateHz}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setSimTickRateHz(Math.max(15, Math.min(120, Math.round(n))));
                }}
                className="w-16 min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs"
              />
            </label>
            <button
              type="button"
              disabled={!runtimeRunner}
              onClick={() => {
                if (!runtimeRunner) return;
                const next = simTickRef.current + 1;
                simTickRef.current = next;
                setSimTick(next);
                stepSimulation(next, runtimeRunner);
              }}
              className="min-h-[36px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>Step Simulasi (+1 Tick)</span>
            </button>
            <button
              type="button"
              onClick={() => setSimAutoPlay((v) => !v)}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              {simAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{simAutoPlay ? 'Jeda' : 'Auto Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSimAutoPlay(false);
                simTickRef.current = 0;
                setSimTick(0);
                setSimState(null);
              }}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleSaveRuntimeBinding}
              className="min-h-[36px] px-3 rounded-lg border border-emerald-400/50 text-emerald-700 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Override ke DNA</span>
            </button>
          </div>
        </div>

        {simState && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-[#070b14] border border-slate-200 dark:border-slate-800 p-3 text-xs">
            <div>
              <div className="text-[10px] text-slate-500">Tick #{simState.tick} · Mungil Parity</div>
              <div className="font-mono font-bold text-emerald-600 dark:text-[#a4f36c]">
                VM={simState.vmResult.toFixed(4)} {simState.wasmResult !== null ? `· WASM=${simState.wasmResult.toFixed(4)}` : ''}
              </div>
              <div className="text-[10px] text-slate-400">Fuel terpakai: {simState.fuelUsed}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Node &amp; Edge Aktif</div>
              <div className="font-mono font-semibold text-sky-500 truncate">{simState.activeNodeId}</div>
              <div className="text-[10px] text-slate-400 truncate">{simState.activeEdgeLabel}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Cross-Modal Cue Terpicu</div>
              <div className="font-mono text-[11px] text-amber-500 break-words">{simState.firedCueText}</div>
            </div>
          </div>
        )}
      </section>

      {validationResult && (
        <div
          className={`rounded-2xl border p-3.5 text-xs ${
            validationResult.valid
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-[#a4f36c]'
              : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {validationResult.valid ? (
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Validasi server lolos ({validationResult.byteLength} bytes canonical JSON · {mechanics.length} node · {edges.length} edge)
              </span>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="font-bold inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Ditemukan pelanggaran skema DNA:</span>
              </div>
              {validationResult.issues.map((issue, idx) => (
                <div key={`${issue.path}-${idx}`} className="font-mono text-[11px]">
                  {issue.path}: {issue.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Node Graph Visualization + Edges */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
              <span>Mechanic Flow Graph ({mechanics.length} node · {edges.length} edge)</span>
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070b14] overflow-x-auto p-2">
            <svg width={520} height={svgHeight} viewBox={`0 0 520 ${svgHeight}`} className="w-full h-auto min-w-[440px]">
              <defs>
                <marker id="qe-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
                </marker>
              </defs>
              {edges.map((edge, idx) => {
                const a = nodePositions.get(edge.from);
                const b = nodePositions.get(edge.to);
                if (!a || !b) return null;
                return (
                  <g key={`${edge.from}-${edge.to}-${idx}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="#38bdf8"
                      strokeOpacity="0.65"
                      strokeWidth="1.8"
                      markerEnd="url(#qe-arrow)"
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 4}
                      fill="#94a3b8"
                      fontSize="8.5"
                      textAnchor="middle"
                    >
                      {edge.event || 'flow'}
                    </text>
                  </g>
                );
              })}

              {mechanics.map((node) => {
                const pos = nodePositions.get(node.id);
                if (!pos) return null;
                const active = selectedNodeId === node.id;
                const simActive = simState?.activeNodeId === node.id;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={pos.x - 62}
                      y={pos.y - 20}
                      width={124}
                      height={40}
                      rx={8}
                      fill="#0e1625"
                      stroke={simActive ? '#38bdf8' : active ? '#a4f36c' : '#334155'}
                      strokeWidth={simActive || active ? 2.4 : 1.2}
                    />
                    <text x={pos.x} y={pos.y - 2} fill="#edf3ff" fontSize="10" fontWeight="bold" textAnchor="middle">
                      {node.id.slice(0, 18)}
                    </text>
                    <text x={pos.x} y={pos.y + 11} fill={simActive ? '#38bdf8' : '#a4f36c'} fontSize="8.5" textAnchor="middle">
                      {simActive ? 'ACTIVE · ' + node.type.slice(0, 11) : node.type.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Add Node + Connect Edge Forms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <form onSubmit={handleAddNode} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="text-xs font-bold">Tambah Mechanic Node</div>
              <input
                value={newNodeId}
                onChange={(e) => setNewNodeId(e.target.value)}
                placeholder="ID node (mis: boss-phase)"
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2.5 text-xs"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newNodeType}
                  onChange={(e) => setNewNodeType(e.target.value)}
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 text-xs"
                >
                  <option value="reward-trigger">reward-trigger</option>
                  <option value="wave-spawner">wave-spawner</option>
                  <option value="state-gate">state-gate</option>
                  <option value="camera-fx">camera-fx</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Node</span>
                </button>
              </div>
            </form>

            <form onSubmit={handleAddEdge} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="text-xs font-bold inline-flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Hubungkan Edge</span>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={edgeFrom}
                  onChange={(e) => setEdgeFrom(e.target.value)}
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 text-xs"
                >
                  {mechanics.map((m) => (
                    <option key={m.id} value={m.id}>{m.id}</option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">→</span>
                <select
                  value={edgeTo}
                  onChange={(e) => setEdgeTo(e.target.value)}
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 text-xs"
                >
                  {mechanics.map((m) => (
                    <option key={m.id} value={m.id}>{m.id}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={edgeEvent}
                  onChange={(e) => setEdgeEvent(e.target.value)}
                  placeholder="nama event"
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  + Edge
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Cross-Modal Event Cues & Node List */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
            <div className="text-xs font-bold inline-flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Scene Interaction & Cross-Modal Events</span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {crossModalEvents.map((ev) => {
                const isFired = simState?.firedCueId === ev.id;
                return (
                  <div
                    key={ev.id}
                    className={`rounded-xl border p-2.5 text-xs space-y-1 transition-colors ${
                      isFired
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="font-mono font-bold text-sky-400 flex items-center justify-between gap-2">
                      <span>{ev.trigger}</span>
                      {isFired && <span className="text-[10px] text-amber-400">TERPICU</span>}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ev.cues.map((c) => `${c.channel}:${c.action}`).join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddCrossModalEvent} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <input
                value={newTrigger}
                onChange={(e) => setNewTrigger(e.target.value)}
                placeholder="trigger (mis: boss.defeated)"
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2.5 text-xs"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newCueChannel}
                  onChange={(e) => setNewCueChannel(e.target.value as typeof newCueChannel)}
                  className="w-32 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 text-xs"
                >
                  <option value="vfx">vfx</option>
                  <option value="sound-effect">sound-effect</option>
                  <option value="camera">camera</option>
                  <option value="lighting">lighting</option>
                </select>
                <input
                  value={newCueAction}
                  onChange={(e) => setNewCueAction(e.target.value)}
                  placeholder="aksi cue"
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold"
                >
                  +
                </button>
              </div>
            </form>
          </div>

          {/* Mechanics Registry */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-2">
            <div className="text-xs font-bold">Daftar Node Mekanik</div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {mechanics.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-semibold truncate">{m.id}</div>
                    <div className="text-[11px] text-slate-400">{m.type}</div>
                  </div>
                  {mechanics.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus node ${m.id}`}
                      onClick={() => handleRemoveNode(m.id)}
                      className="min-h-[34px] min-w-[34px] grid place-items-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default WorkflowEditorView;
