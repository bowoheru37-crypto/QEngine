import React, { useCallback, useEffect, useRef, useState } from 'react';
import { dataUrlToBytes, parseMidiSmf, playMidiEventsWithWebAudio } from '../lib/gameAssets';
import type { BundledGameAsset, MidiNoteTuple } from '../types/game';
import {
  deleteStoredAsset,
  getAssetStorageEstimate,
  getStoredAsset,
  listStoredAssets,
  saveStoredAsset,
  saveStoredAssets,
} from '../lib/assetStore';
import {
  createProjectAssetBundle,
  MAX_PROJECT_ASSET_BUNDLE_BYTES,
  parseProjectAssetBundle,
} from '../lib/projectAssetBundle';
import { MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, PROJECT_ASSET_LIBRARY_ACCEPT, inspectProjectAssetFile } from '../lib/projectAssetImport';
import type { QEngineAssetFormat, QEngineAssetKind, QEngineAssetManifestV1, QEngineAssetRecord, QEngineAssetSource } from '../types/assets';
import { getAssetProjectId } from '../lib/assetProjectIdentity';
import { getStoredProjectGraph, saveStoredProjectGraph } from '../lib/projectGraphStore';
import { hasMigratedLegacyGameAssetReferences, migrateLegacyGameAssetReferences, resolveLegacyGameAssetReference } from '../lib/projectAssetReferences';
import { createProjectGraphBundle, parseProjectGraphBundle } from '../lib/projectGraphBundle';
import { ProjectWorldDocumentsEditor } from './ProjectWorldDocumentsEditor';

interface ProjectAssetLibraryProps {
  gameId?: string;
  projectId?: string;
  legacyAssetManifest?: string[];
  onRepairLegacyAssetReference?: (entry: string) => void;
  /** Ephemeral Inspector assets that can be explicitly persisted into this project's library. */
  pendingAssets?: BundledGameAsset[];
}

function migrateProjectGameReferences(
  manifest: QEngineAssetManifestV1,
  gameId: string | undefined,
  legacyAssetManifest: readonly string[] | undefined,
  updatedAt: string,
): QEngineAssetManifestV1 {
  const legacyEntries = [...new Set([...(manifest.legacyEntries || []), ...(legacyAssetManifest || [])])];
  if (legacyEntries.length === 0) return manifest;
  if (!gameId || !/^[a-zA-Z0-9_-]{1,128}$/.test(gameId)) {
    return { ...manifest, legacyEntries };
  }
  return migrateLegacyGameAssetReferences(manifest, gameId, legacyEntries, updatedAt);
}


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
    ASSET_DUPLICATE_CHECKSUM: 'Konten identik sudah tersimpan di proyek ini; file duplikat dilewati.',
    ASSET_STORAGE_UNAVAILABLE: 'IndexedDB tidak tersedia pada browser ini.',
    ASSET_MEDIA_STRUCTURE_INVALID: 'Struktur file media tidak lengkap atau rusak. File ditolak sebelum disimpan.',
    ASSET_BUNDLE_ARCHIVE_LIMIT: 'Arsip ZIP harus berukuran maksimal 20 MB.',
    ASSET_BUNDLE_EXPANSION_LIMIT: 'Isi arsip melewati batas 18 MB, batas per file, atau rasio kompresi aman.',
    ASSET_BUNDLE_PATH_INVALID: 'Arsip berisi jalur file yang tidak aman atau tidak didukung.',
    ASSET_BUNDLE_CRC_MISMATCH: 'Pemeriksaan CRC arsip gagal. Tidak ada aset yang diimpor.',
    ASSET_BUNDLE_DIRECTORY_INVALID: 'Struktur direktori ZIP tidak valid atau tidak didukung.',
    ASSET_BUNDLE_MANIFEST_INVALID: 'Manifest proyek di dalam ZIP tidak valid.',
    ASSET_BUNDLE_DIRECTORY_MISMATCH: 'Isi ZIP tidak cocok dengan daftar aset pada manifest.',
    ASSET_BUNDLE_REFERENCES_UNSUPPORTED: 'Bundle berisi referensi scene/game atau entri legacy yang belum dapat dipulihkan oleh pustaka lokal. Impor dibatalkan agar tautan tidak hilang.',
    ASSET_BUNDLE_DEPENDENCIES_UNSUPPORTED: 'Bundle berisi dependensi eksternal yang belum didukung.',
    ASSET_BUNDLE_FORMAT_UNSUPPORTED: 'Bundle berisi format yang belum aktif di pustaka proyek.',
    ASSET_BUNDLE_ID_COLLISION: 'ID aset pada ZIP sudah dipakai oleh file lain dengan isi berbeda.',
    ASSET_BUNDLE_ABORTED: 'Impor atau ekspor bundle dibatalkan.',
    ASSET_BUNDLE_FILENAME_ENCODING: 'Nama file ZIP memakai encoding yang tidak didukung.',
    ASSET_BUNDLE_ENCRYPTED: 'ZIP terenkripsi tidak didukung.',
    ASSET_BUNDLE_ZIP64_UNSUPPORTED: 'ZIP64 belum didukung; gunakan arsip ZIP standar.',
    ASSET_BUNDLE_FILE_TYPE_UNSUPPORTED: 'ZIP berisi direktori atau tautan simbolik yang tidak didukung.',
    ASSET_BUNDLE_FLAGS_UNSUPPORTED: 'Fitur ZIP tertentu (misalnya enkripsi) tidak didukung.',
    ASSET_BUNDLE_COMPRESSION_UNSUPPORTED: 'Metode kompresi ZIP tidak didukung.',
    ASSET_BUNDLE_EXTRA_INVALID: 'Metadata tambahan ZIP tidak valid.',
    ASSET_BUNDLE_FILENAME_OVERRIDE: 'ZIP dengan metadata pengganti nama file ditolak.',
    ASSET_BUNDLE_LOCAL_HEADER_MISMATCH: 'Header file lokal dan direktori ZIP tidak cocok.',
    ASSET_BUNDLE_LOCAL_HEADER_INVALID: 'Header lokal ZIP rusak.',
    ASSET_BUNDLE_LOCAL_DATA_INVALID: 'Rentang data file ZIP tidak valid.',
    ASSET_BUNDLE_DESCRIPTOR_INVALID: 'Data descriptor ZIP tidak cocok.',
    ASSET_BUNDLE_RECORD_OVERLAP: 'Rentang file ZIP tumpang tindih atau tidak berurutan.',
    ASSET_BUNDLE_DUPLICATE_PATH: 'ZIP berisi nama file ganda.',
    ASSET_BUNDLE_MANIFEST_MISSING: 'Manifest qengine-project.json tidak ditemukan.',
    ASSET_BUNDLE_ASSET_METADATA_MISMATCH: 'Metadata aset tidak cocok dengan struktur file sebenarnya.',
    ASSET_BUNDLE_FILE_INVALID: 'File aset dalam bundle tidak valid atau terlalu besar.',
    ASSET_BUNDLE_MANIFEST_LIMIT: 'Manifest bundle melebihi batas ukuran.',
    ASSET_STORAGE_BATCH_WRITE_FAILED: 'Penyimpanan batch gagal; tidak ada bagian impor yang dipertahankan.',
    ASSET_STORAGE_BATCH_ABORTED: 'Transaksi penyimpanan batch dibatalkan; tidak ada bagian impor yang dipertahankan.',
    ASSET_DUPLICATE_ID: 'ID aset ganda ditemukan pada bundle.',
    ASSET_STORAGE_RECORD_INVALID: 'Rekaman aset tidak lengkap.',
    PROJECT_GRAPH_ASSET_IN_USE: 'Aset masih direferensikan oleh dokumen scene/map/level. Perbaiki referensi dokumen sebelum menghapus aset.',
    PROJECT_GRAPH_REVISION_CONFLICT: 'Snapshot graph berubah di tab lain. Muat ulang pustaka sebelum menyimpan kembali.',
    PROJECT_GRAPH_STORAGE_QUOTA: 'Penyimpanan browser penuh; snapshot graph tidak disimpan.',
    PROJECT_GRAPH_CHECKSUM_MISMATCH: 'Integritas snapshot graph gagal diverifikasi.',
    PROJECT_GRAPH_REVISION_INVALID: 'Nomor revisi snapshot graph tidak valid.',
    PROJECT_GRAPH_STORAGE_UNAVAILABLE: 'IndexedDB tidak tersedia; snapshot graph tidak dapat disimpan.',
    PROJECT_GRAPH_STORAGE_BLOCKED: 'Penyimpanan graph sedang diblokir tab lain. Tutup tab proyek lama lalu coba lagi.',
    PROJECT_GRAPH_STORAGE_ABORTED: 'Transaksi penyimpanan graph dibatalkan; snapshot tidak diperbarui.',
    PROJECT_GRAPH_STORAGE_CORRUPT: 'Rekaman snapshot graph rusak dan tidak dapat dipulihkan otomatis.',
    PROJECT_GRAPH_JSON_INVALID: 'Dokumen graph proyek bukan JSON yang valid.',
    PROJECT_GRAPH_SIZE_LIMIT: 'Graph proyek melebihi batas ukuran aman 5 MiB.',
    PROJECT_GRAPH_DOCUMENT_LIMIT: 'Graph proyek memiliki terlalu banyak dokumen scene/map/level.',
    PROJECT_GRAPH_PROJECT_MISMATCH: 'ID proyek pada graph dan manifest aset tidak cocok.',
    PROJECT_GRAPH_BUNDLE_GRAPH_MISSING: 'ZIP tidak memuat dokumen graph proyek.',
    PROJECT_GRAPH_BUNDLE_MANIFEST_MISMATCH: 'Manifest aset dan graph proyek di dalam ZIP tidak cocok.',
    PROJECT_GRAPH_BUNDLE_DIRECTORY_MISMATCH: 'Isi ZIP tidak sesuai dengan manifest graph proyek.',
    PROJECT_GRAPH_BUNDLE_FORMAT_UNSUPPORTED: 'Graph ZIP berisi format aset yang belum diaktifkan.',
    PROJECT_GRAPH_BUNDLE_DEPENDENCIES_UNSUPPORTED: 'Graph ZIP berisi dependensi eksternal yang belum didukung.',
    PROJECT_GRAPH_BUNDLE_FILE_INVALID: 'Payload aset pada graph ZIP hilang atau ukurannya tidak cocok.',
    PROJECT_GRAPH_BUNDLE_EXPANSION_LIMIT: 'Graph ZIP melampaui batas ukuran hasil ekstraksi.',
    PROJECT_GRAPH_BUNDLE_ARCHIVE_LIMIT: 'Ukuran graph ZIP melampaui batas aman.',
    PROJECT_GRAPH_BUNDLE_GRAPH_LIMIT: 'Dokumen graph ZIP melampaui batas 5 MiB.',
    PROJECT_GRAPH_BUNDLE_MANIFEST_LIMIT: 'Manifest graph ZIP melampaui batas aman.',
    PROJECT_GRAPH_BUNDLE_ABORTED: 'Impor/ekspor graph ZIP dibatalkan.',
    PROJECT_GRAPH_IMPORT_ROLLBACK_FAILED: 'Impor graph gagal dan sebagian aset baru tidak dapat dibersihkan. Periksa pustaka aset sebelum mencoba lagi.',
    PROJECT_GRAPH_DELETE_ROLLBACK_FAILED: 'Penghapusan aset gagal dan snapshot graph tidak dapat dipulihkan otomatis. Periksa pustaka aset.',
    PROJECT_GRAPH_BUNDLE_ID_COLLISION: 'ID aset pada graph ZIP sudah digunakan untuk konten berbeda di proyek ini.',
    PROJECT_GRAPH_NOT_FOUND: 'Snapshot graph proyek belum tersedia. Simpan graph terlebih dahulu.',
  };
  return messages[code] || 'Terjadi kendala saat memproses aset. File yang sudah tersimpan tetap aman; coba lagi atau pilih file lain.';
}

export const ProjectAssetLibrary: React.FC<ProjectAssetLibraryProps> = ({ gameId, projectId: explicitProjectId, legacyAssetManifest, onRepairLegacyAssetReference, pendingAssets = [] }) => {
  const projectId = getAssetProjectId(gameId, explicitProjectId);
  const [assets, setAssets] = useState<QEngineAssetRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [graphRevision, setGraphRevision] = useState<number | null>(null);
  const [legacyEntries, setLegacyEntries] = useState<string[]>([]);
  const [legacySelections, setLegacySelections] = useState<Record<number, string>>({});
  const abortRef = useRef<AbortController | null>(null);
  const pendingDownloadUrlsRef = useRef<Map<string, number>>(new Map());
  const [midiEvents, setMidiEvents] = useState<MidiNoteTuple[] | null>(null);
  const [midiPlaying, setMidiPlaying] = useState(false);
  const midiPlaybackRef = useRef<{ stop: () => void } | null>(null);
  const midiStopTimerRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!projectId) return;
    try {
      const [nextAssets, estimate, graph] = await Promise.all([
        listStoredAssets(projectId),
        getAssetStorageEstimate(),
        getStoredProjectGraph(projectId),
      ]);
      setAssets(nextAssets);
      setStorage(estimate);
      setGraphRevision(graph?.revision ?? 0);
      setLegacyEntries(graph?.assetManifest.legacyEntries || []);
      setLegacySelections({});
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

  const stopMidiPlayback = useCallback(() => {
    if (midiStopTimerRef.current !== null) window.clearTimeout(midiStopTimerRef.current);
    midiStopTimerRef.current = null;
    midiPlaybackRef.current?.stop();
    midiPlaybackRef.current = null;
    setMidiPlaying(false);
  }, []);

  const playMidiPreview = useCallback(() => {
    if (!midiEvents?.length) return;
    stopMidiPlayback();
    try {
      // Keep the preview responsive on low-memory devices and bound scheduled audio.
      const previewEvents: MidiNoteTuple[] = midiEvents
        .filter(([start]) => Number.isFinite(start) && start >= 0 && start < 30)
        .slice(0, 128)
        .map(([start, note, duration, velocity]) => [
          start,
          note,
          Math.max(0.05, Math.min(4, duration, 30 - start)),
          velocity,
        ] as MidiNoteTuple);
      if (previewEvents.length === 0) {
        setError('Tidak ada not yang dapat diputar pada pratinjau ini.');
        return;
      }
      const handle = playMidiEventsWithWebAudio(previewEvents);
      midiPlaybackRef.current = handle;
      setMidiPlaying(true);
      const durationMs = Math.max(...previewEvents.map(([start, , duration]) => (start + duration) * 1000)) + 300;
      midiStopTimerRef.current = window.setTimeout(() => {
        if (midiPlaybackRef.current === handle) {
          handle.stop();
          midiPlaybackRef.current = null;
          setMidiPlaying(false);
        }
        midiStopTimerRef.current = null;
      }, Math.min(30_500, Math.max(300, durationMs)));
    } catch {
      setError('Browser tidak dapat memutar pratinjau MIDI ini.');
      setMidiPlaying(false);
    }
  }, [midiEvents, stopMidiPlayback]);


  useEffect(() => {
    let active = true;
    setMidiEvents(null);
    stopMidiPlayback();
    if (!projectId || selected?.kind !== 'midi') {
      return () => { active = false; };
    }
    void getStoredAsset(projectId, selected.id).then(async (stored) => {
      if (!stored) throw new Error('MIDI_ASSET_NOT_FOUND');
      const bytes = new Uint8Array(await stored.blob.arrayBuffer());
      const parsed = parseMidiSmf(bytes);
      if (!parsed?.events.length) throw new Error('MIDI_PREVIEW_UNAVAILABLE');
      if (active) setMidiEvents(parsed.events);
    }).catch(() => {
      if (active) setError('Pratinjau MIDI tidak tersedia untuk file ini.');
    });
    return () => {
      active = false;
      stopMidiPlayback();
    };
  }, [projectId, selected?.id, selected?.kind, stopMidiPlayback]);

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

  const importFiles = async (files: FileList | readonly File[] | null, source: QEngineAssetSource = 'user-import') => {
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
        const storedBytes = (parsed.normalizedBytes || new Uint8Array(fileBuffer)).slice();
        const storedBuffer = storedBytes.buffer as ArrayBuffer;
        const kind: QEngineAssetKind = parsed.kind;
        const id = createAssetId();
        const record: QEngineAssetRecord = {
          id,
          name: parsed.name,
          path: `assets/${kind}/${id}.${parsed.format}`,
          kind,
          format: parsed.format as QEngineAssetFormat,
          mimeType: parsed.mimeType,
          sizeBytes: storedBytes.byteLength,
          sha256: await sha256Hex(storedBuffer),
          importedAt: new Date().toISOString(),
          source,
          validation: 'partial',
          preview: kind === 'midi'
            ? { available: false, mode: 'none', reason: 'Data event MIDI; pemutar belum diaktifkan.' }
            : { available: true, mode: kind === 'image' ? 'image' : 'audio' },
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
        const safeBlob = new Blob([storedBuffer], { type: parsed.mimeType });
        try {
          await saveStoredAsset(projectId, record, safeBlob, { signal: controller.signal });
          imported += 1;
          knownChecksums.add(record.sha256);
        } catch (cause) {
          if (cause instanceof Error && cause.message === 'ASSET_DUPLICATE_CHECKSUM') {
            duplicates += 1;
            setProgress(`Duplikat dilewati: ${file.name}`);
            continue;
          }
          throw cause;
        }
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

  const saveInspectorAsset = async (asset: BundledGameAsset) => {
    if (!projectId || busy) return;
    const bytes = dataUrlToBytes(asset.dataUrl);
    if (!bytes?.byteLength) {
      setError('ASSET_STORAGE_RECORD_INVALID');
      return;
    }
    const file = new File([bytes.slice().buffer as ArrayBuffer], asset.name, { type: asset.mimeType });
    await importFiles([file], 'generated');
  };

  const importBundle = async (file: File | null) => {
    if (!projectId || !file || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError('');
    setProgress('Memeriksa struktur ZIP sebelum ekstraksi…');
    try {
      const parsed = await parseProjectAssetBundle(file, { signal: controller.signal });
      if (controller.signal.aborted) throw new Error('ASSET_BUNDLE_ABORTED');

      const existing = await listStoredAssets(projectId);
      const existingById = new Map(existing.map((asset) => [asset.id, asset]));
      const knownChecksums = new Set(existing.map((asset) => asset.sha256));
      const entries: Array<{ asset: QEngineAssetRecord; blob: Blob }> = [];
      let duplicates = 0;

      for (let index = 0; index < parsed.files.length; index += 1) {
        if (controller.signal.aborted) throw new Error('ASSET_BUNDLE_ABORTED');
        const item = parsed.files[index];
        const sameId = existingById.get(item.asset.id);
        if (sameId) {
          if (sameId.sha256 !== item.asset.sha256) throw new Error('ASSET_BUNDLE_ID_COLLISION');
          duplicates += 1;
          continue;
        }
        if (knownChecksums.has(item.asset.sha256)) {
          duplicates += 1;
          continue;
        }
        entries.push({ asset: item.asset, blob: item.blob });
        knownChecksums.add(item.asset.sha256);
        setProgress(`Menyiapkan aset bundle ${index + 1}/${parsed.files.length}: ${item.asset.name}`);
      }

      if (entries.length > 0) {
        setProgress(`Menyimpan ${entries.length} aset dalam satu transaksi IndexedDB…`);
        await saveStoredAssets(projectId, entries, { signal: controller.signal });
      }
      setProgress(`Impor bundle selesai: ${entries.length} aset baru, ${duplicates} duplikat dilewati. Tidak ada penulisan parsial.`);
      await refresh();
    } catch (cause) {
      if (controller.signal.aborted) setProgress('Impor bundle dibatalkan; batch tidak disimpan.');
      else {
        setError(errorMessage(cause));
        setProgress('');
      }
      await refresh();
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const importGraphBundle = async (file: File | null) => {
    if (!projectId || !file || busy) return;
    if (!window.confirm('Impor graph akan mengganti dokumen scene/map/level proyek ini dan menambahkan aset yang belum ada. Lanjutkan?')) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError('');
    setProgress('Memeriksa graph ZIP, manifest, referensi, CRC dan SHA-256 sebelum penyimpanan…');
    try {
      const parsed = await parseProjectGraphBundle(file, { signal: controller.signal });
      if (controller.signal.aborted) throw new Error('PROJECT_GRAPH_BUNDLE_ABORTED');
      if (parsed.graph.projectId !== projectId) throw new Error('PROJECT_GRAPH_PROJECT_MISMATCH');

      const [existing, current] = await Promise.all([
        listStoredAssets(projectId),
        getStoredProjectGraph(projectId),
      ]);
      const existingById = new Map(existing.map((asset) => [asset.id, asset]));
      const additions: Array<{ asset: QEngineAssetRecord; blob: Blob }> = [];
      let duplicates = 0;
      for (const item of parsed.files) {
        if (controller.signal.aborted) throw new Error('PROJECT_GRAPH_BUNDLE_ABORTED');
        const sameId = existingById.get(item.asset.id);
        if (sameId) {
          if (sameId.sha256 !== item.asset.sha256 || sameId.path !== item.asset.path
            || sameId.name !== item.asset.name || sameId.kind !== item.asset.kind
            || sameId.format !== item.asset.format || sameId.mimeType !== item.asset.mimeType
            || sameId.sizeBytes !== item.asset.sizeBytes) {
            throw new Error('PROJECT_GRAPH_BUNDLE_ID_COLLISION');
          }
          duplicates += 1;
        } else {
          additions.push(item);
        }
      }

      if (additions.length > 0) {
        setProgress(`Menyimpan ${additions.length} aset graph dalam satu transaksi IndexedDB…`);
        await saveStoredAssets(projectId, additions, { signal: controller.signal });
      }
      try {
        if (controller.signal.aborted) throw new Error('PROJECT_GRAPH_BUNDLE_ABORTED');
        const updatedAt = new Date().toISOString();
        const mergedAssets = parsed.graph.assetManifest.assets.map((asset) => existingById.get(asset.id) || asset);
        const saved = await saveStoredProjectGraph({
          ...parsed.graph,
          updatedAt,
          revision: current?.revision || 0,
          assetManifest: {
            ...parsed.graph.assetManifest,
            updatedAt,
            assets: mergedAssets,
          },
        }, { expectedRevision: current?.revision || 0 });
        setGraphRevision(saved.revision);
      } catch (cause) {
        const rollback = await Promise.allSettled(additions.map((item) => deleteStoredAsset(projectId, item.asset.id)));
        if (rollback.some((result) => result.status === 'rejected')) {
          throw new Error('PROJECT_GRAPH_IMPORT_ROLLBACK_FAILED');
        }
        throw cause;
      }

      setProgress(`Impor graph selesai: ${additions.length} aset baru, ${duplicates} aset yang sudah ada digunakan. Graph tersimpan revision ${(current?.revision || 0) + 1}.`);
      await refresh();
    } catch (cause) {
      if (controller.signal.aborted) setProgress('Impor graph dibatalkan; batch aset tidak dipertahankan.');
      else {
        setError(errorMessage(cause));
        setProgress('');
      }
      await refresh();
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const saveProjectGraphSnapshot = async () => {
    if (!projectId || busy) return;
    setBusy(true);
    setError('');
    setProgress('Memvalidasi aset dan menyimpan snapshot graph proyek…');
    try {
      const [records, current] = await Promise.all([
        listStoredAssets(projectId),
        getStoredProjectGraph(projectId),
      ]);
      const updatedAt = new Date().toISOString();
      const assetManifest = migrateProjectGameReferences({
        schemaVersion: 'qengine.assets/v1',
        projectId,
        updatedAt,
        assets: records,
        references: current?.assetManifest.references.filter((reference) => reference.ownerType === 'game') || [],
        ...(current?.assetManifest.legacyEntries ? { legacyEntries: current.assetManifest.legacyEntries } : {}),
      }, gameId, current && hasMigratedLegacyGameAssetReferences(current.assetManifest) ? undefined : legacyAssetManifest, updatedAt);
      const graph = await saveStoredProjectGraph({
        schemaVersion: 'qengine.project-graph/v1',
        projectId,
        name: current?.name || `Project ${projectId}`,
        createdAt: current?.createdAt || updatedAt,
        updatedAt,
        revision: current?.revision || 0,
        documents: current?.documents || [],
        assetManifest,
      }, { expectedRevision: current?.revision || 0 });
      setGraphRevision(graph.revision);
      setLegacyEntries(graph.assetManifest.legacyEntries || []);
      setLegacySelections({});
      const unresolvedLegacy = assetManifest.legacyEntries?.length || 0;
      const migratedLegacy = new Set(assetManifest.references
        .filter((reference) => reference.ownerType === 'game' && reference.role === 'legacy-manifest')
        .map((reference) => reference.assetId)).size;
      setProgress(`Snapshot graph tersimpan · revision ${graph.revision} · ${records.length} aset · ${migratedLegacy} referensi aset lama dipetakan. ${unresolvedLegacy > 0 ? `${unresolvedLegacy} nama aset lama belum cocok dan dipertahankan untuk perbaikan.` : ''}`);
    } catch (cause) {
      setError(errorMessage(cause));
      setProgress('');
    } finally {
      setBusy(false);
    }
  };


  const repairLegacyReference = async (entry: string, index: number) => {
    const assetId = legacySelections[index];
    if (!projectId || !gameId || !assetId || busy) return;
    setBusy(true);
    setError('');
    setProgress('Memvalidasi pilihan dan memperbaiki referensi aset lama…');
    try {
      const current = await getStoredProjectGraph(projectId);
      if (!current) throw new Error('PROJECT_GRAPH_NOT_FOUND');
      const updatedAt = new Date().toISOString();
      const assetManifest = resolveLegacyGameAssetReference(
        current.assetManifest,
        gameId,
        entry,
        assetId,
        updatedAt,
      );
      const saved = await saveStoredProjectGraph({
        ...current,
        updatedAt,
        assetManifest,
      }, { expectedRevision: current.revision });
      setGraphRevision(saved.revision);
      setProgress(`Referensi "${entry}" berhasil dihubungkan ke aset proyek · revision ${saved.revision}.`);
      onRepairLegacyAssetReference?.(entry);
      await refresh();
    } catch (cause) {
      setError(errorMessage(cause));
      setProgress('');
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const exportBundle = async () => {
    if (!projectId || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError('');
    setProgress('Memverifikasi aset lokal sebelum membuat bundle…');
    try {
      const records = await listStoredAssets(projectId);
      const blobs = new Map<string, Blob>();
      for (let index = 0; index < records.length; index += 1) {
        if (controller.signal.aborted) throw new Error('ASSET_BUNDLE_ABORTED');
        const stored = await getStoredAsset(projectId, records[index].id);
        if (!stored) throw new Error('ASSET_STORAGE_RECORD_CORRUPT');
        blobs.set(stored.asset.id, stored.blob);
        setProgress(`Memverifikasi ${index + 1}/${records.length}: ${stored.asset.name}`);
      }

      const manifest = {
        schemaVersion: 'qengine.assets/v1' as const,
        projectId,
        updatedAt: new Date().toISOString(),
        assets: records,
        references: [],
      };
      const archive = await createProjectAssetBundle(manifest, blobs, { signal: controller.signal });
      if (controller.signal.aborted) throw new Error('ASSET_BUNDLE_ABORTED');

      const url = URL.createObjectURL(archive);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `qengine-assets-${projectId}.zip`;
      const timerId = window.setTimeout(() => {
        pendingDownloadUrlsRef.current.delete(url);
        URL.revokeObjectURL(url);
      }, 30_000);
      pendingDownloadUrlsRef.current.set(url, timerId);
      anchor.click();
      setProgress(`Bundle ZIP berhasil dibuat (${formatBytes(archive.size)}). Batas bundle aset ${formatBytes(MAX_PROJECT_ASSET_BUNDLE_BYTES)}.`);
    } catch (cause) {
      if (controller.signal.aborted) setProgress('Ekspor bundle dibatalkan.');
      else {
        setError(errorMessage(cause));
        setProgress('');
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const exportGraphBundle = async () => {
    if (!projectId || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError('');
    setProgress('Memverifikasi dokumen graph dan Blob aset sebelum ekspor ZIP…');
    try {
      const [records, current] = await Promise.all([
        listStoredAssets(projectId),
        getStoredProjectGraph(projectId),
      ]);
      const blobs = new Map<string, Blob>();
      for (let index = 0; index < records.length; index += 1) {
        if (controller.signal.aborted) throw new Error('PROJECT_GRAPH_BUNDLE_ABORTED');
        const stored = await getStoredAsset(projectId, records[index].id);
        if (!stored) throw new Error('ASSET_STORAGE_RECORD_CORRUPT');
        blobs.set(stored.asset.id, stored.blob);
        setProgress(`Memverifikasi graph dan aset ${index + 1}/${records.length}: ${stored.asset.name}`);
      }
      const updatedAt = new Date().toISOString();
      const assetManifest = migrateProjectGameReferences({
        schemaVersion: 'qengine.assets/v1',
        projectId,
        updatedAt,
        assets: records,
        references: current?.assetManifest.references.filter((reference) => reference.ownerType === 'game') || [],
        ...(current?.assetManifest.legacyEntries ? { legacyEntries: current.assetManifest.legacyEntries } : {}),
      }, gameId, current && hasMigratedLegacyGameAssetReferences(current.assetManifest) ? undefined : legacyAssetManifest, updatedAt);
      const graph = {
        schemaVersion: 'qengine.project-graph/v1' as const,
        projectId,
        name: current?.name || `Project ${projectId}`,
        createdAt: current?.createdAt || updatedAt,
        updatedAt,
        revision: current?.revision || 0,
        documents: current?.documents || [],
        assetManifest,
      };
      const archive = await createProjectGraphBundle(graph, blobs, { signal: controller.signal });
      if (controller.signal.aborted) throw new Error('PROJECT_GRAPH_BUNDLE_ABORTED');
      const url = URL.createObjectURL(archive);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `qengine-project-${projectId}.zip`;
      const timerId = window.setTimeout(() => {
        pendingDownloadUrlsRef.current.delete(url);
        URL.revokeObjectURL(url);
      }, 30_000);
      pendingDownloadUrlsRef.current.set(url, timerId);
      anchor.click();
      setProgress(`Graph proyek dan ${records.length} aset berhasil diekspor (${formatBytes(archive.size)}).`);
    } catch (cause) {
      if (controller.signal.aborted) setProgress('Ekspor graph dibatalkan.');
      else {
        setError(errorMessage(cause));
        setProgress('');
      }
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
      const graph = await getStoredProjectGraph(projectId);
      const isReferenced = graph?.documents.some((document) => document.assetIds.includes(selected.id))
        || graph?.assetManifest.references.some((reference) => reference.assetId === selected.id);
      if (isReferenced) throw new Error('PROJECT_GRAPH_ASSET_IN_USE');
      let updatedGraph: Awaited<ReturnType<typeof saveStoredProjectGraph>> | null = null;
      if (graph?.assetManifest.assets.some((asset) => asset.id === selected.id)) {
        const updatedAt = new Date().toISOString();
        updatedGraph = await saveStoredProjectGraph({
          ...graph,
          updatedAt,
          assetManifest: {
            ...graph.assetManifest,
            updatedAt,
            assets: graph.assetManifest.assets.filter((asset) => asset.id !== selected.id),
          },
        }, { expectedRevision: graph.revision });
        setGraphRevision(updatedGraph.revision);
      }
      try {
        await deleteStoredAsset(projectId, selected.id);
      } catch (cause) {
        if (graph && updatedGraph) {
          try {
            const restored = await saveStoredProjectGraph({
              ...graph,
              revision: updatedGraph.revision,
            }, { expectedRevision: updatedGraph.revision });
            setGraphRevision(restored.revision);
          } catch {
            throw new Error('PROJECT_GRAPH_DELETE_ROLLBACK_FAILED');
          }
        }
        throw cause;
      }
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
    <section data-testid="project-asset-library" className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0e1625]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Pustaka Aset Proyek</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Penyimpanan lokal terpisah per proyek · maksimal 200 aset / 200 MB; batas impor 10 MB per file.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#a4f36c] px-3 text-xs font-bold text-[#09121e]">
            Tambah aset
            <input className="hidden" type="file" multiple accept={PROJECT_ASSET_LIBRARY_ACCEPT} disabled={busy}
              onChange={(event) => { void importFiles(event.target.files); event.currentTarget.value = ''; }} />
          </label>
          <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700">
            Impor aset ZIP
            <input className="hidden" type="file" accept=".zip,application/zip" disabled={busy}
              onChange={(event) => { void importBundle(event.target.files?.[0] || null); event.currentTarget.value = ''; }} />
          </label>
          <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-indigo-400 px-3 text-xs font-semibold dark:border-indigo-700">
            Impor graph ZIP
            <input className="hidden" type="file" accept=".zip,application/zip" disabled={busy}
              onChange={(event) => { void importGraphBundle(event.target.files?.[0] || null); event.currentTarget.value = ''; }} />
          </label>
          <button type="button" onClick={() => { void saveProjectGraphSnapshot(); }} disabled={busy}
            className="min-h-10 rounded-lg border border-emerald-500 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-700">
            Simpan graph
          </button>
          <button type="button" onClick={() => { void exportBundle(); }} disabled={busy}
            className="min-h-10 rounded-lg border border-slate-300 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700">
            Ekspor aset ZIP
          </button>
          <button type="button" onClick={() => { void exportGraphBundle(); }} disabled={busy}
            className="min-h-10 rounded-lg border border-indigo-400 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-700">
            Ekspor graph ZIP
          </button>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Format aktif: PNG, WebP, GIF, SVG, MP3, OGG, WAV, AAC, dan MIDI. MIDI disimpan sebagai data musik; pemutaran langsung belum tersedia.</p>

      {pendingAssets.length > 0 && (
        <section data-testid="inspector-pending-assets" className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900 dark:bg-indigo-950/20">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Aset dari Inspector ({pendingAssets.length})</h3>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">Aset hasil generasi atau inspeksi masih bersifat sementara. Simpan secara eksplisit ke pustaka proyek agar tetap tersedia setelah halaman dimuat ulang.</p>
          <ul className="mt-2 space-y-2">
            {pendingAssets.map((asset) => {
              const supported = (PROJECT_ASSET_LIBRARY_ACCEPT.split(',').some((extension) => extension === `.${asset.format}`));
              return (
                <li key={asset.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-all text-[11px] font-medium text-slate-700 dark:text-slate-200">{asset.name} · {asset.format.toUpperCase()} · {formatBytes(asset.byteLength)}</span>
                  <button type="button" onClick={() => void saveInspectorAsset(asset)} disabled={busy || !supported}
                    className="min-h-9 shrink-0 rounded-lg border border-indigo-400 px-3 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-700">
                    {supported ? `Simpan ${asset.name} ke pustaka` : 'Format belum didukung'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {legacyEntries.length > 0 && (
        <section data-testid="legacy-asset-repair" aria-labelledby="legacy-asset-repair-title"
          className="mt-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/20">
          <h3 id="legacy-asset-repair-title" className="text-xs font-bold text-amber-900 dark:text-amber-100">
            Referensi aset lama perlu diperbaiki ({legacyEntries.length})
          </h3>
          <p className="mt-1 text-[11px] text-amber-900/80 dark:text-amber-100/80">
            Nama berikut tidak dapat dipetakan secara otomatis karena aset tidak ditemukan atau memiliki lebih dari satu kecocokan.
            Data tetap dipertahankan. Pilih aset proyek yang benar untuk menghubungkannya.
          </p>
          {!gameId && <p className="mt-2 text-[11px] text-rose-700 dark:text-rose-300">Game pemilik tidak tersedia. Buka kembali game asal untuk memperbaiki referensi.</p>}
          <ul className="mt-3 space-y-2">
            {legacyEntries.map((entry, index) => (
              <li key={`${entry}-${index}`} className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-center">
                <span className="break-all text-xs font-medium text-slate-800 dark:text-slate-100">{entry}</span>
                <select aria-label={`Aset pengganti untuk ${entry}`} value={legacySelections[index] || ''}
                  disabled={busy || !gameId || assets.length === 0}
                  onChange={(event) => setLegacySelections((current) => ({ ...current, [index]: event.target.value }))}
                  className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                  <option value="">Pilih aset yang benar</option>
                  {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name} · {asset.format.toUpperCase()}</option>)}
                </select>
                <button type="button" onClick={() => { void repairLegacyReference(entry, index); }}
                  disabled={busy || !gameId || !legacySelections[index] || assets.length === 0}
                  className="min-h-10 rounded-lg border border-amber-500 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-700">
                  Hubungkan
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {progress && <p role="status" className="mt-3 text-xs text-slate-600 dark:text-slate-300">{progress}</p>}
      {busy && <button type="button" onClick={() => abortRef.current?.abort()} className="mt-2 min-h-9 rounded-lg border border-amber-500 px-3 text-xs font-semibold">Batalkan proses</button>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      <p className="mt-2 text-[11px] text-slate-500">Graph proyek: {graphRevision === null ? 'belum diperiksa' : graphRevision === 0 ? 'belum disimpan' : `tersimpan · revision ${graphRevision}`} · metadata disimpan terpisah dari Blob aset.</p>
      {storage && <p className="mt-2 text-[11px] text-slate-500">Estimasi penggunaan origin: {formatBytes(storage.usage)} / {formatBytes(storage.quota)} (indikatif browser).</p>}
      <ProjectWorldDocumentsEditor projectId={projectId} revisionSignal={graphRevision} onRevisionChange={setGraphRevision} />
      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="min-h-24 rounded-xl border border-slate-200 dark:border-slate-800">
          {assets.length === 0 ? <p className="p-4 text-xs text-slate-500">Belum ada aset pada proyek ini.</p> : (
            <ul data-testid="project-asset-library-list" className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {assets.map((asset) => (
                <li key={asset.id} data-testid="project-asset-record" data-asset-source={asset.source}>
                  <button type="button" onClick={() => setSelectedId(asset.id)} aria-pressed={selectedId === asset.id}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left ${selectedId === asset.id ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-900'}`}>
                    <span className="min-w-0"><span className="block truncate text-xs font-semibold">{asset.name}</span><span className="block text-[10px] text-slate-500">{asset.format.toUpperCase()} · {formatBytes(asset.sizeBytes)}</span></span>
                    <span className="shrink-0 text-[10px] text-slate-500">{asset.kind === 'image' ? 'Gambar' : asset.kind === 'audio' ? 'Audio' : asset.kind === 'midi' ? 'Musik MIDI' : 'Data'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div data-testid="project-asset-preview" className="min-h-32 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          {selected ? <>
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{selected.name}</h3><p className="text-[10px] text-slate-500">{selected.format.toUpperCase()} · {formatBytes(selected.sizeBytes)}</p></div><div className="flex gap-2"><button type="button" onClick={() => { void downloadSelected(); }} className="min-h-9 rounded-lg border px-3 text-xs font-semibold">Unduh</button><button type="button" onClick={() => { void removeSelected(); }} className="min-h-9 rounded-lg border border-rose-300 px-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300">Hapus</button></div></div>
            {previewUrl && selected.kind === 'image' && <img src={previewUrl} alt={selected.name} onError={() => setError("Browser gagal mendekode pratinjau gambar. File tetap tersimpan; unduh untuk pemeriksaan lanjutan.")} className="mt-3 max-h-52 max-w-full rounded-lg object-contain" />}
            {previewUrl && selected.kind === 'audio' && <audio className="mt-3 w-full" controls preload="metadata" src={previewUrl} onError={() => setError("Browser gagal mendekode audio ini. File tetap tersimpan; coba pemutar lain.")} />}
            {selected.kind === 'midi' && <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
              <p className="text-xs text-slate-600 dark:text-slate-300">Pratinjau nada sintetis sederhana · maksimal 30 detik.</p>
              <button type="button" onClick={midiPlaying ? stopMidiPlayback : playMidiPreview} disabled={!midiEvents?.length}
                className="mt-3 min-h-10 rounded-lg border border-emerald-600 px-4 text-xs font-semibold text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300">
                {midiPlaying ? 'Hentikan pratinjau' : midiEvents ? 'Putar pratinjau' : 'Memuat pratinjau…'}
              </button>
            </div>}
            {selected.kind === 'project' && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">Manifest JSON project: berisi metadata dan referensi aset, bukan media yang dapat diputar. Gunakan Unduh untuk memeriksa berkas.</p>}
          </> : <p className="text-xs text-slate-500">Pilih aset untuk melihat pratinjau dan tindakan.</p>}
        </div>
      </div>
    </section>
  );
};
