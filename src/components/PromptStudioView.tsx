import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Cpu, Download, Loader2, Paperclip, Play, Redo2, RotateCcw, Sparkles, Undo2, X } from 'lucide-react';
import { PROMPT_CAPABILITIES } from '../data/promptCapabilities';
import { PROMPT_PRESETS, searchPresetsByKeyword } from '../data/promptPresets';
import { ACCEPTED_ASSET_ACCEPT_ATTR } from '../lib/gameAssets';
import { getApiUrl, isStaticPagesWithoutBackend } from '../lib/apiBase';
import { addAiLearningNote, buildAiLearningContext, loadAiLearningMemory, removeAiLearningNote, saveAiLearningMemory, type AiLearningNoteKind } from '../lib/aiLearningMemory';
import { checkLocalLlmCompanion, generateLocalLlmCompletion } from '../lib/localLlmCompanion';
import { loadLocalAiSettings, saveLocalAiSettings } from '../lib/localAiSettings';

import type { QualityPresetId } from '../lib/engineArchitecture';
import type { BundledGameAsset } from '../types/game';

interface PromptStudioViewProps {
  onSendToGenerator: (
    promptText: string,
    options?: { useSearchGrounding?: boolean; assets?: BundledGameAsset[]; localMemoryContext?: string; localOnly?: boolean; localRefinementContext?: string }
  ) => void;
  qualityPreset?: QualityPresetId;
  memoryScope?: string;
  attachedAssets?: BundledGameAsset[];
  onAddAssetFiles?: (files: FileList | null) => Promise<void> | void;
  onRemoveAsset?: (id: string) => void;
  onUpdateAsset?: (id: string, patch: Partial<BundledGameAsset>) => void;
  getAiHeaders?: () => Promise<Record<string, string>>;
}

interface AiAssistSuggestion {
  mode: string;
  concept: {
    intent: string;
    qualityScore: number;
  };
  suggestion: {
    recommendedDimension: string;
    prototypeHook: string;
    sceneNodes: string[];
    assetMetadata: string[];
    engineeringBrief: string;
  };
}

const DEVICES = [
  'Desktop browser (Windows/macOS/Linux)',
  'Android smartphone',
  'iPhone / iOS',
  'Android tablet',
  'iPad',
  'Progressive Web App',
  'Foldable device',
];

const QUALITY_OPTIONS = [
  'Performance & battery',
  'Security & privacy',
  'Accessibility',
  'Offline-first & resilience',
  'Testing & CI/CD',
  'Localization',
];

const VISUAL_ENGINES = [
  'Canvas + SVG + CSS Hybrid',
  'WebGL 2D Shader (GLSL ES)',
  'WebGL 3D Real-Time (GLSL/Raymarch/Mesh)',
  'Canvas 2D Layered + Partikel',
  'WebGL / 3D Perspektif Real-Time',
  'SVG Vektor + CSS Motion',
];

const AUDIO_ENGINES = [
  'Web Audio 3D Surround (HRTF + Ambient Bed + Convolver)',
  'Web Audio API Multi-Voice Synth',
  'Web Audio + AudioWorklet + WAV Export',
  'Web Audio + AudioWorklet DSP',
  'Foley Prosedural + BGM Adaptif',
  'Minimal / Opsional',
];

const SPATIAL_AUDIO_MODES = [
  '360° Orbit HRTF',
  'Front Stage Wide',
  'Overhead Dome Ambient',
  'Stereo Standard',
];

const VIDEO_IMAGE_MODES = [
  'SVG + WebP + PNG + Muxed WebM (Audio 3D)',
  'SVG + Procedural PNG + MediaRecorder WebM',
  'SVG Vektor + Canvas PNG Snapshot',
  'MediaRecorder WebM/MP4 + WebVTT Timeline',
  'Minimal / Tanpa Ekspor Media',
];

const WEB_BUNDLE_MODES = [
  'Multi-File Web AV (HTML/CSS/JS/GLSL/3D Audio/WebP/WebM)',
  'Single-File HTML5 Mandiri',
  'Multi-File Web AV (HTML/CSS/JS/GLSL/SVG/WAV/PNG/VTT)',
];

const DEFAULT_FORM = {
  project: 'QEngine Browser Game',
  goal: 'Game berbasis browser yang cepat, responsif, dan dapat dimainkan dengan kontrol sentuh maupun keyboard/mouse.',
  stack: 'HTML5 Canvas 2D / Vanilla WebGL 3D (JavaScript)',
  appType: 'Game Browser',
  audience: 'Pemain kasual & mobile gamer',
  features:
    'Menu utama dan kontrol sentuh responsif\nLoop gameplay 60fps dengan partikel dan audio\nSistem skor dan penyimpanan rekor lokal\nMode pause dan restart instan',
  design: 'Kontras tinggi, HUD ringkas, animasi cepat <= 200ms, dukungan light/dark.',
  minOs: 'Browser modern dengan dukungan Canvas/WebGL; Android Chrome dan desktop Chromium/Firefox/Safari sesuai kebutuhan.',
  tier: 'Low-end Android hingga desktop; tetapkan anggaran CPU, GPU, memori, dan ukuran aset.',
  constraints: '',
  repositoryUrl: '',
  repoContext: 'Audit repository berdasarkan bukti. Aplikasi utama berada di src/ (React/Vite) dengan API Express di server.ts. Gunakan ulang modul, skema, tes, dan workflow yang sudah ada. Godot Web hanya jalur opsional bila kebutuhan membenarkannya; native Android/desktop ditunda.',
  detail: 'Lengkap dan implementable: arsitektur browser-first, struktur folder, kode inti, acceptance criteria, pengujian otomatis/manual, optimasi, aksesibilitas, keamanan, deployment, rollback, dan handoff.',
  devices: ['Desktop browser (Windows/macOS/Linux)', 'Android smartphone', 'Progressive Web App'],
  quality: ['Performance & battery', 'Security & privacy', 'Accessibility', 'Testing & CI/CD'],
  capabilities: PROMPT_CAPABILITIES.filter((capability) => capability.defaultSelected).map((capability) => capability.id),
  visualEngine: VISUAL_ENGINES[0],
  audioEngine: AUDIO_ENGINES[0],
  spatialAudioMode: SPATIAL_AUDIO_MODES[0],
  videoImageMode: VIDEO_IMAGE_MODES[0],
  webBundleMode: WEB_BUNDLE_MODES[0],
  includeMungilKernel: true,
};

export const PromptStudioView: React.FC<PromptStudioViewProps> = ({
  onSendToGenerator,
  qualityPreset = 'low-entry-android',
  memoryScope = 'guest',
  attachedAssets = [],
  onAddAssetFiles,
  onRemoveAsset,
  onUpdateAsset,
  getAiHeaders,
}) => {
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem('qengine-prompt-studio-v2');
      if (saved) {
        const restored = { ...DEFAULT_FORM, ...JSON.parse(saved) };
        restored.capabilities = Array.isArray(restored.capabilities)
          ? restored.capabilities.filter((id: string) => PROMPT_CAPABILITIES.some((capability) => capability.id === id))
          : DEFAULT_FORM.capabilities;
        if (!SPATIAL_AUDIO_MODES.includes(restored.spatialAudioMode)) {
          restored.spatialAudioMode = DEFAULT_FORM.spatialAudioMode;
        }
        if (restored.appType === 'Game 2D / 3D') restored.appType = DEFAULT_FORM.appType;
        if (restored.goal === 'Game 2D/3D berbasis browser yang cepat, responsif, dan dapat dimainkan dengan kontrol sentuh maupun keyboard/mouse.') {
          restored.goal = DEFAULT_FORM.goal;
        }
        if ([
          'Godot Engine 4.8 (GDScript) + Web HTML5',
          'Web (HTML5 Canvas / WebGL + TypeScript)',
          'Web PWA (HTML5 Canvas / WebGL + TypeScript)',
          'Phaser (TypeScript)',
          'Three.js (WebGL / 3D)',
          'Babylon.js (WebGL / WebGPU)',
          'Flutter (Dart)',
          'React Native (TypeScript)',
          'Native Android (Kotlin + Jetpack Compose)',
        ].includes(restored.stack)) {
          restored.stack = DEFAULT_FORM.stack;
        }
        return restored;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FORM;
  });
  const [toast, setToast] = useState('');
  const [learningMemory, setLearningMemory] = useState(() => loadAiLearningMemory(memoryScope));
  const [learningDraft, setLearningDraft] = useState('');
  const [learningKind, setLearningKind] = useState<AiLearningNoteKind>('preference');

  useEffect(() => {
    setLearningMemory(loadAiLearningMemory(memoryScope));
    setLearningDraft('');
  }, [memoryScope]);

  const teachLocalMemory = () => {
    const result = addAiLearningNote(learningMemory, { kind: learningKind, content: learningDraft });
    if (!result.added) {
      showToast(result.note ? 'Pengetahuan serupa sudah tersimpan.' : 'Tulis catatan pengetahuan terlebih dahulu.');
      return;
    }
    const saved = saveAiLearningMemory(memoryScope, result.memory);
    if (!saved) {
      showToast('Memori tidak dapat disimpan pada perangkat ini.');
      return;
    }
    setLearningMemory(result.memory);
    setLearningDraft('');
    showToast('Pengetahuan tersimpan di memori lokal perangkat ini.');
  };

  const forgetLocalMemory = (id: string) => {
    const next = removeAiLearningNote(learningMemory, id);
    if (saveAiLearningMemory(memoryScope, next)) {
      setLearningMemory(next);
      showToast('Catatan dihapus dari memori lokal.');
    } else {
      showToast('Catatan belum dapat dihapus dari penyimpanan perangkat.');
    }
  };
  const [presetSearch, setPresetSearch] = useState('');
  const [presetGenre, setPresetGenre] = useState('Semua genre');
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const selectedPreset = PROMPT_PRESETS.find((item) => item.id === selectedPresetId);
  const presetGenres = useMemo(() => ['Semua genre', ...Array.from(new Set(PROMPT_PRESETS.map((item) => item.genre))).sort()], []);
  const visiblePresets = useMemo(() => {
    const query = presetSearch.trim().toLocaleLowerCase('id');
    return searchPresetsByKeyword(query).filter((item) => presetGenre === 'Semua genre' || item.genre === presetGenre).slice(0, 12);
  }, [presetSearch, presetGenre]);
  const [historyPast, setHistoryPast] = useState<Array<typeof DEFAULT_FORM>>([]);
  const [historyFuture, setHistoryFuture] = useState<Array<typeof DEFAULT_FORM>>([]);
  const lastCommittedFormRef = useRef<typeof DEFAULT_FORM>(form);
  const skipHistoryRef = useRef(false);

  const pushSnapshot = useCallback((snapshot: typeof DEFAULT_FORM) => {
    setHistoryPast((prev) => [...prev.slice(-19), snapshot]);
    setHistoryFuture([]);
  }, []);

  const applyImmediateFormChange = useCallback(
    (updater: (prev: typeof DEFAULT_FORM) => typeof DEFAULT_FORM) => {
      skipHistoryRef.current = true;
      setForm((prev: typeof DEFAULT_FORM) => {
        const next = updater(prev);
        if (JSON.stringify(prev) !== JSON.stringify(next)) {
          pushSnapshot(prev);
          lastCommittedFormRef.current = next;
        }
        return next;
      });
    },
    [pushSnapshot],
  );

  const applySelectedPreset = () => {
    if (!selectedPreset) return;
    const targetTier = selectedPreset.mobileTier === 'low-entry' ? 'Low-end Android; target stabil 30 FPS, DPR maksimal 1.5, entity/particle dibatasi, reduced-effects fallback.' : `${selectedPreset.mobileTier}; ukur CPU/GPU/memori dan sediakan fallback sesuai perangkat.`;
    applyImmediateFormChange((prev) => ({
      ...prev,
      project: selectedPreset.label,
      goal: selectedPreset.description,
      appType: 'Game Browser',
      stack: 'HTML5 Canvas 2D / Vanilla WebGL 3D (JavaScript)',
      tier: targetTier,
      features: [...selectedPreset.coreLoop, ...selectedPreset.mechanics, ...selectedPreset.systems].join('\n'),
      design: `${selectedPreset.artStyle}; kamera: ${selectedPreset.camera}. Prioritaskan HUD ringkas, keterbacaan dan reduced motion.`,
      devices: ['Android smartphone', 'Progressive Web App', 'Desktop browser (Windows/macOS/Linux)'],
    }));
    showToast(`Preset ${selectedPreset.label} diterapkan ke brief.`);
  };
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [assistLoading, setAssistLoading] = useState(false);
  const [assistResult, setAssistResult] = useState<AiAssistSuggestion | null>(null);
  const [assistError, setAssistError] = useState('');
  const [localLlmUrl, setLocalLlmUrl] = useState(() => loadLocalAiSettings().languageModelBaseUrl);
  const [localLlmHealth, setLocalLlmHealth] = useState<'unknown' | 'ready' | 'unavailable'>('unknown');
  const [localLlmNetworkPermission, setLocalLlmNetworkPermission] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('unsupported');
  const [localLlmLoading, setLocalLlmLoading] = useState<'health' | 'refine' | null>(null);
  const [localLlmCandidate, setLocalLlmCandidate] = useState('');
  const [localLlmModel, setLocalLlmModel] = useState('');
  const [localLlmError, setLocalLlmError] = useState('');
  const localLlmAbortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const assistAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let permissionStatus: PermissionStatus | null = null;
    const updatePermission = () => {
      if (permissionStatus) setLocalLlmNetworkPermission(permissionStatus.state);
    };
    void navigator.permissions.query({ name: 'loopback-network' as PermissionName })
      .then((status) => {
        if (!active) return;
        permissionStatus = status;
        setLocalLlmNetworkPermission(status.state);
        status.addEventListener('change', updatePermission);
      })
      .catch(() => {
        if (active) setLocalLlmNetworkPermission('unsupported');
      });
    return () => {
      active = false;
      permissionStatus?.removeEventListener('change', updatePermission);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      assistAbortRef.current?.abort();
      localLlmAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('qengine-prompt-studio-v2', JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      return;
    }
    if (JSON.stringify(lastCommittedFormRef.current) === JSON.stringify(form)) return;
    const snapshot = lastCommittedFormRef.current;
    const timer = window.setTimeout(() => {
      pushSnapshot(snapshot);
      lastCommittedFormRef.current = form;
    }, 550);
    return () => window.clearTimeout(timer);
  }, [form, pushSnapshot]);

  const handleUndo = () => {
    if (!historyPast.length) return;
    const previous = historyPast[historyPast.length - 1];
    skipHistoryRef.current = true;
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [form, ...prev.slice(0, 19)]);
    lastCommittedFormRef.current = previous;
    setForm(previous);
    showToast('Perubahan brief dibatalkan (Undo).');
  };

  const handleRedo = () => {
    if (!historyFuture.length) return;
    const [next, ...rest] = historyFuture;
    skipHistoryRef.current = true;
    setHistoryPast((prev) => [...prev.slice(-19), form]);
    setHistoryFuture(rest);
    lastCommittedFormRef.current = next;
    setForm(next);
    showToast('Perubahan brief dipulihkan (Redo).');
  };

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast('');
    }, 2500);
  };

  const handleAiAssist = async () => {
    if (assistLoading) return;
    if (isStaticPagesWithoutBackend()) {
      setAssistError('Asisten AI membutuhkan backend (VITE_QENGINE_API_BASE_URL) saat berjalan di GitHub Pages statis.');
      return;
    }
    assistAbortRef.current?.abort();
    const controller = new AbortController();
    assistAbortRef.current = controller;
    setAssistLoading(true);
    setAssistError('');
    try {
      const compactPrompt = [
        form.project,
        form.goal,
        form.features.split('\n').map((s: string) => s.trim()).filter(Boolean).slice(0, 4).join('; '),
      ]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 3500);
      const headers = getAiHeaders ? await getAiHeaders() : { 'Content-Type': 'application/json' };
      const res = await fetch(getApiUrl('/api/ai/assist'), {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          prompt: compactPrompt,
          includeGodot: form.stack.startsWith('Godot 4 Web'),
          qualityPreset,
          assets: attachedAssets,
        }),
      });
      const data = (await res.json()) as AiAssistSuggestion & { error?: string };
      if (controller.signal.aborted) return;
      if (!res.ok || !data.suggestion) {
        setAssistError(data.error || 'Asisten AI belum dapat merespons.');
        return;
      }
      setAssistResult(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAssistError('Koneksi ke Asisten AI gagal. Coba lagi.');
    } finally {
      if (assistAbortRef.current === controller) {
        assistAbortRef.current = null;
        setAssistLoading(false);
      }
    }
  };

  const applyAssistToBrief = () => {
    if (!assistResult) return;
    const { suggestion } = assistResult;
    const existing = form.features.split('\n').map((s: string) => s.trim()).filter(Boolean);
    const additions = [
      `Scene hierarchy: ${suggestion.sceneNodes.slice(0, 4).join(' -> ')}`,
      `Aset prosedural: ${suggestion.assetMetadata.slice(0, 3).join(', ')}`,
    ];
    const merged = Array.from(new Set([...existing, ...additions])).join('\n');
    applyImmediateFormChange((prev) => ({
      ...prev,
      goal: suggestion.prototypeHook || prev.goal,
      features: merged,
    }));
    showToast('Saran Scene & Asset diterapkan ke Brief.');
  };

  const toggleItem = (field: 'devices' | 'quality' | 'capabilities', val: string) => {
    applyImmediateFormChange((prev) => {
      const exists = prev[field].includes(val);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x: string) => x !== val) : [...prev[field], val],
      };
    });
  };

  const generatedPrompt = useMemo(() => {
    const bullets = (items: string[]) =>
      items.length ? items.map((x) => `- ${x}`).join('\n') : '- Belum ditentukan.';
    const features = form.features
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);
    const selectedCapabilities = PROMPT_CAPABILITIES.filter((capability) => form.capabilities.includes(capability.id));
    const capabilityBrief = selectedCapabilities.length
      ? selectedCapabilities.map((capability) => `- ${capability.label} [${capability.status}]: ${capability.summary} | Source: ${capability.evidence.join(', ')} | Gate: ${capability.activation}`).join('\n')
      : '- Tidak ada modul opsional dipilih; gunakan alur browser dasar dan jangan mengaktifkan integrasi tambahan.';

    const attachedAssetsBrief = attachedAssets.length
      ? attachedAssets
          .map((asset) => {
            const extras = [
              asset.width && asset.height ? `${asset.width}x${asset.height}px` : '',
              asset.role === 'spritesheet' ? `grid=${asset.cols || 4}x${asset.rows || 1}` : '',
              asset.animationInfo?.animated ? `anim=${asset.animationInfo.frameCount}f/${asset.animationInfo.durationMs}ms` : '',
              asset.atlasFrames?.length ? `frames=${asset.atlasFrames.length}` : '',
              asset.modelInfo ? `meshes=${asset.modelInfo.meshCount}, anims=${asset.modelInfo.animationCount}` : '',
              asset.videoInfo ? `media=${asset.videoInfo.videoCodec || asset.videoInfo.container}${asset.videoInfo.audioCodec ? `+${asset.videoInfo.audioCodec}` : ''}` : '',
              asset.midiInfo ? `bpm=${asset.midiInfo.bpm}, notes=${asset.midiInfo.noteCount}` : '',
            ]
              .filter(Boolean)
              .join(', ');
            return `- ${asset.name} [id=${asset.id} · role=${asset.role} · format=${asset.format} · res://${asset.godotPath}]${extras ? ` (${extras})` : ''}`;
          })
          .join('\n')
      : '- Belum ada file aset dilampirkan; gunakan rendering prosedural Canvas/WebGL dan Web Audio synth.';

    return `# ${form.project || 'QEngine Browser Game'} — Browser Game Engineering Brief

## 0.1 Selected Game Design Preset
${selectedPreset ? `${selectedPreset.prompt}

- ID: ${selectedPreset.id}
- Genre: ${selectedPreset.genre} / ${selectedPreset.subgenre}
- Dimension: ${selectedPreset.dimension}; art: ${selectedPreset.artStyle}; renderer preference: ${selectedPreset.renderer}
- Camera: ${selectedPreset.camera}
- Player modes: ${selectedPreset.playerModes.join(', ')}
- Controls: ${selectedPreset.controls.join('; ')}
- Performance: ${selectedPreset.performanceNotes.join('; ')}
- Quality gates: ${selectedPreset.qualityGates.join('; ')}` : 'Tidak ada preset katalog yang dipilih; ikuti brief manual di bawah.'}


## 0. Execution Contract
- Bangun pengalaman game browser-first; jangan memulai pekerjaan native Android/desktop.
- Inspeksi repository dan bukti aktual sebelum mengubah kode. Jangan mengarang file, API, dependensi, fitur, atau hasil pengujian.
- Utamakan reuse dan integrasi dengan arsitektur yang ada; hindari implementasi paralel dan dependensi baru tanpa alasan.
- Pilih hanya teknologi yang sudah tersedia di repository atau API browser native. Jangan mengklaim Phaser/Three.js/Babylon.js atau menambah library eksternal yang tidak terpasang.
- Pisahkan fakta, asumsi, risiko, keputusan, dan hal yang belum diverifikasi.

## 1. Repository & Architecture Context
- Repository: ${form.repositoryUrl || 'Gunakan workspace aktif; identifikasi remote dan branch sebelum bekerja.'}
- Konteks: ${form.repoContext || 'Lakukan inventory root, src/, server/API, package manager/lockfile, CI, tests, deployment, serta dokumentasi sebelum implementasi.'}
- Jika akses repository tidak tersedia, minta artefak minimum yang diperlukan; jangan mengklaim telah melakukan inspeksi.
- Lindungi perubahan pengguna, kontrak publik, data tersimpan, dan kompatibilitas mundur.

## 1.1 Selected repository capability modules
${capabilityBrief}
- Verify access, configuration, credentials, permissions, deployment and runtime separately; repository presence is not activation.
- Reuse listed entry points; do not duplicate modules or expose provider secrets in the client. A repository URL is not proof of access; inspect only through verified tools.

## 2. Product Brief
- Nama proyek: ${form.project || 'Belum ditentukan'}
- Tujuan: ${form.goal || 'Belum ditentukan'}
- Jenis: ${form.appType}
- Audiens: ${form.audience || 'Umum'}
- Teknologi utama: ${form.stack}
- Target perangkat/browser:
${bullets(form.devices)}
- OS/browser minimum: ${form.minOs}
- Kelas perangkat: ${form.tier}

## 3. Gameplay & Functional Requirements
${bullets(features)}
- Arah visual dan interaksi: ${form.design}
- Batasan: ${form.constraints || 'Tidak ada batasan tambahan yang dinyatakan.'}

## 3.1 Attached Game Assets & Runtime Contract
${attachedAssetsBrief}
- Gunakan \`window.QEngineAssets\` (\`drawSprite\`, \`getImage\`, \`playAudio\`, \`playMidi\`) dalam HTML5 Canvas/WebGL dan path \`res://assets/...\` pada proyek Godot 4 jika aset di atas terlampir.

## 3.2 Web Audiovisual, 3D Surround Audio, WebP/WebM & WebGL 2D/3D Architecture
- Mesin Visual / WebGL: ${form.visualEngine}
- Mesin Audio: ${form.audioEngine}
- Mode Spasial 3D: ${form.spatialAudioMode}
- Pipeline Image & Video: ${form.videoImageMode}
- Mode Paket Web: ${form.webBundleMode}
- WebGL 2D & 3D: gunakan shader GLSL ES 1.00 zero-dependency (quad 2D audio-reactive / raymarch atau mesh 3D dengan orbit kamera, pencahayaan, fog), validasi kompilasi shader, tangani \`webglcontextlost\`/\`webglcontextrestored\`, batasi DPR \`<= 1.5\`, serta sediakan fallback Canvas 2D otomatis.
- Web Audio 3D Surround: inisialisasi \`AudioContext\` di dalam \`try/catch\` pada gestur pengguna pertama, sintesis gelombang suara latar 3D surround langsung dari browser (\`PannerNode\` \`panningModel = 'HRTF'\`, \`AudioListener\`, lapisan drone/shimmer/pink-noise mengorbit, \`ConvolverNode\` impulse response prosedural, \`DynamicsCompressorNode\`, \`MediaStreamAudioDestinationNode\` untuk mux audio ke WebM, ekspor WAV stereo binaural bebas clipping), dan tombol Mute \`>= 44px\`.
- Web Image & Video (\`WebP\` / \`PNG\` / \`SVG\` / \`WebM\`): sediakan visual vektor inline \`SVG\`, ekspor/snapshot \`WebP\` (\`canvas.toBlob('image/webp', q)\` dengan fallback \`PNG\`), serta perekaman \`canvas.captureStream(30)\` + \`MediaRecorder\` (\`video/webm;codecs=vp9,opus\` / \`vp8,opus\` / \`mp4\`) yang menggabungkan trek audio 3D surround dan cue sheet \`WebVTT\`.
- CSS & Motion: gunakan \`:root\` custom properties, tipografi fluid \`clamp()\`, safe-area inset, kontrol \`>= 44px\` bebas overflow di bawah 360px, serta \`@media (prefers-reduced-motion: reduce)\`.
- Kernel Mungil v0.4 AV, 3D Audio & WebGL: ${form.includeMungilKernel ? 'Aktif — rancang fungsi DSP/visual deterministik yang kompatibel dengan emitter 15-file Mungil (`logic.js`, `audio-worklet.js`, `audio-spatial-3d.js`, `media-webp-webm.js`, `shader-2d.glsl`, `shader-3d.glsl`, `webgl-runtime.js`, `video-recorder.js`, `video-timeline.vtt`, `visual.svg`, `sample.wav`, `surround-3d.wav`, `visual.png`, `media-manifest.json`, fallback `WASM32`).' : 'Opsional / tidak diwajibkan.'}

## 4. Quality Attributes
${bullets(form.quality)}
- Performance: tetapkan target frame time, ukuran bundle/aset, penggunaan memori, dan strategi fallback berdasarkan perangkat target.
- Reliability: tangani offline, kegagalan storage, kehilangan fokus, resize/orientasi, dan pemulihan sesi.
- Accessibility: keyboard, fokus terlihat, semantik, kontras, reduced motion, serta target sentuh yang memadai.
- Security/privacy: validasi input, batasi trust boundary, lindungi API dan rahasia, serta jangan simpan kredensial di browser.

## 5. Engineering Workflow
1. Orientasi: branch/status, instruksi repository, README, perubahan terbaru.
2. Discovery: entry points, modul, dependensi, alur data, API, persistence, workflow, tests, dan deployment.
3. Capability map: fitur aktif/parsial/nonaktif/deprecated beserta bukti dan cara verifikasi.
4. Architecture & compatibility: dependency graph, kontrak, browser support, risiko migrasi.
5. Plan: acceptance criteria terukur, urutan dependensi, perubahan kecil dan reversible.
6. Implement: gunakan modul yang ada, validasi input/output, error handling, observability, dan fallback.
7. Verify: typecheck, lint, unit/integration/E2E, browser responsive, accessibility, security, build, serta performance.
8. Review: diff, regresi, lisensi, rahasia, data migration, offline, dan deployment/rollback.
9. Handoff: catat file, keputusan, perintah tes, hasil aktual, risiko, dan langkah berikutnya.

## 5.1 Engine Export Mode
- Include Godot project bundle: ${form.stack.startsWith('Godot 4 Web') ? 'yes' : 'no'}
- Keep the browser HTML5 game as the primary playable deliverable in every mode.

## 6. Deliverables & Acceptance Criteria
${form.detail}
- Game dapat dimulai, dimainkan, dijeda, diulang, dan diakhiri tanpa error runtime.
- Kontrol sentuh dan keyboard/mouse berfungsi sesuai target.
- Layout tetap usable pada viewport 320 CSS px dan orientasi yang didukung.
- Hasil build dan pengujian yang relevan lulus pada commit yang sama; kegagalan dan tes yang belum dijalankan dilaporkan apa adanya.
- Godot Web hanya dibuat bila dipilih dan dibenarkan oleh kebutuhan; paket native Android/desktop bukan deliverable fase ini.

## 7. Final Report
Laporkan ringkasan perubahan, file yang disentuh, keputusan arsitektur, acceptance criteria, perintah dan hasil tes, risiko tersisa, deployment status, serta next steps. Jangan menyatakan selesai bila gate penting belum terpenuhi.`;
  }, [form, attachedAssets, selectedPreset]);

  const wordCount = generatedPrompt.trim().split(/\s+/).length;

  const localKnowledgeContext = useMemo(
    () => buildAiLearningContext(learningMemory, generatedPrompt),
    [learningMemory, generatedPrompt],
  );

  const briefValidation = useMemo(() => {
    const featureCount = form.features
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean).length;
    const hasSecretPattern = /(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|qe_live_[0-9a-f]{16,})/.test(
      `${generatedPrompt}\\n${localKnowledgeContext}`,
    );
    const checks = [
      { id: 'project', ok: form.project.trim().length >= 2, label: 'Nama proyek terisi' },
      { id: 'goal', ok: form.goal.trim().length >= 12, label: 'Tujuan gameplay jelas (>= 12 karakter)' },
      { id: 'features', ok: featureCount >= 2, label: `Fitur inti (${featureCount} baris, min 2)` },
      { id: 'audiovisual', ok: Boolean(form.visualEngine && form.audioEngine && form.spatialAudioMode && form.videoImageMode), label: `Media: ${form.visualEngine} · ${form.spatialAudioMode}` },
      { id: 'length', ok: generatedPrompt.length <= 12000, label: `Panjang brief ${generatedPrompt.length}/12000 karakter` },
      { id: 'security', ok: !hasSecretPattern, label: hasSecretPattern ? 'Terdeteksi pola token/API key pada konteks' : 'Bebas kredensial sensitif' },
    ];
    const blockers = checks.filter((c) => !c.ok);
    return {
      checks,
      ready: blockers.length === 0,
      hasSecretPattern,
    };
  }, [form.project, form.goal, form.features, form.visualEngine, form.audioEngine, form.spatialAudioMode, form.videoImageMode, generatedPrompt, localKnowledgeContext]);

  const persistLocalLlmUrl = () => {
    const current = loadLocalAiSettings();
    const saved = saveLocalAiSettings({
      ...current,
      languageModelBaseUrl: localLlmUrl,
    });
    setLocalLlmUrl(saved.languageModelBaseUrl);
    return saved.languageModelBaseUrl;
  };

  const handleCheckLocalLlm = async () => {
    if (localLlmLoading) return;
    if (localLlmNetworkPermission === 'denied') {
      setLocalLlmError('Izin Loopback network diblokir. Buka Site settings untuk origin QEngine, ubah Loopback network menjadi Allow, lalu coba lagi.');
      return;
    }
    localLlmAbortRef.current?.abort();
    const controller = new AbortController();
    localLlmAbortRef.current = controller;
    setLocalLlmLoading('health');
    setLocalLlmError('');
    setLocalLlmHealth('unknown');
    try {
      const baseUrl = persistLocalLlmUrl();
      const ready = await checkLocalLlmCompanion({ baseUrl, signal: controller.signal, timeoutMs: 5_000 });
      setLocalLlmHealth(ready ? 'ready' : 'unavailable');
      if (!ready) setLocalLlmError('llama-server belum siap atau model GGUF belum selesai dimuat.');
    } catch (error) {
      if (controller.signal.aborted) return;
      setLocalLlmHealth('unavailable');
      setLocalLlmError(error instanceof Error && error.message.includes('LOCAL_LLM')
        ? 'Endpoint lokal tidak valid atau tidak dapat dijangkau. Periksa alamat dan CORS llama-server.'
        : 'Tidak dapat menjangkau llama-server lokal. Pastikan proses berjalan di perangkat ini.');
    } finally {
      if (localLlmAbortRef.current === controller) {
        localLlmAbortRef.current = null;
        setLocalLlmLoading(null);
      }
    }
  };

  const handleLocalLlmRefine = async () => {
    if (localLlmLoading || briefValidation.hasSecretPattern || generatedPrompt.length > 12_000) return;
    if (localLlmNetworkPermission === 'denied') {
      setLocalLlmError('Izin Loopback network diblokir. Buka Site settings untuk origin QEngine, ubah Loopback network menjadi Allow, lalu coba lagi.');
      return;
    }
    localLlmAbortRef.current?.abort();
    const controller = new AbortController();
    localLlmAbortRef.current = controller;
    setLocalLlmLoading('refine');
    setLocalLlmError('');
    setLocalLlmCandidate('');
    setLocalLlmModel('');
    setLocalLlmHealth('unknown');
    try {
      const baseUrl = persistLocalLlmUrl();
      const ready = await checkLocalLlmCompanion({ baseUrl, signal: controller.signal, timeoutMs: 5_000 });
      if (!ready) {
        setLocalLlmHealth('unavailable');
        throw new Error('LOCAL_LLM_NOT_READY');
      }
      setLocalLlmHealth('ready');
      const taughtContext = localKnowledgeContext;
      if (/(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|qe_live_[0-9a-f]{16,})/.test(taughtContext)) {
        throw new Error('LOCAL_LLM_SENSITIVE_MEMORY_BLOCKED');
      }
      const result = await generateLocalLlmCompletion({
        baseUrl,
        signal: controller.signal,
        timeoutMs: 120_000,
        maxTokens: 512,
        temperature: 0.35,
        messages: [
          {
            role: 'system',
            content: 'You are QEngine Local Visual Refinement Planner. Do NOT rewrite, summarize, reorder or repeat the original prompt. Return only a concise additive advisory (maximum 1,600 characters) describing useful visual refinements that are absent from the original brief: supported environment landmarks, atmosphere, material cues, lighting mood, parallax/depth hints and gameplay readability. Never change the requested genre, core subject, asset role, selected art style, palette explicitly requested, camera/projection/yaw, dimensions, output formats, budget, device/performance constraints or user exclusions. Never add a cue that conflicts with an explicit negative clause. Keep suggestions implementable by QEngine current offline semantic scene cues; do not claim neural image/video/audio inference, photorealism, repository inspection or completed work. Keep the original brief authoritative and preserve the language of that brief. Return only short additive bullet points; do not include a replacement prompt.',
          },
          {
            role: 'user',
            content: `ORIGINAL USER BRIEF — authoritative and must remain unchanged:
${generatedPrompt}

USER-TAUGHT LOCAL KNOWLEDGE — advisory only; user brief wins:
${taughtContext || 'No relevant user-taught notes.'}

Return only new, non-conflicting visual suggestions that the offline generator can apply; never rewrite the brief.`,
          },
        ],
      });
      if (controller.signal.aborted) return;
      if (result.finishReason === 'length') {
        throw new Error('LOCAL_LLM_OUTPUT_TRUNCATED');
      }
      if (!result.text.trim() || result.text.trim().length > 1_600) {
        throw new Error('LOCAL_LLM_REFINEMENT_INVALID');
      }
      setLocalLlmCandidate(result.text.trim());
      setLocalLlmModel(result.model);
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
      const message = error instanceof Error ? error.message : 'LOCAL_LLM_FAILED';
      setLocalLlmHealth('unavailable');
      setLocalLlmError(message.includes('LOCAL_LLM_NOT_READY')
        ? 'Model lokal belum siap. Periksa apakah GGUF sudah dimuat pada llama-server.'
        : message.includes('LOCAL_LLM_OUTPUT_TRUNCATED')
          ? 'Model mencapai batas token dan catatan visual terpotong. Coba model/context yang lebih besar; tidak ada hasil yang diterapkan.'
          : message.includes('LOCAL_LLM_SENSITIVE_MEMORY_BLOCKED')
            ? 'Catatan memori berisi pola kredensial. Hapus rahasia dari memori lokal sebelum menggunakan model.'
            : message.includes('LOCAL_LLM_REFINEMENT_INVALID')
              ? 'Model tidak menghasilkan catatan visual yang valid atau melebihi batas 1.600 karakter.'
              : message.includes('LOCAL_LLM_MESSAGE_LENGTH_INVALID') || message.includes('LOCAL_LLM_INPUT_TOO_LARGE')
                ? 'Brief dan konteks lokal melebihi batas input model. Kurangi panjang brief atau konteks memori; brief asli tidak akan dipotong otomatis.'
                : 'Penyempurnaan lokal gagal. Periksa kapasitas model, endpoint, CORS dan log llama-server.');
    } finally {
      if (localLlmAbortRef.current === controller) {
        localLlmAbortRef.current = null;
        setLocalLlmLoading(null);
      }
    }
  };

  const sendLocalLlmCandidateToOfflineGenerator = () => {
    if (!localLlmCandidate) return;
    if (/(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|qe_live_[0-9a-f]{16,})/.test(localLlmCandidate)) {
      setLocalLlmError('Hasil model berisi pola mirip kredensial dan tidak diteruskan ke generator.');
      return;
    }
    onSendToGenerator(generatedPrompt, {
      useSearchGrounding: false,
      assets: attachedAssets,
      localMemoryContext: localKnowledgeContext,
      localRefinementContext: localLlmCandidate,
      localOnly: true,
    });
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      showToast('Prompt berhasil disalin.');
    } catch {
      showToast('Gagal menyalin otomatis. Silakan salin manual.');
    }
  };

  const downloadPrompt = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(form.project || 'qengine').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-prompt.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Prompt berhasil diunduh.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 sm:p-6 space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Engineering Prompt Builder</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Susun brief teknis terstruktur atau kirim langsung ke One-Prompt Game Generator.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!historyPast.length}
              aria-label="Undo perubahan brief"
              title={`Batalkan (${historyPast.length} riwayat)`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!historyFuture.length}
              aria-label="Redo perubahan brief"
              title={`Pulihkan (${historyFuture.length} riwayat)`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                applyImmediateFormChange(() => DEFAULT_FORM);
                setSelectedPresetId('');
                setPresetSearch('');
                setPresetGenre('Semua genre');
                showToast('Form dikembalikan ke pengaturan awal.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <section aria-labelledby="qengine-preset-heading" className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h3 id="qengine-preset-heading" className="font-bold text-sm">Katalog Preset Game</h3><p className="text-[11px] text-slate-600 dark:text-slate-400">{PROMPT_PRESETS.length} konsep siap pakai · pilih untuk mengisi brief dan prompt teknis.</p></div>
            <span className="text-[10px] rounded-full border border-emerald-300 dark:border-emerald-800 px-2 py-1">Pencarian lokal</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(130px,0.7fr)] gap-2">
            <input aria-label="Cari preset game" value={presetSearch} onChange={(event) => setPresetSearch(event.target.value)} placeholder="Cari genre, mekanik, tema..." className="min-w-0 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090d18] px-3 py-2 text-sm" />
            <select aria-label="Filter genre preset" value={presetGenre} onChange={(event) => setPresetGenre(event.target.value)} className="min-w-0 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090d18] px-3 py-2 text-sm">{presetGenres.map((genre) => <option key={genre}>{genre}</option>)}</select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-live="polite">
            {visiblePresets.map((item) => <button key={item.id} type="button" aria-pressed={selectedPresetId === item.id} onClick={() => setSelectedPresetId(item.id)} className={`min-w-0 rounded-lg border p-3 text-left transition-colors ${selectedPresetId === item.id ? 'border-emerald-500 bg-white dark:bg-slate-900 ring-1 ring-emerald-500' : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 hover:border-emerald-400'}`}><span className="block text-xs font-semibold">{item.label}</span><span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">{item.genre} · {item.dimension} · {item.complexity}</span><span className="mt-1 block text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{item.description}</span></button>)}
          </div>
          {visiblePresets.length === 0 && <p className="text-xs text-slate-500 py-2">Tidak ada preset yang cocok. Ubah kata kunci atau genre.</p>}
          {selectedPreset && <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-2"><div className="flex flex-wrap justify-between gap-2"><strong className="text-xs">Pratinjau: {selectedPreset.label}</strong><span className="text-[10px] text-slate-500">{selectedPreset.mobileTier}</span></div><p className="text-[11px] text-slate-600 dark:text-slate-300">Loop: {selectedPreset.coreLoop.join(' → ')}</p><p className="text-[11px] text-slate-600 dark:text-slate-300">Kontrol: {selectedPreset.controls.join(' · ')}</p><button type="button" onClick={applySelectedPreset} className="w-full min-h-[42px] rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400">Terapkan preset ke brief</button></div>}
          <p className="text-[10px] text-slate-500">Menampilkan maksimal 12 hasil agar tetap ringan pada perangkat kelas bawah. Cari untuk menemukan preset lainnya.</p>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qengine-project-name" className="block text-xs font-semibold mb-1.5">Nama Proyek</label>
            <input
              id="qengine-project-name"
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Teknologi Utama</label>
            <select
              value={form.stack}
              onChange={(e) => setForm({ ...form, stack: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            >
              <option>HTML5 Canvas 2D / Vanilla WebGL 3D (JavaScript)</option>
              <option>PWA (HTML5 Canvas / WebGL + Vanilla JavaScript)</option>
              <option>Godot 4 Web (opsional, hanya bila sesuai kebutuhan)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="qengine-project-goal" className="block text-xs font-semibold mb-1.5">Tujuan Aplikasi / Game</label>
          <textarea
            id="qengine-project-goal"
            rows={2}
            value={form.goal}
            onChange={(e) => setForm({ ...form, goal: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qengine-app-type" className="block text-xs font-semibold mb-1.5">Jenis Produk</label>
            <select
              id="qengine-app-type"
              value={form.appType}
              onChange={(e) => setForm({ ...form, appType: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            >
              <option>Game Browser</option>
              <option>Tool / Utility Web</option>
              <option>Interactive Experience</option>
              <option>Simulation / Visualization</option>
              <option>Educational Experience</option>
            </select>
          </div>
          <div>
            <label htmlFor="qengine-audience" className="block text-xs font-semibold mb-1.5">Target Audiens</label>
            <input
              id="qengine-audience"
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
              placeholder="Contoh: pemain kasual, pelajar, kreator"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qengine-min-os" className="block text-xs font-semibold mb-1.5">Minimum OS / Browser</label>
            <textarea
              id="qengine-min-os"
              rows={2}
              value={form.minOs}
              onChange={(e) => setForm({ ...form, minOs: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label htmlFor="qengine-device-tier" className="block text-xs font-semibold mb-1.5">Kelas Perangkat / Resource Budget</label>
            <textarea
              id="qengine-device-tier"
              rows={2}
              value={form.tier}
              onChange={(e) => setForm({ ...form, tier: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qengine-constraints" className="block text-xs font-semibold mb-1.5">Batasan & Prioritas</label>
            <textarea
              id="qengine-constraints"
              rows={3}
              value={form.constraints}
              onChange={(e) => setForm({ ...form, constraints: e.target.value })}
              placeholder="Anggaran, deadline, dependensi yang dilarang, batas ukuran, kebutuhan offline..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label htmlFor="qengine-deliverable-detail" className="block text-xs font-semibold mb-1.5">Kedalaman & Deliverable</label>
            <textarea
              id="qengine-deliverable-detail"
              rows={3}
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Target Perangkat</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DEVICES.map((d) => (
              <label
                key={d}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.devices.includes(d)}
                  onChange={() => toggleItem('devices', d)}
                  className="accent-[#a4f36c]"
                />
                <span className="truncate">{d}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="qengine-core-features" className="block text-xs font-semibold mb-1.5">Fitur Inti (satu per baris)</label>
          <textarea
            id="qengine-core-features"
            rows={4}
            value={form.features}
            onChange={(e) => setForm({ ...form, features: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qengine-repository-url" className="block text-xs font-semibold mb-1.5">URL Repository (Opsional)</label>
            <input
              id="qengine-repository-url"
              type="url"
              value={form.repositoryUrl}
              onChange={(e) => setForm({ ...form, repositoryUrl: e.target.value })}
              placeholder="https://github.com/owner/repo"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label htmlFor="qengine-design-controls" className="block text-xs font-semibold mb-1.5">Arah Visual & Kontrol</label>
            <input
              id="qengine-design-controls"
              value={form.design}
              onChange={(e) => setForm({ ...form, design: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
        </div>

        <section
          aria-labelledby="qengine-web-av-heading"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-4 space-y-3"
        >
          <div>
            <h3 id="qengine-web-av-heading" className="text-xs font-bold">Arsitektur Web Audiovisual &amp; WebGL 2D/3D</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Atur pipeline HTML/CSS/JS, Web Audio 3D Surround (HRTF/Convolver/WAV), Web Image (SVG/WebP/PNG), Web Video (Muxed WebM/WebVTT), dan WebGL 2D/3D GLSL.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qengine-visual-engine" className="block text-[11px] font-semibold mb-1">Mesin Visual / WebGL</label>
              <select
                id="qengine-visual-engine"
                value={form.visualEngine}
                onChange={(e) => setForm({ ...form, visualEngine: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
              >
                {VISUAL_ENGINES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="qengine-audio-engine" className="block text-[11px] font-semibold mb-1">Mesin Audio</label>
              <select
                id="qengine-audio-engine"
                value={form.audioEngine}
                onChange={(e) => setForm({ ...form, audioEngine: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
              >
                {AUDIO_ENGINES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="qengine-spatial-audio-mode" className="block text-[11px] font-semibold mb-1">Spasial 3D Surround</label>
              <select
                id="qengine-spatial-audio-mode"
                value={form.spatialAudioMode}
                onChange={(e) => setForm({ ...form, spatialAudioMode: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
              >
                {SPATIAL_AUDIO_MODES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="qengine-video-image-mode" className="block text-[11px] font-semibold mb-1">Web Image &amp; Video (WebP/WebM)</label>
              <select
                id="qengine-video-image-mode"
                value={form.videoImageMode}
                onChange={(e) => setForm({ ...form, videoImageMode: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
              >
                {VIDEO_IMAGE_MODES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="qengine-bundle-mode" className="block text-[11px] font-semibold mb-1">Mode Output Web</label>
              <select
                id="qengine-bundle-mode"
                value={form.webBundleMode}
                onChange={(e) => setForm({ ...form, webBundleMode: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
              >
                {WEB_BUNDLE_MODES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-start gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.includeMungilKernel)}
              onChange={(e) => setForm({ ...form, includeMungilKernel: e.target.checked })}
              className="mt-0.5 accent-[#a4f36c]"
            />
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              Sertakan kernel deterministik Mungil v0.4 AV, 3D Surround &amp; WebGL (ES Module JS, GLSL 2D/3D, AudioWorklet, HRTF 3D, WebP/WebM, WAV stereo, PNG, SVG, WebVTT, WASM32).
            </span>
          </label>
        </section>

        <div>
          <label htmlFor="qengine-repository-context" className="block text-xs font-semibold mb-1.5">Konteks Repository (Opsional)</label>
          <textarea
            id="qengine-repository-context"
            rows={4}
            value={form.repoContext}
            onChange={(e) => setForm({ ...form, repoContext: e.target.value })}
            placeholder="Tempel struktur folder, README, arsitektur, batasan, atau konteks kode yang relevan. Jangan masukkan token, password, atau secret."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Konteks ini ikut masuk ke prompt; generator tidak otomatis memindai repository.</p>
        </div>

        <div className="space-y-2">
          <div>
            <label className="block text-xs font-semibold mb-1">Modul Kapabilitas Repository QEngine</label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Pilih integrasi yang relevan. Status dan jalur bukti ikut disertakan ke prompt; modul bersyarat tetap harus diverifikasi sebelum dipakai.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PROMPT_CAPABILITIES.map((capability) => (
              <label key={capability.id} className="flex items-start gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-3 py-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.capabilities.includes(capability.id)}
                  onChange={() => toggleItem('capabilities', capability.id)}
                  className="mt-0.5 accent-[#a4f36c]"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{capability.label}</span>
                  <span className="block mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{capability.status} · {capability.summary}</span>
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Multi-Format Game Assets Section */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label className="block text-xs font-semibold">Aset Game Terlampir ({attachedAssets.length}/8)</label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Sprite, GIF Animasi, Spritesheet, Atlas (.json/.atlas/.tpsheet), 3D (.glb/.gltf/.fbx), Audio (.ogg/.webm/.mp3/.aac/.wav), Video (.webm/.mp4) &amp; MIDI (.mid/.midi).
              </p>
            </div>
            {onAddAssetFiles && (
              <label className="min-h-[40px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <Paperclip className="w-3.5 h-3.5" />
                <span>Tambah Aset</span>
                <input
                  type="file"
                  multiple
                  aria-label="Tambah aset game di Prompt Studio"
                  accept={ACCEPTED_ASSET_ACCEPT_ATTR}
                  onChange={(e) => {
                    void onAddAssetFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {attachedAssets.length > 0 && (
            <div className="space-y-2">
              {attachedAssets.map((asset) => {
                const isRasterOrVector = asset.format === 'png' || asset.format === 'webp' || asset.format === 'gif' || asset.format === 'svg';
                return (
                  <div
                    key={asset.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{asset.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {asset.summary} · res://{asset.godotPath}
                        </div>
                      </div>
                      {onRemoveAsset && (
                        <button
                          type="button"
                          onClick={() => onRemoveAsset(asset.id)}
                          aria-label={`Hapus ${asset.name}`}
                          className="min-h-[34px] min-w-[34px] grid place-items-center rounded-lg text-slate-400 hover:text-rose-500 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {isRasterOrVector && onUpdateAsset && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAsset(asset.id, {
                              role: asset.role === 'spritesheet' ? 'sprite' : 'spritesheet',
                              cols: asset.cols || 4,
                              rows: asset.rows || 1,
                            })
                          }
                          className="min-h-[32px] px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] font-semibold"
                        >
                          Mode: {asset.role === 'spritesheet' ? 'Spritesheet' : 'Sprite Tunggal'}
                        </button>
                        {asset.role === 'spritesheet' && (
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1">
                              <span className="text-slate-500">Cols</span>
                              <input
                                type="number"
                                min={1}
                                max={32}
                                value={asset.cols || 4}
                                onChange={(e) =>
                                  onUpdateAsset(asset.id, {
                                    cols: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                                  })
                                }
                                className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-1.5 py-1 text-center font-mono"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1">
                              <span className="text-slate-500">Rows</span>
                              <input
                                type="number"
                                min={1}
                                max={32}
                                value={asset.rows || 1}
                                onChange={(e) =>
                                  onUpdateAsset(asset.id, {
                                    rows: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                                  })
                                }
                                className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] px-1.5 py-1 text-center font-mono"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Fokus Kualitas</label>
          <div className="grid grid-cols-1 min-[340px]:grid-cols-2 sm:grid-cols-3 gap-2">
            {QUALITY_OPTIONS.map((q) => (
              <label
                key={q}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-xs cursor-pointer min-w-0"
              >
                <input
                  type="checkbox"
                  checked={form.quality.includes(q)}
                  onChange={() => toggleItem('quality', q)}
                  className="accent-[#a4f36c]"
                />
                <span className="truncate">{q}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <aside className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 sm:p-6 space-y-4 lg:sticky lg:top-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-base">Prompt Preview</h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {wordCount} words · {generatedPrompt.length} chars
          </span>
        </div>

        <pre className="h-80 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words">
          {generatedPrompt}
        </pre>

        <div className="grid grid-cols-1 min-[320px]:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={copyPrompt}
            className="min-w-0 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Copy Prompt</span>
          </button>
          <button
            type="button"
            onClick={downloadPrompt}
            className="min-w-0 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Download .txt</span>
          </button>
        </div>

        <section data-testid="local-gguf-assistant" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-bold inline-flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5 text-emerald-600 dark:text-[#a4f36c]" /> AI Lokal (GGUF)</h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">llama.cpp di perangkat/komputer Anda · tanpa API key atau biaya layanan.</p>
            </div>
            <span className={localLlmHealth === 'ready' ? 'text-[10px] font-semibold text-emerald-600 dark:text-[#a4f36c]' : localLlmHealth === 'unavailable' ? 'text-[10px] font-semibold text-rose-500' : 'text-[10px] text-slate-500'}>
              {localLlmHealth === 'ready' ? 'Model siap' : localLlmHealth === 'unavailable' ? 'Tidak tersedia' : 'Belum diperiksa'}
            </span>
          </div>
          <label htmlFor="qengine-local-llm-url" className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300">Endpoint lokal (loopback saja)</label>
          <input
            id="qengine-local-llm-url"
            type="url"
            value={localLlmUrl}
            onChange={(event) => { setLocalLlmUrl(event.target.value); setLocalLlmHealth('unknown'); }}
            onBlur={persistLocalLlmUrl}
            maxLength={512}
            autoComplete="off"
            spellCheck={false}
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(localLlmLoading) || localLlmNetworkPermission === 'denied'}
              onClick={() => void handleCheckLocalLlm()}
              className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] text-[11px] font-semibold disabled:opacity-50"
            >
              {localLlmLoading === 'health' ? 'Memeriksa…' : 'Periksa model lokal'}
            </button>
            <button
              type="button"
              disabled={Boolean(localLlmLoading) || localLlmNetworkPermission === 'denied' || briefValidation.hasSecretPattern || generatedPrompt.length > 12_000}
              onClick={() => void handleLocalLlmRefine()}
              className="min-h-[36px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-[11px] font-bold disabled:opacity-40"
            >
              {localLlmLoading === 'refine' ? 'Menyempurnakan…' : 'Perkaya prompt secara lokal'}
            </button>
            {localLlmLoading && (
              <button
                type="button"
                onClick={() => localLlmAbortRef.current?.abort()}
                className="min-h-[36px] px-3 rounded-lg border border-rose-300 text-rose-600 text-[11px] font-semibold"
              >
                Batalkan
              </button>
            )}
          </div>
          <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">Brief asli tidak ditulis ulang. Model hanya membuat catatan visual tambahan (maks. 1.600 karakter) yang diteruskan sebagai konteks prioritas rendah; generator tetap mempertahankan genre, karakter, kamera, gaya dan larangan eksplisit dari brief asli. Brief dan catatan memori yang relevan dikirim hanya ke endpoint loopback saat Anda menekan tombol. Pada Chrome, origin HTTPS mungkin meminta izin Loopback network; permintaan pertama dipicu dari tombol ini, bukan otomatis saat halaman dibuka. Jika diblokir, izinkan akses Loopback network di Site settings QEngine. Atur CORS llama-server hanya untuk origin QEngine yang tepat. Model tidak diunduh otomatis.</p>
          {localLlmNetworkPermission === 'prompt' && <p role="status" className="text-[10px] text-amber-600 dark:text-amber-400">Izin Loopback network diperlukan. Tekan Periksa model lokal dan izinkan akses pada dialog browser.</p>}
          {localLlmNetworkPermission === 'denied' && <p role="alert" className="text-[10px] text-rose-500">Akses Loopback network diblokir oleh browser. Buka Site settings → Loopback network → Allow, lalu kembali ke sini.</p>}
          {localLlmError && <p role="status" className="text-[11px] text-rose-500">{localLlmError}</p>}
          {localLlmCandidate && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                <span className="font-semibold">Catatan visual lokal · {localLlmModel}</span>
                <span>Brief asli tetap utuh</span>
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5 text-[10px] leading-relaxed">{localLlmCandidate}</pre>
              <button
                type="button"
                onClick={sendLocalLlmCandidateToOfflineGenerator}
                className="min-h-[38px] w-full rounded-lg bg-[#a4f36c]/20 px-3 text-xs font-bold text-emerald-800 dark:text-[#a4f36c]"
              >
                Gunakan catatan &amp; generate game offline
              </button>
            </div>
          )}
        </section>

        {/* Module C: Gemini AI Development Assistant (Prompt-to-Scene & Asset Metadata) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-[#a4f36c]" />
              <span>Asisten AI Gemini</span>
            </span>
            <button
              type="button"
              disabled={assistLoading}
              onClick={() => void handleAiAssist()}
              className="min-h-[34px] max-w-full px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1625] text-[11px] font-bold inline-flex items-center gap-1.5 hover:border-[#a4f36c] disabled:opacity-50"
            >
              {assistLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              <span>{assistLoading ? 'Menganalisis...' : 'Rancang Scene & Aset'}</span>
            </button>
          </div>
          {assistError && <p className="text-[11px] text-rose-500">{assistError}</p>}
          {assistResult && (
            <div className="space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Mode: <span className="font-mono">{assistResult.mode}</span></span>
                <span className="font-bold text-emerald-600 dark:text-[#a4f36c]">
                  Skor Konsep {assistResult.concept.qualityScore}% ({assistResult.suggestion.recommendedDimension})
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                {assistResult.suggestion.prototypeHook}
              </p>
              <div className="space-y-1">
                <div className="font-semibold text-slate-500">Node Scene:</div>
                <div className="font-mono text-[10px] text-sky-600 dark:text-sky-300">
                  {assistResult.suggestion.sceneNodes.join(' → ')}
                </div>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-slate-500">Metadata Aset:</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-300">
                  {assistResult.suggestion.assetMetadata.join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={applyAssistToBrief}
                className="min-h-[34px] px-3 rounded-lg bg-[#a4f36c]/20 text-emerald-800 dark:text-[#a4f36c] font-bold inline-flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                <span>Terapkan ke Fitur Inti</span>
              </button>
            </div>
          )}
        </div>

        <div data-testid="prompt-validation-panel" className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>Validasi Real-Time Brief</span>
            <span className={briefValidation.ready ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-amber-600 dark:text-amber-400'}>
              {briefValidation.ready ? 'Siap Generate' : 'Perlu Perhatian'}
            </span>
          </div>
          <ul className="space-y-1 text-slate-600 dark:text-slate-300">
            {briefValidation.checks.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{item.label}</span>
                <span className={`font-mono text-[10px] shrink-0 ${item.ok ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-amber-600 dark:text-amber-400'}`}>
                  {item.ok ? 'OK' : 'CEK'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <section data-testid="ai-local-learning-memory" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Memori & Pengetahuan AI Lokal</h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Hanya catatan yang Anda ajarkan yang disimpan di perangkat.</p>
            </div>
            <span className="shrink-0 rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-1 text-[10px] font-mono">{learningMemory.notes.length}/40</span>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qengine-ai-learning-kind" className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300">Jenis pengetahuan</label>
            <select id="qengine-ai-learning-kind" value={learningKind} onChange={(event) => setLearningKind(event.target.value as AiLearningNoteKind)} className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs">
              <option value="preference">Preferensi hasil</option>
              <option value="workflow">Aturan workflow</option>
              <option value="art-technique">Teknik seni / aset</option>
            </select>
            <span className="self-center text-[10px] text-slate-500">Maks. 280 karakter/catatan</span>
          </div>
          <label htmlFor="qengine-ai-learning-note" className="block text-[10px] font-semibold text-slate-600 dark:text-slate-300">Catatan yang diajarkan</label>
          <textarea
            id="qengine-ai-learning-note"
            value={learningDraft}
            onChange={(event) => setLearningDraft(event.target.value.slice(0, 280))}
            maxLength={280}
            rows={2}
            placeholder="Contoh: Untuk karakter, prioritaskan anatomi realistis, siluet mudah dibaca, dan material konsisten pada semua arah."
            className="w-full resize-y rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
          <button type="button" onClick={teachLocalMemory} disabled={!learningDraft.trim() || learningMemory.notes.length >= 40} className="min-h-[38px] rounded-lg bg-slate-200 dark:bg-slate-800 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-40">
            Ajarkan ke memori lokal
          </button>
          {learningMemory.notes.length > 0 && (
            <ul className="max-h-36 space-y-1.5 overflow-y-auto">
              {learningMemory.notes.slice(-6).reverse().map((note) => (
                <li key={note.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-slate-700 dark:text-slate-200">{note.title}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 break-words">{note.content}</p>
                  </div>
                  <button type="button" onClick={() => forgetLocalMemory(note.id)} aria-label={`Hapus catatan ${note.title}`} className="min-h-[30px] min-w-[30px] shrink-0 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">×</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={useSearchGrounding}
            onChange={(e) => setUseSearchGrounding(e.target.checked)}
            className="accent-[#a4f36c]"
          />
          <span>Aktifkan Google Search Grounding saat generate (opsional)</span>
        </label>

        <button
          type="button"
          disabled={briefValidation.hasSecretPattern || generatedPrompt.length > 12000}
          onClick={() => onSendToGenerator(generatedPrompt, { useSearchGrounding, assets: attachedAssets, localMemoryContext: buildAiLearningContext(learningMemory, generatedPrompt) })}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#a4f36c] text-[#09121e] px-4 py-2.5 text-sm font-bold hover:opacity-90 disabled:opacity-40 transition-opacity"
        >
          <Play className="w-4 h-4" />
          Generate Playable Game dari Brief Ini
        </button>

        {toast && <p className="text-xs font-medium text-emerald-600 dark:text-[#a4f36c]">{toast}</p>}
      </aside>
    </div>
  );
};
