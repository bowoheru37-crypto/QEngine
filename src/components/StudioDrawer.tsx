import { useState } from 'react';
import { Archive, Check, CloudUpload, Copy, Download, Film, Gamepad2, Globe, HardDrive, KeyRound, LogOut, Maximize2, Monitor, Moon, RefreshCw, Smartphone, Sun, Trash2, User, Volume2, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { GeneratedGame } from '../types/game';

export interface SavedGameItem { key: string; cloudId?: string; game: GeneratedGame; }
export interface StudioDrawerApiKeyMeta {
  keyPrefix: string;
  keyLast4: string;
  keyVersion: number;
  apiKey?: string;
}
export interface StudioDrawerProps {
  isWorkspace: boolean; activeGame: GeneratedGame; ttsLoading: boolean; savingCloud: boolean; cloudPublicOnSave: boolean;
  savedPlayList: SavedGameItem[]; user: FirebaseUser | null;
  sessionAccountLabel?: string | null;
  dark: boolean;
  loggingOut?: boolean;
  userApiKeyMeta?: StudioDrawerApiKeyMeta | null;
  onClose: () => void; onFullscreen: () => void; onDownloadGodot: () => void; onDownloadHtml: () => void;
  onDownloadPwa?: () => void; onDownloadWebAv?: () => void; onDownloadDesktop?: () => void; onDownloadCapacitor?: () => void;
  onGenerateTts: () => void; onToggleCloudPublicOnSave: () => void; onSaveCloud: () => void; onLoadStarter: () => void;
  onPlaySaved: (game: GeneratedGame) => void; onDeleteCloud: (id: string) => void;
  onShowProof: () => void; onToggleTheme: () => void; onLogin: () => void; onLogout: () => void;
  onRotateApiKey?: () => void;
  onOpenGoogleDrive?: () => void;
}

export function StudioDrawer(props: StudioDrawerProps) {
  const { isWorkspace, activeGame, ttsLoading, savingCloud, cloudPublicOnSave, savedPlayList, user, sessionAccountLabel, dark, userApiKeyMeta } = props;
  const effectiveAccountLabel = user?.displayName || user?.email || sessionAccountLabel || '';
  const [copiedKey, setCopiedKey] = useState(false);

  const handleCopySessionKey = async () => {
    if (!userApiKeyMeta?.apiKey) return;
    try {
      await navigator.clipboard.writeText(userApiKeyMeta.apiKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="fixed inset-0 bg-black/50" onClick={props.onClose} aria-label="Tutup menu" />
      <aside className="relative z-10 w-80 max-w-[85vw] h-full min-h-0 bg-white dark:bg-[#0e1625] border-l border-slate-200 dark:border-slate-800 p-4 flex flex-col overflow-hidden">
        <div className="space-y-5 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <span className="font-bold text-sm">Menu Studio</span>
            <button type="button" onClick={props.onClose} aria-label="Tutup menu" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-5 h-5" /></button>
          </div>
          {isWorkspace && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">Aksi Game Ini</div>
              <button type="button" onClick={props.onFullscreen} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Maximize2 className="w-4 h-4" /><span>Layar Penuh</span></button>
              <button type="button" disabled={!activeGame.godotProject || !activeGame.godotMainScene || !activeGame.godotMainScript} title={!activeGame.godotProject ? 'Pilih Godot 4 Web sebagai target ekspor untuk membuat paket Godot.' : 'Unduh proyek Godot 4 Web'} onClick={props.onDownloadGodot} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"><Archive className="w-4 h-4" /><span>Unduh Proyek Godot 4 (.zip)</span></button>
              <button type="button" onClick={props.onDownloadHtml} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="w-4 h-4" /><span>Unduh HTML5 (.html)</span></button>
              {props.onDownloadPwa && (
                <button type="button" onClick={props.onDownloadPwa} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Globe className="w-4 h-4" /><span>Ekspor PWA Bundle (.zip)</span></button>
              )}
              {props.onDownloadWebAv && (
                <button type="button" onClick={props.onDownloadWebAv} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="w-4 h-4" /><span>Ekspor Web AV Multi-File (.zip)</span></button>
              )}
              {props.onDownloadDesktop && (
                <button type="button" onClick={props.onDownloadDesktop} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Monitor className="w-4 h-4" /><span>Ekspor Desktop Electron/Tauri (.zip)</span></button>
              )}
              {props.onDownloadCapacitor && (
                <button type="button" onClick={props.onDownloadCapacitor} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Smartphone className="w-4 h-4" /><span>Ekspor Android Capacitor (.zip)</span></button>
              )}
              <button type="button" disabled={ttsLoading} onClick={props.onGenerateTts} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Volume2 className="w-4 h-4" /><span>Putar Suara Intro</span></button>
              <button type="button" disabled={savingCloud} onClick={props.onSaveCloud} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><CloudUpload className="w-4 h-4" /><span>{savingCloud ? 'Menyimpan...' : 'Simpan ke Cloud'}</span></button>
              <label className="min-h-[36px] px-3 rounded-lg flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60">
                <input
                  type="checkbox"
                  checked={cloudPublicOnSave}
                  onChange={props.onToggleCloudPublicOnSave}
                  className="accent-[#a4f36c]"
                />
                <span>Publikasikan ke Community Arcade</span>
              </label>
            </div>
          )}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">Game Siap Dimainkan</div>
            <button type="button" onClick={props.onLoadStarter} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-left"><Gamepad2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-[#a4f36c]" /><span className="truncate">Orbital Core Defender</span></button>
            {savedPlayList.slice(0, 6).map((item) => (
              <div key={item.key} className="flex items-center gap-1">
                <button type="button" onClick={() => props.onPlaySaved(item.game)} className="flex-1 min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-left min-w-0"><Gamepad2 className="w-4 h-4 shrink-0 text-slate-400" /><span className="truncate">{item.game.title}</span></button>
                {item.cloudId && <button type="button" onClick={() => props.onDeleteCloud(item.cloudId!)} aria-label="Hapus game" className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 className="w-4 h-4" /></button>}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 pt-4 shrink-0 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button type="button" onClick={props.onShowProof} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Film className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /><span>Bukti Uji 3D &amp; Video</span></button>
          {props.onOpenGoogleDrive && (
            <button type="button" onClick={props.onOpenGoogleDrive} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><HardDrive className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /><span>Backup Google Drive</span></button>
          )}
          <button type="button" onClick={props.onToggleTheme} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}<span>{dark ? 'Mode Terang' : 'Mode Gelap'}</span></button>
          {user && userApiKeyMeta && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-[#a4f36c]" />
                  <span>API Key Pribadi</span>
                </span>
                <span>v{userApiKeyMeta.keyVersion}</span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <code className="text-[11px] font-mono truncate text-slate-700 dark:text-slate-200">
                  {userApiKeyMeta.keyPrefix}••••{userApiKeyMeta.keyLast4}
                </code>
                <div className="flex items-center gap-1 shrink-0">
                  {userApiKeyMeta.apiKey && (
                    <button
                      type="button"
                      onClick={() => void handleCopySessionKey()}
                      aria-label="Salin API key sesi"
                      title="Salin API key sesi"
                      className="min-h-[32px] min-w-[32px] grid place-items-center rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#a4f36c]"
                    >
                      {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#a4f36c]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  {props.onRotateApiKey && (
                    <button
                      type="button"
                      onClick={props.onRotateApiKey}
                      aria-label="Rotasi API key pribadi"
                      title="Buat ulang API key baru"
                      className="min-h-[32px] min-w-[32px] grid place-items-center rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#a4f36c]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          {(user || effectiveAccountLabel) ? (
            <button
              type="button"
              disabled={props.loggingOut}
              onClick={props.onLogout}
              className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 min-w-0"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="truncate min-w-0 flex-1 text-left">
                {props.loggingOut ? 'Sedang keluar...' : `Keluar (${effectiveAccountLabel || 'Akun'})`}
              </span>
            </button>
          ) : (
            <button type="button" onClick={props.onLogin} className="w-full min-h-[44px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] flex items-center justify-center gap-2 text-sm font-bold"><User className="w-4 h-4" /><span>Masuk Google</span></button>
          )}
        </div>
      </aside>
    </div>
  );
}
export default StudioDrawer;
