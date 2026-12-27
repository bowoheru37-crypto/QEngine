import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Box,
  Download,
  FileCode2,
  Film,
  Image as ImageIcon,
  Info,
  Music,
  Palette,
  Pause,
  Play,
  RotateCw,
  Server,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildUniversalGameDNAFromGame,
  generateAssetSvgThumbnail,
  parseGlbOrGltfInfo,
  type ParsedGlbInfo,
} from '../lib/workspaceAdapter';
import {
  PBR_PLUS_CHANNELS,
  validateMobileAssetBudget,
  type QualityPresetId,
} from '../lib/engineArchitecture';
import {
  ACCEPTED_ASSET_ACCEPT_ATTR,
  MAX_SINGLE_ASSET_BYTES,
  buildSampleMidiBuffer,
  dataUrlToBytes,
  parseBundledGameAssetBytes,
  playMidiEventsWithWebAudio,
} from '../lib/gameAssets';
import type { BundledGameAsset, GeneratedGame } from '../types/game';
import type { QEngineAssetRecord } from '../types/assets';
import {
  buildLocalDiffusionPrompt,
  buildLocalDiffusionNegativePrompt,
  checkLocalDiffusionServer,
  createLocalDiffusionSeed,
  generateLocalDiffusionImage,
  LOCAL_DIFFUSION_CAMERA_VIEWS,
  probeLocalDiffusionRuntime,
  supportsLocalDiffusionRefinement,
  type LocalDiffusionAcceptanceReport,
  type LocalDiffusionAssetRole,
  type LocalDiffusionCameraView,
} from '../lib/localDiffusion';
import {
  generateLocalDiffusionTurnaround,
  measureTurnaroundFrameRgba,
  regenerateLocalDiffusionTurnaroundView,
  validateLocalDiffusionTurnaround,
  type LocalDiffusionTurnaroundConsistencyReport,
  type LocalDiffusionTurnaroundFrame,
  type TurnaroundPixelMetrics,
} from '../lib/localDiffusionTurnaround';
import { generateLocalDiffusionVideo } from '../lib/localVideoDiffusion';
import {
  bakePresetMaterialTextures,
  bakeProceduralTextures,
  encodeBakedTextureSet,
  persistBakedTextureSet,
  type BakedTextureMapName,
  type BakedTextureSet,
  type EncodedBakedTextureSet,
} from '../lib/bakeTextures';
import { resolveVisualPreset, visualTierForQualityPreset } from '../lib/visualLexicon';
import { createProceduralRefinementSchedule, refineProceduralRgbaAlphaEdges, refineProceduralRgbaTile } from '../lib/proceduralRefinement';
import { TurnaroundViewerPanel } from './TurnaroundViewerPanel';
import {
  DEFAULT_LOCAL_DIFFUSION_URL,
  loadLocalAiSettings,
  resetLocalAiSettings,
  sanitizeLocalDiffusionUrl,
  saveLocalAiSettings,
  type LocalAiRuntimeMode,
  type LocalDiffusionRefinementMode,
  type LocalDiffusionSteps,
} from '../lib/localAiSettings';

type AssetStudioTab = 'turntable' | 'local-ai' | 'inspector' | 'export';
type PbrPackageState = {
  baked: BakedTextureSet;
  encoded: EncodedBakedTextureSet;
  assets: Record<BakedTextureMapName, QEngineAssetRecord>;
};

function detectLowRamDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof mem === 'number' && mem > 0 && mem <= 4;
}

interface AssetStudioViewProps {
  activeGame: GeneratedGame;
  qualityPreset: QualityPresetId;
  onLoadStarter: () => Promise<void>;
  onNotify: (type: 'ok' | 'err', text: string) => void;
  attachedAssets?: BundledGameAsset[];
  onAddAssetFiles?: (files: FileList | null) => Promise<void> | void;
  onAppendAsset?: (asset: BundledGameAsset) => void;
  onRemoveAsset?: (id: string) => void;
  onUpdateAsset?: (id: string, patch: Partial<BundledGameAsset>) => void;
  onUseAssetsInGenerator?: () => void;
}


interface LocalImageRefinementResult {
  bytes: Uint8Array;
  available: boolean;
  seamApplied: boolean;
  alphaEdgeApplied: boolean;
}

interface LocalImageRefinementOptions {
  seamless: boolean;
  defringe: boolean;
}

/** One bounded browser decode/encode pass for tile seams and transparent sprite edges. */
async function refineLocalImageWebp(
  bytes: Uint8Array,
  seed: number,
  options: LocalImageRefinementOptions
): Promise<LocalImageRefinementResult> {
  const unchanged = (available: boolean): LocalImageRefinementResult => ({
    bytes,
    available,
    seamApplied: false,
    alphaEdgeApplied: false,
  });
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return unchanged(false);
  }
  let bitmap: ImageBitmap | undefined;
  try {
    const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/webp' });
    bitmap = await createImageBitmap(blob);
    if (bitmap.width < 4 || bitmap.height < 4 || bitmap.width > 2048 || bitmap.height > 2048) {
      return unchanged(false);
    }
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return unchanged(false);
    context.drawImage(bitmap, 0, 0);
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let seamApplied = false;
    let alphaEdgeApplied = false;

    if (options.defringe) {
      const refined = refineProceduralRgbaAlphaEdges(
        imageData.data,
        bitmap.width,
        bitmap.height,
        createProceduralRefinementSchedule({ domain: 'sprite', quality: 'balanced', seed }),
        4
      );
      alphaEdgeApplied = refined.some((value, index) => value !== imageData.data[index]);
      if (alphaEdgeApplied) imageData.data.set(refined);
    }

    if (options.seamless) {
      const refined = refineProceduralRgbaTile(
        imageData.data,
        bitmap.width,
        bitmap.height,
        createProceduralRefinementSchedule({ domain: 'tile', quality: 'balanced', seed })
      );
      seamApplied = refined.some((value, index) => value !== imageData.data[index]);
      if (seamApplied) imageData.data.set(refined);
    }

    if (!seamApplied && !alphaEdgeApplied) return unchanged(true);
    context.putImageData(imageData, 0, 0);
    const encoded = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!encoded || encoded.type !== 'image/webp' || encoded.size === 0 || encoded.size > MAX_SINGLE_ASSET_BYTES) {
      return unchanged(false);
    }
    return {
      bytes: new Uint8Array(await encoded.arrayBuffer()),
      available: true,
      seamApplied,
      alphaEdgeApplied,
    };
  } catch {
    return unchanged(false);
  } finally {
    bitmap?.close();
  }
}

/** Measure decoded RGBA silhouette/baseline/palette metrics sequentially to bound mobile RAM. */
async function measureTurnaroundFrames(
  frames: readonly LocalDiffusionTurnaroundFrame[]
): Promise<TurnaroundPixelMetrics[] | undefined> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return undefined;
  const metrics: TurnaroundPixelMetrics[] = [];
  for (const frame of frames) {
    let bitmap: ImageBitmap | undefined;
    try {
      const blob = new Blob([frame.image.bytes.slice().buffer as ArrayBuffer], { type: 'image/webp' });
      bitmap = await createImageBitmap(blob);
      const scale = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height, 1));
      const w = Math.max(8, Math.round(bitmap.width * scale));
      const h = Math.max(8, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return undefined;
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      metrics.push(measureTurnaroundFrameRgba(frame.view, imageData.data, w, h));
    } catch {
      return undefined;
    } finally {
      bitmap?.close();
    }
  }
  return metrics;
}

function buildMinimalSampleGlbBuffer(): ArrayBuffer {
  // 8-vertex 3D Orbital Interceptor geometry packed into real GLB BIN chunk
  const positions = new Float32Array([
    0, 0.25, 1.35,    // 0: nose tip
    0, 0.55, -0.25,   // 1: canopy top
    -1.25, -0.1, -0.75, // 2: left wingtip
    1.25, -0.1, -0.75,  // 3: right wingtip
    0, -0.35, -0.65,  // 4: ventral keel
    -0.38, 0.12, -0.95, // 5: left thruster
    0.38, 0.12, -0.95,  // 6: right thruster
    0, 0.85, -0.9,    // 7: dorsal stabilizer fin
  ]);
  const indices = new Uint16Array([
    0, 2, 1,  0, 1, 3,
    0, 4, 2,  0, 3, 4,
    1, 2, 5,  1, 6, 3,
    1, 5, 7,  1, 7, 6,
    2, 4, 5,  3, 6, 4,
    5, 4, 6,  5, 6, 7,
  ]);
  const posBytes = positions.byteLength;
  const idxBytes = indices.byteLength;
  const rawBinLen = posBytes + idxBytes;
  const binPad = (4 - (rawBinLen % 4)) % 4;
  const binChunkLen = rawBinLen + binPad;

  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'QEngine GLB Mesh Sample' },
    scenes: [{ name: 'MainScene', nodes: [0] }],
    nodes: [{ name: 'OrbitalInterceptorNode', mesh: 0 }],
    meshes: [
      {
        name: 'OrbitalInterceptorMesh',
        primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode: 4, material: 0 }],
      },
    ],
    materials: [{ name: 'NeonRimPBR' }],
    textures: [],
    buffers: [{ byteLength: rawBinLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes, byteLength: idxBytes, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: positions.length / 3,
        type: 'VEC3',
        min: [-1.25, -0.35, -0.95],
        max: [1.25, 0.85, 1.35],
      },
      {
        bufferView: 1,
        componentType: 5123,
        count: indices.length,
        type: 'SCALAR',
      },
    ],
  });
  const enc = new TextEncoder();
  const rawJson = enc.encode(json);
  const jsonPad = (4 - (rawJson.byteLength % 4)) % 4;
  const jsonChunkLen = rawJson.byteLength + jsonPad;
  const totalLen = 12 + 8 + jsonChunkLen + 8 + binChunkLen;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);
  out[0] = 0x67;
  out[1] = 0x6c;
  out[2] = 0x54;
  out[3] = 0x46;
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);
  view.setUint32(12, jsonChunkLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(rawJson, 20);
  for (let i = 0; i < jsonPad; i += 1) out[20 + rawJson.byteLength + i] = 0x20;

  const binHeaderOff = 20 + jsonChunkLen;
  view.setUint32(binHeaderOff, binChunkLen, true);
  view.setUint32(binHeaderOff + 4, 0x004e4942, true);
  out.set(new Uint8Array(positions.buffer), binHeaderOff + 8);
  out.set(new Uint8Array(indices.buffer), binHeaderOff + 8 + posBytes);
  return buf;
}

function shadeHexColor(hex: string, factor: number, alpha = 0.88): string {
  const normalized = hex.startsWith('#') && hex.length === 7 ? hex : '#a4f36c';
  const r = Math.round(parseInt(normalized.slice(1, 3), 16) * factor);
  const g = Math.round(parseInt(normalized.slice(3, 5), 16) * factor);
  const b = Math.round(parseInt(normalized.slice(5, 7), 16) * factor);
  return `rgba(${Math.max(0, Math.min(255, r))}, ${Math.max(0, Math.min(255, g))}, ${Math.max(0, Math.min(255, b))}, ${alpha})`;
}

function buildSampleSpritesheetAssets(): [BundledGameAsset, BundledGameAsset] {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 32" width="128" height="32">',
    '<rect width="128" height="32" fill="#090d18"/>',
    '<polygon points="16,4 26,26 16,22 6,26" fill="#a4f36c"/>',
    '<polygon points="48,6 58,26 48,20 38,26" fill="#38bdf8"/>',
    '<polygon points="80,4 90,24 80,20 70,24" fill="#f59e0b"/>',
    '<polygon points="112,6 122,26 112,22 102,26" fill="#ec4899"/>',
    '</svg>',
  ].join('');
  const enc = new TextEncoder();
  const sheetAsset = parseBundledGameAssetBytes('hero-sheet.svg', enc.encode(svg), 0);
  sheetAsset.role = 'spritesheet';
  sheetAsset.cols = 4;
  sheetAsset.rows = 1;
  sheetAsset.summary = 'Spritesheet SVG 128×32px (4×1)';

  const atlasJson = JSON.stringify({
    frames: {
      idle_0: { frame: { x: 0, y: 0, w: 32, h: 32 } },
      thrust_1: { frame: { x: 32, y: 0, w: 32, h: 32 } },
      boost_2: { frame: { x: 64, y: 0, w: 32, h: 32 } },
      flash_3: { frame: { x: 96, y: 0, w: 32, h: 32 } },
    },
  });
  const atlasAsset = parseBundledGameAssetBytes('hero-atlas.json', enc.encode(atlasJson), 1);
  return [sheetAsset, atlasAsset];
}

export const AssetStudioView: React.FC<AssetStudioViewProps> = ({
  activeGame,
  qualityPreset,
  onLoadStarter,
  onNotify,
  attachedAssets = [],
  onAddAssetFiles,
  onAppendAsset,
  onRemoveAsset,
  onUpdateAsset,
  onUseAssetsInGenerator,
}) => {
  const configuredVisualTier = visualTierForQualityPreset(qualityPreset);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const midiStopRef = useRef<{ stop: () => void } | null>(null);
  const pbrBakeAbortRef = useRef<AbortController | null>(null);
  const [pbrBakeBusy, setPbrBakeBusy] = useState(false);
  const [pbrBakeStatus, setPbrBakeStatus] = useState('');
  const [pbrPackage, setPbrPackage] = useState<PbrPackageState | null>(null);

  const initialLocalAi = useMemo(
    () => loadLocalAiSettings({ lowRam: detectLowRamDevice() }),
    []
  );
  const [lowRamMode, setLowRamMode] = useState<boolean>(initialLocalAi.lowRamMode);
  const visualTier = lowRamMode ? 'potato' : configuredVisualTier;
  const [localAiMode, setLocalAiMode] = useState<LocalAiRuntimeMode>(initialLocalAi.mode);
  const [activeTab, setActiveTab] = useState<AssetStudioTab>('turntable');
  const [wireframe, setWireframe] = useState(true);
  const [autoSpin, setAutoSpin] = useState(() => !initialLocalAi.lowRamMode);
  const [yaw, setYaw] = useState(0.6);
  const [pitch, setPitch] = useState(0.42);
  const [zoom, setZoom] = useState(1.1);
  const [tintHex, setTintHex] = useState('#a4f36c');
  const [glbInfo, setGlbInfo] = useState<ParsedGlbInfo | null>(null);
  const [selectedAssetIdx, setSelectedAssetIdx] = useState(0);
  const [localImported, setLocalImported] = useState<BundledGameAsset[]>([]);
  const [selectedImportedId, setSelectedImportedId] = useState<string | null>(null);

  const [spritePlaying, setSpritePlaying] = useState(() => !initialLocalAi.lowRamMode);
  const [spriteFps, setSpriteFps] = useState(8);
  const [gifPlaying, setGifPlaying] = useState(true);
  const [svgScale, setSvgScale] = useState<1 | 1.5 | 2>(1);
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [midiPlaying, setMidiPlaying] = useState(false);
  const [mediaPreviewError, setMediaPreviewError] = useState('');

  const [diffusionUrl, setDiffusionUrl] = useState(initialLocalAi.diffusionBaseUrl);
  const [diffusionPrompt, setDiffusionPrompt] = useState('');
  const [diffusionNegativePrompt, setDiffusionNegativePrompt] = useState(initialLocalAi.negativePromptPreset);
  const [diffusionRole, setDiffusionRole] = useState<LocalDiffusionAssetRole>(initialLocalAi.defaultRole);
  const [diffusionCameraView, setDiffusionCameraView] = useState<LocalDiffusionCameraView>(initialLocalAi.defaultCameraView);
  const [diffusionSteps, setDiffusionSteps] = useState<number>(initialLocalAi.defaultSteps);
  const [diffusionRefinement, setDiffusionRefinement] = useState<LocalDiffusionRefinementMode>(initialLocalAi.defaultRefinement);
  const [diffusionRefinementAvailable, setDiffusionRefinementAvailable] = useState(false);
  const [diffusionSeed, setDiffusionSeed] = useState('');
  const [diffusionLastSeed, setDiffusionLastSeed] = useState<number | null>(null);
  const [diffusionStatus, setDiffusionStatus] = useState<'idle' | 'checking' | 'connected' | 'error'>('idle');
  const [diffusionBusy, setDiffusionBusy] = useState(false);
  const [localImageGenerationActive, setLocalImageGenerationActive] = useState(false);
  const [diffusionTurnaroundProgress, setDiffusionTurnaroundProgress] = useState(0);
  const [diffusionTurnaroundActive, setDiffusionTurnaroundActive] = useState(false);
  const [diffusionProofReport, setDiffusionProofReport] = useState<LocalDiffusionAcceptanceReport | null>(null);
  const [turnaroundConsistency, setTurnaroundConsistency] = useState<LocalDiffusionTurnaroundConsistencyReport | null>(null);
  const [turnaroundFrames, setTurnaroundFrames] = useState<LocalDiffusionTurnaroundFrame[]>([]);
  const [turnaroundSetSeed, setTurnaroundSetSeed] = useState<number | null>(null);
  const [lockedTurnaroundViews, setLockedTurnaroundViews] = useState<Set<LocalDiffusionCameraView>>(() => new Set());
  const [regeneratingView, setRegeneratingView] = useState<LocalDiffusionCameraView | null>(null);
  const [localVideoGenerationActive, setLocalVideoGenerationActive] = useState(false);
  const [localVideoProgress, setLocalVideoProgress] = useState('');
  const diffusionAbortRef = useRef<AbortController | null>(null);

  const handleToggleLowRam = () => {
    setLowRamMode((prev) => {
      const next = !prev;
      if (next) {
        setAutoSpin(false);
        setSpritePlaying(false);
        setDiffusionSteps(4);
        setDiffusionRefinement('off');
      }
      onNotify('ok', next ? 'Mode Low-RAM aktif (resolusi 384px, animasi otomatis dijeda).' : 'Mode Low-RAM dimatikan (resolusi standar 512px).');
      return next;
    });
  };

  useEffect(() => {
    saveLocalAiSettings({
      ...initialLocalAi,
      mode: localAiMode,
      diffusionBaseUrl: diffusionUrl,
      lowRamMode,
      defaultSteps: ([4, 8, 12, 20].includes(diffusionSteps) ? diffusionSteps : 4) as LocalDiffusionSteps,
      defaultRefinement: diffusionRefinement,
      defaultRole: diffusionRole,
      defaultCameraView: diffusionCameraView,
      maxImageSize: lowRamMode ? 384 : initialLocalAi.maxImageSize,
      negativePromptPreset: diffusionNegativePrompt,
    });
  }, [
    initialLocalAi,
    localAiMode,
    diffusionUrl,
    lowRamMode,
    diffusionSteps,
    diffusionRefinement,
    diffusionRole,
    diffusionCameraView,
    diffusionNegativePrompt,
  ]);

  const handleResetLocalAiDefaults = () => {
    const defaults = resetLocalAiSettings({ lowRam: detectLowRamDevice() });
    setLocalAiMode(defaults.mode);
    setDiffusionUrl(defaults.diffusionBaseUrl);
    setLowRamMode(defaults.lowRamMode);
    setDiffusionSteps(defaults.defaultSteps);
    setDiffusionRefinement(defaults.defaultRefinement);
    setDiffusionRole(defaults.defaultRole);
    setDiffusionCameraView(defaults.defaultCameraView);
    setDiffusionNegativePrompt(defaults.negativePromptPreset);
    setDiffusionStatus('idle');
    onNotify('ok', 'Pengaturan Local AI dikembalikan ke default Google AI Studio (offline-first).');
  };

  useEffect(() => () => {
    diffusionAbortRef.current?.abort();
  }, []);

  const [valTriangles, setValTriangles] = useState(4200);
  const [valTexturePx, setValTexturePx] = useState(1024);
  const [valExtentM, setValExtentM] = useState(3.5);

  const importedAssets = useMemo(() => {
    const merged = new Map<string, BundledGameAsset>();
    for (const a of activeGame.bundledAssets || []) merged.set(a.name, a);
    for (const a of localImported) merged.set(a.name, a);
    for (const a of attachedAssets) merged.set(a.name, a);
    return Array.from(merged.values());
  }, [activeGame.bundledAssets, localImported, attachedAssets]);

  const selectedImported = useMemo(() => {
    if (!importedAssets.length) return null;
    if (selectedImportedId) {
      const found = importedAssets.find((a) => a.id === selectedImportedId || a.name === selectedImportedId);
      if (found) return found;
    }
    return importedAssets[0];
  }, [importedAssets, selectedImportedId]);

  const offlineAtlasAsset = useMemo(
    () =>
      importedAssets.find(
        (asset) =>
          (asset.format === 'svg' || asset.format === 'png' || asset.format === 'webp') &&
          /8-direction|turnaround/i.test(asset.name)
      ) ?? null,
    [importedAssets]
  );

  const diffusionSize = lowRamMode ? 384 : 512;

  useEffect(() => {
    return () => {
      midiStopRef.current?.stop();
      midiStopRef.current = null;
    };
  }, []);

  // Stop active MIDI playback and clear stale media preview errors when switching assets
  useEffect(() => {
    midiStopRef.current?.stop();
    midiStopRef.current = null;
    setMidiPlaying(false);
    setMediaPreviewError('');
  }, [selectedImported?.id]);

  // Decode GLB / glTF geometry automatically when a 3D model asset is selected
  useEffect(() => {
    const asset = selectedImported;
    if (!asset || (asset.format !== 'glb' && asset.format !== 'gltf')) return;
    const bytes = dataUrlToBytes(asset.dataUrl);
    if (!bytes) return;
    const parsed = asset.format === 'gltf'
      ? parseGlbOrGltfInfo(new TextDecoder().decode(bytes), asset.name)
      : parseGlbOrGltfInfo(bytes.slice().buffer, asset.name);
    setGlbInfo(parsed);
    if (parsed.decodedMesh) {
      setValTriangles(parsed.decodedMesh.triangleCount);
    }
  }, [selectedImported]);

  // Animated 2D Sprite / Spritesheet frame slicer canvas
  useEffect(() => {
    const asset = selectedImported;
    const canvas = spriteCanvasRef.current;
    if (!asset || !canvas) return;
    if (asset.format !== 'png' && asset.format !== 'webp' && asset.format !== 'gif' && asset.format !== 'svg') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    let timer = 0;
    let frame = 0;
    let disposed = false;

    const drawFrame = () => {
      if (disposed) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, w, h);

      if (showCheckerboard) {
        // Checkerboard backdrop for transparent sprites
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        for (let gx = 0; gx < w; gx += 16) {
          for (let gy = 0; gy < h; gy += 16) {
            if (((gx + gy) / 16) % 2 === 0) ctx.fillRect(gx, gy, 16, 16);
          }
        }
      }

      if (img.complete && img.naturalWidth > 0) {
        const cols = asset.role === 'spritesheet' ? Math.max(1, asset.cols || 4) : 1;
        const rows = asset.role === 'spritesheet' ? Math.max(1, asset.rows || 1) : 1;
        const total = cols * rows;
        const idx = total > 1 ? frame % total : 0;
        const sw = img.naturalWidth / cols;
        const sh = img.naturalHeight / rows;
        const sx = (idx % cols) * sw;
        const sy = Math.floor(idx / cols) * sh;
        const baseScale = Math.min((w - 24) / Math.max(1, sw), (h - 24) / Math.max(1, sh));
        const scale = asset.format === 'svg' ? baseScale * svgScale : baseScale;
        const dw = sw * scale;
        const dh = sh * scale;
        ctx.imageSmoothingEnabled = asset.format === 'svg';
        ctx.drawImage(img, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
        if (total > 1) {
          ctx.fillStyle = '#a4f36c';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`Frame ${idx + 1}/${total}`, 10, 18);
        }
      }
    };

    img.onload = () => {
      if (!disposed) setMediaPreviewError('');
      drawFrame();
      if (spritePlaying && asset.role === 'spritesheet') {
        timer = window.setInterval(() => {
          frame += 1;
          drawFrame();
        }, Math.max(40, Math.round(1000 / Math.max(1, spriteFps))));
      }
    };
    img.onerror = () => {
      if (!disposed) {
        setMediaPreviewError(`Gagal mendekode pratinjau gambar ${asset.name} di browser ini.`);
      }
    };
    img.src = asset.dataUrl;

    return () => {
      disposed = true;
      if (timer) window.clearInterval(timer);
    };
  }, [selectedImported, spritePlaying, spriteFps, svgScale, showCheckerboard]);

  const assetBudgetReport = useMemo(
    () =>
      validateMobileAssetBudget({
        name: selectedImported?.name || glbInfo?.fileName || 'ProceduralHeroMesh',
        triangleCount: valTriangles,
        textureSizePx: valTexturePx,
        worldExtentMeters: valExtentM,
        uvMinU: 0.02,
        uvMaxU: 0.98,
        uvMinV: 0.02,
        uvMaxV: 0.98,
        fileSizeBytes: selectedImported?.byteLength || glbInfo?.byteLength || 480_000,
        preset: 'low-entry-android',
      }),
    [selectedImported, glbInfo, valTriangles, valTexturePx, valExtentM]
  );

  const hasGame = Boolean(activeGame.htmlGame?.trim());
  const pbrProjectId = activeGame.projectId || activeGame.id || '';
  const pbrProjectIdValid = /^[a-zA-Z0-9_-]{1,80}$/.test(pbrProjectId);

  const assetItems = useMemo(() => {
    const manifest = activeGame.assetManifest?.length
      ? activeGame.assetManifest
      : [
          `${activeGame.dimension || '3D'} Procedural Hero Rig`,
          'GL Compatibility Shader Material',
          'Web Audio Synth SFX Bank',
          'Mobile Virtual Touch Overlay',
        ];
    return manifest.map((label, idx) => {
      const kind = /shader|material|fx/i.test(label)
        ? 'shader'
        : /audio|sfx|sound|midi/i.test(label)
        ? 'audio'
        : 'mesh';
      return {
        id: `asset-${idx}`,
        label,
        kind,
        thumbnail: generateAssetSvgThumbnail(label, idx % 2 === 0 ? tintHex : '#38bdf8', kind),
      };
    });
  }, [activeGame.assetManifest, activeGame.dimension, tintHex]);

  const shaderUniforms = useMemo(() => {
    const shader = activeGame.godotShader || '';
    const matches = shader.match(/uniform\s+[^\n;]+;/g) || [];
    return matches.slice(0, 8);
  }, [activeGame.godotShader]);

  const paletteSwatches = useMemo(() => {
    const dna = buildUniversalGameDNAFromGame(activeGame);
    return dna.art.palette || ['#090d18', '#a4f36c', '#38bdf8', '#f59e0b'];
  }, [activeGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frameId = 0;
    let angle = yaw;

    const fallbackVertices = new Float32Array([
      0, 1.25, 0,
      -1, 0, 1,
      1, 0, 1,
      1, 0, -1,
      -1, 0, -1,
      0, -1.05, 0,
    ]);
    const fallbackIndices = new Uint32Array([
      0, 1, 2,  0, 2, 3,  0, 3, 4,  0, 4, 1,
      5, 2, 1,  5, 3, 2,  5, 4, 3,  5, 1, 4,
    ]);

    const meshVerts = glbInfo?.decodedMesh ? glbInfo.decodedMesh.vertices : fallbackVertices;
    const meshIndices = glbInfo?.decodedMesh ? glbInfo.decodedMesh.indices : fallbackIndices;
    const triCount = Math.floor(meshIndices.length / 3);
    const vertCount = Math.floor(meshVerts.length / 3);

    const projX = new Float32Array(vertCount);
    const projY = new Float32Array(vertCount);
    const projZ = new Float32Array(vertCount);
    const rotX = new Float32Array(vertCount);
    const rotY = new Float32Array(vertCount);
    const rotZ = new Float32Array(vertCount);

    const lightLen = Math.hypot(0.45, 0.72, 0.52);
    const lx = 0.45 / lightLen;
    const ly = 0.72 / lightLen;
    const lz = 0.52 / lightLen;

    const render = () => {
      if (autoSpin) angle += 0.015;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = -4; gx <= 4; gx += 1) {
        const x1 = w / 2 + gx * 28;
        ctx.beginPath();
        ctx.moveTo(x1, h * 0.78);
        ctx.lineTo(w / 2 + gx * 12, h * 0.5);
        ctx.stroke();
      }

      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(pitch);
      const sinX = Math.sin(pitch);
      const fovScale = 215 * zoom;

      for (let i = 0; i < vertCount; i += 1) {
        const vx = meshVerts[i * 3];
        const vy = meshVerts[i * 3 + 1];
        const vz = meshVerts[i * 3 + 2];
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX + 4.1;
        const scale = fovScale / Math.max(0.6, z2);
        rotX[i] = x1;
        rotY[i] = y2;
        rotZ[i] = z2;
        projX[i] = w / 2 + x1 * scale;
        projY[i] = h / 2 - y2 * scale;
        projZ[i] = z2;
      }

      const triOrder: Array<{ t: number; depth: number; light: number }> = [];
      for (let t = 0; t < triCount; t += 1) {
        const a = meshIndices[t * 3];
        const b = meshIndices[t * 3 + 1];
        const c = meshIndices[t * 3 + 2];
        const abx = rotX[b] - rotX[a];
        const aby = rotY[b] - rotY[a];
        const abz = rotZ[b] - rotZ[a];
        const acx = rotX[c] - rotX[a];
        const acy = rotY[c] - rotY[a];
        const acz = rotZ[c] - rotZ[a];
        const nx = aby * acz - abz * acy;
        const ny = abz * acx - abx * acz;
        const nz = abx * acy - aby * acx;
        if (!wireframe && nz > 0.05) {
          // Cull faces pointing away when shaded unless nearly edge-on
          continue;
        }
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const ndotl = Math.abs((nx * lx + ny * ly + nz * lz) / nLen);
        const light = 0.28 + 0.72 * ndotl;
        triOrder.push({
          t,
          depth: (projZ[a] + projZ[b] + projZ[c]) / 3,
          light,
        });
      }
      triOrder.sort((p, q) => q.depth - p.depth);

      for (const item of triOrder) {
        const a = meshIndices[item.t * 3];
        const b = meshIndices[item.t * 3 + 1];
        const c = meshIndices[item.t * 3 + 2];
        ctx.beginPath();
        ctx.moveTo(projX[a], projY[a]);
        ctx.lineTo(projX[b], projY[b]);
        ctx.lineTo(projX[c], projY[c]);
        ctx.closePath();
        ctx.fillStyle = wireframe
          ? `${tintHex}1f`
          : shadeHexColor(tintHex, item.light, 0.9);
        ctx.fill();
        ctx.strokeStyle = wireframe ? tintHex : 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = wireframe ? 1.35 : 0.75;
        ctx.stroke();
      }

      if (autoSpin) {
        frameId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(frameId);
  }, [wireframe, autoSpin, yaw, pitch, zoom, tintHex, selectedAssetIdx, glbInfo]);

  const appendParsedAsset = (asset: BundledGameAsset) => {
    if (onAppendAsset) {
      onAppendAsset(asset);
    } else {
      setLocalImported((prev) => {
        const idx = prev.findIndex((x) => x.name === asset.name);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = asset;
          return next;
        }
        return [...prev.slice(-7), asset];
      });
    }
    setSelectedImportedId(asset.id);
  };

  const handleMultiAssetUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const files = ev.target.files;
    if (!files || files.length === 0) return;
    if (onAddAssetFiles) {
      await onAddAssetFiles(files);
    }
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
          if (lower.endsWith('.gltf')) {
            setGlbInfo(parseGlbOrGltfInfo(await file.text(), file.name));
          } else {
            setGlbInfo(parseGlbOrGltfInfo(await file.arrayBuffer(), file.name));
          }
        }
        if (!onAddAssetFiles) {
          const buf = await file.arrayBuffer();
          const parsed = parseBundledGameAssetBytes(file.name, new Uint8Array(buf), i);
          appendParsedAsset(parsed);
          onNotify('ok', `Aset ${file.name} berhasil diinspeksi.`);
        }
      }
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal membaca berkas aset.');
    } finally {
      ev.target.value = '';
    }
  };

  const handleCheckLocalDiffusion = async () => {
    setDiffusionStatus('checking');
    const report = await probeLocalDiffusionRuntime(diffusionUrl);
    setDiffusionProofReport(report);
    if (report.proofStatus === 'live-verified') {
      setDiffusionRefinementAvailable(report.hiresRefinementSupported);
      if (!report.hiresRefinementSupported) setDiffusionRefinement('off');
      setDiffusionStatus('connected');
      const modes = report.supportedModes.length ? report.supportedModes.join(', ') : 'runtime aktif';
      onNotify('ok', `Runtime diffusion lokal terverifikasi (${report.capabilityLatencyMs} ms): ${report.modelName || 'model lokal'} (${modes}). ${report.hiresRefinementSupported ? 'Second-pass refinement tersedia.' : 'Model ini tidak mengiklankan second-pass refinement; gunakan base denoising.'}`);
    } else {
      setDiffusionRefinementAvailable(false);
      setDiffusionRefinement('off');
      setDiffusionStatus('error');
      onNotify('err', report.error || 'Tidak dapat menghubungi runtime diffusion lokal.');
    }
  };

  const handleExportDiffusionReport = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      runtimeReport: diffusionProofReport,
      turnaroundConsistency,
      deviceHint: {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        deviceMemoryGb: typeof navigator !== 'undefined' && 'deviceMemory' in navigator
          ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null
          : null,
        viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
        dpr: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qengine-local-diffusion-report-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleGenerateLocalDiffusion = async () => {
    if (!diffusionPrompt.trim()) {
      onNotify('err', 'Masukkan prompt aset terlebih dahulu.');
      return;
    }
    const explicitSeed = diffusionSeed.trim() ? Number(diffusionSeed) : undefined;
    if (explicitSeed !== undefined && (!Number.isSafeInteger(explicitSeed) || explicitSeed < 0 || explicitSeed > 0xffffffff)) {
      onNotify('err', 'Seed harus berupa bilangan bulat 0 sampai 4294967295.');
      return;
    }
    const generationSeed = explicitSeed ?? createLocalDiffusionSeed();
    const controller = new AbortController();
    diffusionAbortRef.current = controller;

    setDiffusionBusy(true);
    setLocalImageGenerationActive(true);
    try {
      const capabilities = await checkLocalDiffusionServer(diffusionUrl, fetch, controller.signal);
      const refinementAvailable = supportsLocalDiffusionRefinement(capabilities);
      setDiffusionRefinementAvailable(refinementAvailable);
      const refinementProfile = refinementAvailable ? diffusionRefinement : 'off';
      if (!refinementAvailable) setDiffusionRefinement('off');
      const refinement = refinementProfile === 'off' ? undefined : {
        steps: refinementProfile === 'detail' ? 8 : 6,
        denoisingStrength: refinementProfile === 'detail' ? 0.2 : 0.28,
        upscaler: 'Latent' as const,
      };
      const generated = await generateLocalDiffusionImage({
        baseUrl: diffusionUrl,
        prompt: buildLocalDiffusionPrompt(diffusionPrompt, diffusionRole, diffusionCameraView, generationSeed, diffusionPrompt, '', visualTier),
        negativePrompt: buildLocalDiffusionNegativePrompt(diffusionPrompt, diffusionRole, diffusionNegativePrompt, visualTier),
        width: diffusionSize,
        height: diffusionSize,
        steps: diffusionSteps,
        refinement,
        seed: generationSeed,
        signal: controller.signal,
      });
      if (controller.signal.aborted) throw new DOMException('Image generation cancelled', 'AbortError');
      const refinementSuffix = refinement ? `-r${refinement.steps}` : '';
      const needsSeamBlend = diffusionRole === 'tile' || diffusionRole === 'texture';
      const needsAlphaCleanup = ['character', 'prop', 'hud', 'parallax', 'sprite', 'spritesheet', 'atlas', 'vfx'].includes(diffusionRole);
      const imageRefinement = needsSeamBlend || needsAlphaCleanup
        ? await refineLocalImageWebp(generated.bytes, generated.seed, {
            seamless: needsSeamBlend,
            defringe: needsAlphaCleanup,
          })
        : { bytes: generated.bytes, available: false, seamApplied: false, alphaEdgeApplied: false };
      if (controller.signal.aborted) throw new DOMException('Image generation cancelled', 'AbortError');
      const refinementTag = [
        imageRefinement.seamApplied ? 'seam' : '',
        imageRefinement.alphaEdgeApplied ? 'alpha-clean' : '',
      ].filter(Boolean).join('-');
      const asset = parseBundledGameAssetBytes(
        `qengine-${diffusionRole}-${diffusionCameraView}-${generated.seed}-s${diffusionSteps}${refinementSuffix}${refinementTag ? `-${refinementTag}` : ''}.webp`,
        imageRefinement.bytes,
        importedAssets.length
      );
      if (controller.signal.aborted) throw new DOMException('Image generation cancelled', 'AbortError');
      const alphaNote = needsAlphaCleanup && imageRefinement.available
        ? (imageRefinement.alphaEdgeApplied
            ? ' · transparent edge halo cleaned'
            : ' · transparent edge check found no required RGB correction')
        : '';
      const seamNote = needsSeamBlend
        ? (imageRefinement.available
            ? imageRefinement.seamApplied ? ' · RGBA seam-matching pass applied' : ' · no seam correction changed the image; tiling QA still required'
            : ' · seam-matching pass unavailable; tiling QA required')
        : '';
      asset.summary = `Local diffusion · ${diffusionRole} · ${diffusionCameraView} · ${diffusionSize}×${diffusionSize} · ${diffusionSteps} base steps${refinement ? ` + ${refinement.steps} second-pass steps` : ''}${alphaNote}${seamNote} · seed ${generated.seed}`;
      appendParsedAsset(asset);
      setDiffusionLastSeed(generated.seed);
      setDiffusionStatus('connected');
      const refinementNote = [imageRefinement.alphaEdgeApplied ? 'Halo tepi transparansi dibersihkan.' : '', imageRefinement.seamApplied ? 'Tepi tile diselaraskan.' : ''].filter(Boolean).join(' ');
      onNotify('ok', `Aset ${diffusionRole} berhasil dibuat secara lokal.${refinementNote ? ` ${refinementNote}` : ''} Seed: ${generated.seed}.`);
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        onNotify('ok', 'Generasi gambar dibatalkan. Tidak ada aset yang ditambahkan.');
      } else {
        const message = error instanceof Error ? error.message : 'Generasi diffusion lokal gagal.';
        setDiffusionStatus('error');
        onNotify('err', message);
      }
    } finally {
      if (diffusionAbortRef.current === controller) diffusionAbortRef.current = null;
      setLocalImageGenerationActive(false);
      setDiffusionBusy(false);
    }
  };

  const handleGenerateLocalVideo = async () => {
    if (!diffusionPrompt.trim()) {
      onNotify('err', 'Masukkan prompt video terlebih dahulu.');
      return;
    }
    if (importedAssets.length >= 8) {
      onNotify('err', 'Tidak ada slot aset kosong. Ekspor atau hapus aset sementara terlebih dahulu.');
      return;
    }
    const explicitSeed = diffusionSeed.trim() ? Number(diffusionSeed) : undefined;
    if (explicitSeed !== undefined && (!Number.isSafeInteger(explicitSeed) || explicitSeed < 0 || explicitSeed > 0xffffffff)) {
      onNotify('err', 'Seed harus berupa bilangan bulat 0 sampai 4294967295.');
      return;
    }

    const controller = new AbortController();
    diffusionAbortRef.current = controller;
    setDiffusionBusy(true);
    setLocalVideoGenerationActive(true);
    setLocalVideoProgress('Menghubungkan ke runtime video lokal…');
    try {
      const generated = await generateLocalDiffusionVideo({
        baseUrl: diffusionUrl,
        prompt: diffusionPrompt,
        negativePrompt: buildLocalDiffusionNegativePrompt(diffusionPrompt, diffusionRole, diffusionNegativePrompt, visualTier),
        width: 256,
        height: 256,
        videoFrames: 9,
        fps: 8,
        steps: diffusionSteps,
        preferNativeHighNoise: true,
        seed: explicitSeed,
        visualTier,
        signal: controller.signal,
        onProgress: (status, detail) => {
          setLocalVideoProgress(detail ? `${status}: ${detail}` : status);
        },
      });
      const asset = parseBundledGameAssetBytes(
        `qengine-local-video-${generated.seed}.webm`,
        generated.bytes,
        importedAssets.length
      );
      if (asset.role !== 'video' || !asset.videoInfo?.hasVideoTrack) {
        throw new Error('LOCAL_VIDEO_ASSET_VALIDATION_FAILED');
      }
      asset.summary = `Local video diffusion · ${generated.width}×${generated.height} · ${generated.frameCount} frame · ${generated.fps} FPS · ${generated.durationSec}s${generated.highNoiseRefinementApplied ? ' · high-noise refinement' : ''} · seed ${generated.seed}`;
      appendParsedAsset(asset);
      setDiffusionLastSeed(generated.seed);
      setDiffusionStatus('connected');
      onNotify('ok', `Video WebM lokal berhasil dibuat: ${generated.frameCount} frame, ${generated.durationSec}s. Seed: ${generated.seed}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generasi video lokal gagal.';
      setDiffusionStatus('error');
      onNotify('err', message);
    } finally {
      diffusionAbortRef.current = null;
      setLocalVideoGenerationActive(false);
      setLocalVideoProgress('');
      setDiffusionBusy(false);
    }
  };

  const handleGenerateLocalTurnaround = async () => {
    if (diffusionRole !== 'character') {
      onNotify('err', 'Pilih peran Character / Concept untuk membuat turnaround delapan arah.');
      return;
    }
    if (!diffusionPrompt.trim()) {
      onNotify('err', 'Masukkan prompt karakter terlebih dahulu.');
      return;
    }
    if (importedAssets.length + 8 > 8) {
      onNotify('err', 'Turnaround membutuhkan delapan slot aset kosong. Ekspor atau hapus aset sementara terlebih dahulu agar lampiran pengguna tetap diprioritaskan.');
      return;
    }
    const explicitSeed = diffusionSeed.trim() ? Number(diffusionSeed) : undefined;
    if (explicitSeed !== undefined && (!Number.isSafeInteger(explicitSeed) || explicitSeed < 0 || explicitSeed > 0xffffffff)) {
      onNotify('err', 'Seed harus berupa bilangan bulat 0 sampai 4294967295.');
      return;
    }

    const controller = new AbortController();
    diffusionAbortRef.current = controller;
    setDiffusionBusy(true);
    setDiffusionTurnaroundProgress(0);
    setDiffusionTurnaroundActive(true);
    setTurnaroundConsistency(null);
    try {
      const capabilities = await checkLocalDiffusionServer(diffusionUrl, fetch, controller.signal);
      const refinementAvailable = supportsLocalDiffusionRefinement(capabilities);
      setDiffusionRefinementAvailable(refinementAvailable);
      const refinementProfile = refinementAvailable ? diffusionRefinement : 'off';
      if (!refinementAvailable) setDiffusionRefinement('off');
      const refinement = refinementProfile === 'off' ? undefined : {
        steps: refinementProfile === 'detail' ? 8 : 6,
        denoisingStrength: refinementProfile === 'detail' ? 0.2 : 0.28,
        upscaler: 'Latent' as const,
      };
      const turnaround = await generateLocalDiffusionTurnaround({
        baseUrl: diffusionUrl,
        prompt: diffusionPrompt,
        negativePrompt: buildLocalDiffusionNegativePrompt(diffusionPrompt, diffusionRole, diffusionNegativePrompt, visualTier),
        width: diffusionSize,
        height: diffusionSize,
        steps: diffusionSteps,
        refinement,
        seed: explicitSeed,
        visualTier,
        signal: controller.signal,
        onProgress: (completed) => setDiffusionTurnaroundProgress(completed),
      });
      const pixelMetrics = await measureTurnaroundFrames(turnaround.frames);
      const measuredConsistency = pixelMetrics
        ? validateLocalDiffusionTurnaround(turnaround.frames, pixelMetrics)
        : turnaround.consistency;
      setTurnaroundFrames(turnaround.frames);
      setTurnaroundSetSeed(turnaround.seed);
      setLockedTurnaroundViews(new Set());
      setTurnaroundConsistency(measuredConsistency);
      for (let index = 0; index < turnaround.frames.length; index += 1) {
        const frame = turnaround.frames[index]!;
        const asset = parseBundledGameAssetBytes(
          `qengine-character-turnaround-${frame.view}-${frame.seed}-s${diffusionSteps}.webp`,
          frame.image.bytes,
          index
        );
        asset.role = 'sprite';
        asset.summary = `Local diffusion turnaround · ${frame.view} · ${diffusionSize}×${diffusionSize} · ${diffusionSteps} base steps${refinement ? ` + ${refinement.steps} refinement steps` : ''} · ${turnaround.referenceConditioningApplied ? 'reference-conditioned identity anchor (best effort)' : 'text-only identity conditioning; review consistency'} · seed ${frame.seed} · set ${turnaround.seed}`;
        appendParsedAsset(asset);
      }
      setDiffusionLastSeed(turnaround.seed);
      setDiffusionStatus('connected');
      setActiveTab('turntable');
      onNotify('ok', `Turnaround 8 arah selesai (${measuredConsistency.passed ? 'konsistensi teknis lolos' : `${measuredConsistency.issues.length} peringatan konsistensi`}). Seed set: ${turnaround.seed}. ${turnaround.referenceConditioningApplied ? 'Reference-image conditioning aktif; tetap tinjau visual.' : 'Text-only conditioning; periksa identitas antar arah.'}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generasi turnaround lokal gagal.';
      setDiffusionStatus('error');
      onNotify('err', message);
    } finally {
      diffusionAbortRef.current = null;
      setDiffusionTurnaroundActive(false);
      setDiffusionBusy(false);
    }
  };

  const handleToggleLockTurnaroundView = (view: LocalDiffusionCameraView) => {
    setLockedTurnaroundViews((prev) => {
      const next = new Set(prev);
      if (next.has(view)) next.delete(view);
      else next.add(view);
      return next;
    });
  };

  const handleRegenerateSingleTurnaroundView = async (view: LocalDiffusionCameraView) => {
    if (!diffusionPrompt.trim() || turnaroundFrames.length === 0 || turnaroundSetSeed === null) {
      onNotify('err', 'Isi prompt karakter dan hasilkan turnaround 8 arah terlebih dahulu.');
      return;
    }
    if (lockedTurnaroundViews.has(view)) {
      onNotify('err', 'Buka kunci arah ini sebelum mengulangnya.');
      return;
    }
    setRegeneratingView(view);
    setDiffusionBusy(true);
    try {
      const anchor = turnaroundFrames[0]?.image.bytes;
      const updatedFrame = await regenerateLocalDiffusionTurnaroundView({
        baseUrl: diffusionUrl,
        prompt: diffusionPrompt,
        negativePrompt: buildLocalDiffusionNegativePrompt(diffusionPrompt, diffusionRole, diffusionNegativePrompt, visualTier),
        role: 'character',
        width: diffusionSize,
        height: diffusionSize,
        steps: diffusionSteps,
        seed: turnaroundSetSeed,
        view,
        anchorReferenceImage: anchor,
        visualTier,
      });
      const nextFrames = turnaroundFrames.map((item) => (item.view === view ? updatedFrame : item));
      const pixelMetrics = await measureTurnaroundFrames(nextFrames);
      const nextConsistency = pixelMetrics
        ? validateLocalDiffusionTurnaround(nextFrames, pixelMetrics)
        : validateLocalDiffusionTurnaround(nextFrames);
      setTurnaroundFrames(nextFrames);
      setTurnaroundConsistency(nextConsistency);
      setDiffusionLastSeed(updatedFrame.seed);
      onNotify('ok', `Arah ${view} diperbarui (seed ${updatedFrame.seed}). ${nextConsistency.passed ? 'Konsistensi LOLOS.' : `${nextConsistency.issues.length} peringatan.`}`);
    } catch (error) {
      onNotify('err', error instanceof Error ? error.message : `Gagal mengulang arah ${view}.`);
    } finally {
      setRegeneratingView(null);
      setDiffusionBusy(false);
    }
  };

  const handleCopyServerCommand = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bowoheru37-crypto.github.io';
    const cmd = `sd-server --listen-ip 127.0.0.1 --listen-port 8368 --cors-origins "${origin}" -m /path/to/model.safetensors`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(cmd);
        onNotify('ok', 'Perintah sd-server disalin ke clipboard.');
      } else {
        onNotify('ok', `Salin manual: ${cmd}`);
      }
    } catch {
      onNotify('err', 'Clipboard tidak diizinkan. Salin perintah langsung dari kotak panduan.');
    }
  };

  const handleLoadSampleGlb = () => {
    const sample = buildMinimalSampleGlbBuffer();
    setGlbInfo(parseGlbOrGltfInfo(sample, 'sample-orbital-ship.glb'));
    const parsed = parseBundledGameAssetBytes('sample-orbital-ship.glb', new Uint8Array(sample), importedAssets.length);
    appendParsedAsset(parsed);
    onNotify('ok', 'Sampel GLB biner dimuat ke Asset Studio.');
  };

  const handleLoadSampleSpriteAtlas = () => {
    const [sheetAsset, atlasAsset] = buildSampleSpritesheetAssets();
    appendParsedAsset(sheetAsset);
    appendParsedAsset(atlasAsset);
    setSelectedImportedId(sheetAsset.id);
    onNotify('ok', 'Sampel Spritesheet SVG + Atlas JSON dimuat.');
  };

  const handleLoadSampleMidi = () => {
    const midiBytes = buildSampleMidiBuffer();
    const midiAsset = parseBundledGameAssetBytes('chiptune-battle.mid', midiBytes, importedAssets.length);
    appendParsedAsset(midiAsset);
    onNotify('ok', 'Sampel MIDI Chiptune 135 BPM dimuat.');
  };

  const handleToggleMidiPlay = () => {
    if (!selectedImported?.midiInfo?.events.length) return;
    if (midiPlaying) {
      midiStopRef.current?.stop();
      midiStopRef.current = null;
      setMidiPlaying(false);
      return;
    }
    midiStopRef.current?.stop();
    const handle = playMidiEventsWithWebAudio(selectedImported.midiInfo.events);
    midiStopRef.current = handle;
    setMidiPlaying(true);
    const ms = Math.max(300, Math.round((selectedImported.midiInfo.durationSec + 0.15) * 1000));
    window.setTimeout(() => {
      setMidiPlaying(false);
    }, ms);
  };

  const handleUpdateSelected = (patch: Partial<BundledGameAsset>) => {
    if (!selectedImported) return;
    if (onUpdateAsset && attachedAssets.some((a) => a.id === selectedImported.id)) {
      onUpdateAsset(selectedImported.id, patch);
    } else {
      setLocalImported((prev) =>
        prev.map((a) => (a.id === selectedImported.id ? { ...a, ...patch } : a))
      );
    }
  };

  const handleRemoveImported = (id: string) => {
    onRemoveAsset?.(id);
    setLocalImported((prev) => prev.filter((a) => a.id !== id));
    if (selectedImportedId === id) setSelectedImportedId(null);
  };


  const handleBakePbrTextures = async () => {
    if (!pbrProjectIdValid) {
      onNotify('err', 'Project ID belum tersedia; simpan project terlebih dahulu.');
      return;
    }
    if (pbrBakeAbortRef.current) return;
    const controller = new AbortController();
    pbrBakeAbortRef.current = controller;
    setPbrBakeBusy(true);
    setPbrPackage(null);
    setPbrBakeStatus('Menyiapkan peta material…');
    try {
      const promptContext = [activeGame.promptUsed, activeGame.title, activeGame.genre, activeGame.summary].join(' ');
      const preset = resolveVisualPreset(promptContext);
      const material: 'wood' | 'metal' | 'stone' | 'soil' | 'fabric' | 'generic' =
        /\b(wood|wooden|timber|plank)\b/i.test(promptContext) ? 'wood'
          : /\b(metal|steel|iron|armor|robot|vehicle)\b/i.test(promptContext) ? 'metal'
          : /\b(stone|rock|marble|brick)\b/i.test(promptContext) ? 'stone'
          : /\b(soil|dirt|sand|mud)\b/i.test(promptContext) ? 'soil'
          : /\b(fabric|cloth|textile|garment)\b/i.test(promptContext) ? 'fabric'
          : 'generic';
      const tier = visualTier;
      const seed = createLocalDiffusionSeed();
      const bakeOptions = { seed, tier, material, signal: controller.signal } as const;
      const baked = preset
        ? bakePresetMaterialTextures({ ...bakeOptions, presetId: preset.id })
        : bakeProceduralTextures(bakeOptions);
      setPbrBakeStatus('Mengodekan enam peta secara berurutan…');
      const encoded = await encodeBakedTextureSet(baked, { signal: controller.signal });
      setPbrBakeStatus('Memvalidasi dan menyimpan ke pustaka aset project…');
      const stored = await persistBakedTextureSet(pbrProjectId, baked, encoded, { signal: controller.signal, ownerId: activeGame.id || pbrProjectId });
      const count = Object.keys(stored).length;
      setPbrPackage({ baked, encoded, assets: stored });
      setPbrBakeStatus(`${count} peta tersimpan · ${(encoded.totalBytes / 1024).toFixed(1)} KiB · ${tier} · paket Godot siap diunduh`);
      onNotify('ok', `${count} peta PBR berhasil disimpan ke pustaka aset project.`);
    } catch (error) {
      const message = controller.signal.aborted
        ? 'Bake PBR dibatalkan.'
        : error instanceof Error ? error.message : 'PBR_TEXTURE_PIPELINE_FAILED';
      setPbrBakeStatus(message);
      onNotify('err', message);
    } finally {
      if (pbrBakeAbortRef.current === controller) pbrBakeAbortRef.current = null;
      setPbrBakeBusy(false);
    }
  };


  const handleDownloadPbrPackage = async () => {
    if (!pbrPackage) return;
    try {
      const { downloadGodotPbrMaterialPackage } = await import('../lib/exportTargets');
      const result = await downloadGodotPbrMaterialPackage(pbrPackage);
      onNotify('ok', `Paket Godot PBR diunduh · ${(result.sizeBytes / 1024).toFixed(1)} KiB · ${result.fileCount} file. Paket tetap tersedia untuk ZIP Godot utama.`);
    } catch (error) {
      onNotify('err', error instanceof Error ? error.message : 'GODOT_PBR_PACKAGE_FAILED');
    }
  };

  useEffect(() => {
    setPbrPackage(null);
  }, [pbrProjectId]);

  useEffect(() => () => {
    pbrBakeAbortRef.current?.abort();
  }, []);

  const handleExportDna = () => {
    const dna = buildUniversalGameDNAFromGame(activeGame);
    const blob = new Blob([JSON.stringify(dna, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dna.identity.id}.dna.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://bowoheru37-crypto.github.io';
  const safeSetupUrl = new URL(sanitizeLocalDiffusionUrl(diffusionUrl, DEFAULT_LOCAL_DIFFUSION_URL));
  const setupPort = safeSetupUrl.port || (safeSetupUrl.protocol === 'https:' ? '443' : '80');
  const serverSetupCmd = `sd-server --listen-ip ${safeSetupUrl.hostname} --listen-port ${setupPort} --cors-origins "${currentOrigin}" -m /path/to/model.safetensors`;

  return (
    <div className="space-y-3 pb-20">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold">Asset Studio</h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Turntable 8 arah, Local Diffusion opsional, inspektor multi-format, dan ekspor mobile.
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleLowRam}
          className={`shrink-0 min-h-[36px] px-2.5 rounded-lg border text-[11px] font-bold ${
            lowRamMode
              ? 'border-amber-400 bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200'
              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          Low-RAM: {lowRamMode ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Compact mobile <360px horizontal tab bar */}
      <nav
        aria-label="Tab Asset Studio"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 snap-x min-w-0"
      >
        {(
          [
            { id: 'turntable', label: '8-Arah' },
            { id: 'local-ai', label: 'Local AI' },
            { id: 'inspector', label: `Inspektor (${importedAssets.length})` },
            { id: 'export', label: 'Ekspor & Budget' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={`snap-start shrink-0 min-h-[40px] px-3 rounded-xl border text-xs font-bold transition-colors ${
              activeTab === tab.id
                ? 'border-[#a4f36c] bg-[#a4f36c] text-[#09121e]'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-slate-700 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'turntable' && (
        <TurnaroundViewerPanel
          frames={turnaroundFrames}
          setSeed={turnaroundSetSeed}
          consistency={turnaroundConsistency}
          lockedViews={lockedTurnaroundViews}
          regeneratingView={regeneratingView}
          canRegenerateLive={Boolean(diffusionPrompt.trim() && turnaroundFrames.length > 0 && turnaroundSetSeed !== null)}
          lowRamMode={lowRamMode}
          offlineAtlasAsset={offlineAtlasAsset}
          onToggleLockView={handleToggleLockTurnaroundView}
          onRegenerateView={(view) => void handleRegenerateSingleTurnaroundView(view)}
          onOpenLocalAi={() => setActiveTab('local-ai')}
          onNotify={onNotify}
        />
      )}

      {/* Quick sample triggers shown inside Inspector tab */}
      {activeTab === 'inspector' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSampleGlb}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
          >
            Uji GLB Biner
          </button>
          <button
            type="button"
            onClick={handleLoadSampleSpriteAtlas}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
          >
            Uji Sprite + Atlas
          </button>
          <button
            type="button"
            onClick={handleLoadSampleMidi}
            className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
          >
            Uji MIDI Chiptune
          </button>
        </div>
      )}

      <section className={`${activeTab === 'local-ai' ? 'block' : 'hidden'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 space-y-3 min-w-0`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold inline-flex items-center gap-2"><Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /> Local Diffusion Studio</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Generate gambar dan video di runtime lokal milikmu sendiri. Tidak memakai API key provider cloud, kredit, atau layanan inference berbayar. Model video tetap membutuhkan GPU/RAM host yang kompatibel.</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${diffusionStatus === 'connected' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : diffusionStatus === 'error' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
            {diffusionStatus === 'checking' ? 'Memeriksa…' : diffusionStatus === 'connected' ? 'Terhubung' : diffusionStatus === 'error' ? 'Tidak terhubung' : 'Offline'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)_auto] gap-2">
          <label className="min-w-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Alamat runtime lokal
            <input value={diffusionUrl} onChange={(event) => { setDiffusionUrl(event.target.value); setDiffusionStatus('idle'); }} spellCheck={false} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal" placeholder={DEFAULT_LOCAL_DIFFUSION_URL} />
          </label>
          <label className="min-w-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Mode Local AI
            <select value={localAiMode} onChange={(event) => setLocalAiMode(event.target.value as LocalAiRuntimeMode)} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal">
              <option value="offline-first">Offline-first (AI Studio)</option>
              <option value="auto">Auto (cek server lokal)</option>
              <option value="local-diffusion-server">Server sd-server lokal</option>
            </select>
          </label>
          <button type="button" onClick={() => void handleCheckLocalDiffusion()} disabled={diffusionStatus === 'checking' || diffusionBusy} className="self-end min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5">
            <Server className="w-3.5 h-3.5" /> Hubungkan
          </button>
        </div>
        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Prompt visual aset
          <textarea value={diffusionPrompt} onChange={(event) => setDiffusionPrompt(event.target.value)} rows={3} maxLength={4000} className="mt-1 w-full resize-y rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-3 text-xs font-normal" placeholder="Contoh: full-body heroic fantasy ranger, realistic anatomy, neutral studio lighting, front view, game character concept art…" />
        </label>
        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Negative prompt
          <textarea value={diffusionNegativePrompt} onChange={(event) => setDiffusionNegativePrompt(event.target.value)} rows={2} maxLength={1200} className="mt-1 w-full resize-y rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-3 text-xs font-normal" placeholder="blurry, malformed anatomy, extra limbs, text, watermark…" />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-2 items-end">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Peran aset
            <select value={diffusionRole} onChange={(event) => setDiffusionRole(event.target.value as typeof diffusionRole)} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal">
              <option value="scene">Scene / Background</option>
              <option value="character">Character / Concept</option>
              <option value="prop">Prop / Item</option>
              <option value="hud">HUD / UI Art</option>
              <option value="parallax">Parallax Layer</option>
              <option value="texture">Seamless Texture / Material</option>
              <option value="sprite">2D Sprite</option>
              <option value="spritesheet">Animation Spritesheet</option>
              <option value="tile">Seamless Tile</option>
              <option value="atlas">Texture / Sprite Atlas</option>
              <option value="vfx">VFX Spritesheet</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Arah / kamera
            <select value={diffusionCameraView} onChange={(event) => setDiffusionCameraView(event.target.value as LocalDiffusionCameraView)} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal">
              {LOCAL_DIFFUSION_CAMERA_VIEWS.map((view) => <option key={view.value} value={view.value}>{view.label}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Base denoising steps
            <select value={diffusionSteps} onChange={(event) => setDiffusionSteps(Number(event.target.value))} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal">
              <option value={4}>4 steps · cepat</option>
              <option value={8}>8 steps · seimbang</option>
              <option value={12}>12 steps · detail</option>
              <option value={20}>20 steps · halus</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Second-pass refinement
            <select value={diffusionRefinement} onChange={(event) => setDiffusionRefinement(event.target.value as typeof diffusionRefinement)} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal">
              <option value="off">Off · single pass</option>
              <option value="balanced" disabled={!diffusionRefinementAvailable}>Balanced · 6 refinement steps</option>
              <option value="detail" disabled={!diffusionRefinementAvailable}>Detail · 8 refinement steps</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Seed (kosong = acak)
            <input type="number" min="0" max="4294967295" step="1" value={diffusionSeed} onChange={(event) => setDiffusionSeed(event.target.value)} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal" placeholder="Random" />
          </label>
          <button type="button" onClick={() => void handleGenerateLocalDiffusion()} disabled={diffusionBusy || !diffusionPrompt.trim()} className="min-h-[40px] px-4 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> {localImageGenerationActive ? 'Generating…' : 'Generate lokal'}
          </button>
          {localImageGenerationActive && (
            <button type="button" onClick={() => diffusionAbortRef.current?.abort()} className="min-h-[40px] px-3 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              Batalkan generasi gambar
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] text-slate-500">Video diffusion lokal memakai job asynchronous native; 9 frame diminta, runtime dapat menyelaraskan jumlah frame sesuai model.</p>
          <button type="button" onClick={() => void handleGenerateLocalVideo()} disabled={diffusionBusy || !diffusionPrompt.trim() || importedAssets.length >= 8} className="min-h-[40px] px-4 rounded-lg border border-indigo-300 text-indigo-700 dark:text-indigo-300 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5" /> {localVideoGenerationActive ? 'Generating video…' : 'Generate video lokal'}
          </button>
          <p className="text-[10px] text-slate-500">Turnaround karakter menjalankan delapan request berurutan agar penggunaan memori tetap terkendali.</p>
          <button type="button" onClick={() => void handleGenerateLocalTurnaround()} disabled={diffusionBusy || !diffusionPrompt.trim() || diffusionRole !== 'character' || importedAssets.length + 8 > 8} className="min-h-[40px] px-4 rounded-lg border border-[#a4f36c] text-emerald-700 dark:text-[#a4f36c] text-xs font-bold disabled:opacity-40">
            {diffusionTurnaroundActive ? `Turnaround ${diffusionTurnaroundProgress}/8…` : 'Generate 8 arah karakter'}
          </button>
          {diffusionTurnaroundActive && (
            <button type="button" onClick={() => diffusionAbortRef.current?.abort()} className="min-h-[40px] px-3 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              Batalkan turnaround
            </button>
          )}
          {localVideoGenerationActive && (
            <button type="button" onClick={() => diffusionAbortRef.current?.abort()} className="min-h-[40px] px-3 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              Batalkan video
            </button>
          )}
        </div>
        {localVideoGenerationActive && <p className="text-[10px] text-indigo-600 dark:text-indigo-300" aria-live="polite">{localVideoProgress || 'Video sedang diproses…'}</p>}
        {diffusionLastSeed !== null && <p className="text-[10px] text-slate-500">Seed hasil terakhir: <span className="font-mono">{diffusionLastSeed}</span>. Gunakan seed ini untuk mengulang hasil yang sama.</p>}
        {(diffusionProofReport || turnaroundConsistency) && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-3 space-y-2 text-[11px] min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-800 dark:text-slate-100">Laporan Bukti Runtime &amp; Konsistensi</span>
              <button type="button" onClick={handleExportDiffusionReport} className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                <Download className="w-3.5 h-3.5" /> Unduh JSON
              </button>
            </div>
            {diffusionProofReport && (
              <div className="space-y-1 text-slate-600 dark:text-slate-300 break-words">
                <div>
                  Status: <strong className={diffusionProofReport.proofStatus === 'live-verified' ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-rose-600 dark:text-rose-300'}>{diffusionProofReport.proofStatus}</strong>
                  {' · '}{diffusionProofReport.capabilityLatencyMs} ms
                  {diffusionProofReport.modelName ? ` · ${diffusionProofReport.modelName}` : ''}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  img_gen/webp: {diffusionProofReport.imgGenWebp ? 'ya' : 'tidak'} · vid_gen/webm: {diffusionProofReport.vidGenWebm ? 'ya' : 'tidak'} · hires: {diffusionProofReport.hiresRefinementSupported ? 'ya' : 'tidak'} · ref_images: {diffusionProofReport.referenceImagesSupported ? 'ya' : 'tidak'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">{diffusionProofReport.evidenceNote}</div>
              </div>
            )}
            {turnaroundConsistency && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1 text-slate-600 dark:text-slate-300 break-words">
                <div>
                  Turnaround 8-Arah: <strong className={turnaroundConsistency.passed ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-amber-600 dark:text-amber-300'}>{turnaroundConsistency.passed ? 'LOLOS' : 'PERLU TINJAU'}</strong>
                  {' · '}{turnaroundConsistency.frameCount}/8 frame · {turnaroundConsistency.uniqueImageHashCount} hash unik · {turnaroundConsistency.dimensionsLabel || 'dimensi bervariasi'} · {(turnaroundConsistency.totalByteLength / 1024).toFixed(1)} KB total
                </div>
                {turnaroundConsistency.pixelMetricsStatus === 'measured' && (
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Drift skala: {Math.round((turnaroundConsistency.scaleDriftRatio ?? 0) * 100)}% · baseline: {Math.round((turnaroundConsistency.baselineDriftRatio ?? 0) * 100)}% · centroid: {Math.round((turnaroundConsistency.centroidDriftRatio ?? 0) * 100)}% · ΔRGB: {turnaroundConsistency.maxColorDelta}
                  </div>
                )}
                {turnaroundConsistency.issues.length > 0 && (
                  <div className="text-[10px] text-amber-700 dark:text-amber-300">{turnaroundConsistency.issues.join(' ')}</div>
                )}
              </div>
            )}
          </div>
        )}
        <details className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-3 text-[11px] space-y-2 min-w-0">
          <summary className="cursor-pointer font-bold text-slate-800 dark:text-slate-100">
            Panduan Setup sd-server Lokal (Gratis / Offline Fallback)
          </summary>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Jalankan runtime <code>sd-server</code> di komputer/host lokal saat ingin inferensi difusi langsung. Jika server offline di ponsel, gunakan turntable <strong>8-Arah</strong> (atlas 3D Notan-Lambertian offline) atau generator game offline tanpa API berbayar.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-[#a4f36c] p-2 text-[10px] font-mono">{serverSetupCmd}</pre>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void handleCopyServerCommand()} className="min-h-[36px] px-3 rounded-lg bg-[#a4f36c] text-[#09121e] text-[11px] font-bold">
              Salin Perintah
            </button>
            <button type="button" onClick={() => setActiveTab('turntable')} className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold">
              Pakai Atlas Offline 8-Arah
            </button>
            <button type="button" onClick={handleResetLocalAiDefaults} className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold">
              Reset Default AI Studio
            </button>
          </div>
        </details>
        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">Image output dibatasi {diffusionSize}×{diffusionSize} WebP{lowRamMode ? ' (cap Low-RAM aktif)' : ''}; video dibatasi 256×256 WebM dan 350 KB mengikuti anggaran aset mobile QEngine. Video native membutuhkan mode vid_gen dan model yang mendukungnya. Second-pass hires tersedia bila model mengiklankan fitur hires dan Latent upscaler.</p>
      </section>

      <div className={`${activeTab === 'inspector' || activeTab === 'export' ? 'grid' : 'hidden'} grid-cols-1 lg:grid-cols-12 gap-4 items-start`}>
        {/* Asset Browser + Thumbnails */}
        <section className={`${activeTab === 'inspector' ? 'block' : 'hidden'} lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 space-y-4 min-w-0`}>
          {importedAssets.length > 0 && (
            <div data-testid="asset-studio-inspector-assets" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold inline-flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                  <span>Aset Terlampir &amp; Diimpor</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">{importedAssets.length} file</span>
              </div>

              <div className="space-y-1.5">
                {importedAssets.map((asset) => {
                  const selected = selectedImported?.id === asset.id;
                  return (
                    <div
                      key={asset.id}
                      data-testid="asset-studio-inspector-asset"
                      data-asset-id={asset.id}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 min-w-0 ${
                        selected
                          ? 'border-[#a4f36c] bg-[#a4f36c]/10'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedImportedId(asset.id)}
                        className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                      >
                        {(asset.format === 'png' || asset.format === 'webp' || asset.format === 'gif' || asset.format === 'svg') ? (
                          <img
                            src={asset.dataUrl}
                            alt={asset.name}
                            className="w-9 h-9 rounded-md object-contain bg-[#070b14] border border-slate-700 shrink-0"
                          />
                        ) : (
                          <span className="w-9 h-9 rounded-md bg-[#070b14] border border-slate-700 grid place-items-center text-[10px] font-mono font-bold text-[#a4f36c] shrink-0 uppercase">
                            {asset.format.replace('atlas-', '')}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{asset.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {asset.summary}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveImported(asset.id)}
                        aria-label={`Hapus ${asset.name}`}
                        className="min-h-[36px] min-w-[36px] grid place-items-center rounded-lg text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>Asset Browser &amp; SVG Thumbnail</span>
              </span>
              <span className="text-[11px] text-slate-400">{assetItems.length} aset</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {assetItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedAssetIdx(idx)}
                  className={`rounded-xl border p-2 text-left space-y-1.5 transition-colors ${
                    selectedAssetIdx === idx
                      ? 'border-[#a4f36c] bg-[#a4f36c]/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={item.thumbnail}
                    alt={item.label}
                    className="w-full h-20 object-cover rounded-lg border border-slate-800"
                  />
                  <div className="text-[11px] font-semibold truncate">{item.label}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">{item.kind}</div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Multi-Format Asset Inspector + 3D Viewport & Material/Shader Inspector */}
        <section className={`${activeTab === 'export' ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-4 min-w-0`}>
          {activeTab === 'inspector' && selectedImported && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{selectedImported.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {selectedImported.summary} · res://{selectedImported.godotPath} · {(selectedImported.byteLength / 1024).toFixed(2)} KB
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-[#a4f36c]">
                  {selectedImported.role}
                </span>
              </div>

              {mediaPreviewError && (
                <div role="alert" className="rounded-lg border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{mediaPreviewError}</span>
                </div>
              )}

              {(selectedImported.format === 'png' || selectedImported.format === 'webp' || selectedImported.format === 'gif' || selectedImported.format === 'svg') && (
                <div className="space-y-3">
                  {selectedImported.format === 'gif' && selectedImported.animationInfo?.animated ? (
                    <div className="space-y-2">
                      {gifPlaying ? (
                        <img
                          src={selectedImported.dataUrl}
                          alt={selectedImported.name}
                          onError={() => setMediaPreviewError(`Pratinjau GIF animasi ${selectedImported.name} gagal dimuat di browser ini.`)}
                          className="w-full h-40 object-contain rounded-xl border border-slate-800 bg-[#070b14]"
                        />
                      ) : (
                        <canvas
                          ref={spriteCanvasRef}
                          width={420}
                          height={160}
                          className="w-full h-40 rounded-xl border border-slate-800 bg-[#070b14]"
                        />
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-emerald-700 dark:text-[#a4f36c]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">
                            GIF Animasi · {selectedImported.animationInfo.frameCount} frame · {(selectedImported.animationInfo.durationMs / 1000).toFixed(2)}s
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {selectedImported.animationInfo.loopCount === 0
                              ? 'Loop tak terbatas'
                              : selectedImported.animationInfo.loopCount !== null
                              ? `Loop ${selectedImported.animationInfo.loopCount}×`
                              : 'Single pass'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setGifPlaying((p) => !p)}
                          className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          {gifPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{gifPlaying ? 'Jeda GIF' : 'Putar GIF'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <canvas
                      ref={spriteCanvasRef}
                      width={420}
                      height={160}
                      className="w-full h-40 rounded-xl border border-slate-800 bg-[#070b14]"
                    />
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {selectedImported.format === 'svg' && (
                      <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
                        {([1, 1.5, 2] as const).map((scaleOpt) => (
                          <button
                            key={scaleOpt}
                            type="button"
                            onClick={() => setSvgScale(scaleOpt)}
                            className={`min-h-[32px] px-2 rounded-md text-[11px] font-mono font-semibold ${
                              svgScale === scaleOpt ? 'bg-[#a4f36c] text-[#09121e]' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {Math.round(scaleOpt * 100)}%
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowCheckerboard((c) => !c)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                    >
                      Grid: {showCheckerboard ? 'Aktif' : 'Polos'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSelected({
                          role: selectedImported.role === 'spritesheet' ? 'sprite' : 'spritesheet',
                          cols: selectedImported.cols || 4,
                          rows: selectedImported.rows || 1,
                        })
                      }
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      Mode: {selectedImported.role === 'spritesheet' ? 'Spritesheet' : 'Sprite Tunggal'}
                    </button>
                    {selectedImported.role === 'spritesheet' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSpritePlaying((p) => !p)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#a4f36c]/20 text-emerald-800 dark:text-[#a4f36c] font-bold inline-flex items-center gap-1"
                        >
                          {spritePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{spritePlaying ? 'Jeda' : 'Putar'}</span>
                        </button>
                        <label className="inline-flex items-center gap-1 text-[11px]">
                          <span className="text-slate-500">Cols</span>
                          <input
                            type="number"
                            min={1}
                            max={32}
                            value={selectedImported.cols || 4}
                            onChange={(e) =>
                              handleUpdateSelected({
                                cols: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-12 min-h-[34px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-1 text-center font-mono"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px]">
                          <span className="text-slate-500">Rows</span>
                          <input
                            type="number"
                            min={1}
                            max={32}
                            value={selectedImported.rows || 1}
                            onChange={(e) =>
                              handleUpdateSelected({
                                rows: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-12 min-h-[34px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-1 text-center font-mono"
                          />
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px]">
                          <span className="text-slate-500">FPS</span>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={spriteFps}
                            onChange={(e) => setSpriteFps(Math.max(1, Math.min(30, Number(e.target.value) || 8)))}
                            className="w-12 min-h-[34px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-1 text-center font-mono"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              )}

              {selectedImported.role === 'atlas' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Daftar Frame Atlas ({selectedImported.atlasFrames?.length || 0} region)
                  </div>
                  <div className="max-h-44 overflow-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {(selectedImported.atlasFrames || []).map((f) => (
                      <div
                        key={`${f.name}-${f.x}-${f.y}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-2.5 py-1.5 text-[11px] font-mono flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-semibold">{f.name}</span>
                        <span className="text-slate-500 shrink-0">
                          {f.x},{f.y} · {f.w}×{f.h}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedImported.role === 'model-3d' && selectedImported.modelInfo && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span>
                      {selectedImported.modelInfo.format} v{selectedImported.modelInfo.version}
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-[#a4f36c]">
                      {selectedImported.modelInfo.meshCount} mesh · {selectedImported.modelInfo.materialCount} material · {selectedImported.modelInfo.animationCount} animasi
                    </span>
                  </div>
                  {selectedImported.modelInfo.nodeNames.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Node: <span className="font-mono">{selectedImported.modelInfo.nodeNames.join(', ')}</span>
                    </div>
                  )}
                  {selectedImported.modelInfo.materialNames.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Material: <span className="font-mono">{selectedImported.modelInfo.materialNames.join(', ')}</span>
                    </div>
                  )}
                  {selectedImported.modelInfo.warnings.length > 0 && (
                    <div className="text-[11px] text-amber-500 inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{selectedImported.modelInfo.warnings.join(' ')}</span>
                    </div>
                  )}
                </div>
              )}

              {selectedImported.role === 'audio' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Pemutar Audio ({selectedImported.format.toUpperCase()})</span>
                  </div>
                  <audio
                    controls
                    src={selectedImported.dataUrl}
                    onError={() => setMediaPreviewError(`Audio ${selectedImported.format.toUpperCase()} (${selectedImported.name}) tidak didukung oleh browser ini.`)}
                    className="w-full"
                  />
                </div>
              )}

              {selectedImported.role === 'video' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Pemutar Video ({selectedImported.format.toUpperCase()})</span>
                    </span>
                    {selectedImported.videoInfo && (
                      <span className="font-mono text-emerald-700 dark:text-[#a4f36c]">
                        {selectedImported.videoInfo.videoCodec || selectedImported.videoInfo.brand || selectedImported.videoInfo.container.toUpperCase()}
                        {selectedImported.videoInfo.audioCodec ? ` + ${selectedImported.videoInfo.audioCodec}` : ''}
                      </span>
                    )}
                  </div>
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={selectedImported.dataUrl}
                    onError={() => setMediaPreviewError(`Video ${selectedImported.format.toUpperCase()} (${selectedImported.name}) gagal didekode di browser ini.`)}
                    className="w-full max-h-56 rounded-xl border border-slate-800 bg-[#070b14]"
                  />
                </div>
              )}

              {selectedImported.role === 'midi' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold inline-flex items-center gap-1.5">
                      <Music className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                      <span>MIDI SMF Web Audio Synth</span>
                    </span>
                    <button
                      type="button"
                      disabled={!selectedImported.midiInfo?.events.length}
                      onClick={handleToggleMidiPlay}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      {midiPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{midiPlaying ? 'Hentikan MIDI' : 'Putar MIDI'}</span>
                    </button>
                  </div>
                  {selectedImported.midiInfo && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                      <div>BPM: {selectedImported.midiInfo.bpm}</div>
                      <div>Tracks: {selectedImported.midiInfo.trackCount}</div>
                      <div>Nada: {selectedImported.midiInfo.noteCount}</div>
                      <div>Durasi: {selectedImported.midiInfo.durationSec}s</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`${activeTab === 'inspector' ? 'block' : 'hidden'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 space-y-3 min-w-0`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <span className="text-xs font-bold inline-flex items-center gap-1.5">
                  <Box className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                  <span>
                    {glbInfo?.decodedMesh
                      ? `Viewport 3D GLB/glTF (${glbInfo.decodedMesh.vertexCount} verts · ${glbInfo.decodedMesh.triangleCount} tris)`
                      : 'Procedural 3D Demo Viewport'}
                  </span>
                </span>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {glbInfo?.decodedMesh
                    ? 'Merender geometri biner asli yang didekode dari buffer GLB/glTF dengan normalisasi bounds & pencahayaan Lambert.'
                    : 'Menampilkan mesh procedural bawaan bila aset 3D belum menyertakan buffer geometri GLB/glTF biner.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500">Zoom</span>
                  <input
                    type="range"
                    aria-label="Zoom viewport 3D"
                    min={0.6}
                    max={2.0}
                    step={0.1}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-16 accent-[#a4f36c]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setWireframe((w) => !w)}
                  className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {wireframe ? 'Wireframe' : 'Shaded'}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{autoSpin ? 'Putar' : 'Jeda'}</span>
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={480}
              height={220}
              onPointerMove={(e) => {
                if (e.buttons === 1) {
                  setAutoSpin(false);
                  setYaw((y) => y + e.movementX * 0.02);
                  setPitch((p) => Math.max(-1.2, Math.min(1.2, p + e.movementY * 0.02)));
                }
              }}
              className="w-full h-48 rounded-xl border border-slate-800 bg-[#070b14] touch-none"
            />

            {glbInfo && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>
                    {glbInfo.fileName} ({glbInfo.format} v{glbInfo.version ?? 2})
                  </span>
                  <span className="font-mono text-emerald-600 dark:text-[#a4f36c]">
                    {(glbInfo.byteLength / 1024).toFixed(2)} KB
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  <div>Meshes: {glbInfo.meshCount}</div>
                  <div>Materials: {glbInfo.materialCount}</div>
                  <div>Nodes: {glbInfo.nodeCount}</div>
                  <div>Textures: {glbInfo.textureCount}</div>
                  <div>
                    Geometri: {glbInfo.decodedMesh ? `${glbInfo.decodedMesh.triangleCount} tris` : 'Metadata saja'}
                  </div>
                </div>
                {glbInfo.decodedMesh?.truncated && (
                  <div className="text-[11px] text-amber-500 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Preview dibatasi 2.400 segitiga teratas demi kelancaran mobile.</span>
                  </div>
                )}
                {glbInfo.warnings.length === 0 ? (
                  <div className="text-sky-700 dark:text-sky-300 inline-flex items-start gap-1.5 text-[11px]">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {glbInfo.decodedMesh
                        ? `Buffer BIN & aksesor POSITION (${glbInfo.decodedMesh.vertexCount} vertex, radius bounds ${glbInfo.decodedMesh.boundsRadius}) tervalidasi.`
                        : 'Parser tidak melaporkan peringatan pada metadata yang dibacanya.'}
                    </span>
                  </div>
                ) : (
                  <div className="text-amber-500 inline-flex items-center gap-1 text-[11px]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{glbInfo.warnings.join(' ')}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Shader & Material Palette + Export */}
          <div className={`${activeTab === 'export' ? 'grid' : 'hidden'} grid-cols-1 md:grid-cols-2 gap-4`}>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-2.5">
              <div className="text-xs font-bold inline-flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-sky-400" />
                <span>Material &amp; Palet Warna</span>
              </div>
              <div className="flex items-center gap-2">
                {paletteSwatches.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Pilih aksen ${hex}`}
                    onClick={() => setTintHex(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-9 h-9 rounded-lg border-2 ${
                      tintHex === hex ? 'border-white ring-2 ring-[#a4f36c]' : 'border-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-1">
                {shaderUniforms.length > 0 ? (
                  shaderUniforms.map((u) => <div key={u}>{u}</div>)
                ) : (
                  <div>Shader mobile_fx.gdshader siap dikustomisasi.</div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-2">
              <div className="text-xs font-bold inline-flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>Ekspor &amp; Integrasi Paket</span>
              </div>
              <button
                type="button"
                disabled={!pbrProjectIdValid || pbrBakeBusy}
                onClick={() => void handleBakePbrTextures()}
                className="w-full min-h-[40px] px-3 rounded-xl border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/30 text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Palette className="w-4 h-4" />
                <span>{pbrBakeBusy ? 'Bake PBR berjalan…' : 'Bake & simpan 6 peta PBR'}</span>
              </button>
              {pbrBakeBusy && (
                <button
                  type="button"
                  onClick={() => pbrBakeAbortRef.current?.abort()}
                  className="w-full min-h-[36px] px-3 rounded-xl border border-rose-300 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                >
                  Batalkan proses
                </button>
              )}
              {pbrBakeStatus && (
                <p role="status" aria-live="polite" className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 break-words">
                  {pbrBakeStatus}
                </p>
              )}
              {pbrPackage && (
                <button
                  type="button"
                  onClick={() => void handleDownloadPbrPackage()}
                  disabled={pbrBakeBusy}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  <Archive className="w-4 h-4" />
                  <span>Unduh paket Godot PBR + .tres</span>
                </button>
              )}
              <button
                type="button"
                disabled={!hasGame}
                onClick={() =>
                  void import('../lib/godotZip')
                    .then(({ downloadGodotZip }) => downloadGodotZip(activeGame, pbrPackage ?? undefined))
                    .then((result) => onNotify(
                      'ok',
                      result.pbrIncluded
                        ? `Paket Godot 4 + PBR diunduh · ${result.pbrBoundNodeCount} mesh otomatis terhubung · ${result.pbrPreservedMaterialCount} material manual dipertahankan.`
                        : 'Paket Godot 4 (.zip) diunduh.',
                    ))
                    .catch((e: unknown) => onNotify('err', e instanceof Error ? e.message : 'Paket Godot belum lengkap.'))
                }
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Archive className="w-4 h-4" />
                <span>Unduh Godot 4 (.zip)</span>
              </button>
              <button
                type="button"
                disabled={!hasGame}
                onClick={() => {
                  void import('../lib/godotZip').then(({ downloadPlayableHtml }) => downloadPlayableHtml(activeGame));
                }}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Download className="w-4 h-4" />
                <span>Unduh HTML5 (.html)</span>
              </button>
              <button
                type="button"
                onClick={handleExportDna}
                className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Ekspor Game DNA (.dna.json)</span>
              </button>
            </div>
          </div>

          {/* Layer 1.2 PBR+ Channels & Layer 1.5 Mobile Asset Validation */}
          <div className={`${activeTab === 'export' ? 'block' : 'hidden'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 space-y-3 min-w-0`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">Pipeline Material PBR+ &amp; Validasi Aset Mobile (Layer 1.2 &amp; 1.5)</span>
              <span className={`text-[11px] font-bold ${assetBudgetReport.accepted ? 'text-emerald-600 dark:text-[#a4f36c]' : 'text-rose-500'}`}>
                {assetBudgetReport.accepted ? 'LOLOS BUDGET ITEL A70' : 'DITOLAK VALIDATOR'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
              {PBR_PLUS_CHANNELS.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-2.5 py-1.5"
                >
                  <div className="font-semibold">{ch.id}</div>
                  <div className="text-[10px] text-slate-500 truncate">{ch.mobileFast ? 'Mobile Pass' : 'Ultra Layer'}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 min-[340px]:grid-cols-3 gap-2 text-xs">
              <label className="space-y-1 min-w-0">
                <span className="block text-[11px] text-slate-500">Poligon (Tris)</span>
                <input
                  type="number"
                  min={1}
                  value={valTriangles}
                  onChange={(e) => setValTriangles(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-slate-500">Tekstur (px)</span>
                <input
                  type="number"
                  min={64}
                  step={64}
                  value={valTexturePx}
                  onChange={(e) => setValTexturePx(Math.max(64, Number(e.target.value) || 64))}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] text-slate-500">Lebar Dunia (m)</span>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={valExtentM}
                  onChange={(e) => setValExtentM(Math.max(0.5, Number(e.target.value) || 0.5))}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 font-mono text-xs tabular-nums"
                />
              </label>
            </div>

            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              Texel Density: {assetBudgetReport.texelDensityPxPerMeter} px/m · Poly Cap: {assetBudgetReport.polyBudgetMax.toLocaleString()}
            </div>
            {assetBudgetReport.issues.length > 0 && (
              <div className="text-xs text-rose-500">{assetBudgetReport.issues.join(' ')}</div>
            )}
          </div>
        </section>
      </div>

      {/* Sticky compact mobile action bar (under-360px safe) */}
      <div className="sticky bottom-2 z-20 rounded-2xl border border-slate-300/80 dark:border-slate-700/80 bg-white/95 dark:bg-[#0e1625]/95 backdrop-blur px-2.5 py-2 shadow-lg flex items-center justify-between gap-2 min-w-0">
        <label className="min-h-[40px] flex-1 min-w-0 px-2.5 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Impor</span>
          <input
            type="file"
            multiple
            aria-label="Impor file aset ke Asset Studio"
            accept={ACCEPTED_ASSET_ACCEPT_ATTR}
            onChange={(e) => void handleMultiAssetUpload(e)}
            className="hidden"
          />
        </label>
        {importedAssets.length > 0 && onUseAssetsInGenerator ? (
          <button
            type="button"
            onClick={onUseAssetsInGenerator}
            className="min-h-[40px] flex-1 min-w-0 px-2.5 rounded-xl border border-[#a4f36c] text-emerald-700 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <Play className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Pakai ({importedAssets.length})</span>
          </button>
        ) : !hasGame ? (
          <button
            type="button"
            onClick={() => void onLoadStarter()}
            className="min-h-[40px] flex-1 min-w-0 px-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <Play className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Starter 3D</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveTab('turntable')}
            className="min-h-[40px] flex-1 min-w-0 px-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold inline-flex items-center justify-center gap-1"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">8-Arah</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default AssetStudioView;
