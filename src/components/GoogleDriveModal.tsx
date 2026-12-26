import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CloudDownload,
  CloudUpload,
  FileCode2,
  FileJson,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  requestDriveAccessToken,
} from '../firebaseAuth';
import {
  deleteQEngineDriveBackup,
  downloadQEngineDriveBackupText,
  DriveAuthError,
  listQEngineDriveBackups,
  sanitizeDriveFilename,
  uploadQEngineDriveBackup,
  type QEngineDriveBackupFile,
  type QEngineDriveBackupKind,
} from '../lib/googleDrive';
import type { GeneratedGame } from '../types/game';
import type { UniversalGameDnaDocument } from '../lib/workspaceAdapter';
import type { QEngineWorldDocumentV1 } from '../lib/worldDocuments';

export interface GoogleDriveProjectSnapshot {
  version: 1;
  savedAt: string;
  game: GeneratedGame;
  worldDocuments?: QEngineWorldDocumentV1[];
  dna?: UniversalGameDnaDocument | null;
}

export interface GoogleDriveModalProps {
  open: boolean;
  activeGame: GeneratedGame;
  activeWorldDocuments?: QEngineWorldDocumentV1[];
  activeDna?: UniversalGameDnaDocument | null;
  onClose: () => void;
  onRestoreProject: (snapshot: GoogleDriveProjectSnapshot) => void;
  onNotify: (kind: 'ok' | 'err', message: string) => void;
}

type PendingAction =
  | { type: 'delete'; file: QEngineDriveBackupFile }
  | { type: 'overwrite'; file: QEngineDriveBackupFile };

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatModifiedTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildPayloadForKind(
  kind: QEngineDriveBackupKind,
  activeGame: GeneratedGame,
  activeWorldDocuments?: QEngineWorldDocumentV1[],
  activeDna?: UniversalGameDnaDocument | null
): { name: string; mimeType: string; content: string } {
  if (kind === 'html') {
    return {
      name: sanitizeDriveFilename(activeGame.title || 'qengine-game', '.html'),
      mimeType: 'text/html',
      content: activeGame.htmlGame || '<!doctype html><html><body></body></html>',
    };
  }
  if (kind === 'dna') {
    return {
      name: sanitizeDriveFilename(activeGame.title || 'qengine-game', '.dna.json'),
      mimeType: 'application/json',
      content: JSON.stringify(
        activeDna || {
          version: '1.0',
          title: activeGame.title,
          genre: activeGame.genre,
          dimension: activeGame.dimension,
          prompt: activeGame.promptUsed || '',
        },
        null,
        2
      ),
    };
  }
  const snapshot: GoogleDriveProjectSnapshot = {
    version: 1,
    savedAt: new Date().toISOString(),
    game: activeGame,
    worldDocuments: activeWorldDocuments,
    dna: activeDna ?? null,
  };
  return {
    name: sanitizeDriveFilename(activeGame.title || 'qengine-game', '.qengine.json'),
    mimeType: 'application/json',
    content: JSON.stringify(snapshot),
  };
}

export function GoogleDriveModal({
  open,
  activeGame,
  activeWorldDocuments,
  activeDna,
  onClose,
  onRestoreProject,
  onNotify,
}: GoogleDriveModalProps) {
  const [token, setToken] = useState<string | null>(() => getDriveAccessToken());
  const [connecting, setConnecting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [uploadingKind, setUploadingKind] = useState<QEngineDriveBackupKind | null>(null);
  const [files, setFiles] = useState<QEngineDriveBackupFile[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const loadFiles = useCallback(async (accessToken: string) => {
    setLoadingList(true);
    setErrorMessage(null);
    try {
      const list = await listQEngineDriveBackups(accessToken);
      setFiles(list);
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setToken(null);
      }
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal memuat daftar file dari Google Drive.'
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const existingToken = getDriveAccessToken();
    setToken(existingToken);
    if (existingToken) {
      void loadFiles(existingToken);
    } else {
      setFiles([]);
      setErrorMessage(null);
    }
  }, [open, loadFiles]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !connecting && !uploadingKind && !busyFileId) {
        if (pendingAction) {
          setPendingAction(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, connecting, uploadingKind, busyFileId, pendingAction, onClose]);

  if (!open) return null;

  const handleConnectDrive = async () => {
    setConnecting(true);
    setErrorMessage(null);
    try {
      const nextToken = await requestDriveAccessToken();
      setToken(nextToken);
      await loadFiles(nextToken);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menghubungkan Google Drive. Pastikan pop-up diizinkan lalu coba lagi.'
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleCreateBackup = async (kind: QEngineDriveBackupKind) => {
    if (!token) return;
    setUploadingKind(kind);
    setErrorMessage(null);
    try {
      const payload = buildPayloadForKind(kind, activeGame, activeWorldDocuments, activeDna);
      const uploaded = await uploadQEngineDriveBackup(token, {
        ...payload,
        kind,
      });
      setFiles((prev) => [uploaded, ...prev.filter((item) => item.id !== uploaded.id)]);
      onNotify('ok', `Berhasil menyimpan "${uploaded.name}" ke Google Drive.`);
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setToken(null);
      }
      const message =
        error instanceof Error ? error.message : 'Gagal mencadangkan file ke Google Drive.';
      setErrorMessage(message);
      onNotify('err', message);
    } finally {
      setUploadingKind(null);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!token || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setBusyFileId(action.file.id);
    setErrorMessage(null);

    try {
      if (action.type === 'delete') {
        await deleteQEngineDriveBackup(token, action.file.id);
        setFiles((prev) => prev.filter((item) => item.id !== action.file.id));
        onNotify('ok', `Backup "${action.file.name}" dihapus dari Google Drive.`);
      } else {
        const payload = buildPayloadForKind(
          action.file.kind,
          activeGame,
          activeWorldDocuments,
          activeDna
        );
        const updated = await uploadQEngineDriveBackup(token, {
          ...payload,
          name: action.file.name,
          kind: action.file.kind,
          existingFileId: action.file.id,
        });
        setFiles((prev) => [updated, ...prev.filter((item) => item.id !== updated.id)]);
        onNotify('ok', `Backup "${updated.name}" diperbarui di Google Drive.`);
      }
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setToken(null);
      }
      const message =
        error instanceof Error ? error.message : 'Operasi Google Drive gagal dijalankan.';
      setErrorMessage(message);
      onNotify('err', message);
    } finally {
      setBusyFileId(null);
    }
  };

  const handleRestoreOrDownload = async (file: QEngineDriveBackupFile) => {
    if (!token) return;
    setBusyFileId(file.id);
    setErrorMessage(null);
    try {
      const content = await downloadQEngineDriveBackupText(token, file.id);
      if (file.kind === 'project') {
        const parsed = JSON.parse(content) as Partial<GoogleDriveProjectSnapshot>;
        if (!parsed || parsed.version !== 1 || !parsed.game?.htmlGame) {
          throw new Error('Format file backup proyek QEngine tidak valid.');
        }
        onRestoreProject({
          version: 1,
          savedAt: parsed.savedAt || new Date().toISOString(),
          game: parsed.game,
          worldDocuments: parsed.worldDocuments,
          dna: parsed.dna ?? null,
        });
        onNotify('ok', `Proyek "${parsed.game.title || file.name}" dimuat dari Google Drive.`);
        onClose();
        return;
      }

      const blob = new Blob([content], { type: file.mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      onNotify('ok', `File "${file.name}" berhasil diunduh dari Google Drive.`);
    } catch (error) {
      if (error instanceof DriveAuthError) {
        clearDriveAccessToken();
        setToken(null);
      }
      const message =
        error instanceof Error ? error.message : 'Gagal mengambil file dari Google Drive.';
      setErrorMessage(message);
      onNotify('err', message);
    } finally {
      setBusyFileId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
      <button
        type="button"
        aria-label="Tutup Google Drive"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="gdrive-modal-title"
        className="relative z-10 w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-slate-900 dark:text-slate-100 shadow-2xl"
      >
        <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDrive className="w-5 h-5 shrink-0 text-emerald-600 dark:text-[#a4f36c]" />
            <div className="min-w-0">
              <h2 id="gdrive-modal-title" className="text-sm font-bold truncate">
                Backup Google Drive
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Hanya mengakses file yang dibuat oleh aplikasi ini
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2 break-words"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">{errorMessage}</div>
            </div>
          )}

          {pendingAction && (
            <div
              role="alertdialog"
              aria-live="assertive"
              className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-3"
            >
              <p className="text-xs leading-relaxed text-amber-950 dark:text-amber-100 break-words">
                {pendingAction.type === 'delete'
                  ? `Hapus "${pendingAction.file.name}" dari Google Drive? Tindakan ini tidak dapat dibatalkan.`
                  : `Perbarui isi "${pendingAction.file.name}" di Google Drive dengan proyek aktif saat ini?`}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmPendingAction()}
                  className={
                    pendingAction.type === 'delete'
                      ? 'min-h-[40px] px-3 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-500'
                      : 'min-h-[40px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold hover:brightness-95'
                  }
                >
                  {pendingAction.type === 'delete' ? 'Ya, Hapus' : 'Ya, Perbarui'}
                </button>
              </div>
            </div>
          )}

          {!token ? (
            <div className="py-6 px-2 text-center space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Hubungkan akun Google Anda untuk mencadangkan paket game, file HTML5, dan dokumen DNA ke Google Drive dengan aman.
              </p>
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectDrive()}
                className="mx-auto min-h-[44px] px-5 rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-medium inline-flex items-center justify-center gap-3 shadow-xs hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                )}
                <span>{connecting ? 'Menghubungkan...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Simpan Proyek Aktif ({activeGame.title || 'Game'})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(uploadingKind)}
                    onClick={() => void handleCreateBackup('project')}
                    className="min-h-[44px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 disabled:opacity-50"
                  >
                    {uploadingKind === 'project' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4 shrink-0" />}
                    <span>Paket .qengine</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(uploadingKind)}
                    onClick={() => void handleCreateBackup('html')}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {uploadingKind === 'html' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode2 className="w-4 h-4 shrink-0" />}
                    <span>HTML5</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(uploadingKind)}
                    onClick={() => void handleCreateBackup('dna')}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {uploadingKind === 'dna' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4 shrink-0" />}
                    <span>DNA .json</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    File Tersimpan di Google Drive
                  </span>
                  <button
                    type="button"
                    disabled={loadingList}
                    onClick={() => void loadFiles(token)}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                {loadingList ? (
                  <div className="space-y-2" aria-busy="true">
                    {[0, 1].map((idx) => (
                      <div
                        key={idx}
                        className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse"
                      />
                    ))}
                  </div>
                ) : files.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada backup QEngine di Google Drive Anda.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {files.map((file) => {
                      const isBusy = busyFileId === file.id;
                      return (
                        <li
                          key={file.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090d18] p-2.5 flex items-center justify-between gap-2 min-w-0"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">{file.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {file.kind.toUpperCase()} • {formatFileSize(file.sizeBytes)}
                              {file.modifiedTime ? ` • ${formatModifiedTime(file.modifiedTime)}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRestoreOrDownload(file)}
                              title={file.kind === 'project' ? 'Muat proyek ke workspace' : 'Unduh file'}
                              aria-label={file.kind === 'project' ? `Muat ${file.name}` : `Unduh ${file.name}`}
                              className="min-h-[36px] min-w-[36px] grid place-items-center rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#a4f36c] disabled:opacity-50"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudDownload className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingAction({ type: 'overwrite', file })}
                              title="Perbarui dengan proyek aktif"
                              aria-label={`Perbarui ${file.name}`}
                              className="min-h-[36px] min-w-[36px] grid place-items-center rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#a4f36c] disabled:opacity-50"
                            >
                              <CloudUpload className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setPendingAction({ type: 'delete', file })}
                              title="Hapus backup"
                              aria-label={`Hapus ${file.name}`}
                              className="min-h-[36px] min-w-[36px] grid place-items-center rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default GoogleDriveModal;
