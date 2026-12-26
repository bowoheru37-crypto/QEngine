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
import { buildLocalDiffusionPrompt, checkLocalDiffusionServer, createLocalDiffusionSeed, generateLocalDiffusionImage, LOCAL_DIFFUSION_CAMERA_VIEWS, supportsLocalDiffusionRefinement, type LocalDiffusionAssetRole, type LocalDiffusionCameraView } from '../lib/localDiffusion';
import { generateLocalDiffusionTurnaround } from '../lib/localDiffusionTurnaround';
import { generateLocalDiffusionVideo } from '../lib/localVideoDiffusion';
import { createProceduralRefinementSchedule, refineProceduralRgbaTile } from '../lib/proceduralRefinement';

interface AssetStudioViewProps {
  activeGame: GeneratedGame;
  onLoadStarter: () => Promise<void>;
  onNotify: (type: 'ok' | 'err', text: string) => void;
  attachedAssets?: BundledGameAsset[];
  onAddAssetFiles?: (files: FileList | null) => Promise<void> | void;
  onAppendAsset?: (asset: BundledGameAsset) => void;
  onRemoveAsset?: (id: string) => void;
  onUpdateAsset?: (id: string, patch: Partial<BundledGameAsset>) => void;
  onUseAssetsInGenerator?: () => void;
}


interface LocalTileEdgeResult {
  bytes: Uint8Array;
  applied: boolean;
}

/** Browser-side pixel edge blend for a diffusion-generated tile/texture WebP. */
async function refineLocalTileWebpEdges(bytes: Uint8Array, seed: number): Promise<LocalTileEdgeResult> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return { bytes, applied: false };
  }
  let bitmap: ImageBitmap | undefined;
  try {
    const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/webp' });
    bitmap = await createImageBitmap(blob);
    if (bitmap.width < 4 || bitmap.height < 4 || bitmap.width > 2048 || bitmap.height > 2048) {
      return { bytes, applied: false };
    }
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { bytes, applied: false };
    context.drawImage(bitmap, 0, 0);
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const refined = refineProceduralRgbaTile(
      imageData.data,
      bitmap.width,
      bitmap.height,
      createProceduralRefinementSchedule({ domain: 'tile', quality: 'balanced', seed })
    );
    imageData.data.set(refined);
    context.putImageData(imageData, 0, 0);
    const encoded = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!encoded || encoded.type !== 'image/webp' || encoded.size === 0 || encoded.size > MAX_SINGLE_ASSET_BYTES) {
      return { bytes, applied: false };
    }
    return { bytes: new Uint8Array(await encoded.arrayBuffer()), applied: true };
  } catch {
    return { bytes, applied: false };
  } finally {
    bitmap?.close();
  }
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
  onLoadStarter,
  onNotify,
  attachedAssets = [],
  onAddAssetFiles,
  onAppendAsset,
  onRemoveAsset,
  onUpdateAsset,
  onUseAssetsInGenerator,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const midiStopRef = useRef<{ stop: () => void } | null>(null);

  const [wireframe, setWireframe] = useState(true);
  const [autoSpin, setAutoSpin] = useState(true);
  const [yaw, setYaw] = useState(0.6);
  const [pitch, setPitch] = useState(0.42);
  const [zoom, setZoom] = useState(1.1);
  const [tintHex, setTintHex] = useState('#a4f36c');
  const [glbInfo, setGlbInfo] = useState<ParsedGlbInfo | null>(null);
  const [selectedAssetIdx, setSelectedAssetIdx] = useState(0);
  const [localImported, setLocalImported] = useState<BundledGameAsset[]>([]);
  const [selectedImportedId, setSelectedImportedId] = useState<string | null>(null);

  const [spritePlaying, setSpritePlaying] = useState(true);
  const [spriteFps, setSpriteFps] = useState(8);
  const [gifPlaying, setGifPlaying] = useState(true);
  const [svgScale, setSvgScale] = useState<1 | 1.5 | 2>(1);
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [midiPlaying, setMidiPlaying] = useState(false);
  const [mediaPreviewError, setMediaPreviewError] = useState('');

  const [diffusionUrl, setDiffusionUrl] = useState('http://127.0.0.1:8368');
  const [diffusionPrompt, setDiffusionPrompt] = useState('');
  const [diffusionNegativePrompt, setDiffusionNegativePrompt] = useState('');
  const [diffusionRole, setDiffusionRole] = useState<LocalDiffusionAssetRole>('scene');
  const [diffusionCameraView, setDiffusionCameraView] = useState<LocalDiffusionCameraView>('front-right-45');
  const [diffusionSteps, setDiffusionSteps] = useState(8);
  const [diffusionRefinement, setDiffusionRefinement] = useState<'off' | 'balanced' | 'detail'>('balanced');
  const [diffusionRefinementAvailable, setDiffusionRefinementAvailable] = useState(false);
  const [diffusionSeed, setDiffusionSeed] = useState('');
  const [diffusionLastSeed, setDiffusionLastSeed] = useState<number | null>(null);
  const [diffusionStatus, setDiffusionStatus] = useState<'idle' | 'checking' | 'connected' | 'error'>('idle');
  const [diffusionBusy, setDiffusionBusy] = useState(false);
  const [diffusionTurnaroundProgress, setDiffusionTurnaroundProgress] = useState(0);
  const [diffusionTurnaroundActive, setDiffusionTurnaroundActive] = useState(false);
  const [localVideoGenerationActive, setLocalVideoGenerationActive] = useState(false);
  const [localVideoProgress, setLocalVideoProgress] = useState('');
  const diffusionAbortRef = useRef<AbortController | null>(null);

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
    try {
      const capabilities = await checkLocalDiffusionServer(diffusionUrl);
      const refinementAvailable = supportsLocalDiffusionRefinement(capabilities);
      setDiffusionRefinementAvailable(refinementAvailable);
      if (!refinementAvailable) setDiffusionRefinement('off');
      setDiffusionStatus('connected');
      const modes = Array.isArray(capabilities.supported_modes)
        ? capabilities.supported_modes.join(', ')
        : 'runtime aktif';
      const model = capabilities.model && typeof capabilities.model === 'object'
        ? (capabilities.model as Record<string, unknown>).name
        : undefined;
      onNotify('ok', `Runtime diffusion lokal siap: ${typeof model === 'string' ? model : 'model lokal'} (${modes}). ${refinementAvailable ? 'Second-pass refinement tersedia.' : 'Model ini tidak mengiklankan second-pass refinement; gunakan base denoising.'}`);
    } catch (error) {
      setDiffusionStatus('error');
      onNotify('err', error instanceof Error ? error.message : 'Tidak dapat menghubungi runtime diffusion lokal.');
    }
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

    setDiffusionBusy(true);
    try {
      const capabilities = await checkLocalDiffusionServer(diffusionUrl);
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
        prompt: buildLocalDiffusionPrompt(diffusionPrompt, diffusionRole, diffusionCameraView, generationSeed),
        negativePrompt: diffusionNegativePrompt,
        width: 512,
        height: 512,
        steps: diffusionSteps,
        refinement,
        seed: generationSeed,
      });
      const refinementSuffix = refinement ? `-r${refinement.steps}` : '';
      const needsSeamBlend = diffusionRole === 'tile' || diffusionRole === 'texture';
      const tileEdgeResult = needsSeamBlend
        ? await refineLocalTileWebpEdges(generated.bytes, generated.seed)
        : { bytes: generated.bytes, applied: false };
      const asset = parseBundledGameAssetBytes(
        `qengine-${diffusionRole}-${diffusionCameraView}-${generated.seed}-s${diffusionSteps}${refinementSuffix}${tileEdgeResult.applied ? '-seam' : ''}.webp`,
        tileEdgeResult.bytes,
        importedAssets.length
      );
      asset.summary = `Local diffusion · ${diffusionRole} · ${diffusionCameraView} · 512×512 · ${diffusionSteps} base steps${refinement ? ` + ${refinement.steps} second-pass steps` : ''}${needsSeamBlend ? (tileEdgeResult.applied ? ' · RGBA edge-matching pass applied' : ' · edge-matching pass unavailable; tiling QA required') : ''} · seed ${generated.seed}`;
      appendParsedAsset(asset);
      setDiffusionLastSeed(generated.seed);
      setDiffusionStatus('connected');
      onNotify('ok', needsSeamBlend
        ? `Aset ${diffusionRole} dibuat secara lokal. ${tileEdgeResult.applied ? 'Penyamaan tepi piksel diterapkan.' : 'Penyamaan tepi belum diterapkan; uji tiling sebelum produksi.'} Seed: ${generated.seed}.`
        : `Aset ${diffusionRole} berhasil dibuat secara lokal. Seed: ${generated.seed}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generasi diffusion lokal gagal.';
      setDiffusionStatus('error');
      onNotify('err', message);
    } finally {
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
        negativePrompt: diffusionNegativePrompt,
        width: 256,
        height: 256,
        videoFrames: 9,
        fps: 8,
        steps: diffusionSteps,
        preferNativeHighNoise: true,
        seed: explicitSeed,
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

    setDiffusionBusy(true);
    setDiffusionTurnaroundProgress(0);
    setDiffusionTurnaroundActive(true);
    try {
      const capabilities = await checkLocalDiffusionServer(diffusionUrl);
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
        negativePrompt: diffusionNegativePrompt,
        width: 512,
        height: 512,
        steps: diffusionSteps,
        refinement,
        seed: explicitSeed,
        signal: (() => { const controller = new AbortController(); diffusionAbortRef.current = controller; return controller.signal; })(),
        onProgress: (completed) => setDiffusionTurnaroundProgress(completed),
      });
      for (let index = 0; index < turnaround.frames.length; index += 1) {
        const frame = turnaround.frames[index]!;
        const asset = parseBundledGameAssetBytes(
          `qengine-character-turnaround-${frame.view}-${frame.seed}-s${diffusionSteps}.webp`,
          frame.image.bytes,
          index
        );
        asset.role = 'sprite';
        asset.summary = `Local diffusion turnaround · ${frame.view} · 512×512 · ${diffusionSteps} base steps${refinement ? ` + ${refinement.steps} refinement steps` : ''} · ${turnaround.referenceConditioningApplied ? 'reference-conditioned identity anchor (best effort)' : 'text-only identity conditioning; review consistency'} · seed ${frame.seed} · set ${turnaround.seed}`;
        appendParsedAsset(asset);
      }
      setDiffusionLastSeed(turnaround.seed);
      setDiffusionStatus('connected');
      onNotify('ok', `Turnaround delapan arah selesai. Seed set: ${turnaround.seed}. ${turnaround.referenceConditioningApplied ? 'Reference-image conditioning aktif sebagai anchor identitas; tetap lakukan pemeriksaan visual.' : 'Model tidak mendukung reference images; setiap view memakai text conditioning dan memerlukan pemeriksaan identitas.'}`);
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

  return (
    <div className="space-y-4 pb-8">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold">Asset Inspector (Multi-Format — kemampuan preview bervariasi)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Impor dan inspeksi Sprite, GIF Animasi, Spritesheet, Atlas, model 3D (GLB/glTF/FBX), audio, video (WebM/MP4), dan MIDI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="min-h-[42px] px-3.5 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>Impor Aset</span>
            <input
              type="file"
              multiple
              aria-label="Impor file aset ke Asset Studio"
              accept={ACCEPTED_ASSET_ACCEPT_ATTR}
              onChange={(e) => void handleMultiAssetUpload(e)}
              className="hidden"
            />
          </label>
          {importedAssets.length > 0 && onUseAssetsInGenerator && (
            <button
              type="button"
              onClick={onUseAssetsInGenerator}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#a4f36c] text-emerald-700 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Pakai di Generator ({importedAssets.length})</span>
            </button>
          )}
          {!hasGame && (
            <button
              type="button"
              onClick={() => void onLoadStarter()}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Play className="w-4 h-4" />
              <span>Muat Starter 3D</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick sample triggers for zero-friction inspection */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleLoadSampleGlb}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
        >
          Uji GLB Biner
        </button>
        <button
          type="button"
          onClick={handleLoadSampleSpriteAtlas}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
        >
          Uji Sprite + Atlas
        </button>
        <button
          type="button"
          onClick={handleLoadSampleMidi}
          className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] text-xs font-semibold hover:border-[#a4f36c]"
        >
          Uji MIDI Chiptune
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold inline-flex items-center gap-2"><Sparkles className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" /> Local Diffusion Studio</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Generate gambar dan video di runtime lokal milikmu sendiri. Tidak memakai API key provider cloud, kredit, atau layanan inference berbayar. Model video tetap membutuhkan GPU/RAM host yang kompatibel.</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${diffusionStatus === 'connected' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : diffusionStatus === 'error' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
            {diffusionStatus === 'checking' ? 'Memeriksa…' : diffusionStatus === 'connected' ? 'Terhubung' : diffusionStatus === 'error' ? 'Tidak terhubung' : 'Offline'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-2">
          <label className="min-w-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Alamat runtime lokal
            <input value={diffusionUrl} onChange={(event) => { setDiffusionUrl(event.target.value); setDiffusionStatus('idle'); }} spellCheck={false} className="mt-1 w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 text-xs font-normal" placeholder="http://127.0.0.1:8368" />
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
            <Sparkles className="w-3.5 h-3.5" /> {diffusionBusy ? 'Generating…' : 'Generate lokal'}
          </button>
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
        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">Image output dibatasi 512×512 WebP; video dibatasi 256×256 WebM dan 350 KB mengikuti anggaran aset mobile QEngine. Video native membutuhkan mode vid_gen dan model yang mendukungnya. Runtime dapat mengubah jumlah frame/FPS sesuai keluarga model; periksa hasil dan kualitas gerak sebelum produksi. Second-pass hires gambar tersedia bila model mengiklankan fitur hires dan Latent upscaler. Runtime harus aktif dengan model lokal yang sudah dimuat. Untuk akses dari GitHub Pages, izinkan origin QEngine melalui opsi <code>--cors-origins</code> pada server lokal.</p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Asset Browser + Thumbnails */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-4">
          {importedAssets.length > 0 && (
            <div className="space-y-2.5">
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
        <section className="lg:col-span-7 space-y-4">
          {selectedImported && (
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

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                disabled={!hasGame}
                onClick={() =>
                  void import('../lib/godotZip')
                    .then(({ downloadGodotZip }) => downloadGodotZip(activeGame))
                    .then(() => onNotify('ok', 'Paket Godot 4 (.zip) diunduh.'))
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
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4 space-y-3">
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

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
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
    </div>
  );
};

export default AssetStudioView;
