import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Box,
  CheckCircle2,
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
  buildSampleMidiBuffer,
  parseBundledGameAssetBytes,
  playMidiEventsWithWebAudio,
} from '../lib/gameAssets';
import type { BundledGameAsset, GeneratedGame } from '../types/game';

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

function buildMinimalSampleGlbBuffer(): ArrayBuffer {
  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'QEngine Procedural Sample GLB' },
    scenes: [{ name: 'MainScene', nodes: [0] }],
    nodes: [{ name: 'OrbitalCoreMesh', mesh: 0 }],
    meshes: [{ name: 'OctaShipMesh' }],
    materials: [{ name: 'NeonRimPBR' }],
    textures: [],
  });
  const enc = new TextEncoder();
  const rawJson = enc.encode(json);
  const padLen = (4 - (rawJson.byteLength % 4)) % 4;
  const chunkLen = rawJson.byteLength + padLen;
  const totalLen = 12 + 8 + chunkLen;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);
  out[0] = 0x67;
  out[1] = 0x6c;
  out[2] = 0x54;
  out[3] = 0x46;
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);
  view.setUint32(12, chunkLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(rawJson, 20);
  for (let i = 0; i < padLen; i += 1) out[20 + rawJson.byteLength + i] = 0x20;
  return buf;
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
  const [tintHex, setTintHex] = useState('#a4f36c');
  const [glbInfo, setGlbInfo] = useState<ParsedGlbInfo | null>(null);
  const [selectedAssetIdx, setSelectedAssetIdx] = useState(0);
  const [localImported, setLocalImported] = useState<BundledGameAsset[]>([]);
  const [selectedImportedId, setSelectedImportedId] = useState<string | null>(null);

  const [spritePlaying, setSpritePlaying] = useState(true);
  const [spriteFps, setSpriteFps] = useState(8);
  const [midiPlaying, setMidiPlaying] = useState(false);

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

  // Stop active MIDI playback when switching assets
  useEffect(() => {
    midiStopRef.current?.stop();
    midiStopRef.current = null;
    setMidiPlaying(false);
  }, [selectedImported?.id]);

  // Animated 2D Sprite / Spritesheet frame slicer canvas
  useEffect(() => {
    const asset = selectedImported;
    const canvas = spriteCanvasRef.current;
    if (!asset || !canvas) return;
    if (asset.format !== 'png' && asset.format !== 'webp' && asset.format !== 'svg') return;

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

      // Checkerboard backdrop for transparent sprites
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      for (let gx = 0; gx < w; gx += 16) {
        for (let gy = 0; gy < h; gy += 16) {
          if (((gx + gy) / 16) % 2 === 0) ctx.fillRect(gx, gy, 16, 16);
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
        const scale = Math.min((w - 24) / Math.max(1, sw), (h - 24) / Math.max(1, sh));
        const dw = sw * scale;
        const dh = sh * scale;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
        if (total > 1) {
          ctx.fillStyle = '#a4f36c';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`Frame ${idx + 1}/${total}`, 10, 18);
        }
      }
    };

    img.onload = () => {
      drawFrame();
      if (spritePlaying && asset.role === 'spritesheet') {
        timer = window.setInterval(() => {
          frame += 1;
          drawFrame();
        }, Math.max(40, Math.round(1000 / Math.max(1, spriteFps))));
      }
    };
    img.src = asset.dataUrl;

    return () => {
      disposed = true;
      if (timer) window.clearInterval(timer);
    };
  }, [selectedImported, spritePlaying, spriteFps]);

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

    const vertices: Array<[number, number, number]> = [
      [0, 1.35, 0],
      [-1, 0, 1],
      [1, 0, 1],
      [1, 0, -1],
      [-1, 0, -1],
      [0, -1.1, 0],
    ];
    const faces: Array<[number, number, number]> = [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 4],
      [0, 4, 1],
      [5, 2, 1],
      [5, 3, 2],
      [5, 4, 3],
      [5, 1, 4],
    ];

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
        ctx.moveTo(x1, h * 0.72);
        ctx.lineTo(w / 2 + gx * 12, h * 0.48);
        ctx.stroke();
      }

      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(pitch);
      const sinX = Math.sin(pitch);

      const projected = vertices.map(([vx, vy, vz]) => {
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX + 4.2;
        const scale = 210 / z2;
        return {
          x: w / 2 + x1 * scale,
          y: h / 2 - y2 * scale,
          z: z2,
        };
      });

      const sortedFaces = faces
        .map((f, idx) => ({
          f,
          idx,
          depth: (projected[f[0]].z + projected[f[1]].z + projected[f[2]].z) / 3,
        }))
        .sort((a, b) => b.depth - a.depth);

      for (const { f, idx } of sortedFaces) {
        const a = projected[f[0]];
        const b = projected[f[1]];
        const c = projected[f[2]];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.closePath();
        ctx.fillStyle = wireframe
          ? `${tintHex}1f`
          : idx % 2 === 0
          ? `${tintHex}aa`
          : 'rgba(56, 189, 248, 0.72)';
        ctx.fill();
        ctx.strokeStyle = tintHex;
        ctx.lineWidth = wireframe ? 1.8 : 1;
        ctx.stroke();
      }

      if (autoSpin) {
        frameId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(frameId);
  }, [wireframe, autoSpin, yaw, pitch, tintHex, selectedAssetIdx]);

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
          <h2 className="text-base font-bold">Asset Inspector (15 Format — kemampuan preview bervariasi)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Impor dan inspeksi Sprite, Spritesheet, Atlas, model 3D, audio, dan MIDI. Dukungan validasi, metadata, pemutaran, dan preview berbeda menurut format.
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
                        {(asset.format === 'png' || asset.format === 'webp' || asset.format === 'svg') ? (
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

              {(selectedImported.format === 'png' || selectedImported.format === 'webp' || selectedImported.format === 'svg') && (
                <div className="space-y-3">
                  <canvas
                    ref={spriteCanvasRef}
                    width={420}
                    height={160}
                    className="w-full h-40 rounded-xl border border-slate-800 bg-[#070b14]"
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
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
                  <audio controls src={selectedImported.dataUrl} className="w-full" />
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
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <Box className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
                <span>Procedural 3D Demo Viewport</span>
              </span>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Demo ini menggambar mesh procedural bawaan. File GLB/glTF/FBX yang diimpor saat ini hanya dibaca metadatanya; geometri model belum dirender.
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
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
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>Meshes: {glbInfo.meshCount}</div>
                  <div>Materials: {glbInfo.materialCount}</div>
                  <div>Nodes: {glbInfo.nodeCount}</div>
                  <div>Textures: {glbInfo.textureCount}</div>
                </div>
                {glbInfo.warnings.length === 0 ? (
                  <div className="text-sky-700 dark:text-sky-300 inline-flex items-start gap-1.5 text-[11px]">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Parser tidak melaporkan peringatan pada metadata yang dibacanya. Ini bukan validasi lengkap geometri, buffer, dependency, atau anggaran performa model.</span>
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
