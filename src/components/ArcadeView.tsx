import React, { useMemo, useState } from 'react';
import { Globe, Lock, Play, RefreshCw, Trash2, Trophy, User } from 'lucide-react';
import { cloudDocToGeneratedGame } from '../lib/gameMappers';
import type { CloudGameDoc, GeneratedGame, ScoreEntryDoc } from '../types/game';

interface ArcadeViewProps {
  publicGames: CloudGameDoc[];
  myGames: CloudGameDoc[];
  localDrafts: GeneratedGame[];
  loading: boolean;
  isSignedIn: boolean;
  onPlayGame: (game: GeneratedGame) => void;
  onDeleteCloudGame: (id: string) => void;
  onToggleVisibility?: (id: string, nextPublic: boolean) => Promise<void>;
  onRefresh?: () => Promise<void>;
  onSignIn: () => void;
}

export const ArcadeView: React.FC<ArcadeViewProps> = ({
  publicGames,
  myGames,
  localDrafts,
  loading,
  isSignedIn,
  onPlayGame,
  onDeleteCloudGame,
  onToggleVisibility,
  onRefresh,
  onSignIn,
}) => {
  const [openBoardId, setOpenBoardId] = useState<string | null>(null);
  const [scoresByGame, setScoresByGame] = useState<Record<string, ScoreEntryDoc[]>>({});
  const [loadingBoardId, setLoadingBoardId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'private'>('all');

  const filteredMyGames = useMemo(() => {
    if (visibilityFilter === 'public') return myGames.filter((g) => g.isPublic);
    if (visibilityFilter === 'private') return myGames.filter((g) => !g.isPublic);
    return myGames;
  }, [myGames, visibilityFilter]);

  const toggleLeaderboard = async (gameId: string) => {
    if (openBoardId === gameId) {
      setOpenBoardId(null);
      return;
    }
    setOpenBoardId(gameId);
    if (scoresByGame[gameId]) return;
    setLoadingBoardId(gameId);
    try {
      const { fetchGameLeaderboard } = await import('../lib/gameRepository');
      const rows = await fetchGameLeaderboard(gameId);
      setScoresByGame((prev) => ({ ...prev, [gameId]: rows }));
    } catch {
      setScoresByGame((prev) => ({ ...prev, [gameId]: [] }));
    } finally {
      setLoadingBoardId(null);
    }
  };

  const handleRefreshClick = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Koleksi Game Saya (Firebase Cloud)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simpan game buatan Anda secara privat atau publikasikan ke Community Arcade.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefreshClick()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            )}
            {!isSignedIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[38px] inline-flex items-center gap-2 rounded-lg bg-[#a4f36c] text-[#09121e] px-4 py-2 text-xs font-bold hover:opacity-90"
              >
                <User className="w-3.5 h-3.5" />
                Masuk dengan Google
              </button>
            )}
          </div>
        </div>

        {!isSignedIn ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 text-sm text-slate-600 dark:text-slate-300">
            Login dengan akun Google untuk menyinkronkan game dan rekor skor Anda ke Cloud Firestore secara gratis.
          </div>
        ) : loading ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 text-sm text-slate-500">
            Memuat koleksi cloud...
          </div>
        ) : myGames.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 text-sm text-slate-500 dark:text-slate-400">
            Belum ada game yang disimpan di cloud. Buat game di tab Generator lalu klik &ldquo;Simpan ke Cloud&rdquo;.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter visibilitas koleksi">
              {(
                [
                  ['all', `Semua (${myGames.length})`],
                  ['public', `Publik (${myGames.filter((g) => g.isPublic).length})`],
                  ['private', `Privat (${myGames.filter((g) => !g.isPublic).length})`],
                ] as const
              ).map(([filterKey, label]) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setVisibilityFilter(filterKey)}
                  className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold border ${
                    visibilityFilter === filterKey
                      ? 'border-[#a4f36c] bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {filteredMyGames.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  {visibilityFilter === 'public'
                    ? 'Belum ada game dengan visibilitas Publik di koleksi Anda.'
                    : 'Belum ada game dengan visibilitas Privat di koleksi Anda.'}
                </span>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('all')}
                  className="min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 font-semibold hover:border-[#a4f36c]"
                >
                  Tampilkan Semua
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMyGames.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{g.genre}</span>
                    {onToggleVisibility ? (
                      <button
                        type="button"
                        onClick={() => void onToggleVisibility(g.id, !g.isPublic)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#a4f36c]"
                        title="Ubah visibilitas Publik/Privat"
                      >
                        {g.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{g.isPublic ? 'Publik' : 'Privat'}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        {g.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {g.isPublic ? 'Publik' : 'Privat'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base truncate">{g.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{g.summary}</p>
                </div>

                {openBoardId === g.id && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 text-xs space-y-1">
                    <div className="font-bold text-[11px] text-amber-500 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>Papan Skor Teratas</span>
                    </div>
                    {loadingBoardId === g.id ? (
                      <div className="text-slate-400">Memuat skor...</div>
                    ) : (scoresByGame[g.id] || []).length === 0 ? (
                      <div className="text-slate-400">Belum ada skor tercatat.</div>
                    ) : (
                      scoresByGame[g.id].slice(0, 5).map((row, idx) => (
                        <div key={row.id} className="flex items-center justify-between gap-2 tabular-nums">
                          <span className="truncate">{idx + 1}. {row.playerName}</span>
                          <span className="font-mono font-bold text-emerald-600 dark:text-[#a4f36c]">{row.score}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onPlayGame(cloudDocToGeneratedGame(g))}
                    className="flex-1 min-w-[110px] min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#a4f36c] text-[#09121e] px-3 py-2 text-xs font-bold hover:opacity-90"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    Mainkan
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleLeaderboard(g.id)}
                    aria-label={`Papan skor ${g.title}`}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-amber-500 hover:bg-amber-500/10"
                  >
                    <Trophy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCloudGame(g.id)}
                    aria-label={`Hapus ${g.title}`}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Community Arcade (Publik)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Game yang dibagikan kreator QEngine dan siap langsung dimainkan di browser.
          </p>
        </div>

        {publicGames.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 text-sm text-slate-500 dark:text-slate-400">
            Belum ada game publik di Community Arcade. Jadilah kreator pertama yang mempublikasikan game!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publicGames.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {g.genre} · oleh {g.ownerName}
                  </div>
                  <h3 className="font-bold text-base truncate">{g.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{g.summary}</p>
                </div>

                {openBoardId === g.id && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 text-xs space-y-1">
                    <div className="font-bold text-[11px] text-amber-500 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>Papan Skor Teratas</span>
                    </div>
                    {loadingBoardId === g.id ? (
                      <div className="text-slate-400">Memuat skor...</div>
                    ) : (scoresByGame[g.id] || []).length === 0 ? (
                      <div className="text-slate-400">Belum ada skor tercatat.</div>
                    ) : (
                      scoresByGame[g.id].slice(0, 5).map((row, idx) => (
                        <div key={row.id} className="flex items-center justify-between gap-2 tabular-nums">
                          <span className="truncate">{idx + 1}. {row.playerName}</span>
                          <span className="font-mono font-bold text-emerald-600 dark:text-[#a4f36c]">{row.score}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayGame(cloudDocToGeneratedGame(g))}
                    className="flex-1 min-w-[130px] min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#a4f36c] text-[#09121e] px-3 py-2 text-xs font-bold hover:opacity-90"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    Mainkan Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleLeaderboard(g.id)}
                    aria-label={`Papan skor ${g.title}`}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-amber-500 hover:bg-amber-500/10"
                  >
                    <Trophy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {localDrafts.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">Riwayat Lokal Perangkat</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Game yang baru dibuat dan tersimpan otomatis di browser ini.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {localDrafts.map((g, idx) => (
              <div
                key={`${g.title}-${idx}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">{g.genre}</div>
                  <h3 className="font-bold text-base truncate">{g.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{g.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayGame(g)}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Play className="w-3.5 h-3.5" />
                  Buka di Studio
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
