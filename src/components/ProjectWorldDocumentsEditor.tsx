import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { QEngineAssetRecord } from '../types/assets';
import {
  getStoredProjectGraph,
  saveStoredProjectGraph,
} from '../lib/projectGraphStore';
import {
  validateWorldDocument,
  type QEngineWorldDocumentV1,
} from '../lib/worldDocuments';
import { listStoredAssets } from '../lib/assetStore';

interface ProjectWorldDocumentsEditorProps {
  projectId: string;
  revisionSignal: number | null;
  onRevisionChange: (revision: number) => void;
}

type DocumentKind = 'scene' | 'map' | 'level';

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
      width: 16, height: 16, tileSize: 16, assetIds: [],
      layers: [{ id: 'ground', name: 'Ground', visible: true, opacity: 1, tiles: Array(256).fill(-1) }],
    };
  }
  return {
    schemaVersion: 'qengine.level/v1', id, name: 'New Level', assetIds: [], entities: [],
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

export const ProjectWorldDocumentsEditor: React.FC<ProjectWorldDocumentsEditorProps> = ({ projectId, revisionSignal, onRevisionChange }) => {
  const [documents, setDocuments] = useState<QEngineWorldDocumentV1[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [editorText, setEditorText] = useState('');
  const [revision, setRevision] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const selected = useMemo(
    () => documents.find((document) => documentKey(document) === selectedKey) || null,
    [documents, selectedKey],
  );

  const load = useCallback(async () => {
    const graph = await getStoredProjectGraph(projectId);
    const next = graph?.documents || [];
    setDocuments(next);
    setRevision(graph?.revision || 0);
    setSelectedKey((current) => next.some((document) => documentKey(document) === current)
      ? current : next[0] ? documentKey(next[0]) : '');
    setEditorText('');
  }, [projectId]);

  useEffect(() => {
    void load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'PROJECT_GRAPH_LOAD_FAILED'));
  }, [load, revisionSignal]);

  useEffect(() => {
    if (selected) setEditorText(JSON.stringify(selected, null, 2));
  }, [selectedKey, selected]);

  const addDocument = (kind: DocumentKind) => {
    const next = createDocument(kind);
    setDocuments((current) => [...current, next]);
    setSelectedKey(documentKey(next));
    setEditorText(JSON.stringify(next, null, 2));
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

  const deleteSelected = async () => {
    if (!selected || !window.confirm(`Hapus dokumen ${selected.name}?`)) return;
    await persist(documents.filter((document) => documentKey(document) !== selectedKey));
  };

  return (
    <section className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800" aria-labelledby="project-world-documents-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="project-world-documents-title" className="text-sm font-bold">Editor Dokumen Scene / Map / Level</h3>
          <p className="mt-1 text-xs text-slate-500">Editor berbasis skema JSON. Dokumen divalidasi terhadap kontrak canonical dan referensi aset sebelum disimpan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => addDocument('scene')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Scene</button>
          <button type="button" onClick={() => addDocument('map')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Map</button>
          <button type="button" onClick={() => addDocument('level')} disabled={busy} className="min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50">+ Level</button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]">
        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
          {documents.length === 0 ? <p className="p-3 text-xs text-slate-500">Belum ada dokumen. Buat Scene, Map, atau Level untuk memulai.</p> : documents.map((document) => (
            <button key={documentKey(document)} type="button" onClick={() => setSelectedKey(documentKey(document))}
              aria-pressed={selectedKey === documentKey(document)}
              className={`block min-h-11 w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 dark:border-slate-800 ${selectedKey === documentKey(document) ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900'}`}>
              <span className="block truncate text-xs font-semibold">{document.name}</span>
              <span className="block text-[10px] text-slate-500">{kindLabel(document)} · {document.id}</span>
            </button>
          ))}
        </div>
        <div className="min-w-0">
          {selected || (selectedKey && !documents.some((document) => documentKey(document) === selectedKey)) ? (
            <>
              <label htmlFor="project-world-document-json" className="mb-1 block text-xs font-semibold">Dokumen JSON</label>
              <textarea id="project-world-document-json" value={editorText} onChange={(event) => setEditorText(event.target.value)}
                spellCheck={false} rows={14} disabled={busy}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => { void saveEditor(); }} disabled={busy || !editorText.trim()}
                  className="min-h-9 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white disabled:opacity-50">Validasi & Simpan</button>
                {selected && <button type="button" onClick={() => { void deleteSelected(); }} disabled={busy}
                  className="min-h-9 rounded-lg border border-rose-300 px-3 text-xs font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300">Hapus dokumen</button>}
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
