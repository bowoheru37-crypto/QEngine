import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteStoredAsset,
  getAssetStorageEstimate,
  getStoredAsset,
  listStoredAssets,
  saveStoredAsset,
} from '../lib/assetStore';
import { MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, inspectProjectAssetFile } from '../lib/projectAssetImport';
import type { QEngineAssetFormat, QEngineAssetKind, QEngineAssetRecord } from '../types/assets';
import { getAssetProjectId } from '../lib/assetProjectIdentity';

interface ProjectAssetLibraryProps {
  gameId?: string;
  projectId?: string;
}

const ACCEPTED_FORMATS = new Set<QEngineAssetFormat>(['png', 'webp', 'mp3', 'ogg', 'wav']);
const ACCEPT_ATTR = '.png,.webp,.mp3,.ogg,.wav';

function createAssetId(): string {
  const random = new Uint8Array(16);
  globalThis.crypto.getRandomValues(random);
  return `asset_${Array.from(random, (value) => value.toString(16).padStart(2, '0')).join('')}`;
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function errorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : 'ASSET_IMPORT_FAILED';
  const messages: Record<string, string> = {
    ASSET_STORAGE_QUOTA_EXCEEDED: 'Penyimpanan browser penuh. Hapus aset yang tidak diperlukan atau kosongkan ruang browser, lalu pilih Tambah aset untuk mencoba lagi.',
    ASSET_PROJECT_COUNT_LIMIT: 'Batas 200 aset per proyek telah tercapai.',
    ASSET_PROJECT_SIZE_LIMIT: 'Batas total penyimpanan proyek 200 MB telah tercapai.',
    ASSET_FILE_LIMIT: 'File kosong atau melebihi batas impor pustaka proyek 10 MB.',
    ASSET_FORMAT_UNSUPPORTED: 'Format file belum didukung oleh pustaka proyek.',
    ASSET_SIGNATURE_MISMATCH: 'Isi file tidak cocok dengan format yang dinyatakan.',
    ASSET_IMAGE_DIMENSIONS_INVALID: 'Dimensi gambar tidak didukung atau terlalu besar untuk pratinjau aman.',
    ASSET_CHECKSUM_MISMATCH: 'Verifikasi checksum file gagal.',
    ASSET_STORAGE_UNAVAILABLE: 'IndexedDB tidak tersedia pada browser ini.',
    ASSET_MEDIA_STRUCTURE_INVALID: 'Struktur file media tidak lengkap atau rusak. File ditolak sebelum disimpan.',
  };
  return messages[code] || code;
}

export const ProjectAssetLibrary: React.FC<ProjectAssetLibraryProps> = ({ gameId, projectId: explicitProjectId }) => {
  const projectId = getAssetProjectId(gameId, explicitProjectId);
  const [assets, setAssets] = useState<QEngineAssetRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingDownloadUrlsRef = useRef<Map<string, number>>(new Map());

  const refresh = useCallback(async () => {
    if (!projectId) return;
    try {
      const [nextAssets, estimate] = await Promise.all([
        listStoredAssets(projectId),
        getAssetStorageEstimate(),
      ]);
      setAssets(nextAssets);
      setStorage(estimate);
      setSelectedId((current) => current && nextAssets.some((asset) => asset.id === current)
        ? current : nextAssets[0]?.id || null);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [projectId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    abortRef.current?.abort();
    return () => abortRef.current?.abort();
  }, [projectId]);

  // Download URLs outlive the click event. Revoke them on timeout and eagerly
  // when the project changes or this Asset Studio panel unmounts.
  useEffect(() => () => {
    for (const [url, timerId] of pendingDownloadUrlsRef.current) {
      window.clearTimeout(timerId);
      URL.revokeObjectURL(url);
    }
    pendingDownloadUrlsRef.current.clear();
  }, [projectId]);

  const selected = assets.find((asset) => asset.id === selectedId) || null;

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setPreviewUrl(null);
    if (!projectId || !selected || !selected.preview.available) {
      return () => { active = false; };
    }
    void getStoredAsset(projectId, selected.id).then((stored) => {
      if (!active || !stored) return;
      objectUrl = URL.createObjectURL(stored.blob);
      setPreviewUrl(objectUrl);
    }).catch((cause: unknown) => {
      if (active) setError(errorMessage(cause));
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [projectId, selected?.id, selected?.preview.available]);

  const importFiles = async (files: FileList | null) => {
    if (!projectId || !files?.length || busy) return;
    const incoming = Array.from(files);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError('');
    let imported = 0;
    let duplicates = 0;
    const knownChecksums = new Set(assets.map((asset) => asset.sha256));
    try {
      for (let index = 0; index < incoming.length; index += 1) {
        if (controller.signal.aborted) break;
        const file = incoming[index];
        setProgress(`Memvalidasi ${index + 1}/${incoming.length}: ${file.name}`);
        if (file.size <= 0 || file.size > MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES) throw new Error('ASSET_FILE_LIMIT');
        const fileBuffer = await file.arrayBuffer();
        const parsed = inspectProjectAssetFile(file.name, new Uint8Array(fileBuffer));
        if (!ACCEPTED_FORMATS.has(parsed.format)) throw new Error('ASSET_FORMAT_UNSUPPORTED');
        const kind: QEngineAssetKind = parsed.kind;
        const id = createAssetId();
        const record: QEngineAssetRecord = {
          id,
          name: parsed.name,
          path: `assets/${kind}/${id}.${parsed.format}`,
          kind,
          format: parsed.format as QEngineAssetFormat,
          mimeType: parsed.mimeType,
          sizeBytes: file.size,
          sha256: await sha256Hex(fileBuffer),
          importedAt: new Date().toISOString(),
          source: 'user-import',
          validation: 'partial',
          preview: { available: true, mode: kind === 'image' ? 'image' : 'audio' },
          dependencies: [],
          ...(parsed.width ? { width: parsed.width, height: parsed.height } : {}),
          ...(parsed.durationMs ? { durationMs: parsed.durationMs } : {}),
        };
        if (knownChecksums.has(record.sha256)) {
          duplicates += 1;
          setProgress(`Duplikat dilewati: ${file.name}`);
          continue;
        }
        setProgress(`Menyimpan ${index + 1}/${incoming.length}: ${file.name}`);
        const safeBlob = file.slice(0, file.size, parsed.mimeType);
        await saveStoredAsset(projectId, record, safeBlob, { signal: controller.signal });
        imported += 1;
        knownChecksums.add(record.sha256);
      }
      if (controller.signal.aborted) setProgress(`Dibatalkan. ${imported} file berhasil disimpan.`);
      else setProgress(`${imported} file berhasil diimpor; ${duplicates} duplikat dilewati.`);
      await refresh();
    } catch (cause) {
      if (controller.signal.aborted) {
        setProgress(`Dibatalkan. ${imported} file berhasil disimpan.`);
      } else {
        setError(errorMessage(cause));
        setProgress(imported ? `${imported} file tersimpan sebelum proses berhenti.` : '');
      }
      await refresh();
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const downloadSelected = async () => {
    if (!projectId || !selected) return;
    try {
      const stored = await getStoredAsset(projectId, selected.id);
      if (!stored) throw new Error('Aset tidak ditemukan.');
      const url = URL.createObjectURL(stored.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = selected.name;
      const timerId = window.setTimeout(() => {
        pendingDownloadUrlsRef.current.delete(url);
        URL.revokeObjectURL(url);
      }, 30_000);
      pendingDownloadUrlsRef.current.set(url, timerId);
      anchor.click();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  const removeSelected = async () => {
    if (!projectId || !selected) return;
    if (!window.confirm(`Hapus ${selected.name} dari pustaka proyek?`)) return;
    try {
      await deleteStoredAsset(projectId, selected.id);
      await refresh();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  if (!projectId) {
    return (
      <section className="mb-5 rounded-2xl border border-amber-300/50 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-100">
        <h2 className="font-semibold">Pustaka Aset Proyek</h2>
        <p className="mt-1">Pilih atau buat game yang memiliki ID proyek tetap sebelum menyimpan aset. Aset Generator tetap tersedia melalui Asset Studio di bawah.</p>
      </section>
    );
  }

  return (
    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0e1625]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Pustaka Aset Proyek</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Penyimpanan lokal terpisah per proyek · maksimal 200 aset / 200 MB; batas impor 10 MB per file.</p>
        </div>
        <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#a4f36c] px-3 text-xs font-bold text-[#09121e]">
          {busy ? 'Mengimpor…' : 'Tambah aset'}
          <input className="hidden" type="file" multiple accept={ACCEPT_ATTR} disabled={busy}
            onChange={(event) => { void importFiles(event.target.files); event.currentTarget.value = ''; }} />
        </label>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Format aktif: PNG, WebP, MP3, OGG, WAV (maksimal 10 MB per file, tanpa konversi Base64). Validasi format memakai allowlist dan signature; pratinjau media tetap parsial. SVG, arsip ZIP, dan model 3D belum diaktifkan karena sanitasi, pembatasan ekstraksi, pratinjau, dan alur dependensinya belum lolos penerimaan.</p>
      {progress && <p role="status" className="mt-3 text-xs text-slate-600 dark:text-slate-300">{progress}</p>}
      {busy && <button type="button" onClick={() => abortRef.current?.abort()} className="mt-2 min-h-9 rounded-lg border border-amber-500 px-3 text-xs font-semibold">Batalkan impor</button>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      {storage && <p className="mt-2 text-[11px] text-slate-500">Estimasi penggunaan origin: {formatBytes(storage.usage)} / {formatBytes(storage.quota)} (indikatif browser).</p>}
      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-h-24 rounded-xl border border-slate-200 dark:border-slate-800">
          {assets.length === 0 ? <p className="p-4 text-xs text-slate-500">Belum ada aset pada proyek ini.</p> : (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {assets.map((asset) => (
                <li key={asset.id}>
                  <button type="button" onClick={() => setSelectedId(asset.id)} aria-pressed={selectedId === asset.id}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left ${selectedId === asset.id ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900'}`}>
                    <span className="min-w-0"><span className="block truncate text-xs font-semibold">{asset.name}</span><span className="block text-[10px] text-slate-500">{asset.format.toUpperCase()} · {formatBytes(asset.sizeBytes)}</span></span>
                    <span className="shrink-0 text-[10px] text-slate-500">{asset.kind === 'image' ? 'Gambar' : 'Audio'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div data-testid="project-asset-preview" className="min-h-32 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          {selected ? <>
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{selected.name}</h3><p className="text-[10px] text-slate-500">{selected.sha256.slice(0, 16)}… · {formatBytes(selected.sizeBytes)}</p></div><div className="flex gap-2"><button type="button" onClick={() => { void downloadSelected(); }} className="min-h-9 rounded-lg border px-3 text-xs font-semibold">Unduh</button><button type="button" onClick={() => { void removeSelected(); }} className="min-h-9 rounded-lg border border-rose-300 px-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300">Hapus</button></div></div>
            {previewUrl && selected.kind === 'image' && <img src={previewUrl} alt={selected.name} onError={() => setError("Browser gagal mendekode pratinjau gambar. File tetap tersimpan; unduh untuk pemeriksaan lanjutan.")} className="mt-3 max-h-52 max-w-full rounded-lg object-contain" />}
            {previewUrl && selected.kind === 'audio' && <audio className="mt-3 w-full" controls preload="metadata" src={previewUrl} onError={() => setError("Browser gagal mendekode audio ini. File tetap tersimpan; coba pemutar lain.")} />}
          </> : <p className="text-xs text-slate-500">Pilih aset untuk melihat pratinjau dan tindakan.</p>}
        </div>
      </div>
    </section>
  );
};
