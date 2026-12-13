import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Archive,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  CloudUpload,
  Download,
  Film,
  Gamepad2,
  Loader2,
  LogOut,
  Maximize2,
  Menu,
  Moon,
  MoreVertical,
  RefreshCw,
  Sun,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { PROMPT_PRESETS } from './data/promptPresets';
import { preparePlayableHtml } from './lib/playableHtml';
import type {
  AgentProgressStep,
  CloudGameDoc,
  GeneratedGame,
  GodotEcosystemStats,
} from './types/game';

type ScreenView = 'home' | 'generating' | 'workspace';
type MainTab = 'generator' | 'prompt' | 'arcade' | 'godot';

const PromptStudioView = React.lazy(() => import('./components/PromptStudioView').then((module) => ({ default: module.PromptStudioView })));
const ArcadeView = React.lazy(() => import('./components/ArcadeView').then((module) => ({ default: module.ArcadeView })));
const GodotExplorerView = React.lazy(() => import('./components/GodotExplorerView').then((module) => ({ default: module.GodotExplorerView })));

export function App() {
  const [dark, setDark] = useState(true);
  const [view, setView] = useState<ScreenView>('home');
  const [activeTab, setActiveTab] = useState<MainTab>('generator');
  const [godotEcosystem, setGodotEcosystem] = useState<GodotEcosystemStats | null>(null);
  const [godotLoading, setGodotLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);

  // Screen 1: Single Prompt
  const [prompt, setPrompt] = useState('');
  const [submittedPrompt, setSubmittedPrompt] = useState('');

  // Screen 2: Minimal Loading Progress
  const [agentSteps, setAgentSteps] = useState<AgentProgressStep[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  // Screen 3: Play Game + Quick Follow-up Refine
  const [activeGame, setActiveGame] = useState<GeneratedGame>({
    title: '',
    genre: '',
    summary: '',
    controls: [],
    announcerLine: '',
    htmlGame: '',
    godotProject: '',
    godotMainScene: '',
    godotMainScript: '',
    godotExportPreset: '',
    engineeringPrompt: '',
    godotModules: [],
    promptUsed: '',
  });
  const [iframeKey, setIframeKey] = useState(1);
  const [gameScore, setGameScore] = useState(0);
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Optional audio announcer inside More drawer
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Background Auth & Saved Games (inside drawer only)
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [myGames, setMyGames] = useState<CloudGameDoc[]>([]);
  const [publicGames, setPublicGames] = useState<CloudGameDoc[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);

  const [localDrafts, setLocalDrafts] = useState<GeneratedGame[]>(() => {
    try {
      const saved = localStorage.getItem('qengine-local-games');
      return saved ? (JSON.parse(saved) as GeneratedGame[]) : [];
    } catch {
      return [];
    }
  });

  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    if (!menuOpen && activeTab !== 'arcade') return;
    let mounted = true;
    let unsubscribe: (() => void) | undefined;
    void Promise.all([import('firebase/auth'), import('./firebase')])
      .then(([authModule, firebaseModule]) => {
        if (!mounted) return;
        unsubscribe = authModule.onAuthStateChanged(firebaseModule.auth, (currentUser) => {
          setUser(currentUser);
          setAuthReady(true);
        });
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });
    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [menuOpen, activeTab]);

  const refreshSavedGames = useCallback(async () => {
    try {
      const [firebaseModule, repository] = await Promise.all([
        import('./firebase'),
        import('./lib/gameRepository'),
      ]);
      if (!firebaseModule.auth.currentUser) {
        setMyGames([]);
        return;
      }
      const [pub, mine] = await Promise.all([
        repository.fetchPublicArcadeGames(),
        repository.fetchMyCloudGames(),
      ]);
      setPublicGames(pub);
      setMyGames(mine);
    } catch {
      // ignore background sync failures
    }
  }, []);

  useEffect(() => {
    if (authReady && user?.uid) void refreshSavedGames();
  }, [authReady, user?.uid, refreshSavedGames]);

  useEffect(() => {
    if (activeTab !== 'arcade' || !authReady || user?.uid) return;
    let mounted = true;
    void import('./lib/gameRepository')
      .then(({ fetchPublicArcadeGames }) => fetchPublicArcadeGames())
      .then((games) => { if (mounted) setPublicGames(games); })
      .catch(() => { if (mounted) setPublicGames([]); });
    return () => { mounted = false; };
  }, [activeTab, authReady, user?.uid]);

  useEffect(() => {
    if (activeTab !== 'godot' || godotEcosystem) return;
    let mounted = true;
    setGodotLoading(true);
    fetch('/api/godot/ecosystem')
      .then((response) => {
        if (!response.ok) throw new Error('Godot index unavailable');
        return response.json() as Promise<GodotEcosystemStats>;
      })
      .then((stats) => {
        if (mounted) setGodotEcosystem(stats);
      })
      .catch(() => {
        if (mounted) setGodotEcosystem(null);
      })
      .finally(() => {
        if (mounted) setGodotLoading(false);
      });
    return () => { mounted = false; };
  }, [activeTab, godotEcosystem]);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(null), 4000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as { type?: string; message?: string; score?: number } | null;
      if (data?.type === 'qengine-runtime-error' && data.message) {
        notify('err', `Error runtime game: ${data.message.slice(0, 120)}`);
      } else if (data?.type === 'qengine-score' && typeof data.score === 'number' && Number.isFinite(data.score)) {
        setGameScore(Math.max(0, Math.min(1_000_000_000, Math.floor(data.score))));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [notify]);

  const safeHtmlGame = useMemo(() => preparePlayableHtml(activeGame.htmlGame), [activeGame.htmlGame]);

  const persistLocalDraft = (game: GeneratedGame) => {
    setLocalDrafts((prev) => {
      const next = [game, ...prev.filter((g) => g.title !== game.title)].slice(0, 8);
      try {
        localStorage.setItem('qengine-local-games', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const upsertAgentStep = (incoming: AgentProgressStep) => {
    setAgentSteps((prev) => {
      const idx = prev.findIndex((s) => s.id === incoming.id);
      if (idx === -1) return [...prev, incoming];
      const next = [...prev];
      next[idx] = { ...next[idx], ...incoming };
      return next;
    });
  };

  const handleGenerate = async (overridePrompt?: string) => {
    const promptToUse = (overridePrompt ?? prompt).trim();
    if (promptToUse.length < 3 || isGenerating) {
      if (promptToUse.length < 3) {
        notify('err', 'Tulis ide game minimal 3 karakter.');
      }
      return;
    }

    setActiveTab('generator');
    setSubmittedPrompt(promptToUse);
    setGameScore(0);
    setStatusMsg(null);
    setTtsAudioUrl(null);
    setAgentSteps([]);
    setIsGenerating(true);
    setView('generating');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 110000);

    try {
      const res = await fetch('/api/games/generate-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: promptToUse,
          targetPlatform: 'Browser (desktop + mobile web; responsive 320px+, Canvas/WebGL)',
          includeGodot: /Include Godot project bundle: yes/i.test(promptToUse) || (!/Include Godot project bundle: no/i.test(promptToUse) && /\bGodot(?:\s*4)?\b/i.test(promptToUse)),
          visualStyle: 'Crisp Geometric Arcade',
          useSearchGrounding: false,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        notify('err', errData.error || 'Gagal membuat game. Coba lagi.');
        setView('home');
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completed = false;
      let errored = false;

      const processFrame = (frame: string) => {
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of frame.split('\n')) {
          if (line.startsWith(':')) continue;
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
        }
        if (!dataLines.length) return;
        const dataLine = dataLines.join('\n');

        if (eventName === 'progress') {
          const step = JSON.parse(dataLine) as AgentProgressStep;
          upsertAgentStep(step);
        } else if (eventName === 'complete') {
          const payload = JSON.parse(dataLine) as {
            game: Omit<GeneratedGame, 'promptUsed'>;
          };
          if (!payload?.game?.htmlGame) throw new Error('Respons game tidak lengkap.');
          const generated: GeneratedGame = {
            ...payload.game,
            promptUsed: promptToUse,
          };
          setActiveGame(generated);
          setIframeKey((k) => k + 1);
          persistLocalDraft(generated);
          completed = true;
          setView('workspace');
        } else if (eventName === 'error') {
          const errPayload = JSON.parse(dataLine) as { error?: string };
          errored = true;
          notify('err', errPayload.error || 'Gagal menghasilkan game.');
          setView('home');
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer = (buffer + decoder.decode(value, { stream: true }))
          .replace(/\r\n/g, '\n')
          .replace(/\r/g, '\n');

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const frame of frames) processFrame(frame);
      }

      buffer = (buffer + decoder.decode()).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      if (buffer.trim()) processFrame(buffer);

      if (!completed && !errored) {
        notify('err', 'Proses terhenti sebelum selesai. Silakan coba lagi.');
        setView('home');
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      notify(
        'err',
        isAbort
          ? 'Permintaan melebihi batas waktu. Silakan coba lagi.'
          : 'Koneksi terputus saat membuat game. Coba lagi.'
      );
      setView('home');
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  };

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (refineText.trim().length < 2 || refining) return;
    setRefining(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/games/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: refineText.trim(),
          currentGame: {
            title: activeGame.title,
            htmlGame: activeGame.htmlGame,
            godotMainScene: activeGame.godotMainScene,
            godotMainScript: activeGame.godotMainScript,
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        title?: string;
        summary?: string;
        changeNotes?: string;
        htmlGame?: string;
        godotMainScene?: string;
        godotMainScript?: string;
      };
      if (!res.ok || !data.htmlGame) {
        notify('err', data.error || 'Gagal memperbarui game.');
        return;
      }
      const updated: GeneratedGame = {
        ...activeGame,
        title: data.title || activeGame.title,
        summary: data.summary || activeGame.summary,
        htmlGame: data.htmlGame,
        godotMainScene: data.godotMainScene || activeGame.godotMainScene,
        godotMainScript: data.godotMainScript || activeGame.godotMainScript,
      };
      setActiveGame(updated);
      setRefineText('');
      setIframeKey((k) => k + 1);
      persistLocalDraft(updated);
      notify('ok', data.changeNotes || 'Game diperbarui.');
    } catch {
      notify('err', 'Gagal memperbarui game.');
    } finally {
      setRefining(false);
    }
  };

  const handleGenerateTts = async () => {
    const line = activeGame.announcerLine || `Selamat bermain ${activeGame.title}!`;
    setTtsLoading(true);
    try {
      const res = await fetch('/api/games/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: line, voiceName: 'Fenrir' }),
      });
      const data = (await res.json()) as { error?: string; audioBase64?: string; mimeType?: string };
      if (!res.ok || !data.audioBase64) {
        notify('err', data.error || 'Gagal memutar suara intro.');
        return;
      }
      const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setTtsAudioUrl(url);
      if (audioRef.current) {
        audioRef.current.src = url;
        void audioRef.current.play().catch(() => {});
      }
    } catch {
      notify('err', 'Gagal memutar suara intro.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!user) {
      try {
        const { signInWithGoogle } = await import('./firebase');
        await signInWithGoogle();
      } catch {
        notify('err', 'Login Google dibatalkan.');
        return;
      }
    }
    setSavingCloud(true);
    try {
      const [firebaseModule, repository] = await Promise.all([
        import('./firebase'),
        import('./lib/gameRepository'),
      ]);
      const savedId = await repository.saveGameToCloud(activeGame, true);
      setActiveGame((prev) => ({
        ...prev,
        id: savedId,
        ownerId: firebaseModule.auth.currentUser?.uid,
        isPublic: true,
      }));
      await refreshSavedGames();
      setMenuOpen(false);
      notify('ok', 'Game disimpan ke Cloud.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan ke Cloud.');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleDeleteCloud = async (id: string) => {
    try {
      const { deleteCloudGame } = await import('./lib/gameRepository');
      await deleteCloudGame(id);
      await refreshSavedGames();
      notify('ok', 'Game dihapus.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menghapus.');
    }
  };

  // Compute clean 3-stage loading progress behind the scenes
  const idxDone = agentSteps.some((s) => s.id === 'indexing' && s.status === 'done');
  const genActive = agentSteps.some((s) => s.id === 'generating' && s.status === 'active');
  const genDone = agentSteps.some((s) => s.id === 'generating' && s.status === 'done');
  const progressPct = genDone ? 95 : genActive ? 65 : idxDone ? 40 : 20;

  const loadingStages = [
    {
      label: 'Merancang aset & mekanik game',
      status: idxDone ? ('done' as const) : ('active' as const),
    },
    {
      label: 'Membangun gameplay & kontrol sentuh',
      status: genDone ? ('done' as const) : idxDone || genActive ? ('active' as const) : ('pending' as const),
    },
    {
      label: 'Menyiapkan layar permainan',
      status: genDone ? ('active' as const) : ('pending' as const),
    },
  ];

  const toGeneratedGame = (doc: CloudGameDoc): GeneratedGame => ({
    id: doc.id,
    ownerId: doc.ownerId,
    ownerName: doc.ownerName,
    title: doc.title,
    genre: doc.genre,
    summary: doc.summary,
    controls: [],
    announcerLine: doc.announcerLine || '',
    htmlGame: doc.htmlGame,
    godotProject: doc.godotProject,
    godotMainScene: doc.godotMainScene,
    godotMainScript: doc.godotMainScript,
    godotAssetsScript: doc.godotAssetsScript || '',
    godotShader: doc.godotShader || '',
    godotExportPreset: doc.godotExportPreset || `[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
`,
    dimension: doc.dimension || '2D',
    engineeringPrompt: '',
    godotModules: doc.godotModules || [],
    promptUsed: doc.prompt,
    isPublic: doc.isPublic,
  });

  const savedPlayList: Array<{ key: string; cloudId?: string; game: GeneratedGame }> = [
    ...myGames.map((g) => ({ key: `my-${g.id}`, cloudId: g.id, game: toGeneratedGame(g) })),
    ...localDrafts
      .filter((d) => !myGames.some((m) => m.title === d.title))
      .map((d, i) => ({ key: `local-${i}-${d.title}`, game: d })),
    ...publicGames
      .filter((p) => !myGames.some((m) => m.id === p.id))
      .slice(0, 4)
      .map((p) => ({ key: `pub-${p.id}`, game: toGeneratedGame(p) })),
  ];

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#090d18] dark:text-[#edf3ff]">
      {/* ULTRA-MINIMAL TOP BAR */}
      <header className="h-12 shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#090d18]">
        <div className="max-w-4xl mx-auto h-full px-2 sm:px-4 flex items-center justify-between gap-2">
          {view === 'workspace' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPrompt('');
                  setView('home');
                }}
                aria-label="Buat game baru"
                className="min-h-[44px] min-w-[44px] px-2 rounded-lg inline-flex items-center gap-1 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Baru</span>
              </button>

              <h1 className="text-sm font-bold truncate text-center flex-1 px-1">
                {activeGame.title}
              </h1>

              <div className="flex items-center shrink-0">
                <span data-testid="game-score" aria-live="polite" aria-label={`Skor permainan ${gameScore}`} className="px-2 text-xs font-bold tabular-nums text-emerald-700 dark:text-[#a4f36c]">{gameScore}</span>
                <button
                  type="button"
                  onClick={() => setIframeKey((k) => k + 1)}
                  aria-label="Ulangi game"
                  className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menu lainnya"
                  className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 px-2">
                <span className="w-6 h-6 rounded-md bg-[#a4f36c] text-[#09121e] grid place-items-center font-extrabold text-xs">
                  Q
                </span>
                <span className="font-extrabold text-sm tracking-tight">QEngine</span>
              </div>

              {view === 'home' && (
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menu lainnya"
                  className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {view === 'home' && (
        <nav aria-label="Navigasi utama QEngine" className="shrink-0 flex items-center gap-1 overflow-x-auto px-2 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d18]">
          {([
            ['generator', 'Generator'],
            ['prompt', 'Prompt Studio'],
            ['arcade', 'Arcade'],
            ['godot', 'Godot Explorer'],
          ] as const).map(([tab, label]) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-current={activeTab === tab ? 'page' : undefined}
              className={activeTab === tab ? 'min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-semibold bg-[#a4f36c] text-[#09121e]' : 'min-h-[40px] shrink-0 rounded-lg px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}>
              {label}
            </button>
          ))}
        </nav>
      )}

      {/* Compact Toast */}
      {statusMsg && (
        <div className="fixed top-14 left-3 right-3 z-40 max-w-md mx-auto pointer-events-none">
          <div
            role="status"
            className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
              statusMsg.type === 'err'
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-200'
                : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-[#a4f36c]'
            }`}
          >
            <span className="truncate">{statusMsg.text}</span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="font-bold shrink-0 px-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* TAMPILAN 1: PROMPT */}
      {view === 'home' && activeTab === 'generator' && (
        <main className="flex-1 flex flex-col justify-center items-center px-4 py-6 overflow-y-auto pb-safe">
          <div className="w-full max-w-xl space-y-5">
            <h1 className="text-center text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
              Mau bikin game apa?
            </h1>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerate();
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] p-3.5 space-y-3"
            >
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder="Tulis ide game Anda di sini..."
                className="w-full resize-none bg-transparent text-base leading-relaxed focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={prompt.trim().length < 3}
                  className="min-h-[44px] px-5 rounded-xl bg-[#a4f36c] text-[#09121e] font-bold text-sm inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-40 transition-opacity"
                >
                  <span>Buat Game</span>
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="flex items-center justify-center gap-2">
              {PROMPT_PRESETS.slice(0, 2).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPrompt(preset.prompt)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#a4f36c]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </main>
      )}

      {view === 'home' && activeTab !== 'generator' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-5">
          <div className="mx-auto w-full max-w-6xl">
            <React.Suspense fallback={<div role="status" className="py-12 text-center text-sm text-slate-500">Memuat modul studio...</div>}>
            {activeTab === 'prompt' && (
              <PromptStudioView onSendToGenerator={(text) => {
                setPrompt(text);
                setActiveTab('generator');
                void handleGenerate(text);
              }} />
            )}
            {activeTab === 'arcade' && (
              <ArcadeView
                publicGames={publicGames}
                myGames={myGames}
                localDrafts={localDrafts}
                loading={!authReady}
                isSignedIn={Boolean(user)}
                onPlayGame={(game) => {
                  setActiveGame(game);
                  setGameScore(0);
                  setIframeKey((key) => key + 1);
                  setView('workspace');
                }}
                onDeleteCloudGame={(id) => { void handleDeleteCloud(id); }}
                onSignIn={() => { void import('./firebase').then(({ signInWithGoogle }) => signInWithGoogle()).catch(() => notify('err', 'Login Google gagal.')); }}
              />
            )}
            {activeTab === 'godot' && (
              <GodotExplorerView
                ecosystem={godotEcosystem}
                loading={godotLoading}
                onUseSubsystemPrompt={(text) => {
                  setPrompt(text);
                  setActiveTab('generator');
                  void handleGenerate(text);
                }}
              />
            )}
            </React.Suspense>
          </div>
        </main>
      )}

      {/* TAMPILAN 2: LOADING PROGRESS */}
      {view === 'generating' && (
        <main className="flex-1 flex flex-col justify-center items-center px-5 py-6 overflow-y-auto pb-safe">
          <div className="w-full max-w-md space-y-6">
            <div className="text-center space-y-2">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c] grid place-items-center">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <h2 className="text-lg font-bold">Sedang membuat game...</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {submittedPrompt}
              </p>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#a4f36c] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3.5">
              {loadingStages.map((stage) => (
                <div key={stage.label} className="flex items-center gap-3 text-sm">
                  {stage.status === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0" />
                  ) : stage.status === 'active' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                  )}
                  <span
                    className={
                      stage.status === 'pending'
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'font-medium'
                    }
                  >
                    {stage.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* TAMPILAN 3: PLAY GAME */}
      {view === 'workspace' && (
        <main className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 min-h-0 w-full bg-[#070b14]">
            <iframe
              ref={iframeRef}
              key={iframeKey}
              title={activeGame.title}
              srcDoc={safeHtmlGame}
              sandbox="allow-scripts"
              className="w-full h-full border-0 block"
            />
          </div>

          <audio ref={audioRef} controls className={ttsAudioUrl ? 'w-full shrink-0' : 'hidden'} />

          {/* Single Slim Bottom Follow-up Prompt */}
          <form
            onSubmit={handleRefine}
            className="shrink-0 px-3 py-2 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d18]"
          >
            <div className="max-w-3xl mx-auto flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0e1625] px-2 py-1">
              <input
                value={refineText}
                onChange={(e) => setRefineText(e.target.value)}
                placeholder="Ubah gameplay atau tambah fitur..."
                className="flex-1 min-h-[42px] bg-transparent px-2 text-base sm:text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={refining || refineText.trim().length < 2}
                aria-label="Terapkan perubahan"
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#a4f36c] text-[#09121e] grid place-items-center disabled:opacity-40 shrink-0"
              >
                {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
              </button>
            </div>
          </form>
        </main>
      )}

      {/* COMPACT DRAWER (Hanya muncul saat tombol menu/lainnya diketuk) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-80 max-w-[85vw] h-full bg-white dark:bg-[#0e1625] border-l border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <span className="font-bold text-sm">Menu Studio</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {view === 'workspace' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                    Aksi Game Ini
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void iframeRef.current?.requestFullscreen?.().catch(() => {});
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span>Layar Penuh</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeGame.godotProject || !activeGame.godotMainScene || !activeGame.godotMainScript}
                    title={!activeGame.godotProject ? 'Pilih Godot 4 Web sebagai target ekspor untuk membuat paket Godot.' : 'Unduh proyek Godot 4 Web'}
                    onClick={() => {
                      void import('./lib/godotZip')
                        .then(({ downloadGodotZip }) => downloadGodotZip(activeGame))
                        .then(() => notify('ok', 'Paket Godot berhasil diunduh.'))
                        .catch((error: unknown) => notify('err', error instanceof Error ? error.message : 'Paket Godot belum valid.'));
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Archive className="w-4 h-4" />
                    <span>Unduh Proyek Godot 4 (.zip)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void import('./lib/godotZip').then(({ downloadPlayableHtml }) => downloadPlayableHtml(activeGame));
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh HTML5 (.html)</span>
                  </button>
                  <button
                    type="button"
                    disabled={ttsLoading}
                    onClick={() => {
                      setMenuOpen(false);
                      void handleGenerateTts();
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Putar Suara Intro</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() => void handleSaveCloud()}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <CloudUpload className="w-4 h-4" />
                    <span>{savingCloud ? 'Menyimpan...' : 'Simpan ke Cloud'}</span>
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                  Game Siap Dimainkan
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setMenuOpen(false);
                    try {
                      const { STARTER_GAME } = await import('./data/starterGame');
                      setActiveGame(STARTER_GAME);
                      setIframeKey((k) => k + 1);
                      setView('workspace');
                    } catch {
                      notify('err', 'Game starter gagal dimuat. Silakan coba lagi.');
                    }
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-[#a4f36c]" />
                  <span className="truncate">Orbital Core Defender</span>
                </button>

                {savedPlayList.slice(0, 6).map((item) => (
                  <div key={item.key} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGame(item.game);
                        setIframeKey((k) => k + 1);
                        setView('workspace');
                        setMenuOpen(false);
                      }}
                      className="flex-1 min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 text-left min-w-0"
                    >
                      <Gamepad2 className="w-4 h-4 shrink-0 text-slate-400" />
                      <span className="truncate">{item.game.title}</span>
                    </button>
                    {item.cloudId && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCloud(item.cloudId!)}
                        aria-label="Hapus game"
                        className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setProofOpen(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Film className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>Bukti Uji 3D &amp; Video</span>
              </button>

              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{dark ? 'Mode Terang' : 'Mode Gelap'}</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => { void import('./firebase').then(({ logOut }) => logOut()); }}
                  className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="truncate">Keluar ({user.displayName || 'Akun'})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { void import('./firebase').then(({ signInWithGoogle }) => signInWithGoogle()); }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] flex items-center justify-center gap-2 text-sm font-bold"
                >
                  <User className="w-4 h-4" />
                  <span>Masuk Google</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {proofOpen && (
        <div className="fixed inset-0 z-50 bg-[#090d18] text-[#edf3ff] flex flex-col">
          <header className="h-12 shrink-0 px-3 border-b border-slate-800 flex items-center justify-between">
            <span className="text-sm font-bold text-[#a4f36c] truncate">
              Bukti Uji 3D (Portret 360×740)
            </span>
            <button
              type="button"
              onClick={() => setProofOpen(false)}
              aria-label="Tutup bukti"
              className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 max-w-2xl mx-auto w-full pb-safe">
            <section className="rounded-2xl border border-slate-800 bg-[#0e1625] p-3.5 space-y-2">
              <h2 className="text-sm font-bold">Video Proses Workflow (00:00 – 02:29)</h2>
              <p className="text-xs text-slate-400">
                Rekaman utuh dari 1 prompt, loading 3 tahap, Nebula Vanguard 3D aktif (skor 0 → 646+, 0 error), hingga menu ekspor Godot 4.
              </p>
              <video
                controls
                playsInline
                preload="metadata"
                src="/proof/workflow_3d_portrait.webm"
                className="w-full max-h-[65dvh] rounded-xl bg-black border border-slate-700"
              />
            </section>

            {[
              {
                title: '1. Layar Prompt Minimalis',
                src: '/proof/screen_1b_prompt_filled.png',
              },
              {
                title: '2. Loading Progress 3 Tahap',
                src: '/proof/screen_2_loading.png',
              },
              {
                title: '3. Layar Mulai Nebula Vanguard 3D',
                src: '/proof/screen_3_start_3d.png',
              },
              {
                title: '4. Gameplay 3D Aktif & Skor Naik',
                src: '/proof/screen_4_gameplay_3d.png',
              },
              {
                title: '5. Menu Ekspor Godot 4 (.zip) & HTML5',
                src: '/proof/screen_5_godot_menu.png',
              },
            ].map((shot) => (
              <section
                key={shot.src}
                className="rounded-2xl border border-slate-800 bg-[#0e1625] p-3.5 space-y-2"
              >
                <h3 className="text-sm font-semibold">{shot.title}</h3>
                <img
                  src={shot.src}
                  alt={shot.title}
                  loading="lazy"
                  className="w-full h-auto rounded-xl border border-slate-700"
                />
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
