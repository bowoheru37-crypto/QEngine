import React from 'react';
import { Archive, CloudUpload, Download, Film, FolderOpen, Gamepad2, LogOut, Maximize2, Moon, Sun, Trash2, User, Volume2, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { GeneratedGame } from '../types/game';

export interface SavedGameItem { key: string; cloudId?: string; game: GeneratedGame; }
export interface StudioDrawerProps {
  isWorkspace: boolean; activeGame: GeneratedGame; ttsLoading: boolean; savingCloud: boolean;
  savedPlayList: SavedGameItem[]; user: FirebaseUser | null; dark: boolean;
  onClose: () => void; onFullscreen: () => void; onDownloadGodot: () => void; onDownloadHtml: () => void;
  onGenerateTts: () => void; onSaveCloud: () => void; onLoadStarter: () => void;
  onPlaySaved: (game: GeneratedGame) => void; onDeleteCloud: (id: string) => void;
  onShowProof: () => void; onShowAssets: () => void; onToggleTheme: () => void; onLogin: () => void; onLogout: () => void;
}

export function StudioDrawer(props: StudioDrawerProps) {
  const { isWorkspace, activeGame, ttsLoading, savingCloud, savedPlayList, user, dark } = props;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="fixed inset-0 bg-black/50" onClick={props.onClose} aria-label="Tutup menu" />
      <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-white dark:bg-[#0e1625] border-l border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between overflow-y-auto">
        <div className="space-y-5">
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
              <button type="button" disabled={ttsLoading} onClick={props.onGenerateTts} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Volume2 className="w-4 h-4" /><span>Putar Suara Intro</span></button>
              <button type="button" disabled={savingCloud} onClick={props.onSaveCloud} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><CloudUpload className="w-4 h-4" /><span>{savingCloud ? 'Menyimpan...' : 'Simpan ke Cloud'}</span></button>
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
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button type="button" onClick={props.onShowAssets} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><FolderOpen className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /><span>Asset Workspace</span></button>
          <button type="button" onClick={props.onShowProof} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><Film className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /><span>Bukti Uji 3D &amp; Video</span></button>
          <button type="button" onClick={props.onToggleTheme} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}<span>{dark ? 'Mode Terang' : 'Mode Gelap'}</span></button>
          {user ? (
            <button type="button" onClick={props.onLogout} className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"><LogOut className="w-4 h-4" /><span className="truncate">Keluar ({user.displayName || 'Akun'})</span></button>
          ) : (
            <button type="button" onClick={props.onLogin} className="w-full min-h-[44px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] flex items-center justify-center gap-2 text-sm font-bold"><User className="w-4 h-4" /><span>Masuk Google</span></button>
          )}
        </div>
      </aside>
    </div>
  );
}
export default StudioDrawer;
