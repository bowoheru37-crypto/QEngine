import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { QEngineAssetRecord } from '../types/assets';
import {
  getStoredProjectGraph,
  saveStoredProjectGraph,
} from '../lib/projectGraphStore';
import {
  validateWorldDocument,
  type QEngineLevelDocumentV1,
  type QEngineMapDocumentV1,
  type QEngineSceneDocumentV1,
  type QEngineSceneNodeV1,
  type QEngineWorldDocumentV1,
} from '../lib/worldDocuments';
import { listStoredAssets } from '../lib/assetStore';

interface ProjectWorldDocumentsEditorProps {
  projectId: string;
  revisionSignal: number | null;
  onRevisionChange: (revision: number) => void;
}

type DocumentKind = 'scene' | 'map' | 'level';
type EditorMode = 'visual' | 'json';

const MAP_BRUSHES = [
  { id: -1, label: 'Kosong (-1)', color: 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700' },
  { id: 0, label: 'Lantai (0)', color: 'bg-emerald-500/35 border-emerald-500' },
  { id: 1, label: 'Dinding (1)', color: 'bg-slate-600 border-slate-400 text-white' },
  { id: 2, label: 'Bahaya (2)', color: 'bg-rose-500/50 border-rose-500' },
  { id: 3, label: 'Spawn (3)', color: 'bg-sky-500/50 border-sky-400' },
] as const;

function brushStyle(tileId: number): string {
  const found = MAP_BRUSHES.find((b) => b.id === tileId);
  if (found) return found.color;
  return 'bg-amber-400/40 border-amber-500';
}

function createDocumentId(kind: DocumentKind): string {
  const random = globalThis.crypto?.randomUUID?.().replace(/-/g, '')
    || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (part) => part.toString(16).padStart(2, '0')).join('');
  return `${kind}_${random}`;
}

function createDocument(kind: DocumentKind): QEngineWorldDocumentV1 {
  const id = createDocumentId(kind);
  if (kind === 'scene') {
    return {
      schemaVersion: 'qengine.scene/v1', id, name: 'New Scene', assetIds: [],
      nodes: [{
        id: 'root', name: 'Root', type: 'node',
        position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true,
      }],
    };
  }
  if (kind === 'map') {
    return {
      schemaVersion: 'qengine.map/v1', id, name: 'New Map',
      width: 12, height: 12, tileSize: 16, assetIds: [],
      layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: Array(144).fill(-1) }],
    };
  }
  return {
    schemaVersion: 'qengine.level/v1', id, name: 'New Level', assetIds: [],
    entities: [{ id: 'player_spawn', type: 'player-spawn', x: 0, y: 0, rotation: 0 }],
  };
}

function kindLabel(document: QEngineWorldDocumentV1): string {
  if (document.schemaVersion === 'qengine.scene/v1') return 'Scene';
  if (document.schemaVersion === 'qengine.map/v1') return 'Map';
  return 'Level';
}

function documentKey(document: QEngineWorldDocumentV1): string {
  return document.schemaVersion + ':' + document.id;
}

function collectReferencedAssetIds(doc: QEngineWorldDocumentV1): string[] {
  const ids = new Set<string>(doc.assetIds);
  if (doc.schemaVersion === 'qengine.scene/v1') {
    for (const n of doc.nodes) {
      if (n.assetId) ids.add(n.assetId);
    }
  } else if (doc.schemaVersion === 'qengine.level/v1') {
    for (const e of doc.entities) {
      if (e.assetId) ids.add(e.assetId);
    }
  }
  return Array.from(ids);
}

function wouldCreateHierarchyCycle(nodes: QEngineSceneNodeV1[], childId: string, candidateParentId: string): boolean {
  if (!candidateParentId) return false;
  if (candidateParentId === childId) return true;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  let cursor: string | undefined = candidateParentId;
  while (cursor) {
    if (cursor === childId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentId;
  }
  return false;
}

export const ProjectWorldDocumentsEditor: React.FC<ProjectWorldDocumentsEditorProps> = ({
  projectId,
  revisionSignal,
  onRevisionChange,
}) => {
  const [documents, setDocuments] = useState<QEngineWorldDocumentV1[]>([]);
  const [projectAssets, setProjectAssets] = useState<QEngineAssetRecord[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [editorText, setEditorText] = useState('');
  const [mode, setMode] = useState<EditorMode>('visual');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('root');
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');
  const [activeLayerIdx, setActiveLayerIdx] = useState(0);
  const [activeBrush, setActiveBrush] = useState<number>(0);
  const [snapStep, setSnapStep] = useState<number>(5);
  const [draggingTarget, setDraggingTarget] = useState<{ kind: 'scene' | 'level'; id: string } | null>(null);
  const [isMapPainting, setIsMapPainting] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState('');
  const [revision, setRevision] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!isMapPainting) return;
    const stopPainting = () => setIsMapPainting(false);
    window.addEventListener('pointerup', stopPainting);
    window.addEventListener('pointercancel', stopPainting);
    return () => {
      window.removeEventListener('pointerup', stopPainting);
      window.removeEventListener('pointercancel', stopPainting);
    };
  }, [isMapPainting]);

  const selected = useMemo(
    () => documents.find((document) => documentKey(document) === selectedKey) || null,
    [documents, selectedKey],
  );

  const parsedDraft = useMemo<QEngineWorldDocumentV1 | null>(() => {
    if (!editorText.trim()) return selected;
    try {
      return validateWorldDocument(JSON.parse(editorText));
    } catch {
      return null;
    }
  }, [editorText, selected]);

  const load = useCallback(async () => {
    const [graph, assets] = await Promise.all([
      getStoredProjectGraph(projectId),
      listStoredAssets(projectId).catch(() => [] as QEngineAssetRecord[]),
    ]);
    const next = graph?.documents || [];
    setDocuments(next);
    setProjectAssets(assets);
    setRevision(graph?.revision || 0);
    setConfirmDeleteKey('');
    setSelectedKey((current) => next.some((document) => documentKey(document) === current)
      ? current : next[0] ? documentKey(next[0]) : '');
    setEditorText('');
  }, [projectId]);

  useEffect(() => {
    void load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'PROJECT_GRAPH_LOAD_FAILED'));
  }, [load, revisionSignal]);

  useEffect(() => {
    if (selected) {
      setEditorText(JSON.stringify(selected, null, 2));
      setConfirmDeleteKey('');
      if (selected.schemaVersion === 'qengine.scene/v1') {
        setSelectedNodeId(selected.nodes[0]?.id || '');
      } else if (selected.schemaVersion === 'qengine.level/v1') {
        setSelectedEntityId(selected.entities[0]?.id || '');
      } else if (selected.schemaVersion === 'qengine.map/v1') {
        setActiveLayerIdx(0);
      }
    }
  }, [selectedKey, selected]);

  const commitVisualDraft = (nextDoc: QEngineWorldDocumentV1, statusNote?: string) => {
    const synced: QEngineWorldDocumentV1 = {
      ...nextDoc,
      assetIds: collectReferencedAssetIds(nextDoc),
    };
    const key = documentKey(synced);
    setDocuments((cur) => {
      const idx = cur.findIndex((d) => documentKey(d) === selectedKey || documentKey(d) === key);
      if (idx >= 0) {
        const copy = [...cur];
        copy[idx] = synced;
        return copy;
      }
      return [...cur, synced];
    });
    setEditorText(JSON.stringify(synced, null, 2));
    setError('');
    if (statusNote) setStatus(statusNote);
  };

  const addDocument = (kind: DocumentKind) => {
    const next = createDocument(kind);
    setDocuments((current) => [...current, next]);
    setSelectedKey(documentKey(next));
    setEditorText(JSON.stringify(next, null, 2));
    setConfirmDeleteKey('');
    setStatus('Dokumen baru dibuat sebagai draft. Simpan untuk memvalidasi dan menyimpan ke graph proyek.');
    setError('');
  };

  const persist = async (nextDocuments: QEngineWorldDocumentV1[]) => {
    if (revision === null || busy) return;
    setBusy(true);
    setError('');
    setStatus('Memvalidasi dokumen dan menyimpan revisi graph…');
    try {
      const current = await getStoredProjectGraph(projectId);
      const currentRevision = current?.revision || 0;
      if (currentRevision !== revision) throw new Error('PROJECT_GRAPH_REVISION_CONFLICT');
      const assets: QEngineAssetRecord[] = await listStoredAssets(projectId);
      setProjectAssets(assets);
      const updatedAt = new Date().toISOString();
      const saved = await saveStoredProjectGraph({
        schemaVersion: 'qengine.project-graph/v1',
        projectId,
        name: current?.name || `Project ${projectId}`,
        createdAt: current?.createdAt || updatedAt,
        updatedAt,
        revision: currentRevision,
        documents: nextDocuments,
        assetManifest: {
          schemaVersion: 'qengine.assets/v1',
          projectId,
          updatedAt,
          assets,
          references: current?.assetManifest.references.filter((reference) => reference.ownerType === 'game') || [],
          ...(current?.assetManifest.legacyEntries ? { legacyEntries: current.assetManifest.legacyEntries } : {}),
        },
      }, { expectedRevision: currentRevision });
      setDocuments(saved.documents);
      setRevision(saved.revision);
      onRevisionChange(saved.revision);
      setConfirmDeleteKey('');
      setSelectedKey((key) => saved.documents.some((document) => documentKey(document) === key)
        ? key : saved.documents[0] ? documentKey(saved.documents[0]) : '');
      setStatus(`Graph tersimpan · revision ${saved.revision} · ${saved.documents.length} dokumen.`);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'PROJECT_GRAPH_SAVE_FAILED';
      const messages: Record<string, string> = {
        PROJECT_GRAPH_REVISION_CONFLICT: 'Graph berubah di tab lain. Muat ulang sebelum menyimpan agar perubahan tidak tertimpa.',
        PROJECT_WORLD_ASSET_MISSING: 'Dokumen merujuk aset yang tidak tersedia pada pustaka proyek.',
        SCENE_ASSET_MISSING: 'Node scene merujuk ID aset yang tidak tercantum pada dokumen.',
        LEVEL_ASSET_MISSING: 'Entity level merujuk ID aset yang tidak tercantum pada dokumen.',
        PROJECT_GRAPH_SIZE_LIMIT: 'Graph melebihi batas ukuran 5 MiB.',
        PROJECT_GRAPH_DOCUMENT_LIMIT: 'Jumlah dokumen melampaui batas 500.',
      };
      setError(messages[code] || code);
      setStatus('');
    } finally {
      setBusy(false);
    }
  };

  const saveEditor = async () => {
    let parsed: QEngineWorldDocumentV1;
    try {
      parsed = validateWorldDocument(JSON.parse(editorText));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'WORLD_DOCUMENT_INVALID');
      setStatus('');
      return;
    }
    const key = documentKey(parsed);
    const existingIndex = documents.findIndex((document) => documentKey(document) === selectedKey);
    if (documents.some((document, index) => documentKey(document) === key && index !== existingIndex)) {
      setError('Dokumen dengan jenis dan ID tersebut sudah ada.');
      return;
    }
    const next = [...documents];
    if (existingIndex >= 0) next[existingIndex] = parsed;
    else next.push(parsed);
    await persist(next);
  };

  const handleConfirmDelete = async () => {
    if (!selected) return;
    await persist(documents.filter((document) => documentKey(document) !== selectedKey));
  };

  const renderVisualScene = (doc: QEngineSceneDocumentV1) => {
    const activeNode = doc.nodes.find((n) => n.id === selectedNodeId) || doc.nodes[0];
    const updateNode = (id: string, patch: Partial<QEngineSceneNodeV1>) => {
      commitVisualDraft({
        ...doc,
        nodes: doc.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      });
    };
    const addSceneNode = () => {
      const idx = doc.nodes.length + 1;
      const newId = `node_${idx}_${Date.now().toString(36).slice(-4)}`;
      const added: QEngineSceneNodeV1 = {
        id: newId,
        name: `Node ${idx}`,
        type: 'mesh',
        parentId: doc.nodes[0]?.id,
        position: [Number(((idx % 5) * 2 - 4).toFixed(1)), 0, Number((Math.floor(idx / 5) * 2 - 2).toFixed(1))],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        visible: true,
      };
      setSelectedNodeId(newId);
      commitVisualDraft({ ...doc, nodes: [...doc.nodes, added] }, `Node ${added.name} ditambahkan ke draft Scene.`);
    };
    const removeSceneNode = (id: string) => {
      if (doc.nodes.length <= 1) return;
      const remaining = doc.nodes
        .filter((n) => n.id !== id)
        .map((n) => (n.parentId === id ? { ...n, parentId: undefined } : n));
      setSelectedNodeId(remaining[0]?.id || '');
      commitVisualDraft({ ...doc, nodes: remaining });
    };

    const applyScenePointerMove = (svgEl: SVGSVGElement, clientX: number, clientY: number, nodeId: string) => {
      const target = doc.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const svgX = Math.max(-110, Math.min(110, ((clientX - rect.left) / rect.width) * 240 - 120));
      const svgZ = Math.max(-70, Math.min(70, ((clientY - rect.top) / rect.height) * 160 - 80));
      let worldX = svgX / 10;
      let worldZ = svgZ / 10;
      if (snapStep > 0) {
        const unit = snapStep / 10;
        worldX = Math.round(worldX / unit) * unit;
        worldZ = Math.round(worldZ / unit) * unit;
      }
      updateNode(nodeId, {
        position: [Number(worldX.toFixed(1)), target.position[1], Number(worldZ.toFixed(1))],
      });
    };

    return (
      <div className="space-y-3" data-testid="visual-scene-editor">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Stage Top-Down Scene ({doc.nodes.length} node · klik atau seret node)
          </div>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <span>Snap</span>
              <select
                aria-label="Snap grid scene"
                value={snapStep}
                onChange={(e) => setSnapStep(Number(e.target.value))}
                className="min-h-8 rounded-lg border border-slate-300 bg-slate-50 px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              >
                <option value={0}>Bebas</option>
                <option value={5}>0.5m</option>
                <option value={10}>1.0m</option>
              </select>
            </label>
            <button
              type="button"
              onClick={addSceneNode}
              disabled={busy}
              className="min-h-8 rounded-lg border border-emerald-400/50 px-2.5 text-[11px] font-bold text-emerald-700 dark:text-[#a4f36c]"
            >
              + Node Scene
            </button>
          </div>
        </div>

        <svg
          viewBox="-120 -80 240 160"
          className="h-44 w-full cursor-crosshair touch-none rounded-lg border border-slate-200 bg-[#070b14] dark:border-slate-700"
          role="img"
          aria-label="Kanvas top-down hierarki node scene"
          onPointerMove={(ev) => {
            if (draggingTarget?.kind !== 'scene') return;
            applyScenePointerMove(ev.currentTarget, ev.clientX, ev.clientY, draggingTarget.id);
          }}
          onPointerUp={() => setDraggingTarget(null)}
          onPointerCancel={() => setDraggingTarget(null)}
          onClick={(ev) => {
            if (!activeNode || draggingTarget) return;
            applyScenePointerMove(ev.currentTarget, ev.clientX, ev.clientY, activeNode.id);
          }}
        >
          <line x1="-120" y1="0" x2="120" y2="0" stroke="#1e293b" strokeWidth="1" />
          <line x1="0" y1="-80" x2="0" y2="80" stroke="#1e293b" strokeWidth="1" />
          {doc.nodes.map((node) => {
            if (!node.parentId) return null;
            const parent = doc.nodes.find((p) => p.id === node.parentId);
            if (!parent) return null;
            return (
              <line
                key={`link-${node.id}`}
                x1={parent.position[0] * 10}
                y1={parent.position[2] * 10}
                x2={node.position[0] * 10}
                y2={node.position[2] * 10}
                stroke="#38bdf8"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
            );
          })}
          {doc.nodes.map((node) => {
            const sx = Math.max(-110, Math.min(110, node.position[0] * 10));
            const sz = Math.max(-70, Math.min(70, node.position[2] * 10));
            const isSel = activeNode?.id === node.id;
            return (
              <g
                key={node.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  setDraggingTarget({ kind: 'scene', id: node.id });
                  try { e.currentTarget.closest('svg')?.setPointerCapture(e.pointerId); } catch {}
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                }}
                style={{ cursor: 'grab' }}
              >
                <circle
                  cx={sx}
                  cy={sz}
                  r={isSel ? 8 : 6}
                  fill={node.visible ? (isSel ? '#a4f36c' : '#38bdf8') : '#475569'}
                  stroke="#090d18"
                  strokeWidth="1.5"
                />
                <text x={sx} y={sz - 10} fill="#e2e8f0" fontSize="8" textAnchor="middle">
                  {node.name.slice(0, 12)}
                </text>
              </g>
            );
          })}
        </svg>

        {activeNode && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2.5 text-[11px] dark:border-slate-700 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Nama Node</span>
              <input
                value={activeNode.name}
                onChange={(e) => updateNode(activeNode.id, { name: e.target.value || activeNode.id })}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Tipe</span>
              <select
                value={activeNode.type}
                onChange={(e) => updateNode(activeNode.id, { type: e.target.value as QEngineSceneNodeV1['type'] })}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="node">node</option>
                <option value="mesh">mesh</option>
                <option value="camera">camera</option>
                <option value="light">light</option>
                <option value="audio">audio</option>
                <option value="sprite">sprite</option>
                <option value="terrain">terrain</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Bind Aset</span>
              <select
                value={activeNode.assetId || ''}
                onChange={(e) => updateNode(activeNode.id, { assetId: e.target.value || undefined })}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">(Tanpa aset)</option>
                {projectAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.format.toUpperCase()})</option>
                ))}
              </select>
            </label>
            {(['X', 'Y', 'Z'] as const).map((axis, axisIdx) => (
              <label key={axis} className="space-y-1">
                <span className="block text-[10px] font-semibold text-slate-500">Pos {axis}</span>
                <input
                  type="number"
                  step={0.5}
                  value={activeNode.position[axisIdx]}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v)) return;
                    const nextPos: [number, number, number] = [activeNode.position[0], activeNode.position[1], activeNode.position[2]];
                    nextPos[axisIdx] = v;
                    updateNode(activeNode.id, { position: nextPos });
                  }}
                  className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
            ))}
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Parent Node</span>
              <select
                value={activeNode.parentId || ''}
                onChange={(e) => {
                  const nextParent = e.target.value || undefined;
                  if (nextParent && wouldCreateHierarchyCycle(doc.nodes, activeNode.id, nextParent)) return;
                  updateNode(activeNode.id, { parentId: nextParent });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">(Root / Tanpa parent)</option>
                {doc.nodes
                  .filter((candidate) => !wouldCreateHierarchyCycle(doc.nodes, activeNode.id, candidate.id))
                  .map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>{candidate.name}</option>
                  ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Rot Y (°)</span>
              <input
                type="number"
                step={5}
                value={activeNode.rotation[1]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isFinite(v)) return;
                  updateNode(activeNode.id, {
                    rotation: [activeNode.rotation[0], v, activeNode.rotation[2]],
                  });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Skala</span>
              <input
                type="number"
                step={0.1}
                min={0.05}
                value={activeNode.scale[0]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isFinite(v) || v <= 0) return;
                  updateNode(activeNode.id, { scale: [v, v, v] });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <div className="col-span-2 flex items-center justify-between pt-1 sm:col-span-3">
              <label className="inline-flex items-center gap-1.5 text-[11px]">
                <input
                  type="checkbox"
                  checked={activeNode.visible}
                  onChange={(e) => updateNode(activeNode.id, { visible: e.target.checked })}
                />
                <span>Terlihat di Viewport</span>
              </label>
              {doc.nodes.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSceneNode(activeNode.id)}
                  className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  Hapus Node Terpilih
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderVisualMap = (doc: QEngineMapDocumentV1) => {
    const layer = doc.layers[activeLayerIdx] || doc.layers[0];
    const renderW = Math.min(doc.width, 16);
    const renderH = Math.min(doc.height, 16);

    const paintCell = (col: number, row: number) => {
      if (!layer) return;
      const cellIdx = row * doc.width + col;
      const nextTiles = [...layer.tiles];
      nextTiles[cellIdx] = activeBrush;
      commitVisualDraft({
        ...doc,
        layers: doc.layers.map((l, idx) => (idx === activeLayerIdx ? { ...l, tiles: nextTiles } : l)),
      });
    };

    return (
      <div className="space-y-3" data-testid="visual-map-editor">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Tile Painter ({doc.width}×{doc.height} · tile {doc.tileSize}px)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Layer peta"
              value={activeLayerIdx}
              onChange={(e) => setActiveLayerIdx(Number(e.target.value))}
              className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {doc.layers.map((l, idx) => (
                <option key={l.id} value={idx}>{l.name}{l.visible ? '' : ' (Tersembunyi)'}</option>
              ))}
            </select>
            {layer && (
              <button
                type="button"
                onClick={() =>
                  commitVisualDraft({
                    ...doc,
                    layers: doc.layers.map((l, idx) => (idx === activeLayerIdx ? { ...l, visible: !l.visible } : l)),
                  })
                }
                className="min-h-8 rounded-lg border border-slate-300 px-2 text-[11px] font-semibold dark:border-slate-700"
              >
                {layer.visible ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const idx = doc.layers.length + 1;
                const newLayer = {
                  id: `layer_${idx}`,
                  name: `Layer ${idx}`,
                  visible: true,
                  opacity: 1,
                  tiles: Array(doc.width * doc.height).fill(-1),
                };
                setActiveLayerIdx(doc.layers.length);
                commitVisualDraft({ ...doc, layers: [...doc.layers, newLayer] }, `${newLayer.name} ditambahkan ke draft Map.`);
              }}
              className="min-h-8 rounded-lg border border-emerald-400/50 px-2.5 text-[11px] font-bold text-emerald-700 dark:text-[#a4f36c]"
            >
              + Layer
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Palet kuas tile">
          {MAP_BRUSHES.map((brush) => (
            <button
              key={brush.id}
              type="button"
              aria-pressed={activeBrush === brush.id}
              onClick={() => setActiveBrush(brush.id)}
              className={`min-h-8 rounded-md border px-2 text-[11px] font-semibold ${brush.color} ${
                activeBrush === brush.id ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-[#0e1625]' : ''
              }`}
            >
              {brush.label}
            </button>
          ))}
        </div>

        {layer && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 p-2 dark:border-slate-700">
            <div
              role="grid"
              aria-label="Grid tile peta"
              className="grid gap-1 touch-none select-none"
              onPointerLeave={() => setIsMapPainting(false)}
              style={{ gridTemplateColumns: `repeat(${renderW}, minmax(18px, 1fr))` }}
            >
              {Array.from({ length: renderH }, (_, row) =>
                Array.from({ length: renderW }, (__, col) => {
                  const val = layer.tiles[row * doc.width + col] ?? -1;
                  return (
                    <button
                      key={`${row}-${col}`}
                      type="button"
                      aria-label={`Tile ${col},${row}: ${val}`}
                      onPointerDown={(ev) => {
                        ev.preventDefault();
                        setIsMapPainting(true);
                        paintCell(col, row);
                      }}
                      onPointerEnter={() => {
                        if (isMapPainting) paintCell(col, row);
                      }}
                      onClick={() => paintCell(col, row)}
                      className={`aspect-square min-h-[20px] rounded-sm border text-[9px] font-mono font-bold ${brushStyle(val)}`}
                    >
                      {val >= 0 ? val : ''}
                    </button>
                  );
                })
              )}
            </div>
            {(doc.width > 16 || doc.height > 16) && (
              <p className="mt-1.5 text-[10px] text-slate-500">
                Menampilkan 16×16 sel pertama dari peta {doc.width}×{doc.height}. Gunakan tab JSON untuk edit sel di luar area ini.
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderVisualLevel = (doc: QEngineLevelDocumentV1) => {
    const activeEntity = doc.entities.find((e) => e.id === selectedEntityId) || doc.entities[0];
    const updateEntity = (id: string, patch: Partial<QEngineLevelDocumentV1['entities'][number]>) => {
      commitVisualDraft({
        ...doc,
        entities: doc.entities.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      });
    };
    const addEntity = () => {
      const idx = doc.entities.length + 1;
      const newId = `entity_${idx}_${Date.now().toString(36).slice(-4)}`;
      const next = {
        id: newId,
        type: idx === 1 ? 'player-spawn' : 'enemy-patrol',
        x: ((idx * 25) % 140) - 70,
        y: ((idx * 15) % 90) - 45,
        rotation: 0,
      };
      setSelectedEntityId(newId);
      commitVisualDraft({ ...doc, entities: [...doc.entities, next] }, `Entity ${next.type} ditambahkan.`);
    };
    const removeEntity = (id: string) => {
      const remaining = doc.entities.filter((e) => e.id !== id);
      setSelectedEntityId(remaining[0]?.id || '');
      commitVisualDraft({ ...doc, entities: remaining });
    };

    const applyLevelPointerMove = (svgEl: SVGSVGElement, clientX: number, clientY: number, entityId: string) => {
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      let worldX = Math.max(-110, Math.min(110, ((clientX - rect.left) / rect.width) * 240 - 120));
      let worldY = Math.max(-70, Math.min(70, ((clientY - rect.top) / rect.height) * 160 - 80));
      if (snapStep > 0) {
        worldX = Math.round(worldX / snapStep) * snapStep;
        worldY = Math.round(worldY / snapStep) * snapStep;
      } else {
        worldX = Math.round(worldX);
        worldY = Math.round(worldY);
      }
      updateEntity(entityId, { x: worldX, y: worldY });
    };

    return (
      <div className="space-y-3" data-testid="visual-level-editor">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Level Spawn Stage ({doc.entities.length} entitas · klik atau seret entitas)
          </span>
          <div className="flex items-center gap-1.5">
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <span>Snap</span>
              <select
                aria-label="Snap grid level"
                value={snapStep}
                onChange={(e) => setSnapStep(Number(e.target.value))}
                className="min-h-8 rounded-lg border border-slate-300 bg-slate-50 px-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              >
                <option value={0}>Bebas</option>
                <option value={5}>5px</option>
                <option value={10}>10px</option>
              </select>
            </label>
            <button
              type="button"
              onClick={addEntity}
              disabled={busy}
              className="min-h-8 rounded-lg border border-emerald-400/50 px-2.5 text-[11px] font-bold text-emerald-700 dark:text-[#a4f36c]"
            >
              + Entity Level
            </button>
          </div>
        </div>

        <svg
          viewBox="-120 -80 240 160"
          className="h-44 w-full cursor-crosshair touch-none rounded-lg border border-slate-200 bg-[#070b14] dark:border-slate-700"
          role="img"
          aria-label="Kanvas penempatan entitas level"
          onPointerMove={(ev) => {
            if (draggingTarget?.kind !== 'level') return;
            applyLevelPointerMove(ev.currentTarget, ev.clientX, ev.clientY, draggingTarget.id);
          }}
          onPointerUp={() => setDraggingTarget(null)}
          onPointerCancel={() => setDraggingTarget(null)}
          onClick={(ev) => {
            if (!activeEntity || draggingTarget) return;
            applyLevelPointerMove(ev.currentTarget, ev.clientX, ev.clientY, activeEntity.id);
          }}
        >
          <rect x="-116" y="-76" width="232" height="152" fill="none" stroke="#1e293b" strokeDasharray="4 4" />
          {doc.entities.map((ent) => {
            const cx = Math.max(-110, Math.min(110, ent.x));
            const cy = Math.max(-70, Math.min(70, ent.y));
            const isSel = activeEntity?.id === ent.id;
            return (
              <g
                key={ent.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedEntityId(ent.id);
                  setDraggingTarget({ kind: 'level', id: ent.id });
                  try { e.currentTarget.closest('svg')?.setPointerCapture(e.pointerId); } catch {}
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedEntityId(ent.id);
                }}
                style={{ cursor: 'grab' }}
              >
                <rect
                  x={cx - 6}
                  y={cy - 6}
                  width="12"
                  height="12"
                  rx="3"
                  fill={isSel ? '#a4f36c' : '#f59e0b'}
                  stroke="#090d18"
                  strokeWidth="1.5"
                />
                <text x={cx} y={cy - 9} fill="#e2e8f0" fontSize="8" textAnchor="middle">
                  {ent.type.slice(0, 14)}
                </text>
              </g>
            );
          })}
        </svg>

        {activeEntity && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-2.5 text-[11px] dark:border-slate-700 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Tipe Entitas</span>
              <input
                value={activeEntity.type}
                onChange={(e) => updateEntity(activeEntity.id, { type: e.target.value || 'entity' })}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">X</span>
              <input
                type="number"
                value={activeEntity.x}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEntity(activeEntity.id, { x: v });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Y</span>
              <input
                type="number"
                value={activeEntity.y}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEntity(activeEntity.id, { y: v });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Rotasi (°)</span>
              <input
                type="number"
                step={15}
                value={activeEntity.rotation}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) updateEntity(activeEntity.id, { rotation: v });
                }}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-semibold text-slate-500">Bind Aset</span>
              <select
                value={activeEntity.assetId || ''}
                onChange={(e) => updateEntity(activeEntity.id, { assetId: e.target.value || undefined })}
                className="w-full rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">(Tanpa aset)</option>
                {projectAssets.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.format.toUpperCase()})</option>
                ))}
              </select>
            </label>
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() => removeEntity(activeEntity.id)}
                className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                Hapus Entitas
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const docForVisual = parsedDraft || selected;

  return (
    <section className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800" aria-labelledby="project-world-documents-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="project-world-documents-title" className="text-sm font-bold">Editor Dokumen Scene / Map / Level</h3>
          <p className="mt-1 text-xs text-slate-500">
            Authoring Visual &amp; Skema JSON. Dokumen divalidasi terhadap kontrak canonical dan referensi aset sebelum disimpan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => addDocument('scene')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Scene</button>
          <button type="button" onClick={() => addDocument('map')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Map</button>
          <button type="button" onClick={() => addDocument('level')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Level</button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]">
        <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
          {documents.length === 0 ? <p className="p-3 text-xs text-slate-500">Belum ada dokumen. Buat Scene, Map, atau Level untuk memulai.</p> : documents.map((document) => (
            <button key={documentKey(document)} type="button" onClick={() => setSelectedKey(documentKey(document))}
              aria-pressed={selectedKey === documentKey(document)}
              className={`block min-h-11 w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 dark:border-slate-800 ${selectedKey === documentKey(document) ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900'}`}>
              <span className="block truncate text-xs font-semibold">{document.name}</span>
              <span className="block text-[10px] text-slate-500">{kindLabel(document)} · {document.id}</span>
            </button>
          ))}
        </div>

        <div className="min-w-0 space-y-2.5">
          {selected || (selectedKey && !documents.some((document) => documentKey(document) === selectedKey)) ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div role="tablist" aria-label="Mode editor dokumen dunia" className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'visual'}
                    onClick={() => setMode('visual')}
                    className={`min-h-8 rounded-md px-3 text-xs font-semibold ${
                      mode === 'visual' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Visual
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'json'}
                    onClick={() => setMode('json')}
                    className={`min-h-8 rounded-md px-3 text-xs font-semibold ${
                      mode === 'json' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    JSON
                  </button>
                </div>

                {docForVisual && (
                  <input
                    aria-label="Nama dokumen"
                    value={docForVisual.name}
                    onChange={(e) => commitVisualDraft({ ...docForVisual, name: e.target.value || docForVisual.id })}
                    className="min-h-8 max-w-[200px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                  />
                )}
              </div>

              {mode === 'visual' && docForVisual ? (
                docForVisual.schemaVersion === 'qengine.scene/v1'
                  ? renderVisualScene(docForVisual)
                  : docForVisual.schemaVersion === 'qengine.map/v1'
                  ? renderVisualMap(docForVisual)
                  : renderVisualLevel(docForVisual)
              ) : (
                <div>
                  <label htmlFor="project-world-document-json" className="mb-1 block text-xs font-semibold">Dokumen JSON</label>
                  <textarea id="project-world-document-json" value={editorText} onChange={(event) => setEditorText(event.target.value)}
                    spellCheck={false} rows={12} disabled={busy}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { void saveEditor(); }} disabled={busy || !editorText.trim()}
                  className="min-h-9 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white disabled:opacity-50">Validasi & Simpan</button>
                {selected && confirmDeleteKey !== selectedKey && (
                  <button type="button" onClick={() => setConfirmDeleteKey(selectedKey)} disabled={busy}
                    className="min-h-9 rounded-lg border border-rose-300 px-3 text-xs font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300">Hapus dokumen</button>
                )}
                {selected && confirmDeleteKey === selectedKey && (
                  <div className="flex items-center gap-1.5" role="group" aria-label={`Konfirmasi hapus ${selected.name}`}>
                    <button type="button" onClick={() => { void handleConfirmDelete(); }} disabled={busy}
                      className="min-h-9 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white disabled:opacity-50">Konfirmasi Hapus</button>
                    <button type="button" onClick={() => setConfirmDeleteKey('')} disabled={busy}
                      className="min-h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold dark:border-slate-700">Batal</button>
                  </div>
                )}
              </div>
            </>
          ) : <p className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">Pilih dokumen atau buat dokumen baru.</p>}
        </div>
      </div>

      {status && <p role="status" className="mt-2 text-xs text-slate-600 dark:text-slate-300">{status}</p>}
      {error && <p role="alert" className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-[10px] text-slate-500">Revision: {revision === null ? 'memuat…' : revision} · JSON disimpan sebagai data, tidak dieksekusi.</p>
        <button type="button" onClick={() => { void load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'PROJECT_GRAPH_LOAD_FAILED')); }}
          disabled={busy} className="min-h-8 rounded-lg border px-2 text-[10px] font-semibold disabled:opacity-50">Muat ulang</button>
      </div>
    </section>
  );
};
