import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Menu,
  MoreVertical,
  Paperclip,
  RefreshCw,
  X,
} from 'lucide-react';
import { buildHotReloadMessagePayload, preparePlayableHtml } from './lib/playableHtml';
import type {
  AgentProgressStep,
  BundledGameAsset,
  CloudGameDoc,
  GeneratedGame,
  GodotEcosystemStats,
} from './types/game';
import { createAssetProjectId, ensureAssetProjectId } from './lib/assetProjectIdentity';
import {
  getGoogleAuthErrorMessage,
  getGoogleSignOutErrorMessage,
  shouldOfferStandaloneTabForAuthError,
} from './lib/authErrors';
import {
  clearPersistedAuthSession,
  clearServerAuthSession,
  fetchServerAuthSession,
  hasGoogleRedirectPending,
  readPersistedAuthSession,
  subscribeAuthSessionSync,
  syncServerAuthSession,
  writePersistedAuthSession,
  type PersistedAuthSnapshot,
} from './lib/authSessionPersistence';
import { getApiUrl, isStaticPagesWithoutBackend } from './lib/apiBase';
import { getUserFacingErrorMessage } from './lib/userFacingErrors';
import { isFirebaseConfigured, shouldRequireGoogleAuthBeforeGenerate } from './lib/firebaseConfig';
import { cloudDocToGeneratedGame } from './lib/gameMappers';
import type { ConsoleLogEntry, UniversalGameDnaDocument } from './lib/workspaceAdapter';
import type { UserEngineSettings } from './lib/engineArchitecture';
import type { QEngineWorldDocumentV1 } from './lib/worldDocuments';

type ScreenView = 'home' | 'generating' | 'workspace';
type MainTab = 'generator' | 'prompt' | 'arcade' | 'godot' | 'ide' | 'assets' | 'workflow' | 'quality' | 'engine' | 'mungil';
const DEFAULT_ENGINE_SETTINGS_LOCAL: UserEngineSettings = {
  qualityPreset: 'low-entry-android',
  reducedMotion: false,
  colorBlindMode: 'none',
  highContrast: false,
  targetFps: 30,
  telemetryOptIn: false,
};

const StudioDrawer = React.lazy(() => import('./components/StudioDrawer').then((module) => ({ default: module.StudioDrawer })));
const ProofGallery = React.lazy(() => import('./components/ProofGallery').then((module) => ({ default: module.ProofGallery })));
const AuthPromptModal = React.lazy(() => import('./components/AuthPromptModal').then((module) => ({ default: module.AuthPromptModal })));
const GoogleDriveModal = React.lazy(() => import('./components/GoogleDriveModal').then((module) => ({ default: module.GoogleDriveModal })));
const PromptPresetSuggestions = React.lazy(() => import('./components/PromptPresetSuggestions').then((module) => ({ default: module.PromptPresetSuggestions })));

const PromptStudioView = React.lazy(() => import('./components/PromptStudioView').then((module) => ({ default: module.PromptStudioView })));
const ArcadeView = React.lazy(() => import('./components/ArcadeView').then((module) => ({ default: module.ArcadeView })));
const GodotExplorerView = React.lazy(() => import('./components/GodotExplorerView').then((module) => ({ default: module.GodotExplorerView })));
const WebIdeView = React.lazy(() => import('./components/WebIdeView').then((module) => ({ default: module.WebIdeView })));
const MungilWorkbenchView = React.lazy(() => import('./components/MungilWorkbenchView').then((module) => ({ default: module.MungilWorkbenchView })));
const AssetStudioView = React.lazy(() => import('./components/AssetStudioView').then((module) => ({ default: module.AssetStudioView })));
const ProjectAssetLibrary = React.lazy(() => import('./components/ProjectAssetLibrary').then((module) => ({ default: module.ProjectAssetLibrary })));
const WorkflowEditorView = React.lazy(() => import('./components/WorkflowEditorView').then((module) => ({ default: module.WorkflowEditorView })));
const QualityCenterView = React.lazy(() => import('./components/QualityCenterView').then((module) => ({ default: module.QualityCenterView })));
const EngineArchitectureView = React.lazy(() => import('./components/EngineArchitectureView').then((module) => ({ default: module.EngineArchitectureView })));

export function App() {
  const [dark, setDark] = useState(true);
  const [view, setView] = useState<ScreenView>('home');
  const [activeTab, setActiveTab] = useState<MainTab>('generator');
  const [godotEcosystem, setGodotEcosystem] = useState<GodotEcosystemStats | null>(null);
  const [godotLoading, setGodotLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [promptPresetsOpen, setPromptPresetsOpen] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);

  // Screen 1: Single Prompt + Multi-Format Attached Game Assets
  const [prompt, setPrompt] = useState('');
  const [gameClarification, setGameClarification] = useState<{
    prompt: string;
    question: string;
    options: string[];
    selected: string;
    generationOptions?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string };
  } | null>(null);
  const [submittedPrompt, setSubmittedPrompt] = useState('');
  const [attachedAssets, setAttachedAssets] = useState<BundledGameAsset[]>([]);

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
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogEntry[]>([]);
  const [customDna, setCustomDna] = useState<UniversalGameDnaDocument | undefined>(undefined);
  const [activeWorldDocuments, setActiveWorldDocuments] = useState<QEngineWorldDocumentV1[]>([]);
  const lastScoreSyncRef = useRef<{ gameId: string; score: number; at: number }>({
    gameId: '',
    score: -1,
    at: 0,
  });

  // Optional audio announcer inside More drawer
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());

  // On-demand Auth & Saved Games (loaded only for persisted sessions or auth-gated workflows)
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [persistedSession, setPersistedSession] = useState<PersistedAuthSnapshot | null>(() => readPersistedAuthSession());
  const [authReady, setAuthReady] = useState(false);
  const [authRedirectPending, setAuthRedirectPending] = useState(() => hasGoogleRedirectPending());
  const [authModalOpen, setAuthModalOpen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('auth_gate') === '1';
    } catch {
      return false;
    }
  });
  const [authModalSigningIn, setAuthModalSigningIn] = useState(false);
  const [authModalError, setAuthModalError] = useState<string | null>(null);
  const [authModalStandaloneFallback, setAuthModalStandaloneFallback] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const signInAttemptIdRef = useRef(0);
  const pendingCloudSaveRef = useRef(false);
  const [pendingGeneration, setPendingGeneration] = useState<{
    prompt: string;
    options?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string };
  } | null>(null);
  const pendingGenerationRef = useRef<{
    prompt: string;
    options?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string };
  } | null>(null);
  const [userApiKeyMeta, setUserApiKeyMeta] = useState<{
    keyPrefix: string;
    keyLast4: string;
    keyVersion: number;
    apiKey?: string;
  } | null>(null);
  const authBootedRef = useRef(false);
  const authStartPromiseRef = useRef<Promise<void> | null>(null);
  const authUnsubscribeRef = useRef<(() => void) | null>(null);
  const [myGames, setMyGames] = useState<CloudGameDoc[]>([]);
  const [publicGames, setPublicGames] = useState<CloudGameDoc[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);
  const [cloudPublicOnSave, setCloudPublicOnSave] = useState(false);

  // Defer potentially large local game JSON parsing until after the first paint.
  const localDraftsHydratedRef = useRef(false);
  const [localDrafts, setLocalDrafts] = useState<GeneratedGame[]>([]);

  const readStoredLocalDrafts = useCallback((): GeneratedGame[] => {
    try {
      const saved = window.localStorage.getItem('qengine-local-games');
      if (!saved) return [];
      const parsed = JSON.parse(saved) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((value): value is GeneratedGame => Boolean(value) && typeof value === 'object')
        .map((game) => ({
          ...game,
          projectId: ensureAssetProjectId(game.projectId, game.id),
        }))
        .slice(0, 8);
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (localDraftsHydratedRef.current) return;
      localDraftsHydratedRef.current = true;
      setLocalDrafts(readStoredLocalDrafts());
    }, 0);
    return () => window.clearTimeout(timer);
  }, [readStoredLocalDrafts]);

  const [engineSettings, setEngineSettings] = useState<UserEngineSettings>(() => {
    try {
      const raw = localStorage.getItem('qengine-engine-settings');
      if (!raw) return DEFAULT_ENGINE_SETTINGS_LOCAL;
      const parsed = JSON.parse(raw) as Partial<UserEngineSettings>;
      return {
        ...DEFAULT_ENGINE_SETTINGS_LOCAL,
        ...parsed,
      };
    } catch {
      return DEFAULT_ENGINE_SETTINGS_LOCAL;
    }
  });

  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  }, []);

  const handleAttachAssetFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    try {
      const { MAX_ATTACHED_ASSETS, parseBrowserAssetFile } = await import('./lib/gameAssets');
      const incoming = Array.from(fileList);
      const parsedBatch: BundledGameAsset[] = [];
      const errors: string[] = [];

      for (let i = 0; i < incoming.length; i += 1) {
        try {
          const parsed = await parseBrowserAssetFile(incoming[i], attachedAssets.length + parsedBatch.length);
          parsedBatch.push(parsed);
        } catch (err) {
          errors.push(err instanceof Error ? err.message : `Gagal membaca ${incoming[i].name}`);
        }
      }

      if (parsedBatch.length > 0) {
        setAttachedAssets((prev) => {
          const merged = [...prev];
          for (const item of parsedBatch) {
            if (merged.length >= MAX_ATTACHED_ASSETS) break;
            const existingIdx = merged.findIndex((x) => x.name === item.name);
            if (existingIdx >= 0) merged[existingIdx] = item;
            else merged.push(item);
          }
          return merged.slice(0, MAX_ATTACHED_ASSETS);
        });
        notify('ok', `${parsedBatch.length} aset siap dipakai generator.`);
      }
      if (errors.length > 0) {
        notify('err', getUserFacingErrorMessage(errors[0], 'Sebagian aset belum dapat dibaca. Periksa format file lalu coba lagi.'));
      }
    } catch (err) {
      notify('err', getUserFacingErrorMessage(err, 'Parser aset belum dapat memproses file ini.'));
    }
  }, [attachedAssets.length, notify]);

  const handleAppendSampleAsset = useCallback((asset: BundledGameAsset) => {
    setAttachedAssets((prev) => {
      const existingIdx = prev.findIndex((x) => x.name === asset.name);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = asset;
        return next;
      }
      if (prev.length >= 8) return [...prev.slice(1), asset];
      return [...prev, asset];
    });
  }, []);

  const handleUpdateAttachedAsset = useCallback((id: string, patch: Partial<BundledGameAsset>) => {
    setAttachedAssets((prev) =>
      prev.map((asset) => {
        if (asset.id !== id) return asset;
        const next = { ...asset, ...patch };
        const isImageAsset = next.format === 'png' || next.format === 'webp' || next.format === 'gif' || next.format === 'svg';
        if (next.role === 'spritesheet' && isImageAsset) {
          const cols = next.cols || 4;
          const rows = next.rows || 1;
          next.cols = cols;
          next.rows = rows;
          next.summary = `Spritesheet ${next.format.toUpperCase()} ${next.width || '?'}×${next.height || '?'}px (${cols}×${rows})`;
        } else if (next.role === 'sprite' && isImageAsset) {
          if (next.format === 'gif' && next.animationInfo?.animated) {
            next.summary = `GIF Animasi ${next.width || '?'}×${next.height || '?'}px (${next.animationInfo.frameCount} frame, ${(next.animationInfo.durationMs / 1000).toFixed(2)}s)`;
          } else {
            next.summary = `Sprite ${next.format.toUpperCase()} ${next.width || '?'}×${next.height || '?'}px`;
          }
        }
        return next;
      })
    );
  }, []);

  const handleRemoveAttachedAsset = useCallback((id: string) => {
    setAttachedAssets((prev) => prev.filter((asset) => asset.id !== id));
  }, []);

  const appendConsoleLog = useCallback((entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    setConsoleLogs((prev) => [
      ...prev.slice(-79),
      {
        ...entry,
        id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: `${hh}:${mm}:${ss}`,
      },
    ]);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('qengine-reduced-motion', Boolean(engineSettings.reducedMotion));
    root.classList.toggle('qengine-high-contrast', Boolean(engineSettings.highContrast));
    root.classList.remove('qengine-cb-protanopia', 'qengine-cb-deuteranopia', 'qengine-cb-tritanopia');
    if (engineSettings.colorBlindMode !== 'none') {
      root.classList.add(`qengine-cb-${engineSettings.colorBlindMode}`);
    }
    try {
      localStorage.setItem('qengine-engine-settings', JSON.stringify(engineSettings));
    } catch {
      // ignore storage quota
    }
  }, [engineSettings]);

  useEffect(() => {
    return () => {
      authUnsubscribeRef.current?.();
      authUnsubscribeRef.current = null;
    };
  }, []);

  useEffect(() => {
    pendingGenerationRef.current = pendingGeneration;
  }, [pendingGeneration]);

  useEffect(() => {
    return subscribeAuthSessionSync((snapshot) => {
      setPersistedSession(snapshot);
      if (!snapshot) {
        setUserApiKeyMeta(null);
        setMyGames([]);
      }
    });
  }, []);

  useEffect(() => {
    if (authBootedRef.current || authStartPromiseRef.current) return;

    let cancelled = false;

    const startAuth = () => {
      if (cancelled || authBootedRef.current || authStartPromiseRef.current) return;

      authStartPromiseRef.current = Promise.all([import('firebase/auth'), import('./firebaseAuth')])
        .then(([authModule, firebaseModule]) => {
          if (authBootedRef.current) return;

          // A redirect result must settle before the app declares the initial
          // auth state ready; otherwise a transient null observer event can
          // incorrectly reopen the login gate after a successful Google login.
          const redirectPendingAtStart = authRedirectPending;
          authUnsubscribeRef.current = authModule.onAuthStateChanged(firebaseModule.auth, (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
              const snapshot = writePersistedAuthSession({
                uid: currentUser.uid,
                email: currentUser.email,
                displayName: currentUser.displayName,
                photoURL: currentUser.photoURL,
                emailVerified: currentUser.emailVerified,
                providerId: currentUser.providerData?.[0]?.providerId || 'google.com',
                source: 'firebase',
              });
              setPersistedSession(snapshot);
              void currentUser.getIdToken().then((token) => syncServerAuthSession(token)).catch(() => {});
              setAuthReady(true);
            } else if (!redirectPendingAtStart) {
              void Promise.resolve(firebaseModule.auth.authStateReady?.())
                .catch(() => {})
                .finally(() => {
                  if (firebaseModule.auth.currentUser) return;
                  clearPersistedAuthSession();
                  setPersistedSession(null);
                  setAuthReady(true);
                  void fetchServerAuthSession()
                    .then((cookieSnap) => {
                      if (cookieSnap && !firebaseModule.auth.currentUser) {
                        clearPersistedAuthSession();
                        setPersistedSession(null);
                        return clearServerAuthSession();
                      }
                    })
                    .catch(() => {});
                });
            }
          });

          if (redirectPendingAtStart) {
            void firebaseModule
              .consumeGoogleRedirectResult()
              .then((redirectCred) => {
                const restoredUser = redirectCred?.user ?? firebaseModule.auth.currentUser;
                if (restoredUser) {
                  setUser(restoredUser);
                  const snapshot = writePersistedAuthSession({
                    uid: restoredUser.uid,
                    email: restoredUser.email,
                    displayName: restoredUser.displayName,
                    photoURL: restoredUser.photoURL,
                    emailVerified: restoredUser.emailVerified,
                    providerId: restoredUser.providerData?.[0]?.providerId || 'google.com',
                    source: 'firebase',
                  });
                  setPersistedSession(snapshot);
                  if (redirectCred?.user) {
                    notify('ok', `Masuk sebagai ${restoredUser.displayName || restoredUser.email || 'Akun Google'}.`);
                  }
                } else {
                  clearPersistedAuthSession();
                  setPersistedSession(null);
                }
              })
              .catch((error) => {
                notify('err', getGoogleAuthErrorMessage(error));
                setAuthModalError(getGoogleAuthErrorMessage(error));
                setAuthModalStandaloneFallback(shouldOfferStandaloneTabForAuthError(error));
                setUser(firebaseModule.auth.currentUser);
                if (!firebaseModule.auth.currentUser) {
                  clearPersistedAuthSession();
                  setPersistedSession(null);
                }
              })
              .finally(() => {
                setAuthRedirectPending(false);
                setAuthReady(true);
              });
          }

          authBootedRef.current = true;
        })
        .catch(() => {
          authBootedRef.current = true;
          setAuthReady(true);
          setAuthRedirectPending(false);
        });
    };

    const needsImmediateAuth =
      authRedirectPending ||
      Boolean(persistedSession) ||
      authModalOpen ||
      Boolean(pendingGeneration) ||
      menuOpen ||
      activeTab === 'arcade' ||
      activeTab === 'engine';

    let deferredAuthTimer: number | null = null;
    if (needsImmediateAuth) {
      // Explicit account workflows and known sessions take priority.
      startAuth();
    } else if (isFirebaseConfigured()) {
      // Restore Firebase's own persisted SDK session even when the non-secret
      // UI snapshot is missing (for example after storage cleanup or upgrade).
      // Keep the initial guest shell unblocked and the SDK in its own chunk.
      deferredAuthTimer = window.setTimeout(startAuth, 1800);
    }

    return () => {
      cancelled = true;
      if (deferredAuthTimer !== null) window.clearTimeout(deferredAuthTimer);
    };
  }, [authModalOpen, menuOpen, activeTab, view, authRedirectPending, persistedSession, pendingGeneration, notify]);

  const loadProjectWorldDocuments = useCallback(async (projectId?: string) => {
    if (!projectId) {
      setActiveWorldDocuments([]);
      return;
    }
    try {
      const { getStoredProjectGraph } = await import('./lib/projectGraphStore');
      const graph = await getStoredProjectGraph(projectId);
      setActiveWorldDocuments(graph?.documents ?? []);
    } catch {
      setActiveWorldDocuments([]);
    }
  }, []);

  useEffect(() => {
    void loadProjectWorldDocuments(activeGame.projectId);
  }, [activeGame.projectId, loadProjectWorldDocuments]);

  useEffect(() => {
    const onGraphUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ projectId?: string }>).detail;
      if (!activeGame.projectId) return;
      if (!detail?.projectId || detail.projectId === activeGame.projectId) {
        void loadProjectWorldDocuments(activeGame.projectId);
      }
    };
    window.addEventListener('qengine-project-graph-updated', onGraphUpdated);
    return () => window.removeEventListener('qengine-project-graph-updated', onGraphUpdated);
  }, [activeGame.projectId, loadProjectWorldDocuments]);

  const refreshSavedGames = useCallback(async () => {
    try {
      const [firebaseModule, repository] = await Promise.all([
        import('./firebaseAuth'),
        import('./lib/gameRepository'),
      ]);
      const pubPromise = repository.fetchPublicArcadeGames();
      if (!firebaseModule.auth.currentUser) {
        setMyGames([]);
        setPublicGames(await pubPromise);
        return;
      }
      const [pub, mine] = await Promise.all([
        pubPromise,
        repository.fetchMyCloudGames(),
      ]);
      setPublicGames(pub);
      setMyGames(mine);
    } catch {
      // ignore background sync failures
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.uid) {
      setUserApiKeyMeta(null);
      setMyGames([]);
      return;
    }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('auth_gate')) {
        url.searchParams.delete('auth_gate');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        if (!pendingGenerationRef.current && !pendingCloudSaveRef.current) {
          setAuthModalOpen(false);
        }
      }
    } catch {
      // ignore URL history restrictions
    }
    let cancelled = false;
    void refreshSavedGames();
    void import('./lib/gameRepository')
      .then(({ loadUserEngineSettings }) => loadUserEngineSettings())
      .then((cloudSettings) => {
        if (!cancelled && cloudSettings) setEngineSettings(cloudSettings);
      })
      .catch(() => {});

    void import('./lib/apiKeyService')
      .then(({ ensureUserApiKeyForCurrentUser }) => ensureUserApiKeyForCurrentUser())
      .then((keyState) => {
        if (cancelled) return;
        setUserApiKeyMeta({
          keyPrefix: keyState.keyPrefix,
          keyLast4: keyState.keyLast4,
          keyVersion: keyState.keyVersion,
          apiKey: keyState.apiKey,
        });
      })
      .catch(() => {
        // Non-blocking background sync; AI calls will re-check on demand
      });

    try {
      const activeCloudId = sessionStorage.getItem('qengine-active-cloud-id');
      if (activeCloudId && !activeGame.htmlGame) {
        void import('./lib/gameRepository')
          .then(({ loadPrivateCloudGameById }) => loadPrivateCloudGameById(activeCloudId))
          .then((docItem) => {
            if (cancelled || !docItem) return;
            const restored = cloudDocToGeneratedGame(docItem);
            setActiveGame({
              ...restored,
              projectId: ensureAssetProjectId(restored.projectId, restored.id),
            });
            setIframeKey((k) => k + 1);
            setView('workspace');
          })
          .catch(() => {});
      }
    } catch {
      // ignore storage errors
    }

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, refreshSavedGames, activeGame.htmlGame]);

  const syncPrivateCloudProject = useCallback(async (game: GeneratedGame) => {
    if (!user?.emailVerified || !isFirebaseConfigured() || !game.htmlGame || game.id?.startsWith('starter-')) {
      return;
    }
    try {
      const { autoSavePrivateProject } = await import('./lib/gameRepository');
      const savedId = await autoSavePrivateProject(game);
      if (!savedId) return;
      try {
        sessionStorage.setItem('qengine-active-cloud-id', savedId);
      } catch {
        // ignore storage errors
      }
      setActiveGame((prev) =>
        prev.projectId === game.projectId
          ? {
              ...prev,
              id: savedId,
              ownerId: user.uid,
              isPublic: prev.ownerId === user.uid && prev.isPublic === true,
            }
          : prev
      );
      void refreshSavedGames();
    } catch {
      // non-blocking auto-save
    }
  }, [user?.emailVerified, user?.uid, refreshSavedGames]);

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
    const staticIndexUrl = `${import.meta.env.BASE_URL}data/godot-ecosystem.json`;
    fetch(staticIndexUrl, { cache: 'force-cache' })
      .then(async (response) => {
        if (response.ok) return response.json() as Promise<GodotEcosystemStats>;
        const apiResponse = await fetch(getApiUrl('/api/godot/ecosystem'));
        if (!apiResponse.ok) throw new Error('Godot index unavailable');
        return apiResponse.json() as Promise<GodotEcosystemStats>;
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
      if (iframeRef.current?.contentWindow && ev.source !== iframeRef.current.contentWindow) return;
      if (!iframeRef.current?.contentWindow && ev.source !== window) {
        // Also allow logs from nested preview iframe inside Web IDE when activeTab === 'ide'
        if (activeTab !== 'ide') return;
      }
      const data = ev.data as { type?: string; level?: string; message?: string; score?: number } | null;
      if (data?.type === 'qengine-runtime-error' && data.message) {
        appendConsoleLog({ level: 'error', source: 'iframe', message: data.message.slice(0, 220) });
        notify('err', getUserFacingErrorMessage(data.message, 'Game mengalami gangguan saat berjalan. Muat ulang game lalu coba lagi.'));
        if (engineSettings.telemetryOptIn && !isStaticPagesWithoutBackend()) {
          void fetch(getApiUrl('/api/engine/telemetry'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              kind: 'runtime-error',
              preset: engineSettings.qualityPreset,
              source: 'iframe',
              message: data.message.slice(0, 200),
            }),
          }).catch(() => {});
        }
      } else if (data?.type === 'qengine-runtime-log' && data.message) {
        const level = data.level === 'error' ? 'error' : data.level === 'warn' ? 'warn' : 'info';
        appendConsoleLog({ level, source: 'iframe', message: data.message.slice(0, 220) });
      } else if (data?.type === 'qengine-score' && typeof data.score === 'number' && Number.isFinite(data.score)) {
        const cleanScore = Math.max(0, Math.min(1_000_000_000, Math.floor(data.score)));
        setGameScore(cleanScore);
        const gameId = activeGame.id;
        if (gameId && !gameId.startsWith('starter-') && user?.emailVerified && cleanScore > 0) {
          const prev = lastScoreSyncRef.current;
          const now = Date.now();
          const changedGame = prev.gameId !== gameId;
          const elapsedOk = now - prev.at >= 8000;
          const milestoneOk = cleanScore - prev.score >= 50;
          if (changedGame || (cleanScore > prev.score && (elapsedOk || milestoneOk))) {
            lastScoreSyncRef.current = { gameId, score: cleanScore, at: now };
            void import('./lib/gameRepository')
              .then(({ submitGameScore }) => submitGameScore(gameId, cleanScore))
              .catch(() => {});
          }
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [notify, appendConsoleLog, activeTab, activeGame.id, user?.emailVerified, engineSettings.telemetryOptIn, engineSettings.qualityPreset]);

  const latestWorldDocsRef = useRef<QEngineWorldDocumentV1[]>(activeWorldDocuments);
  latestWorldDocsRef.current = activeWorldDocuments;
  const latestDnaRef = useRef<UniversalGameDnaDocument | undefined>(customDna);
  latestDnaRef.current = customDna;

  const pushHotReloadToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const payload = buildHotReloadMessagePayload({
      projectId: activeGame.projectId,
      worldDocuments: latestWorldDocsRef.current,
      dna: latestDnaRef.current,
    });
    win.postMessage(payload, '*');
  }, [activeGame.projectId]);

  useEffect(() => {
    if (view !== 'workspace') return;
    pushHotReloadToIframe();
  }, [view, activeWorldDocuments, customDna, pushHotReloadToIframe]);

  const safeHtmlGame = useMemo(
    () =>
      preparePlayableHtml(activeGame.htmlGame, {
        projectId: activeGame.projectId,
        worldDocuments: latestWorldDocsRef.current,
        dna: latestDnaRef.current,
      }),
    [activeGame.htmlGame, activeGame.projectId, iframeKey]
  );

  const persistLocalDraft = (game: GeneratedGame) => {
    // If a user generates immediately after first paint, hydrate existing drafts
    // before writing so an early action cannot overwrite previously saved games.
    if (!localDraftsHydratedRef.current) {
      localDraftsHydratedRef.current = true;
      setLocalDrafts(readStoredLocalDrafts());
    }
    setLocalDrafts((prev) => {
      const projectGame = {
        ...game,
        projectId: ensureAssetProjectId(game.projectId, game.id),
      };
      const next = [projectGame, ...prev.filter((g) => g.projectId !== projectGame.projectId)].slice(0, 8);
      try {
        localStorage.setItem('qengine-local-games', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const createOfflineGameAndOpen = async (
    promptToUse: string,
    assets: BundledGameAsset[] = [],
    localMemoryContext = '',
    localRefinementContext = ''
  ): Promise<boolean> => {
    try {
      const { generateOfflineGame } = await import('./lib/offlineGameGenerator');
      const generated = generateOfflineGame({ prompt: promptToUse, localMemoryContext, localRefinementContext, qualityPreset: engineSettings.qualityPreset });
      generated.projectId = createAssetProjectId();
      const seenAssetIds = new Set<string>();
      generated.bundledAssets = [...assets, ...(generated.bundledAssets ?? [])]
        .filter((asset) => {
          if (!asset?.id || seenAssetIds.has(asset.id)) return false;
          seenAssetIds.add(asset.id);
          return true;
        })
        .slice(0, 8);
      setActiveGame(generated);
      setCustomDna(undefined);
      setGameScore(0);
      setIframeKey((key) => key + 1);
      persistLocalDraft(generated);
      setActiveTab('generator');
      setSubmittedPrompt(promptToUse);
      setAgentSteps([{
        id: 'offline-generation',
        status: 'done',
        label: 'Generator lokal selesai',
        detail: `Game ${generated.genre} siap dimainkan dan dibuat langsung di perangkat ini.`,
      }]);
      setView('workspace');
      notify('ok', 'Mode offline: prototipe playable dibuat secara lokal tanpa biaya provider AI.');
      return true;
    } catch (error) {
      notify('err', 'Game belum berhasil dibuat. Periksa kembali ide game Anda, lalu coba lagi.');
      setView('home');
      return false;
    }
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

  const getAuthenticatedAiHeaders = useCallback(async (forceRefreshKey = false): Promise<Record<string, string>> => {
    if (!isFirebaseConfigured()) {
      return { 'Content-Type': 'application/json' };
    }
    try {
      const { buildAuthenticatedAiHeaders } = await import('./lib/apiKeyService');
      return await buildAuthenticatedAiHeaders({ forceRefreshKey });
    } catch {
      return { 'Content-Type': 'application/json' };
    }
  }, []);

  const handleRotateUserApiKey = useCallback(async () => {
    if (!user) return;
    try {
      const { ensureUserApiKeyForCurrentUser } = await import('./lib/apiKeyService');
      const rotated = await ensureUserApiKeyForCurrentUser({ forceRotate: true });
      setUserApiKeyMeta({
        keyPrefix: rotated.keyPrefix,
        keyLast4: rotated.keyLast4,
        keyVersion: rotated.keyVersion,
        apiKey: rotated.apiKey,
      });
      notify('ok', `API key pribadi diperbarui (${rotated.keyPrefix}••••${rotated.keyLast4}, v${rotated.keyVersion}).`);
    } catch (error) {
      notify('err', getUserFacingErrorMessage(error, 'API key belum dapat diperbarui. Periksa koneksi akun lalu coba lagi.'));
    }
  }, [user, notify]);

  const runGenerationRequest = useCallback(async (
    promptToUse: string,
    options?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; bypassAuthGate?: boolean; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string; skipOfflinePreflight?: boolean }
  ) => {
    const assetsToUse = options?.assets ?? attachedAssets;
    const askOfflineClarification = async (): Promise<boolean> => {
      const { analyzeOfflineGamePrompt } = await import('./lib/offlineGameGenerator');
      const analysis = analyzeOfflineGamePrompt(promptToUse);
      if (analysis.status !== 'clarify' || !analysis.clarification) return false;
      setGameClarification({
        prompt: promptToUse,
        question: analysis.clarification.question,
        options: [...analysis.clarification.options],
        selected: analysis.clarification.options[0] ?? '',
        generationOptions: options,
      });
      setActiveTab('generator');
      setView('home');
      return true;
    };
    if (!options?.skipOfflinePreflight && (options?.localOnly || isStaticPagesWithoutBackend())) {
      if (await askOfflineClarification()) return;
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
    const timeoutId = window.setTimeout(() => controller.abort(), 190000);

    try {
      const requestBody = JSON.stringify({
        prompt: promptToUse,
        targetPlatform: 'Browser (desktop + mobile web; responsive 320px+, Canvas/WebGL)',
        includeGodot: /Include Godot project bundle: yes/i.test(promptToUse) || (!/Include Godot project bundle: no/i.test(promptToUse) && /\bGodot(?:\s*4)?\b/i.test(promptToUse)),
        visualStyle: 'Crisp Geometric Arcade',
        useSearchGrounding: Boolean(options?.useSearchGrounding),
        qualityPreset: engineSettings.qualityPreset,
        targetFps: engineSettings.targetFps,
        assets: assetsToUse,
        localMemoryContext: typeof options?.localMemoryContext === 'string' ? options.localMemoryContext.slice(0, 1600) : '',
      });

      if (options?.localOnly || isStaticPagesWithoutBackend()) {
        await createOfflineGameAndOpen(promptToUse, assetsToUse, options?.localMemoryContext ?? '', options?.localRefinementContext ?? '');
        return;
      }

      let headers = await getAuthenticatedAiHeaders(false);
      const generateUrl = getApiUrl('/api/games/generate-stream');
      let res = await fetch(generateUrl, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: requestBody,
      });

      if (res.status === 401 && headers['X-QEngine-User-Key']) {
        headers = await getAuthenticatedAiHeaders(true);
        res = await fetch(generateUrl, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: requestBody,
        });
      }

      if (!res.ok || !res.body) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        const providerError = `${errData.error ?? ''} ${errData.message ?? ''}`;
        const canUseOfflineFallback =
          res.status === 404 ||
          res.status === 405 ||
          res.status === 429 ||
          (res.status === 503 && /AI_PROVIDER_NOT_CONFIGURED|GEMINI_API_KEY_MISSING|OPENAI_API_KEY_MISSING|provider AI/i.test(providerError));
        if (canUseOfflineFallback) {
          if (!options?.skipOfflinePreflight && await askOfflineClarification()) return;
          await createOfflineGameAndOpen(promptToUse, assetsToUse, options?.localMemoryContext ?? '', options?.localRefinementContext ?? '');
          return;
        }
        if (res.status === 401 && isFirebaseConfigured()) {
          setPendingGeneration({ prompt: promptToUse, options });
          setAuthModalError(getUserFacingErrorMessage(errData.message, 'Silakan login dengan Google untuk melanjutkan pembuatan game.'));
          setAuthModalOpen(true);
        } else if (res.status === 404 || res.status === 405) {
          notify(
            'err',
            'Endpoint AI tidak tersedia pada host statis ini. Atur VITE_QENGINE_API_BASE_URL untuk menghubungkan backend QEngine.'
          );
        } else {
          notify('err', getUserFacingErrorMessage(errData.message || errData.error, 'Game belum dapat dibuat. Coba lagi atau gunakan generator lokal.'));
        }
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
            bundledAssets: payload.game.bundledAssets ?? assetsToUse,
            projectId: createAssetProjectId(),
            promptUsed: promptToUse,
          };
          setActiveGame(generated);
          setCustomDna(undefined);
          setIframeKey((k) => k + 1);
          persistLocalDraft(generated);
          void syncPrivateCloudProject(generated);
          completed = true;
          setView('workspace');
        } else if (eventName === 'error') {
          const errPayload = JSON.parse(dataLine) as { error?: string };
          errored = true;
          notify('err', getUserFacingErrorMessage(errPayload.error, 'Game belum dapat dihasilkan. Coba lagi atau gunakan generator lokal.'));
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
      if (!isAbort && err instanceof TypeError) {
        if (!options?.skipOfflinePreflight && await askOfflineClarification()) return;
        await createOfflineGameAndOpen(promptToUse, assetsToUse, options?.localMemoryContext ?? '', options?.localRefinementContext ?? '');
      } else {
        notify(
          'err',
          isAbort
            ? 'Permintaan melebihi batas waktu. Silakan coba lagi.'
            : 'Koneksi terputus saat membuat game. Coba lagi.'
        );
        setView('home');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsGenerating(false);
    }
  }, [attachedAssets, engineSettings.qualityPreset, engineSettings.targetFps, getAuthenticatedAiHeaders, notify, syncPrivateCloudProject]);

  const handleGenerate = async (
    overridePrompt?: string,
    options?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string }
  ) => {
    const promptToUse = (overridePrompt ?? prompt).trim();
    if (promptToUse.length < 3 || isGenerating) {
      if (promptToUse.length < 3) {
        notify('err', 'Tulis ide game minimal 3 karakter.');
      }
      return;
    }

    if (options?.localOnly || isStaticPagesWithoutBackend()) {
      setGameClarification(null);
      await runGenerationRequest(promptToUse, options);
      return;
    }

    if (shouldRequireGoogleAuthBeforeGenerate() && !authReady) {
      setPendingGeneration({ prompt: promptToUse, options });
      try {
        sessionStorage.setItem(
          'qengine-pending-gen-v1',
          JSON.stringify({ prompt: promptToUse, useSearchGrounding: Boolean(options?.useSearchGrounding), localMemoryContext: options?.localMemoryContext?.slice(0, 1600) ?? '' })
        );
      } catch {
        // ignore storage quota
      }
      return;
    }

    if (shouldRequireGoogleAuthBeforeGenerate() && !user) {
      setPendingGeneration({ prompt: promptToUse, options });
      try {
        sessionStorage.setItem(
          'qengine-pending-gen-v1',
          JSON.stringify({ prompt: promptToUse, useSearchGrounding: Boolean(options?.useSearchGrounding), localMemoryContext: options?.localMemoryContext?.slice(0, 1600) ?? '' })
        );
      } catch {
        // ignore storage quota
      }
      setAuthModalError(null);
      setAuthModalOpen(true);
      return;
    }

    await runGenerationRequest(promptToUse, options);
  };

  useEffect(() => {
    if (!authReady) return;
    let draftPrompt = pendingGenerationRef.current;
    if (!draftPrompt) {
      try {
        const raw = sessionStorage.getItem('qengine-pending-gen-v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { prompt?: string; useSearchGrounding?: boolean; localMemoryContext?: string };
          if (parsed.prompt && parsed.prompt.trim().length >= 3) {
            draftPrompt = {
              prompt: parsed.prompt.trim(),
              options: { useSearchGrounding: Boolean(parsed.useSearchGrounding), localMemoryContext: typeof parsed.localMemoryContext === 'string' ? parsed.localMemoryContext.slice(0, 1600) : '' },
            };
          }
        }
      } catch {
        // ignore malformed storage
      }
    }
    if (!draftPrompt || isGenerating) return;
    if (!user?.uid) {
      setAuthModalError(null);
      setAuthModalOpen(true);
      return;
    }

    setPendingGeneration(null);
    pendingGenerationRef.current = null;
    try { sessionStorage.removeItem('qengine-pending-gen-v1'); } catch {}
    setAuthModalOpen(false);
    setPrompt(draftPrompt.prompt);
    void runGenerationRequest(draftPrompt.prompt, draftPrompt.options);
  }, [authReady, user?.uid, isGenerating, runGenerationRequest]);

  const handleCancelSigningIn = useCallback(() => {
    signInAttemptIdRef.current += 1;
    setAuthModalSigningIn(false);
    setAuthModalError('Proses login Google dibatalkan. Klik "Coba Masuk Lagi" atau gunakan tab browser utama.');
    setAuthModalStandaloneFallback(shouldOfferStandaloneTabForAuthError({ code: 'auth/popup-closed-by-user' }));
  }, []);

  const handleModalGoogleSignIn = async () => {
    if (authModalSigningIn) return;
    const attemptId = ++signInAttemptIdRef.current;
    setAuthModalSigningIn(true);
    setAuthModalError(null);
    setAuthModalStandaloneFallback(false);
    if (pendingGenerationRef.current) {
      try {
        sessionStorage.setItem(
          'qengine-pending-gen-v1',
          JSON.stringify({
            prompt: pendingGenerationRef.current.prompt,
            useSearchGrounding: Boolean(pendingGenerationRef.current.options?.useSearchGrounding),
            localMemoryContext: pendingGenerationRef.current.options?.localMemoryContext?.slice(0, 1600) ?? '',
          })
        );
      } catch {
        // ignore storage errors
      }
    }
    try {
      const firebaseModule = await import('./firebaseAuth');
      let signedInUser = firebaseModule.auth.currentUser;
      if (!signedInUser) {
        const cred = await firebaseModule.signInWithGoogle();
        if (signInAttemptIdRef.current !== attemptId) return;
        if (!cred?.user) {
          // Redirect flow triggered (standalone mobile browser) — page will resume after Google redirect
          return;
        }
        signedInUser = cred.user;
      }
      if (signInAttemptIdRef.current !== attemptId) return;

      setUser(signedInUser);
      setAuthReady(true);
      const snapshot = writePersistedAuthSession({
        uid: signedInUser.uid,
        email: signedInUser.email,
        displayName: signedInUser.displayName,
        photoURL: signedInUser.photoURL,
        emailVerified: signedInUser.emailVerified,
        providerId: signedInUser.providerData?.[0]?.providerId || 'google.com',
        source: 'firebase',
      });
      setPersistedSession(snapshot);

      const { ensureUserApiKeyForCurrentUser } = await import('./lib/apiKeyService');
      const keyState = await ensureUserApiKeyForCurrentUser();
      if (signInAttemptIdRef.current !== attemptId) return;

      setUserApiKeyMeta({
        keyPrefix: keyState.keyPrefix,
        keyLast4: keyState.keyLast4,
        keyVersion: keyState.keyVersion,
        apiKey: keyState.apiKey,
      });

      setAuthModalOpen(false);
      setAuthModalStandaloneFallback(false);
      const accountLabel = signedInUser.displayName || signedInUser.email || 'Akun Google';
      const staticMode = isStaticPagesWithoutBackend() || keyState.source === 'client-static';

      if (pendingCloudSaveRef.current) {
        pendingCloudSaveRef.current = false;
        notify('ok', `Masuk sebagai ${accountLabel} · API Key & Cloud Save siap.`);
        void handleSaveCloud();
        return;
      }

      const pending = pendingGenerationRef.current;
      if (pending) {
        setPendingGeneration(null);
        pendingGenerationRef.current = null;
        try { sessionStorage.removeItem('qengine-pending-gen-v1'); } catch {}
        if (staticMode) {
          notify(
            'ok',
            `Masuk sebagai ${accountLabel}. Cloud Save & Profil aktif; hubungkan VITE_QENGINE_API_BASE_URL untuk AI Generator.`
          );
          return;
        }
        notify('ok', `Masuk sebagai ${accountLabel} · API Key siap.`);
        await runGenerationRequest(pending.prompt, pending.options);
        return;
      }

      notify(
        'ok',
        staticMode
          ? `Masuk sebagai ${accountLabel} · Profil & Cloud Save aktif.`
          : `Masuk sebagai ${accountLabel} · API Key siap.`
      );
    } catch (error) {
      if (signInAttemptIdRef.current !== attemptId) return;
      setAuthModalError(getGoogleAuthErrorMessage(error));
      setAuthModalStandaloneFallback(shouldOfferStandaloneTabForAuthError(error));
    } finally {
      if (signInAttemptIdRef.current === attemptId) {
        setAuthModalSigningIn(false);
      }
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      signInAttemptIdRef.current += 1;
      clearPersistedAuthSession();
      setPersistedSession(null);
      setUserApiKeyMeta(null);
      setUser(null);
      setMyGames([]);
      setPendingGeneration(null);
      pendingGenerationRef.current = null;
      pendingCloudSaveRef.current = false;
      setAuthModalError(null);
      setAuthModalStandaloneFallback(false);
      lastScoreSyncRef.current = { gameId: '', score: -1, at: 0 };
      setActiveGame((prev) =>
        prev.ownerId && !prev.isPublic
          ? { ...prev, id: undefined, ownerId: undefined, isPublic: false }
          : prev
      );
      try {
        sessionStorage.removeItem('qengine-active-cloud-id');
        sessionStorage.removeItem('qengine-pending-gen-v1');
      } catch {
        // ignore storage errors
      }
      const [{ clearCachedUserApiKeySession }, { logOut }] = await Promise.all([
        import('./lib/apiKeyService'),
        import('./firebaseAuth'),
      ]);
      clearCachedUserApiKeySession();
      const logoutResult = await logOut();
      setMenuOpen(false);
      if (logoutResult?.warningError) {
        notify('err', getGoogleSignOutErrorMessage(logoutResult.warningError));
      } else {
        notify('ok', 'Anda telah keluar dari akun Google.');
      }
    } catch (error) {
      notify('err', getGoogleSignOutErrorMessage(error));
    } finally {
      setLoggingOut(false);
    }
  };

  const executeRefine = async (instruction: string) => {
    if (instruction.trim().length < 2 || refining) return;
    if (shouldRequireGoogleAuthBeforeGenerate() && !user) {
      setAuthModalError(null);
      setAuthModalOpen(true);
      return;
    }
    if (isStaticPagesWithoutBackend()) {
      notify('err', 'Fitur AI Refine membutuhkan backend (VITE_QENGINE_API_BASE_URL) saat dijalankan dari GitHub Pages statis.');
      return;
    }
    setRefining(true);
    setStatusMsg(null);
    const assetsToUse = attachedAssets.length ? attachedAssets : activeGame.bundledAssets || [];
    try {
      const headers = await getAuthenticatedAiHeaders(false);
      const res = await fetch(getApiUrl('/api/games/refine'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          instruction: instruction.trim().slice(0, 1200),
          qualityPreset: engineSettings.qualityPreset,
          targetFps: engineSettings.targetFps,
          assets: assetsToUse,
          currentGame: {
            title: activeGame.title,
            genre: activeGame.genre,
            summary: activeGame.summary,
            controls: activeGame.controls,
            promptUsed: activeGame.promptUsed,
            htmlGame: activeGame.htmlGame,
            godotMainScene: activeGame.godotMainScene,
            godotMainScript: activeGame.godotMainScript,
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        title?: string;
        summary?: string;
        changeNotes?: string;
        htmlGame?: string;
        godotMainScene?: string;
        godotMainScript?: string;
      };
      if (!res.ok || !data.htmlGame) {
        notify('err', getUserFacingErrorMessage(data.message || data.error, 'Game belum dapat diperbarui. Silakan coba lagi.'));
        appendConsoleLog({ level: 'error', source: 'ai', message: data.message || data.error || 'AI refine gagal.' });
        return;
      }
      const updated: GeneratedGame = {
        ...activeGame,
        title: data.title || activeGame.title,
        summary: data.summary || activeGame.summary,
        htmlGame: data.htmlGame,
        godotMainScene: data.godotMainScene || activeGame.godotMainScene,
        godotMainScript: data.godotMainScript || activeGame.godotMainScript,
        bundledAssets: assetsToUse.length ? assetsToUse : activeGame.bundledAssets,
      };
      setActiveGame(updated);
      setRefineText('');
      setIframeKey((k) => k + 1);
      persistLocalDraft(updated);
      void syncPrivateCloudProject(updated);
      appendConsoleLog({ level: 'info', source: 'ai', message: data.changeNotes || 'Game diperbarui oleh AI.' });
      notify('ok', data.changeNotes || 'Game diperbarui.');
    } catch {
      notify('err', 'Gagal memperbarui game.');
    } finally {
      setRefining(false);
    }
  };

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeRefine(refineText);
  };

  const loadStarterIntoState = async (enterWorkspace: boolean) => {
    try {
      const { STARTER_GAME } = await import('./data/starterGame');
      setActiveGame({ ...STARTER_GAME, projectId: createAssetProjectId() });
      setCustomDna(undefined);
      setGameScore(0);
      setIframeKey((k) => k + 1);
      if (enterWorkspace) setView('workspace');
    } catch {
      notify('err', 'Game starter gagal dimuat. Silakan coba lagi.');
    }
  };

  const handleGenerateTts = async () => {
    const line = activeGame.announcerLine || `Selamat bermain ${activeGame.title}!`;
    const cacheKey = `Fenrir:${line.trim().slice(0, 260)}`;
    const cachedUrl = ttsCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      setTtsAudioUrl(cachedUrl);
      if (audioRef.current) {
        audioRef.current.src = cachedUrl;
        void audioRef.current.play().catch(() => {});
      }
      return;
    }

    if (isStaticPagesWithoutBackend()) {
      notify('err', 'Suara intro AI membutuhkan backend (VITE_QENGINE_API_BASE_URL) saat di GitHub Pages statis.');
      return;
    }

    setTtsLoading(true);
    try {
      const headers = await getAuthenticatedAiHeaders(false);
      const res = await fetch(getApiUrl('/api/games/tts'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: line, voiceName: 'Fenrir' }),
      });
      const data = (await res.json()) as { error?: string; audioBase64?: string; mimeType?: string };
      if (!res.ok || !data.audioBase64) {
        notify('err', getUserFacingErrorMessage(data.error, 'Audio intro belum dapat dibuat. Silakan coba lagi.'));
        return;
      }
      const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (ttsCacheRef.current.size >= 6) {
        const oldest = ttsCacheRef.current.keys().next().value;
        if (oldest !== undefined) ttsCacheRef.current.delete(oldest);
      }
      ttsCacheRef.current.set(cacheKey, url);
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
      pendingCloudSaveRef.current = true;
      setMenuOpen(false);
      setAuthModalError(null);
      setAuthModalOpen(true);
      return;
    }
    setSavingCloud(true);
    try {
      const [firebaseModule, repository] = await Promise.all([
        import('./firebaseAuth'),
        import('./lib/gameRepository'),
      ]);
      const gameToSave = {
        ...activeGame,
        projectId: ensureAssetProjectId(activeGame.projectId, activeGame.id),
      };
      const savedId = await repository.saveGameToCloud(gameToSave, cloudPublicOnSave);
      setActiveGame((prev) => ({
        ...prev,
        projectId: gameToSave.projectId,
        id: savedId,
        ownerId: firebaseModule.auth.currentUser?.uid,
        isPublic: cloudPublicOnSave,
      }));
      await refreshSavedGames();
      setMenuOpen(false);
      notify('ok', cloudPublicOnSave ? 'Game disimpan ke Cloud (Publik).' : 'Game disimpan ke Cloud (Privat).');
    } catch (err) {
      notify('err', getUserFacingErrorMessage(err, 'Game belum dapat disimpan ke Cloud. Periksa koneksi dan akses akun.'));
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
      notify('err', getUserFacingErrorMessage(err, 'Game belum dapat dihapus. Periksa koneksi dan akses akun.'));
    }
  };

  const handleToggleVisibility = async (id: string, nextPublic: boolean) => {
    try {
      const { updateCloudGameVisibility } = await import('./lib/gameRepository');
      await updateCloudGameVisibility(id, nextPublic);
      await refreshSavedGames();
      notify('ok', nextPublic ? 'Game dipublikasikan ke Community Arcade.' : 'Game diubah menjadi Privat.');
    } catch (err) {
      notify('err', getUserFacingErrorMessage(err, 'Visibilitas game belum dapat diubah. Coba lagi.'));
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

  const savedPlayList: Array<{ key: string; cloudId?: string; game: GeneratedGame }> = [
    ...myGames.map((g) => ({ key: `my-${g.id}`, cloudId: g.id, game: cloudDocToGeneratedGame(g) })),
    ...localDrafts
      .filter((d) => !myGames.some((m) => m.title === d.title))
      .map((d, i) => ({ key: `local-${i}-${d.title}`, game: d })),
    ...publicGames
      .filter((p) => !myGames.some((m) => m.id === p.id))
      .slice(0, 4)
      .map((p) => ({ key: `pub-${p.id}`, game: cloudDocToGeneratedGame(p) })),
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#090d18] dark:text-[#edf3ff]">
      {/* ULTRA-MINIMAL TOP BAR */}
      <header className="h-12 shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#090d18]">
        <div className="max-w-4xl mx-auto h-full px-1.5 sm:px-4 flex items-center justify-between gap-1 sm:gap-2 min-w-0">
          {view === 'workspace' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPrompt('');
                  try { sessionStorage.removeItem('qengine-active-cloud-id'); } catch {}
                  setView('home');
                }}
                aria-label="Buat game baru"
                className="min-h-[44px] min-w-[40px] max-[359px]:min-w-[36px] sm:min-w-[44px] px-1.5 sm:px-2 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="max-[319px]:hidden">Baru</span>
              </button>

              <h1 className="text-xs sm:text-sm font-bold truncate text-center flex-1 min-w-0 px-0.5 sm:px-1">
                {activeGame.title}
              </h1>

              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <span data-testid="game-score" aria-live="polite" aria-label={`Skor permainan ${gameScore}`} className="px-1 sm:px-2 text-xs font-bold tabular-nums text-emerald-700 dark:text-[#a4f36c]">{gameScore}</span>
                <button
                  type="button"
                  onClick={() => setIframeKey((k) => k + 1)}
                  aria-label="Ulangi game"
                  className="min-h-[44px] min-w-[40px] max-[359px]:min-w-[36px] sm:min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menu lainnya"
                  className="min-h-[44px] min-w-[40px] max-[359px]:min-w-[36px] sm:min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 px-1.5 sm:px-2 min-w-0">
                <span className="w-6 h-6 rounded-md bg-[#a4f36c] text-[#09121e] grid place-items-center font-extrabold text-xs shrink-0">
                  Q
                </span>
                <span className="font-extrabold text-sm tracking-tight truncate">QEngine</span>
              </div>

              {view === 'home' && (
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menu lainnya"
                  className="min-h-[44px] min-w-[40px] max-[359px]:min-w-[36px] sm:min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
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
            ['ide', 'Web IDE'],
            ['mungil', 'Mungil Language'],
            ['assets', 'Asset Studio'],
            ['workflow', 'Workflow'],
            ['quality', 'Quality Center'],
            ['engine', 'Engine Core'],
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
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] line-clamp-2">{statusMsg.text}</span>
            <button
              type="button"
              aria-label="Tutup notifikasi"
              onClick={() => setStatusMsg(null)}
              className="min-h-[36px] min-w-[36px] grid place-items-center rounded-md font-bold shrink-0 hover:bg-black/10"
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
                onChange={(e) => { setPrompt(e.target.value); setGameClarification(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleGenerate();
                  }
                }}
                placeholder="Tulis ide game Anda di sini..."
                className="w-full resize-none bg-transparent text-base leading-relaxed focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <label className="min-h-[44px] max-w-full px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#a4f36c] text-slate-700 dark:text-slate-200 min-w-0 max-[359px]:flex-1">
                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{attachedAssets.length > 0 ? `Aset (${attachedAssets.length}/8)` : 'Lampirkan Aset'}</span>
                  <input
                    type="file"
                    multiple
                    aria-label="Lampirkan file aset game"
                    accept=".png,.webp,.gif,.svg,.json,.atlas,.tpsheet,.glb,.gltf,.fbx,.ogg,.webm,.mp3,.aac,.mid,.midi,.wav"
                    onChange={(e) => {
                      void handleAttachAssetFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  disabled={prompt.trim().length < 3}
                  className="min-h-[44px] max-w-full px-4 sm:px-5 rounded-xl bg-[#a4f36c] text-[#09121e] font-bold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0 max-[359px]:flex-1"
                >
                  <span>Buat Game</span>
                  <ArrowUp className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {attachedAssets.length > 0 && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Sprite, Atlas, 3D, Audio &amp; MIDI siap disematkan</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('assets')}
                      className="font-semibold text-emerald-700 dark:text-[#a4f36c] hover:underline"
                    >
                      Inspeksi di Asset Studio
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {attachedAssets.map((asset) => (
                      <div
                        key={asset.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-2.5 py-1.5 flex items-center justify-between gap-2 min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold truncate">{asset.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{asset.summary}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachedAsset(asset.id)}
                          aria-label={`Hapus ${asset.name}`}
                          className="min-h-[34px] min-w-[34px] grid place-items-center rounded-md text-slate-400 hover:text-rose-500 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>

            {gameClarification && (
              <section
                aria-label="Konfirmasi spesifikasi game"
                className="rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/20 p-3 space-y-3"
              >
                <p className="text-sm font-semibold leading-snug">{gameClarification.question}</p>
                <select
                  value={gameClarification.selected}
                  onChange={(event) => setGameClarification((current) => current ? { ...current, selected: event.target.value } : current)}
                  className="w-full min-h-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-3 text-sm"
                  aria-label="Genre offline yang dipilih"
                >
                  {gameClarification.options.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setGameClarification(null)}
                    className="min-h-10 flex-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold"
                  >
                    Ubah prompt
                  </button>
                  <button
                    type="button"
                    disabled={!gameClarification.selected}
                    onClick={() => {
                      const clarifiedPrompt = [gameClarification.prompt, '', `Primary game genre: ${gameClarification.selected}. Treat this as the primary requested genre.`].join(String.fromCharCode(10));
                      const generationOptions = gameClarification.generationOptions;
                      setPrompt(clarifiedPrompt);
                      setGameClarification(null);
                      void runGenerationRequest(clarifiedPrompt, { ...generationOptions, skipOfflinePreflight: true });
                    }}
                    className="min-h-10 flex-1 rounded-lg bg-[#a4f36c] px-3 text-xs font-bold text-[#09121e] disabled:opacity-40"
                  >
                    Konfirmasi &amp; buat
                  </button>
                </div>
              </section>
            )}

            <div className="flex flex-col items-center justify-center gap-2">
              <button
                type="button"
                aria-expanded={promptPresetsOpen}
                onClick={() => setPromptPresetsOpen((open) => !open)}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#a4f36c]"
              >
                {promptPresetsOpen ? 'Tutup preset cepat' : 'Tampilkan preset cepat'}
              </button>
              {promptPresetsOpen && (
                <React.Suspense fallback={<span role="status" className="text-xs text-slate-500">Memuat preset...</span>}>
                  <PromptPresetSuggestions onSelect={(value) => { setPrompt(value); setPromptPresetsOpen(false); }} />
                </React.Suspense>
              )}
            </div>
          </div>
        </main>
      )}

      {view === 'home' && activeTab !== 'generator' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-5">
          <div className="mx-auto w-full max-w-6xl">
            <React.Suspense fallback={<div role="status" className="py-12 text-center text-sm text-slate-500">Memuat modul studio...</div>}>
            {activeTab === 'prompt' && (
              <PromptStudioView
                qualityPreset={engineSettings.qualityPreset}
                memoryScope={user?.uid ? `user:${user.uid}` : 'guest'}
                attachedAssets={attachedAssets}
                onAddAssetFiles={handleAttachAssetFiles}
                onRemoveAsset={handleRemoveAttachedAsset}
                onUpdateAsset={handleUpdateAttachedAsset}
                getAiHeaders={() => getAuthenticatedAiHeaders(false)}
                onSendToGenerator={(text, options) => {
                  setPrompt(text);
                  setActiveTab('generator');
                  void handleGenerate(text, options);
                }}
              />
            )}
            {activeTab === 'arcade' && (
              <ArcadeView
                publicGames={publicGames}
                myGames={myGames}
                localDrafts={localDrafts}
                loading={!authReady && !persistedSession}
                isSignedIn={Boolean(user || (!authReady && persistedSession))}
                onPlayGame={(game) => {
                  if (game.id && !game.id.startsWith('starter-')) {
                    try { sessionStorage.setItem('qengine-active-cloud-id', game.id); } catch {}
                  } else {
                    try { sessionStorage.removeItem('qengine-active-cloud-id'); } catch {}
                  }
                  setActiveGame({
                    ...game,
                    projectId: ensureAssetProjectId(game.projectId, game.id),
                  });
                  setCustomDna(undefined);
                  setGameScore(0);
                  setIframeKey((key) => key + 1);
                  setView('workspace');
                }}
                onDeleteCloudGame={(id) => { void handleDeleteCloud(id); }}
                onToggleVisibility={handleToggleVisibility}
                onRefresh={refreshSavedGames}
                onSignIn={() => {
                  setAuthModalError(null);
                  setAuthModalOpen(true);
                }}
              />
            )}
            {activeTab === 'mungil' && <MungilWorkbenchView />}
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
            {activeTab === 'ide' && (
              <WebIdeView
                activeGame={activeGame}
                customDna={customDna}
                worldDocuments={activeWorldDocuments}
                consoleLogs={consoleLogs}
                onClearLogs={() => setConsoleLogs([])}
                onAddLog={appendConsoleLog}
                onUpdateGame={(updated) => {
                  const nextGame: GeneratedGame = {
                    ...updated,
                    projectId: ensureAssetProjectId(updated.projectId ?? activeGame.projectId, updated.id ?? activeGame.id),
                  };
                  setActiveGame(nextGame);
                  setIframeKey((k) => k + 1);
                  persistLocalDraft(nextGame);
                  void syncPrivateCloudProject(nextGame);
                }}
                onLoadStarter={() => loadStarterIntoState(false)}
                onAiDebugFix={executeRefine}
                refining={refining}
              />
            )}
            {activeTab === 'assets' && (
              <>
              <ProjectAssetLibrary
                gameId={activeGame.id}
                projectId={activeGame.projectId}
                legacyAssetManifest={activeGame.assetManifest}
                pendingAssets={attachedAssets}
                onRepairLegacyAssetReference={(entry) => {
                  const updatedGame: GeneratedGame = {
                    ...activeGame,
                    assetManifest: (activeGame.assetManifest || []).filter((name) => name !== entry),
                  };
                  setActiveGame(updatedGame);
                  persistLocalDraft(updatedGame);
                }}
              />
              <AssetStudioView
                activeGame={activeGame}
                qualityPreset={engineSettings.qualityPreset}
                onLoadStarter={() => loadStarterIntoState(false)}
                onNotify={notify}
                attachedAssets={attachedAssets}
                onAddAssetFiles={handleAttachAssetFiles}
                onAppendAsset={handleAppendSampleAsset}
                onRemoveAsset={handleRemoveAttachedAsset}
                onUpdateAsset={handleUpdateAttachedAsset}
                onUseAssetsInGenerator={() => setActiveTab('generator')}
              />
              </>
            )}
            {activeTab === 'workflow' && (
              <WorkflowEditorView
                activeGame={activeGame}
                dna={customDna}
                onChangeDna={setCustomDna}
                onNotify={notify}
                onSendPrototypePrompt={(text) => {
                  setPrompt(text);
                  setActiveTab('generator');
                  void handleGenerate(text);
                }}
              />
            )}
            {activeTab === 'quality' && (
              <QualityCenterView
                activeGame={activeGame}
                dna={customDna}
              />
            )}
            {activeTab === 'engine' && (
              <EngineArchitectureView
                settings={engineSettings}
                onUpdateSettings={setEngineSettings}
                isSignedIn={Boolean(user || (!authReady && persistedSession))}
                onSignIn={() => {
                  setAuthModalError(null);
                  setAuthModalOpen(true);
                }}
                onSyncCloudSettings={async () => {
                  try {
                    const { saveUserEngineSettings } = await import('./lib/gameRepository');
                    await saveUserEngineSettings(engineSettings);
                    notify('ok', 'Profil QEngine disimpan ke Cloud Firestore.');
                  } catch (err) {
                    notify('err', getUserFacingErrorMessage(err, 'Profil QEngine belum dapat disinkronkan ke Cloud.'));
                  }
                }}
                onLoadCloudSettings={async () => {
                  try {
                    const { loadUserEngineSettings } = await import('./lib/gameRepository');
                    const loaded = await loadUserEngineSettings();
                    if (loaded) {
                      setEngineSettings(loaded);
                      notify('ok', 'Profil QEngine dimuat dari Cloud Firestore.');
                    } else {
                      notify('ok', 'Belum ada profil tersimpan di Cloud.');
                    }
                  } catch (err) {
                    notify('err', getUserFacingErrorMessage(err, 'Profil QEngine belum dapat dimuat dari Cloud.'));
                  }
                }}
                onNotify={notify}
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
              onLoad={pushHotReloadToIframe}
              sandbox="allow-scripts"
              className="w-full h-full border-0 block"
            />
          </div>

          <audio ref={audioRef} controls className={ttsAudioUrl ? 'w-full shrink-0' : 'hidden'} />

          {/* Single Slim Bottom Follow-up Prompt */}
          <form
            onSubmit={handleRefine}
            className="shrink-0 px-2 sm:px-3 py-2 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090d18]"
          >
            <div className="max-w-3xl mx-auto flex items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0e1625] px-2 py-1 min-w-0">
              <input
                value={refineText}
                onChange={(e) => setRefineText(e.target.value)}
                placeholder="Ubah gameplay atau tambah fitur..."
                className="flex-1 min-w-0 min-h-[42px] bg-transparent px-1.5 sm:px-2 text-base sm:text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={refining || refineText.trim().length < 2}
                aria-label="Terapkan perubahan"
                className="min-h-[40px] min-w-[40px] max-[359px]:min-w-[38px] rounded-lg bg-[#a4f36c] text-[#09121e] grid place-items-center disabled:opacity-40 shrink-0"
              >
                {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
              </button>
            </div>
          </form>
        </main>
      )}

      {/* COMPACT DRAWER (Hanya muncul saat tombol menu/lainnya diketuk) */}
      {menuOpen && (
        <React.Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/40 text-sm text-white">Memuat menu...</div>}>
          <StudioDrawer
            isWorkspace={view === 'workspace'} activeGame={activeGame} ttsLoading={ttsLoading}
            savingCloud={savingCloud} cloudPublicOnSave={cloudPublicOnSave} savedPlayList={savedPlayList} user={user}
            sessionAccountLabel={!authReady ? (persistedSession?.displayName || persistedSession?.email || null) : null}
            dark={dark}
            loggingOut={loggingOut}
            userApiKeyMeta={userApiKeyMeta}
            onClose={() => setMenuOpen(false)}
            onFullscreen={() => { void iframeRef.current?.requestFullscreen?.().catch(() => {}); setMenuOpen(false); }}
            onDownloadGodot={() => {
              void import('./lib/godotZip').then(({ downloadGodotZip }) => downloadGodotZip(activeGame))
                .then(() => notify('ok', 'Paket Godot berhasil diunduh.'))
                .catch((error: unknown) => notify('err', getUserFacingErrorMessage(error, 'Paket Godot belum dapat diekspor. Periksa aset lalu coba lagi.')));
              setMenuOpen(false);
            }}
            onDownloadHtml={() => {
              void import('./lib/godotZip').then(({ downloadPlayableHtml }) =>
                downloadPlayableHtml(activeGame, {
                  projectId: activeGame.projectId,
                  worldDocuments: activeWorldDocuments,
                  dna: customDna,
                })
              );
              setMenuOpen(false);
            }}
            onDownloadPwa={() => {
              void import('./lib/exportTargets')
                .then(({ downloadPwaExportZip }) =>
                  downloadPwaExportZip(activeGame, {
                    projectId: activeGame.projectId,
                    worldDocuments: activeWorldDocuments,
                    dna: customDna,
                  })
                )
                .then(() => notify('ok', 'Paket PWA (.zip) berhasil diunduh.'))
                .catch((error: unknown) => notify('err', getUserFacingErrorMessage(error, 'Paket PWA belum dapat diekspor. Coba lagi.')));
              setMenuOpen(false);
            }}
            onDownloadWebAv={() => {
              void import('./lib/exportTargets')
                .then(({ downloadWebAudiovisualZip }) =>
                  downloadWebAudiovisualZip(activeGame, {
                    projectId: activeGame.projectId,
                    worldDocuments: activeWorldDocuments,
                    dna: customDna,
                  })
                )
                .then(() => notify('ok', 'Paket Web AV Multi-File (.zip) berhasil diunduh.'))
                .catch((error: unknown) => notify('err', getUserFacingErrorMessage(error, 'Paket Web belum dapat diekspor. Coba lagi.')));
              setMenuOpen(false);
            }}
            onDownloadDesktop={() => {
              void import('./lib/exportTargets')
                .then(({ downloadDesktopExportZip }) =>
                  downloadDesktopExportZip(activeGame, {
                    projectId: activeGame.projectId,
                    worldDocuments: activeWorldDocuments,
                    dna: customDna,
                  })
                )
                .then(() => notify('ok', 'Paket Desktop Electron/Tauri (.zip) berhasil diunduh.'))
                .catch((error: unknown) => notify('err', getUserFacingErrorMessage(error, 'Paket Desktop belum dapat diekspor. Coba lagi.')));
              setMenuOpen(false);
            }}
            onDownloadCapacitor={() => {
              void import('./lib/exportTargets')
                .then(({ downloadMobileCapacitorZip }) =>
                  downloadMobileCapacitorZip(activeGame, {
                    projectId: activeGame.projectId,
                    worldDocuments: activeWorldDocuments,
                    dna: customDna,
                  })
                )
                .then(() => notify('ok', 'Paket Android Capacitor (.zip) berhasil diunduh.'))
                .catch((error: unknown) => notify('err', getUserFacingErrorMessage(error, 'Paket Android belum dapat diekspor. Coba lagi.')));
              setMenuOpen(false);
            }}
            onGenerateTts={() => { setMenuOpen(false); void handleGenerateTts(); }}
            onToggleCloudPublicOnSave={() => setCloudPublicOnSave((v) => !v)}
            onSaveCloud={() => { void handleSaveCloud(); }}
            onLoadStarter={async () => {
              setMenuOpen(false);
              await loadStarterIntoState(true);
            }}
            onPlaySaved={(game) => {
              if (game.id && !game.id.startsWith('starter-')) {
                try { sessionStorage.setItem('qengine-active-cloud-id', game.id); } catch {}
              } else {
                try { sessionStorage.removeItem('qengine-active-cloud-id'); } catch {}
              }
              setActiveGame({
                ...game,
                projectId: ensureAssetProjectId(game.projectId, game.id),
              });
              setIframeKey((k) => k + 1);
              setView('workspace');
              setMenuOpen(false);
            }}
            onDeleteCloud={(id) => { void handleDeleteCloud(id); }}
            onShowProof={() => { setMenuOpen(false); setProofOpen(true); }}
            onOpenGoogleDrive={() => { setMenuOpen(false); setDriveModalOpen(true); }}
            onToggleTheme={() => setDark((d) => !d)}
            onRotateApiKey={() => { void handleRotateUserApiKey(); }}
            onLogin={() => {
              setMenuOpen(false);
              setAuthModalError(null);
              setAuthModalOpen(true);
            }}
            onLogout={() => { void handleLogout(); }}
          />
        </React.Suspense>
      )}
      {authModalOpen && (
        <React.Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/50 text-sm text-white">Memuat login Google...</div>}>
          <AuthPromptModal
            open={authModalOpen}
            signingIn={authModalSigningIn}
            firebaseConfigured={isFirebaseConfigured()}
            alreadyAuthenticated={Boolean(user)}
            pendingPromptPreview={pendingGeneration?.prompt || prompt.trim() || undefined}
            errorMessage={authModalError}
            showStandaloneFallback={authModalStandaloneFallback}
            onGoogleSignIn={() => { void handleModalGoogleSignIn(); }}
            onCancelSigningIn={handleCancelSigningIn}
            onClose={() => {
              if (!authModalSigningIn) {
                setAuthModalOpen(false);
                setAuthModalError(null);
                setAuthModalStandaloneFallback(false);
                pendingCloudSaveRef.current = false;
                setPendingGeneration(null);
                pendingGenerationRef.current = null;
                try { sessionStorage.removeItem('qengine-pending-gen-v1'); } catch {}
              }
            }}
          />
        </React.Suspense>
      )}
      {proofOpen && (
        <React.Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-[#090d18] text-sm text-white">Memuat bukti uji...</div>}>
          <ProofGallery onClose={() => setProofOpen(false)} />
        </React.Suspense>
      )}
      {driveModalOpen && (
        <React.Suspense fallback={<div role="status" className="fixed inset-0 z-[60] grid place-items-center bg-black/50 text-sm text-white">Memuat Google Drive...</div>}>
          <GoogleDriveModal
            open={driveModalOpen}
            activeGame={activeGame}
            activeWorldDocuments={activeWorldDocuments}
            activeDna={customDna ?? null}
            onClose={() => setDriveModalOpen(false)}
            onNotify={notify}
            onRestoreProject={(snapshot) => {
              setActiveGame({
                ...snapshot.game,
                projectId: ensureAssetProjectId(snapshot.game.projectId, snapshot.game.id),
              });
              setActiveWorldDocuments(snapshot.worldDocuments ?? []);
              setCustomDna(snapshot.dna ?? undefined);
              setIframeKey((k) => k + 1);
              setView('workspace');
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
}

export default App;
