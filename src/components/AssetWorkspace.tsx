import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileAudio, FileImage, FileJson, FileVideo, FolderOpen, Loader2, Trash2, Upload, X } from 'lucide-react';
import type { QEngineAssetManifestV1, QEngineAssetRecord } from '../types/assets';
import { createAssetManifest, findDuplicateAssetByChecksum, hasProjectAssetCapacity, limitAssetImportBatch, MAX_PROJECT_ASSET_COUNT, validateImportedAsset } from '../lib/assetPipeline';
import { deleteStoredAsset, getStoredAsset, getStoredAssetTotals, listStoredAssets, saveStoredAsset } from '../lib/assetStore';

interface AssetWorkspaceProps {
  projectId: string;
  onClose: () => void;
  initialManifest?: QEngineAssetManifestV1 | string[];
  onManifestChange?: (manifest: QEngineAssetManifestV1) => void;
}

function formatBytes(value: number): string {
  if (value < 1024) return value + ' B';
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB';
  return (value / (1024 * 1024)).toFixed(1) + ' MB';
}

function iconFor(asset: QEngineAssetRecord) {
  if (asset.kind === 'image') return <FileImage className="w-4 h-4" />;
  if (asset.kind === 'audio') return <FileAudio className="w-4 h-4" />;
  if (asset.kind === 'video') return <FileVideo className="w-4 h-4" />;
  if (asset.kind === 'scene' || asset.kind === 'map' || asset.kind === 'level' || asset.kind === 'project') return <FileJson className="w-4 h-4" />;
  return <FolderOpen className="w-4 h-4" />;
}

export function AssetWorkspace({ projectId, onClose, initialManifest, onManifestChange }: AssetWorkspaceProps) {
  const safeProjectId = useMemo(() => projectId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'local-project', [projectId]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const [assets, setAssets] = useState<QEngineAssetRecord[]>([]);
  const [selected, setSelected] = useState<QEngineAssetRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [totalBytes, setTotalBytes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [canCancelImport, setCanCancelImport] = useState(false);
  const importAbortRef = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const missingMetadata = Array.isArray(initialManifest)
    ? []
    : (initialManifest?.assets || []).filter((asset) => !assets.some((localAsset) => localAsset.id === asset.id));
  const legacyEntries = Array.isArray(initialManifest) ? initialManifest : (initialManifest?.legacyEntries || []);

  const refresh = useCallback(async () => {
    const [records, totals] = await Promise.all([
      listStoredAssets(safeProjectId),
      getStoredAssetTotals(safeProjectId),
    ]);
    setAssets(records);
    setTotalBytes(totals.sizeBytes);
    return records;
  }, [safeProjectId]);

  const makeManifest = useCallback((records: QEngineAssetRecord[], touch = false): QEngineAssetManifestV1 => {
    const base = Array.isArray(initialManifest)
      ? createAssetManifest(safeProjectId, initialManifest)
      : initialManifest || createAssetManifest(safeProjectId);
    return {
      ...base,
      schemaVersion: 'qengine.assets/v1',
      projectId: safeProjectId,
      updatedAt: touch ? new Date().toISOString() : (base.updatedAt || records[records.length - 1]?.importedAt || '1970-01-01T00:00:00.000Z'),
      assets: records,
      references: (base.references || []).filter((reference) => records.some((asset) => asset.id === reference.assetId)),
    };
  }, [initialManifest, safeProjectId]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    void refresh()
      .catch((reason: unknown) => {
        if (mounted) setError(reason instanceof Error ? reason.message : 'Penyimpanan aset tidak tersedia.');
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [refresh]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const importFiles = useCallback(async (incoming: FileList | File[]) => {
    if (busy || incoming.length === 0) return;
    setBusy(true);
    const controller = new AbortController();
    importAbortRef.current = controller;
    setCanCancelImport(true);
    setError('');
    setStatus('Memeriksa kapasitas project...');
    let imported = 0;
    const failures: string[] = [];

    try {
      const knownAssets = await listStoredAssets(safeProjectId);
      // Bound work per selection, but do not truncate to free slots before
      // checksum checks: duplicates consume no project capacity.
      const batch = limitAssetImportBatch(Array.from(incoming), MAX_PROJECT_ASSET_COUNT);
      if (batch.rejected > 0) {
        failures.push(batch.rejected + ' file dilewati karena batas satu batch import adalah ' + MAX_PROJECT_ASSET_COUNT + ' file.');
      }

      for (let index = 0; index < batch.accepted.length; index += 1) {
        if (controller.signal.aborted) break;
        const file = batch.accepted[index];
        setStatus('Memproses ' + (index + 1) + '/' + batch.accepted.length + ': ' + file.name);
        try {
          const result = await validateImportedAsset(file);
          if (controller.signal.aborted) break;
          if (!result.ok) {
            failures.push(file.name + ': ' + result.message);
            continue;
          }
          const duplicate = findDuplicateAssetByChecksum(knownAssets, result.asset.sha256);
          if (duplicate) {
            failures.push(file.name + ': konten identik dengan aset ' + duplicate.name + '; file duplikat dilewati.');
            continue;
          }
          if (!hasProjectAssetCapacity(knownAssets.length)) {
            failures.push(file.name + ': batas project ' + MAX_PROJECT_ASSET_COUNT + ' aset sudah tercapai; file baru dilewati.');
            continue;
          }
          await saveStoredAsset(safeProjectId, result.asset, result.blob);
          knownAssets.push(result.asset);
          imported += 1;
        } catch (reason) {
          failures.push(file.name + ': ' + (reason instanceof Error ? reason.message : 'Gagal diproses.'));
        }
      }

      const records = await refresh();
      onManifestChange?.(makeManifest(records, true));
      setStatus(controller.signal.aborted
        ? 'Import dibatalkan. ' + imported + ' aset yang selesai diproses tetap tersimpan.'
        : imported + ' aset berhasil diimpor.');
      if (failures.length) {
        setError(failures.slice(0, 4).join('\n') + (failures.length > 4 ? '\nDan ' + (failures.length - 4) + ' file lain gagal.' : ''));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memproses batch impor.');
    } finally {
      if (importAbortRef.current === controller) importAbortRef.current = null;
      setCanCancelImport(false);
      setBusy(false);
    }
  }, [busy, makeManifest, onManifestChange, refresh, safeProjectId]);

  const exportBundle = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { exportAssetBundle } = await import('../lib/assetBundle');
      const manifest = makeManifest(assets);
      const blob = await exportAssetBundle(safeProjectId, manifest);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'qengine-assets-' + safeProjectId + '.zip';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('Project asset bundle berhasil diekspor.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ekspor project gagal.');
    } finally {
      setBusy(false);
    }
  };

  const importBundle = async (file: File) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('Memeriksa project bundle...');
    try {
      const { importAssetBundle } = await import('../lib/assetBundle');
      const manifest = await importAssetBundle(file, safeProjectId);
      const records = await refresh();
      onManifestChange?.({ ...manifest, assets: records });
      setStatus(records.length + ' aset berhasil diimpor dari project ZIP.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impor project ZIP gagal.');
    } finally {
      setBusy(false);
      if (zipInputRef.current) zipInputRef.current.value = '';
    }
  };

  const previewAsset = async (asset: QEngineAssetRecord) => {
    setError('');
    setPreviewUrl(null);
    setPreviewText('');
    setSelected(asset);
    const stored = await getStoredAsset(safeProjectId, asset.id);
    if (!stored) {
      setError('Data file tidak ditemukan di penyimpanan browser.');
      return;
    }
    if (asset.preview.mode === 'json') {
      const text = await stored.blob.text();
      setPreviewText(text.slice(0, 120000));
    } else if (asset.preview.available && ['image', 'audio', 'video'].includes(asset.preview.mode)) {
      setPreviewUrl(URL.createObjectURL(stored.blob));
    }
  };

  const downloadAsset = async (asset: QEngineAssetRecord) => {
    const stored = await getStoredAsset(safeProjectId, asset.id);
    if (!stored) {
      setError('Data file tidak ditemukan di penyimpanan browser.');
      return;
    }
    const url = URL.createObjectURL(stored.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = asset.name;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const removeAsset = async (asset: QEngineAssetRecord) => {
    await deleteStoredAsset(safeProjectId, asset.id);
    if (selected?.id === asset.id) {
      setSelected(null);
      setPreviewUrl(null);
      setPreviewText('');
    }
    const records = await refresh();
    onManifestChange?.(makeManifest(records, true));
    setStatus('Aset ' + asset.name + ' dihapus dari penyimpanan lokal.');
  };

  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // Snapshot the FileList before clearing the input. FileList is live and
    // becomes empty when input.value is reset, while importFiles awaits storage.
    const files = Array.from(event.currentTarget.files || []);
    if (files.length > 0) void importFiles(files);
    event.currentTarget.value = '';
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void importFiles(event.dataTransfer.files);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5">
      <section className="w-full max-w-5xl max-h-[94dvh] overflow-hidden rounded-2xl border border-slate-700 bg-white dark:bg-[#0e1625] text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-bold text-base">Asset Workspace</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Penyimpanan lokal browser · {assets.length} aset · {formatBytes(totalBytes)} / 200 MB</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup asset workspace" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-5 h-5" /></button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={'rounded-xl border-2 border-dashed p-5 text-center transition-colors ' + (dragging ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-300 dark:border-slate-700')}
          >
            <Upload className="w-7 h-7 mx-auto mb-2 text-emerald-600 dark:text-[#a4f36c]" />
            <p className="font-semibold text-sm">Upload / Import aset ke project</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Tarik file ke area ini atau pilih dari perangkat. Maksimal 50 MB per file, 200 MB dan 200 aset per project. File biner tetap lokal; ekspor ZIP untuk memindahkannya ke perangkat lain.</p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.mp3,.wav,.ogg,.mp4,.webm,.glb,.gltf,.fbx,.json"
              onChange={onFileChange}
              className="sr-only"
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button type="button" disabled={busy || loading} onClick={() => inputRef.current?.click()} className="min-h-[44px] px-4 rounded-lg bg-[#a4f36c] text-[#09121e] text-sm font-bold disabled:opacity-50">
                {busy ? 'Memproses...' : 'Pilih File'}
              </button>
              {canCancelImport && <button type="button" onClick={() => { importAbortRef.current?.abort(); setStatus('Menghentikan import setelah file yang sedang divalidasi selesai...'); }} className="min-h-[44px] px-4 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-sm font-semibold">Batalkan Import</button>}
              <button type="button" disabled={busy || loading} onClick={() => zipInputRef.current?.click()} className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-50">
                Import Project ZIP
              </button>
              <button type="button" disabled={busy || loading || assets.length === 0} onClick={() => void exportBundle()} className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold disabled:opacity-50">
                Export Project ZIP
              </button>
            </div>
            <input ref={zipInputRef} type="file" accept=".zip,application/zip" onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void importBundle(file);
            }} className="sr-only" />
          </div>

          {status && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">{status}</p>}
          {error && <pre role="alert" className="whitespace-pre-wrap break-words rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 p-3 text-xs">{error}</pre>}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.85fr)] gap-4">
            <section className="min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Daftar Aset</h3>
                <span className="text-[11px] text-slate-500">IndexedDB</span>
              </div>
              {loading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" />Memuat aset...</div>
              ) : assets.length === 0 && missingMetadata.length === 0 && legacyEntries.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500">Belum ada aset. Mulai dengan mengimpor file.</div>
              ) : (
                <ul className="space-y-2">
                  {assets.map((asset) => (
                    <li key={asset.id} className={'rounded-xl border p-3 flex items-center gap-2 ' + (selected?.id === asset.id ? 'border-emerald-500 bg-emerald-500/5' : 'border-slate-200 dark:border-slate-800')}>
                      <span className="text-emerald-700 dark:text-emerald-300">{iconFor(asset)}</span>
                      <button type="button" onClick={() => void previewAsset(asset)} className="flex-1 min-w-0 text-left">
                        <span className="block truncate text-sm font-semibold">{asset.name}</span>
                        <span className="block truncate text-[11px] text-slate-500">{asset.format.toUpperCase()} · {formatBytes(asset.sizeBytes)} · {asset.validation === 'validated' ? 'Tervalidasi' : 'Parsial'}</span>
                      </button>
                      <button type="button" onClick={() => void downloadAsset(asset)} aria-label={'Unduh ' + asset.name} className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="w-4 h-4" /></button>
                      <button type="button" onClick={() => void removeAsset(asset)} aria-label={'Hapus ' + asset.name} className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 className="w-4 h-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
              {missingMetadata.length > 0 && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/20 p-3 space-y-1">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">Metadata aset dari Cloud, file biner belum ada di perangkat ini.</p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">Gunakan Import Project ZIP untuk memulihkan file dan preview.</p>
                  {missingMetadata.slice(0, 6).map((asset) => <p key={asset.id} className="text-[11px] text-amber-800 dark:text-amber-200 truncate">{asset.name} · {asset.format.toUpperCase()}</p>)}
                </div>
              )}
              {legacyEntries.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-xs font-semibold">Manifest lama (kompatibilitas)</p>
                  {legacyEntries.slice(0, 8).map((entry, index) => <p key={index} className="text-[11px] text-slate-500 truncate">{entry}</p>)}
                </div>
              )}
            </section>

            <section className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-3">
              <h3 className="text-sm font-bold">Preview</h3>
              {!selected ? (
                <p className="py-8 text-center text-sm text-slate-500">Pilih aset untuk melihat pratinjau.</p>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold break-all">{selected.name}</p>
                    <p className="text-[11px] text-slate-500">{selected.sha256.slice(0, 24)}…</p>
                  </div>
                  {selected.preview.available && selected.preview.mode === 'image' && previewUrl && <img src={previewUrl} alt={selected.name} className="max-h-72 max-w-full mx-auto rounded-lg object-contain" />}
                  {selected.preview.available && selected.preview.mode === 'audio' && previewUrl && <audio controls src={previewUrl} className="w-full" />}
                  {selected.preview.available && selected.preview.mode === 'video' && previewUrl && <video controls playsInline preload="metadata" src={previewUrl} className="w-full max-h-72 rounded-lg bg-black" />}
                  {selected.preview.available && selected.preview.mode === 'json' && <pre className="max-h-72 overflow-auto rounded-lg bg-slate-100 dark:bg-slate-950 p-2 text-[11px] whitespace-pre-wrap break-all">{previewText}</pre>}
                  {!selected.preview.available && <p className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">{selected.preview.reason || 'Preview belum tersedia.'}</p>}
                  <p className="text-[11px] text-slate-500 break-all">Path: {selected.path}</p>
                </>
              )}
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}

export default AssetWorkspace;
