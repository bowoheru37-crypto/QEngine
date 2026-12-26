import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Unlock,
} from 'lucide-react';
import {
  LOCAL_DIFFUSION_TURNAROUND_VIEWS,
  type LocalDiffusionTurnaroundConsistencyReport,
  type LocalDiffusionTurnaroundFrame,
} from '../lib/localDiffusionTurnaround';
import type { LocalDiffusionCameraView } from '../lib/localDiffusion';
import type { BundledGameAsset } from '../types/game';

interface TurnaroundViewerPanelProps {
  frames: readonly LocalDiffusionTurnaroundFrame[];
  setSeed: number | null;
  consistency: LocalDiffusionTurnaroundConsistencyReport | null;
  lockedViews: ReadonlySet<LocalDiffusionCameraView>;
  regeneratingView: LocalDiffusionCameraView | null;
  canRegenerateLive: boolean;
  lowRamMode: boolean;
  offlineAtlasAsset: BundledGameAsset | null;
  onToggleLockView: (view: LocalDiffusionCameraView) => void;
  onRegenerateView: (view: LocalDiffusionCameraView) => void;
  onOpenLocalAi: () => void;
  onNotify: (type: 'ok' | 'err', text: string) => void;
}

const VIEW_LABELS_SHORT = ['0°', '45°', '90°', '135°', '180°', '225°', '270°', '315°'] as const;

export const TurnaroundViewerPanel: React.FC<TurnaroundViewerPanelProps> = ({
  frames,
  setSeed,
  consistency,
  lockedViews,
  regeneratingView,
  canRegenerateLive,
  lowRamMode,
  offlineAtlasAsset,
  onToggleLockView,
  onRegenerateView,
  onOpenLocalAi,
  onNotify,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState<2 | 4 | 6 | 8>(lowRamMode ? 2 : 4);
  const [exporting, setExporting] = useState(false);
  const [checkerboard, setCheckerboard] = useState(true);
  const dragStartXRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const hasLiveFrames = frames.length > 0;
  const sourceMode: 'live' | 'offline' | 'empty' = hasLiveFrames
    ? 'live'
    : offlineAtlasAsset
    ? 'offline'
    : 'empty';

  // Build object URLs for live diffusion frames and revoke safely on change/unmount.
  const liveUrls = useMemo(() => {
    if (!hasLiveFrames) return [] as string[];
    return frames.map((frame) => {
      const blob = new Blob([frame.image.bytes.slice().buffer as ArrayBuffer], { type: 'image/webp' });
      return URL.createObjectURL(blob);
    });
  }, [frames, hasLiveFrames]);

  useEffect(() => {
    return () => {
      for (const url of liveUrls) URL.revokeObjectURL(url);
    };
  }, [liveUrls]);

  // Stop auto-rotation automatically if low-RAM mode is toggled on.
  useEffect(() => {
    if (lowRamMode) {
      setPlaying(false);
      setFps((prev) => (prev > 4 ? 2 : prev));
    }
  }, [lowRamMode]);

  useEffect(() => {
    if (!playing || sourceMode === 'empty') return;
    const count = hasLiveFrames ? frames.length : 8;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, Math.max(110, Math.round(1000 / fps)));
    return () => window.clearInterval(timer);
  }, [playing, fps, sourceMode, hasLiveFrames, frames.length]);

  const safeIndex = Math.max(0, Math.min(7, activeIndex));
  const activeMeta = LOCAL_DIFFUSION_TURNAROUND_VIEWS[safeIndex]!;
  const activeLiveFrame = hasLiveFrames ? frames[safeIndex] ?? frames[0] : null;
  const isLocked = lockedViews.has(activeMeta.value);

  // Draw the active offline atlas cell onto a crisp bounded canvas (low-RAM safe).
  useEffect(() => {
    if (sourceMode !== 'offline' || !offlineAtlasAsset || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let disposed = false;
    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, w, h);
      if (checkerboard) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        for (let gx = 0; gx < w; gx += 16) {
          for (let gy = 0; gy < h; gy += 16) {
            if (((gx + gy) / 16) % 2 === 0) ctx.fillRect(gx, gy, 16, 16);
          }
        }
      }
      const cols = Math.max(1, offlineAtlasAsset.cols || 4);
      const rows = Math.max(1, offlineAtlasAsset.rows || 2);
      const col = safeIndex % cols;
      const row = Math.floor(safeIndex / cols);
      const sw = img.naturalWidth / cols;
      const sh = img.naturalHeight / rows;
      const scale = Math.min((w - 16) / Math.max(1, sw), (h - 16) / Math.max(1, sh));
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(img, col * sw, row * sh, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };
    img.src = offlineAtlasAsset.dataUrl;
    return () => {
      disposed = true;
    };
  }, [sourceMode, offlineAtlasAsset, safeIndex, checkerboard]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStartXRef.current = event.clientX;
    setPlaying(false);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = event.clientX - dragStartXRef.current;
    if (Math.abs(dx) >= 24) {
      const step = dx > 0 ? 1 : -1;
      setActiveIndex((prev) => (prev + step + 8) % 8);
      dragStartXRef.current = event.clientX;
    }
  };

  const handlePointerUp = () => {
    dragStartXRef.current = null;
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportSpriteSheet = async () => {
    if (sourceMode === 'empty') return;
    setExporting(true);
    try {
      const cellSize = lowRamMode ? 256 : 384;
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = cellSize * 8;
      sheetCanvas.height = cellSize;
      const ctx = sheetCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas tidak tersedia.');

      const atlasFrames: Record<string, { frame: { x: number; y: number; w: number; h: number }; yawDeg: number }> = {};

      if (hasLiveFrames) {
        for (let i = 0; i < frames.length; i += 1) {
          const frame = frames[i]!;
          const blob = new Blob([frame.image.bytes.slice().buffer as ArrayBuffer], { type: 'image/webp' });
          const bitmap = await createImageBitmap(blob);
          try {
            ctx.drawImage(bitmap, i * cellSize, 0, cellSize, cellSize);
          } finally {
            bitmap.close();
          }
          atlasFrames[frame.view] = {
            frame: { x: i * cellSize, y: 0, w: cellSize, h: cellSize },
            yawDeg: i * 45,
          };
        }
      } else if (offlineAtlasAsset) {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Gagal memuat atlas karakter offline.'));
          img.src = offlineAtlasAsset.dataUrl;
        });
        const cols = Math.max(1, offlineAtlasAsset.cols || 4);
        const rows = Math.max(1, offlineAtlasAsset.rows || 2);
        const sw = img.naturalWidth / cols;
        const sh = img.naturalHeight / rows;
        for (let i = 0; i < 8; i += 1) {
          const col = i % cols;
          const row = Math.floor(i / cols);
          ctx.drawImage(img, col * sw, row * sh, sw, sh, i * cellSize, 0, cellSize, cellSize);
          const view = LOCAL_DIFFUSION_TURNAROUND_VIEWS[i]!.value;
          atlasFrames[view] = {
            frame: { x: i * cellSize, y: 0, w: cellSize, h: cellSize },
            yawDeg: i * 45,
          };
        }
      }

      const webpBlob = await new Promise<Blob | null>((resolve) => sheetCanvas.toBlob(resolve, 'image/webp', 0.88));
      const exportBlob = webpBlob ?? await new Promise<Blob | null>((resolve) => sheetCanvas.toBlob(resolve, 'image/png'));
      if (!exportBlob) throw new Error('Gagal mengemas sprite sheet.');
      const ext = exportBlob.type === 'image/webp' ? 'webp' : 'png';
      const stem = `qengine-turnaround-8dir-${setSeed ?? 'offline'}`;
      triggerDownload(exportBlob, `${stem}.${ext}`);

      const atlasJson = JSON.stringify({
        meta: {
          app: 'QEngine Studio',
          image: `${stem}.${ext}`,
          size: { w: sheetCanvas.width, h: sheetCanvas.height },
          source: sourceMode,
          setSeed,
          lowRamCap: lowRamMode,
        },
        frames: atlasFrames,
      }, null, 2);
      triggerDownload(new Blob([atlasJson], { type: 'application/json' }), `${stem}.atlas.json`);
      onNotify('ok', `Sprite sheet 8 arah (.${ext}) + .atlas.json berhasil diekspor.`);
    } catch (error) {
      onNotify('err', error instanceof Error ? error.message : 'Gagal mengekspor sprite sheet 8 arah.');
    } finally {
      setExporting(false);
    }
  };

  const stageResolution = lowRamMode ? 256 : 384;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-4 space-y-3 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Turntable Karakter 8 Arah</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {sourceMode === 'live'
              ? `Sumber: Local Diffusion (${frames.length}/8 frame · seed set ${setSeed ?? '-'})`
              : sourceMode === 'offline'
              ? 'Sumber: Atlas 3D Notan-Lambertian Offline (geser untuk memutar)'
              : 'Belum ada turnaround. Muat Starter/Generate Game offline atau buat via tab Local AI.'}
          </p>
        </div>
        {consistency && (
          <span
            className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-bold ${
              consistency.passed
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-[#a4f36c]'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
            }`}
          >
            {consistency.passed ? 'Konsistensi OK' : `${consistency.issues.length} Peringatan`}
          </span>
        )}
      </div>

      {sourceMode === 'empty' ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] p-6 text-center space-y-2.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Buat game karakter offline untuk langsung mencoba turntable 8 arah, atau hubungkan server lokal di tab Local AI.
          </p>
          <button
            type="button"
            onClick={onOpenLocalAi}
            className="min-h-[40px] px-4 rounded-xl bg-[#a4f36c] text-[#09121e] text-xs font-bold"
          >
            Buka Local AI
          </button>
        </div>
      ) : (
        <>
          {/* Interactive drag-to-rotate stage */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
            role="region"
            aria-label="Kanvas turntable karakter 8 arah"
            className="relative rounded-xl border border-slate-800 bg-[#070b14] overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing flex items-center justify-center min-h-[240px] sm:min-h-[290px]"
            style={checkerboard && sourceMode === 'live' ? {
              backgroundImage: 'linear-gradient(45deg, rgba(148,163,184,.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,.08) 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            } : undefined}
          >
            {sourceMode === 'live' && liveUrls[safeIndex] ? (
              <img
                src={liveUrls[safeIndex]}
                alt={`Turntable ${activeMeta.label}`}
                draggable={false}
                className="max-h-[270px] w-auto object-contain"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={stageResolution}
                height={stageResolution}
                className="max-h-[270px] w-auto aspect-square"
              />
            )}
            <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-slate-950/80 border border-slate-700 px-2 py-1 text-[10px] font-mono text-[#a4f36c]">
              {activeMeta.label}
              {activeLiveFrame ? ` · seed ${activeLiveFrame.seed}` : ''}
            </div>
            {isLocked && (
              <div className="pointer-events-none absolute top-2 right-2 rounded-md bg-amber-950/85 border border-amber-500/50 px-2 py-1 text-[10px] font-semibold text-amber-200 inline-flex items-center gap-1">
                <Lock className="w-3 h-3" /> Terkunci
              </div>
            )}
          </div>

          {/* Angle scrubber strip (horizontal scroll-safe under 360px) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 snap-x">
            {VIEW_LABELS_SHORT.map((shortLabel, idx) => {
              const meta = LOCAL_DIFFUSION_TURNAROUND_VIEWS[idx]!;
              const selected = idx === safeIndex;
              const locked = lockedViews.has(meta.value);
              return (
                <button
                  key={meta.value}
                  type="button"
                  onClick={() => { setPlaying(false); setActiveIndex(idx); }}
                  className={`snap-start shrink-0 min-h-[38px] min-w-[44px] px-2 rounded-lg border text-[11px] font-mono font-semibold inline-flex items-center justify-center gap-1 ${
                    selected
                      ? 'border-[#a4f36c] bg-[#a4f36c] text-[#09121e]'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>{shortLabel}</span>
                  {locked && <Lock className="w-2.5 h-2.5" />}
                </button>
              );
            })}
          </div>

          {/* Compact playback & per-view actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => { setPlaying(false); setActiveIndex((prev) => (prev + 7) % 8); }}
              aria-label="Sudut sebelumnya"
              className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="min-h-[40px] px-3 rounded-lg bg-[#a4f36c]/20 text-emerald-800 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center gap-1.5"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Jeda' : 'Putar'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setPlaying(false); setActiveIndex((prev) => (prev + 1) % 8); }}
              aria-label="Sudut berikutnya"
              className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <span>FPS</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as 2 | 4 | 6 | 8)}
                className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-2 text-xs font-mono text-slate-800 dark:text-slate-100"
              >
                <option value={2}>2</option>
                <option value={4}>4</option>
                <option value={6}>6</option>
                <option value={8}>8</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setCheckerboard((c) => !c)}
              className="min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
            >
              Grid: {checkerboard ? 'Ya' : 'Polos'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
            {sourceMode === 'live' && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleLockView(activeMeta.value)}
                  className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{isLocked ? 'Buka Kunci' : 'Kunci Arah'}</span>
                </button>
                <button
                  type="button"
                  disabled={!canRegenerateLive || isLocked || regeneratingView !== null}
                  onClick={() => onRegenerateView(activeMeta.value)}
                  className="min-h-[40px] px-3 rounded-lg border border-[#a4f36c] text-emerald-700 dark:text-[#a4f36c] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regeneratingView === activeMeta.value ? 'animate-spin' : ''}`} />
                  <span>{regeneratingView === activeMeta.value ? 'Regenerating…' : 'Ulangi Arah Ini'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportSpriteSheet()}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Mengekspor…' : 'Ekspor Sprite Sheet + Atlas'}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
};
