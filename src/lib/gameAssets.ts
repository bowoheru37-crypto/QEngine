import type {
  BundledGameAsset,
  GameAssetAnimationSummary,
  GameAssetAtlasFrame,
  GameAssetFormat,
  GameAssetMidiSummary,
  GameAssetModelSummary,
  GameAssetRole,
  GameAssetVideoSummary,
  MidiNoteTuple,
} from '../types/game';

import { sanitizeSvgBytes } from './svgSanitizer';
import { getAssetMimeType } from '../types/assets';
import { EIGHT_DIRECTION_VIEWS } from './cameraDirections';

export const ACCEPTED_ASSET_EXTENSIONS = [
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.json',
  '.atlas',
  '.tpsheet',
  '.glb',
  '.gltf',
  '.fbx',
  '.ogg',
  '.webm',
  '.mp4',
  '.mp3',
  '.aac',
  '.mid',
  '.midi',
  '.wav',
] as const;

export const ACCEPTED_ASSET_ACCEPT_ATTR = ACCEPTED_ASSET_EXTENSIONS.join(',');
export const MAX_SINGLE_ASSET_BYTES = 350 * 1024;
export const MAX_ATTACHED_ASSETS = 8;

const GAME_ASSET_EXTRA_MIME_BY_FORMAT: Partial<Record<GameAssetFormat, string>> = {
  'atlas-json': 'application/json',
  'atlas-txt': 'text/plain',
  webm: 'audio/webm',
  mp4: 'video/mp4',
  aac: 'audio/aac',
  midi: 'audio/midi',
};

export function stripBundledAssetsFromHtml(html: string): string {
  return (html || '').replace(
    /<!--\s*QENGINE_BUNDLED_ASSETS_START\s*-->[\s\S]*?<!--\s*QENGINE_BUNDLED_ASSETS_END\s*-->\n?/g,
    ''
  );
}

export function sanitizeAssetFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() || 'asset';
  return base.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 80) || 'asset';
}

export function buildAssetId(name: string, index = 0): string {
  const stem = name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `${stem || 'asset'}_${index + 1}`.slice(0, 48);
}

export function detectFormatAndRole(fileName: string): {
  format: GameAssetFormat;
  role: GameAssetRole;
  godotFolder: 'sprites' | 'models' | 'audio';
} | null {
  const lower = fileName.trim().toLowerCase();
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.')) : '';
  const isSheetHint = /(?:sheet|spritesheet|tileset|strip|walk|run|anim|atlas)/i.test(lower);

  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return { format: 'jpeg', role: isSheetHint ? 'spritesheet' : 'sprite', godotFolder: 'sprites' };
    case '.png':
      return { format: 'png', role: isSheetHint ? 'spritesheet' : 'sprite', godotFolder: 'sprites' };
    case '.webp':
      return { format: 'webp', role: isSheetHint ? 'spritesheet' : 'sprite', godotFolder: 'sprites' };
    case '.gif':
      return { format: 'gif', role: isSheetHint ? 'spritesheet' : 'sprite', godotFolder: 'sprites' };
    case '.svg':
      return { format: 'svg', role: isSheetHint ? 'spritesheet' : 'sprite', godotFolder: 'sprites' };
    case '.json':
    case '.tpsheet':
      return { format: 'atlas-json', role: 'atlas', godotFolder: 'sprites' };
    case '.atlas':
      return { format: 'atlas-txt', role: 'atlas', godotFolder: 'sprites' };
    case '.glb':
      return { format: 'glb', role: 'model-3d', godotFolder: 'models' };
    case '.gltf':
      return { format: 'gltf', role: 'model-3d', godotFolder: 'models' };
    case '.fbx':
      return { format: 'fbx', role: 'model-3d', godotFolder: 'models' };
    case '.ogg':
      return { format: 'ogg', role: 'audio', godotFolder: 'audio' };
    case '.webm':
      return { format: 'webm', role: 'audio', godotFolder: 'audio' };
    case '.mp4':
      return { format: 'mp4', role: 'video', godotFolder: 'audio' };
    case '.mp3':
      return { format: 'mp3', role: 'audio', godotFolder: 'audio' };
    case '.aac':
      return { format: 'aac', role: 'audio', godotFolder: 'audio' };
    case '.mid':
    case '.midi':
      return { format: 'midi', role: 'midi', godotFolder: 'audio' };
    case '.wav':
      return { format: 'wav', role: 'audio', godotFolder: 'audio' };
    default:
      return null;
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  try {
    if (header.includes(';base64')) {
      const cleaned = body.replace(/\s+/g, '');
      if (!/^[A-Za-z0-9+/=]*$/.test(cleaned) || cleaned.length % 4 !== 0) return null;
      return base64ToBytes(cleaned);
    }
    return new TextEncoder().encode(decodeURIComponent(body));
  } catch {
    return null;
  }
}

export function parseImageDimensionsFromBytes(
  bytes: Uint8Array,
  format: 'png' | 'webp' | 'gif' | 'svg'
): { width: number; height: number } | null {
  if (format === 'png') {
    if (
      bytes.byteLength >= 24 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const width = view.getUint32(16, false);
      const height = view.getUint32(20, false);
      if (width > 0 && height > 0) return { width, height };
    }
    return null;
  }

  if (format === 'gif') {
    if (bytes.byteLength >= 10) {
      const sig = String.fromCharCode(...bytes.subarray(0, 6));
      if (sig === 'GIF87a' || sig === 'GIF89a') {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const width = view.getUint16(6, true);
        const height = view.getUint16(8, true);
        if (width > 0 && height > 0) return { width, height };
      }
    }
    return null;
  }

  if (format === 'webp') {
    if (
      bytes.byteLength >= 30 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (chunk === 'VP8 ' && bytes.byteLength >= 30) {
        const width = view.getUint16(26, true) & 0x3fff;
        const height = view.getUint16(28, true) & 0x3fff;
        if (width > 0 && height > 0) return { width, height };
      } else if (chunk === 'VP8L' && bytes.byteLength >= 25) {
        const b = view.getUint32(21, true);
        const width = (b & 0x3fff) + 1;
        const height = ((b >> 14) & 0x3fff) + 1;
        return { width, height };
      } else if (chunk === 'VP8X' && bytes.byteLength >= 30) {
        const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return { width, height };
      }
    }
    return null;
  }

  const text = new TextDecoder().decode(bytes.subarray(0, 4096));
  const vb = text.match(/\bviewBox\s*=\s*["'][\s,]*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (vb) {
    const width = Math.round(Number(vb[1]));
    const height = Math.round(Number(vb[2]));
    if (width > 0 && height > 0) return { width, height };
  }
  const wAttr = text.match(/\bwidth\s*=\s*["'](\d+)/i);
  const hAttr = text.match(/\bheight\s*=\s*["'](\d+)/i);
  if (wAttr && hAttr) {
    const width = Number(wAttr[1]);
    const height = Number(hAttr[1]);
    if (width > 0 && height > 0) return { width, height };
  }
  return null;
}

export function parseSpriteAtlasFrames(text: string): GameAssetAtlasFrame[] {
  const frames: GameAssetAtlasFrame[] = [];
  const trimmed = (text || '').trim();
  if (!trimmed) return frames;

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown> | unknown[];
      if (Array.isArray(json)) {
        json.forEach((item, idx) => {
          const rec = item as Record<string, unknown>;
          const f = (rec.frame as Record<string, unknown> | undefined) || rec;
          const x = Number(f.x);
          const y = Number(f.y);
          const w = Number(f.w ?? f.width);
          const h = Number(f.h ?? f.height);
          if (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0) {
            frames.push({
              name: String(rec.filename || rec.name || `frame_${idx}`).slice(0, 48),
              x,
              y,
              w,
              h,
            });
          }
        });
        return frames.slice(0, 64);
      }

      // TexturePacker / Phaser hash or array
      const rawFrames = json.frames;
      if (Array.isArray(rawFrames)) {
        rawFrames.forEach((item, idx) => {
          const rec = item as Record<string, unknown>;
          const f = (rec.frame as Record<string, unknown> | undefined) || rec;
          const x = Number(f.x);
          const y = Number(f.y);
          const w = Number(f.w ?? f.width);
          const h = Number(f.h ?? f.height);
          if (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0) {
            frames.push({
              name: String(rec.filename || rec.name || `frame_${idx}`).slice(0, 48),
              x,
              y,
              w,
              h,
            });
          }
        });
      } else if (rawFrames && typeof rawFrames === 'object') {
        for (const [key, val] of Object.entries(rawFrames as Record<string, unknown>)) {
          const rec = val as Record<string, unknown>;
          const f = (rec.frame as Record<string, unknown> | undefined) || rec;
          const x = Number(f.x);
          const y = Number(f.y);
          const w = Number(f.w ?? f.width);
          const h = Number(f.h ?? f.height);
          if (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0) {
            frames.push({ name: key.slice(0, 48), x, y, w, h });
          }
          if (frames.length >= 64) break;
        }
      } else if (Array.isArray(json.textures)) {
        // Godot .tpsheet
        for (const tex of json.textures as Array<Record<string, unknown>>) {
          const sprites = Array.isArray(tex.sprites) ? (tex.sprites as Array<Record<string, unknown>>) : [];
          for (const sp of sprites) {
            const region = (sp.region as Record<string, unknown> | undefined) || sp;
            const x = Number(region.x);
            const y = Number(region.y);
            const w = Number(region.w ?? region.width);
            const h = Number(region.h ?? region.height);
            if (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0) {
              frames.push({
                name: String(sp.filename || sp.name || `sprite_${frames.length}`).slice(0, 48),
                x,
                y,
                w,
                h,
              });
            }
            if (frames.length >= 64) break;
          }
        }
      }
      return frames.slice(0, 64);
    } catch {
      return [];
    }
  }

  // LibGDX / Spine text .atlas
  const lines = trimmed.split(/\r?\n/);
  let currentName = '';
  let curX = NaN;
  let curY = NaN;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t') && !line.includes(':')) {
      currentName = line;
      curX = NaN;
      curY = NaN;
      continue;
    }
    const xyMatch = line.match(/^(?:xy|bounds)\s*:\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*(\d+)\s*,\s*(\d+))?/i);
    if (xyMatch && currentName) {
      curX = Number(xyMatch[1]);
      curY = Number(xyMatch[2]);
      if (xyMatch[3] && xyMatch[4]) {
        frames.push({
          name: currentName.slice(0, 48),
          x: curX,
          y: curY,
          w: Number(xyMatch[3]),
          h: Number(xyMatch[4]),
        });
        currentName = '';
      }
      continue;
    }
    const sizeMatch = line.match(/^size\s*:\s*(\d+)\s*,\s*(\d+)/i);
    if (sizeMatch && currentName && Number.isFinite(curX) && Number.isFinite(curY)) {
      frames.push({
        name: currentName.slice(0, 48),
        x: curX,
        y: curY,
        w: Number(sizeMatch[1]),
        h: Number(sizeMatch[2]),
      });
      currentName = '';
    }
    if (frames.length >= 64) break;
  }

  return frames;
}

export interface SpriteSheetRgbaFrame {
  index: number;
  row: number;
  column: number;
  name: string;
  /** Frame origin in the original sheet. */
  x: number;
  y: number;
  sourceWidth: number;
  sourceHeight: number;
  /** Crop rectangle relative to the original equal-size cell. */
  trimRect: { x: number; y: number; width: number; height: number };
  /** Default bottom-center pivot, expressed in the cropped frame coordinate space. */
  pivot: { x: number; y: number };
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  alphaBounds: { x: number; y: number; width: number; height: number } | null;
  visiblePixelRatio: number;
  empty: boolean;
}

export interface SpriteSheetRgbaSliceOptions {
  frameLabels?: readonly string[];
  trimTransparent?: boolean;
  alphaThreshold?: number;
  maxOutputBytes?: number;
}

export interface SpriteSheetRgbaSliceResult {
  width: number;
  height: number;
  columns: number;
  rows: number;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  outputBytes: number;
  layout: 'row-major';
  frames: SpriteSheetRgbaFrame[];
}

const MAX_SPRITE_SHEET_PIXELS = 4_194_304;
const MAX_SPRITE_SHEET_OUTPUT_BYTES = 16 * 1024 * 1024;

/**
 * Bounded row-major RGBA sprite slicing. Input bytes are never mutated;
 * optional transparent trimming preserves source rectangles and a bottom-center pivot.
 */
export function sliceSpriteSheetRgba(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  columns: number,
  rows: number,
  options: SpriteSheetRgbaSliceOptions = {},
): SpriteSheetRgbaSliceResult {
  if (!(rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) ||
      !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || width > 4096 || height > 4096) {
    throw new Error('SPRITE_SHEET_DIMENSIONS_INVALID');
  }
  const expectedBytes = width * height * 4;
  if (!Number.isSafeInteger(expectedBytes) || width * height > MAX_SPRITE_SHEET_PIXELS) {
    throw new Error('SPRITE_SHEET_PIXEL_LIMIT');
  }
  if (rgba.byteLength !== expectedBytes) throw new Error('SPRITE_SHEET_RGBA_INVALID');
  if (!Number.isSafeInteger(columns) || !Number.isSafeInteger(rows) ||
      columns < 1 || rows < 1 || columns > 8 || rows > 8 || columns * rows > 64 ||
      width % columns !== 0 || height % rows !== 0) {
    throw new Error('SPRITE_SHEET_GRID_INVALID');
  }

  const frameCount = columns * rows;
  const frameWidth = width / columns;
  const frameHeight = height / rows;
  const trimTransparent = options.trimTransparent ?? true;
  const alphaThreshold = options.alphaThreshold ?? 0;
  const maxOutputBytes = options.maxOutputBytes ?? MAX_SPRITE_SHEET_OUTPUT_BYTES;
  const frameLabels = options.frameLabels;
  if (frameLabels !== undefined && (!Array.isArray(frameLabels) || frameLabels.length !== frameCount ||
      frameLabels.some((label) => typeof label !== 'string' || !label.trim() || label.length > 48))) {
    throw new Error('SPRITE_SHEET_LABELS_INVALID');
  }
  if (typeof trimTransparent !== 'boolean' ||
      !Number.isInteger(alphaThreshold) || alphaThreshold < 0 || alphaThreshold > 255 ||
      !Number.isSafeInteger(maxOutputBytes) || maxOutputBytes < 0 || maxOutputBytes > MAX_SPRITE_SHEET_OUTPUT_BYTES) {
    throw new Error('SPRITE_SHEET_OPTIONS_INVALID');
  }

  const frames: SpriteSheetRgbaFrame[] = [];
  let outputBytes = 0;
  for (let index = 0; index < frameCount; index += 1) {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const sourceX = column * frameWidth;
    const sourceY = row * frameHeight;
    let minX = frameWidth;
    let minY = frameHeight;
    let maxX = -1;
    let maxY = -1;
    let visiblePixels = 0;

    for (let y = 0; y < frameHeight; y += 1) {
      for (let x = 0; x < frameWidth; x += 1) {
        const alpha = rgba[((sourceY + y) * width + sourceX + x) * 4 + 3] ?? 0;
        if (alpha > alphaThreshold) {
          visiblePixels += 1;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }

    const empty = visiblePixels === 0;
    const alphaBounds = empty ? null : {
      x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1,
    };
    const cropX = empty || !trimTransparent ? 0 : minX;
    const cropY = empty || !trimTransparent ? 0 : minY;
    const cropWidth = empty && trimTransparent ? 0 : trimTransparent ? maxX - minX + 1 : frameWidth;
    const cropHeight = empty && trimTransparent ? 0 : trimTransparent ? maxY - minY + 1 : frameHeight;
    const byteLength = cropWidth * cropHeight * 4;
    if (!Number.isSafeInteger(byteLength) || outputBytes + byteLength > maxOutputBytes) {
      throw new Error('SPRITE_SHEET_OUTPUT_BUDGET_EXCEEDED');
    }

    const pixels = new Uint8ClampedArray(byteLength);
    const rowBytes = cropWidth * 4;
    for (let y = 0; y < cropHeight; y += 1) {
      const sourceStart = ((sourceY + cropY + y) * width + sourceX + cropX) * 4;
      pixels.set(rgba.subarray(sourceStart, sourceStart + rowBytes), y * rowBytes);
    }
    outputBytes += byteLength;

    const name = (frameLabels?.[index] ?? 'frame_' + String(index).padStart(2, '0'))
      .trim().replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 48);
    frames.push({
      index, row, column, name,
      x: sourceX, y: sourceY, sourceWidth: frameWidth, sourceHeight: frameHeight,
      trimRect: { x: cropX, y: cropY, width: cropWidth, height: cropHeight },
      pivot: empty && trimTransparent
        ? { x: 0, y: 0 }
        : { x: frameWidth / 2 - cropX, y: frameHeight - cropY },
      width: cropWidth,
      height: cropHeight,
      pixels,
      alphaBounds,
      visiblePixelRatio: visiblePixels / (frameWidth * frameHeight),
      empty,
    });
  }

  return { width, height, columns, rows, frameWidth, frameHeight, frameCount, outputBytes, layout: 'row-major', frames };
}

/** Canonical 4×2, row-major game-character turnaround extraction. */
export function sliceEightDirectionSpriteSheetRgba(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: Omit<SpriteSheetRgbaSliceOptions, 'frameLabels'> = {},
): SpriteSheetRgbaSliceResult {
  return sliceSpriteSheetRgba(rgba, width, height, 4, 2, {
    ...options,
    frameLabels: EIGHT_DIRECTION_VIEWS.map((view) => view.direction),
  });
}

export function parse3DModelSummary(bytes: Uint8Array, format: 'glb' | 'gltf' | 'fbx'): GameAssetModelSummary {
  const warnings: string[] = [];

  if (format === 'glb' || format === 'gltf') {
    let jsonPayload: Record<string, unknown> | null = null;
    let versionStr = '2.0';
    if (format === 'gltf') {
      try {
        jsonPayload = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
      } catch {
        warnings.push('JSON .gltf tidak valid.');
      }
    } else if (
      bytes.byteLength >= 20 &&
      bytes[0] === 0x67 &&
      bytes[1] === 0x6c &&
      bytes[2] === 0x54 &&
      bytes[3] === 0x46
    ) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      versionStr = String(view.getUint32(4, true));
      const chunkLen = view.getUint32(12, true);
      const chunkType = view.getUint32(16, true);
      if (chunkType === 0x4e4f534a && 20 + chunkLen <= bytes.byteLength) {
        try {
          jsonPayload = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + chunkLen))) as Record<string, unknown>;
        } catch {
          warnings.push('Chunk JSON GLB tidak dapat dibaca.');
        }
      } else {
        warnings.push('Header chunk JSON GLB tidak standar.');
      }
    } else {
      warnings.push('Magic bytes "glTF" tidak ditemukan pada berkas biner.');
    }

    const meshes = Array.isArray(jsonPayload?.meshes) ? (jsonPayload.meshes as Array<{ name?: string }>) : [];
    const materials = Array.isArray(jsonPayload?.materials) ? (jsonPayload.materials as Array<{ name?: string }>) : [];
    const nodes = Array.isArray(jsonPayload?.nodes) ? (jsonPayload.nodes as Array<{ name?: string }>) : [];
    const animations = Array.isArray(jsonPayload?.animations) ? jsonPayload.animations : [];
    const buffers = Array.isArray(jsonPayload?.buffers) ? (jsonPayload.buffers as Array<{ uri?: unknown }>) : [];
    const images = Array.isArray(jsonPayload?.images) ? (jsonPayload.images as Array<{ uri?: unknown }>) : [];

    const externalUris: string[] = [];
    for (const entry of [...buffers, ...images]) {
      if (typeof entry?.uri === 'string' && !entry.uri.startsWith('data:')) {
        externalUris.push(entry.uri);
      }
    }
    if (externalUris.length > 0) {
      const unsafe = externalUris.filter((u) => /^[a-z]+:/i.test(u) || u.startsWith('/') || u.includes('..'));
      if (unsafe.length > 0) {
        warnings.push(`URI eksternal tidak aman pada glTF (${unsafe.slice(0, 2).join(', ')}) ditolak.`);
      } else {
        warnings.push(`Model merujuk ${externalUris.length} file eksternal (${externalUris.slice(0, 3).join(', ')}) yang perlu dibundel.`);
      }
    }

    return {
      format: format === 'glb' ? 'GLB' : 'glTF',
      version: versionStr,
      meshCount: meshes.length,
      materialCount: materials.length,
      animationCount: animations.length,
      nodeNames: nodes.map((n, i) => n.name || `Node_${i}`).slice(0, 12),
      materialNames: materials.map((m, i) => m.name || `Material_${i}`).slice(0, 12),
      warnings,
    };
  }

  // FBX Binary magic is the 21-byte "Kaydara FBX Binary  \0" header,
  // followed by the 0x1A, 0x00 marker and a little-endian version.
  const hasBinaryFbxHeader = bytes.byteLength >= 27
    && String.fromCharCode(...bytes.subarray(0, 21)) === 'Kaydara FBX Binary  \0'
    && bytes[21] === 0x1a
    && bytes[22] === 0x00;
  if (hasBinaryFbxHeader) {
    const version = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(23, true);
    const asciiScan = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.byteLength, 256_000)));
    const modelMatches = Array.from(asciiScan.matchAll(/([A-Za-z0-9_.\-]{2,36})\x00\x01(?:Model|Geometry)/g)).map((m) => m[1]);
    const matMatches = Array.from(asciiScan.matchAll(/([A-Za-z0-9_.\-]{2,36})\x00\x01Material/g)).map((m) => m[1]);
    const animMatches = Array.from(asciiScan.matchAll(/([A-Za-z0-9_.\-]{2,36})\x00\x01AnimStack/g)).map((m) => m[1]);
    return {
      format: 'FBX',
      version: version ? `${(version / 1000).toFixed(1)} Binary` : 'Binary',
      meshCount: Math.max(modelMatches.length, (asciiScan.match(/Geometry::/g) || []).length),
      materialCount: Math.max(matMatches.length, (asciiScan.match(/Material::/g) || []).length),
      animationCount: animMatches.length,
      nodeNames: [...new Set(modelMatches)].slice(0, 12),
      materialNames: [...new Set(matMatches)].slice(0, 12),
      warnings,
    };
  }

  const fbxText = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.byteLength, 300_000)));
  if (!fbxText.includes('FBX') && !fbxText.includes('Model:') && !fbxText.includes('Objects:')) {
    warnings.push('Header Kaydara FBX atau blok Objects ASCII tidak terdeteksi.');
  }
  const fbxVer = fbxText.match(/;\s*FBX\s+([\d.]+)/i)?.[1] || 'ASCII';
  const nodeNames = Array.from(fbxText.matchAll(/"Model::([^"]+)"/g)).map((m) => m[1]);
  const geoCount = (fbxText.match(/"Geometry::/g) || []).length;
  const materialNames = Array.from(fbxText.matchAll(/"Material::([^"]+)"/g)).map((m) => m[1]);
  const animNames = Array.from(fbxText.matchAll(/"AnimStack::([^"]+)"/g)).map((m) => m[1]);

  return {
    format: 'FBX',
    version: fbxVer,
    meshCount: Math.max(geoCount, nodeNames.length),
    materialCount: materialNames.length,
    animationCount: animNames.length,
    nodeNames: [...new Set(nodeNames)].slice(0, 12),
    materialNames: [...new Set(materialNames)].slice(0, 12),
    warnings,
  };
}

export function parseMidiSmf(bytes: Uint8Array): GameAssetMidiSummary | null {
  if (
    bytes.byteLength < 14 ||
    bytes[0] !== 0x4d ||
    bytes[1] !== 0x54 ||
    bytes[2] !== 0x68 ||
    bytes[3] !== 0x64
  ) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLen = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const trackCount = view.getUint16(10, false);
  const division = view.getUint16(12, false);
  const ticksPerQuarterNote = division & 0x8000 ? 480 : Math.max(24, division);

  let offset = 8 + headerLen;
  const trackNames: string[] = [];
  const tempoChanges: Array<{ tick: number; usPerBeat: number }> = [{ tick: 0, usPerBeat: 500000 }];
  const rawNotes: Array<{ startTick: number; endTick: number; note: number; velocity: number }> = [];

  while (offset + 8 <= bytes.byteLength) {
    const tag = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const chunkLen = view.getUint32(offset + 4, false);
    const trackStart = offset + 8;
    const trackEnd = Math.min(bytes.byteLength, trackStart + chunkLen);
    offset = trackStart + chunkLen;
    if (tag !== 'MTrk') continue;

    let pos = trackStart;
    let tick = 0;
    let runningStatus = 0;
    const activeNotes = new Map<string, { startTick: number; velocity: number }>();

    const readVarLen = (): number => {
      let val = 0;
      for (let i = 0; i < 4 && pos < trackEnd; i += 1) {
        const b = bytes[pos++];
        val = (val << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      return val;
    };

    while (pos < trackEnd) {
      const delta = readVarLen();
      tick += delta;
      if (pos >= trackEnd) break;

      let status = bytes[pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos += 1;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (pos >= trackEnd) break;
        const metaType = bytes[pos++];
        const len = readVarLen();
        const dataEnd = Math.min(trackEnd, pos + len);
        if (metaType === 0x03 && len > 0) {
          const name = new TextDecoder().decode(bytes.subarray(pos, dataEnd)).trim();
          if (name) trackNames.push(name.slice(0, 48));
        } else if (metaType === 0x51 && dataEnd - pos === 3) {
          const us = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          if (us > 0) tempoChanges.push({ tick, usPerBeat: us });
        }
        pos = dataEnd;
        if (metaType === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen();
        pos = Math.min(trackEnd, pos + len);
      } else {
        const msgType = status & 0xf0;
        const ch = status & 0x0f;
        if (msgType === 0xc0 || msgType === 0xd0) {
          pos = Math.min(trackEnd, pos + 1);
        } else if (msgType >= 0x80 && msgType <= 0xe0) {
          if (pos + 1 >= trackEnd) break;
          const d1 = bytes[pos++];
          const d2 = bytes[pos++];
          if (msgType === 0x90 && d2 > 0) {
            activeNotes.set(`${ch}:${d1}`, { startTick: tick, velocity: d2 });
          } else if (msgType === 0x80 || (msgType === 0x90 && d2 === 0)) {
            const k = `${ch}:${d1}`;
            const opened = activeNotes.get(k);
            if (opened) {
              rawNotes.push({
                startTick: opened.startTick,
                endTick: Math.max(opened.startTick + 1, tick),
                note: d1,
                velocity: opened.velocity,
              });
              activeNotes.delete(k);
            }
          }
        } else {
          break;
        }
      }
    }

    // Close trailing notes at track end
    for (const [k, opened] of activeNotes.entries()) {
      const note = Number(k.split(':')[1] || 60);
      rawNotes.push({
        startTick: opened.startTick,
        endTick: Math.max(opened.startTick + ticksPerQuarterNote / 2, tick),
        note,
        velocity: opened.velocity,
      });
    }
  }

  tempoChanges.sort((a, b) => a.tick - b.tick);
  const tickToSec = (targetTick: number): number => {
    let sec = 0;
    let lastTick = 0;
    let usPerBeat = 500000;
    for (const tc of tempoChanges) {
      if (tc.tick >= targetTick) break;
      sec += ((tc.tick - lastTick) / ticksPerQuarterNote) * (usPerBeat / 1_000_000);
      lastTick = tc.tick;
      usPerBeat = tc.usPerBeat;
    }
    sec += ((targetTick - lastTick) / ticksPerQuarterNote) * (usPerBeat / 1_000_000);
    return sec;
  };

  rawNotes.sort((a, b) => a.startTick - b.startTick);
  const events: MidiNoteTuple[] = rawNotes.slice(0, 256).map((n) => {
    const startSec = Number(tickToSec(n.startTick).toFixed(3));
    const endSec = tickToSec(n.endTick);
    const durSec = Number(Math.max(0.05, Math.min(4.0, endSec - startSec)).toFixed(3));
    const vel = Number(Math.max(0.1, Math.min(1, n.velocity / 127)).toFixed(2));
    return [startSec, n.note, durSec, vel];
  });

  const minNote = rawNotes.length ? Math.min(...rawNotes.map((n) => n.note)) : 60;
  const maxNote = rawNotes.length ? Math.max(...rawNotes.map((n) => n.note)) : 60;
  const lastEndSec = events.length
    ? Math.max(...events.map((e) => e[0] + e[2]))
    : 0;
  const firstTempo = tempoChanges[tempoChanges.length - 1]?.usPerBeat ?? 500000;

  return {
    format,
    trackCount,
    ticksPerQuarterNote,
    bpm: Math.round(60_000_000 / firstTempo),
    noteCount: rawNotes.length,
    durationSec: Number(lastEndSec.toFixed(2)),
    trackNames: [...new Set(trackNames)].slice(0, 6),
    noteRange: [minNote, maxNote],
    events,
  };
}

export function inspectGifAnimation(bytes: Uint8Array): GameAssetAnimationSummary | null {
  if (bytes.byteLength < 14) return null;
  const sig = String.fromCharCode(...bytes.subarray(0, 6));
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return null;

  const packed = bytes[10];
  let offset = 13;
  if (packed & 0x80) offset += 3 * (1 << ((packed & 0x07) + 1));
  if (offset >= bytes.byteLength) return null;

  let frameCount = 0;
  let durationMs = 0;
  let pendingDelayMs = 100;
  let loopCount: number | null = null;
  let blocks = 0;

  while (offset < bytes.byteLength && blocks < 8192) {
    blocks += 1;
    const introducer = bytes[offset++];
    if (introducer === 0x3b) break;
    if (introducer === 0x21) {
      if (offset >= bytes.byteLength) break;
      const label = bytes[offset++];
      if (label === 0xf9 && offset + 4 < bytes.byteLength && bytes[offset] === 4) {
        const view = new DataView(bytes.buffer, bytes.byteOffset + offset + 2, 2);
        const cs = view.getUint16(0, true);
        pendingDelayMs = cs > 0 ? cs * 10 : 100;
      }
      if (label === 0xff && offset + 11 < bytes.byteLength) {
        const appLen = bytes[offset];
        const appId = String.fromCharCode(...bytes.subarray(offset + 1, offset + 1 + Math.min(11, appLen)));
        if (appId === 'NETSCAPE2.0') {
          const subPos = offset + 1 + appLen;
          if (subPos + 3 < bytes.byteLength && bytes[subPos] === 3 && bytes[subPos + 1] === 1) {
            loopCount = new DataView(bytes.buffer, bytes.byteOffset + subPos + 2, 2).getUint16(0, true);
          }
        }
      }
      while (offset < bytes.byteLength) {
        const size = bytes[offset++];
        if (size === 0) break;
        offset += size;
      }
      continue;
    }
    if (introducer === 0x2c) {
      if (offset + 9 > bytes.byteLength) break;
      const imgPacked = bytes[offset + 8];
      offset += 9;
      if (imgPacked & 0x80) offset += 3 * (1 << ((imgPacked & 0x07) + 1));
      if (offset >= bytes.byteLength) break;
      offset += 1; // LZW min code size
      while (offset < bytes.byteLength) {
        const size = bytes[offset++];
        if (size === 0) break;
        offset += size;
      }
      frameCount += 1;
      durationMs += pendingDelayMs;
      pendingDelayMs = 100;
      continue;
    }
    break;
  }

  return {
    frameCount,
    animated: frameCount > 1,
    durationMs: frameCount > 1 ? durationMs : 0,
    loopCount,
  };
}

export function inspectVideoContainer(bytes: Uint8Array, format: 'webm' | 'mp4'): GameAssetVideoSummary {
  const windowText = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.byteLength, 32_768)));
  if (format === 'webm') {
    const videoCodec = (['V_VP9', 'V_VP8', 'V_AV1'] as const).find((c) => windowText.includes(c));
    const audioCodec = (['A_OPUS', 'A_VORBIS', 'A_AAC'] as const).find((c) => windowText.includes(c));
    return {
      container: 'webm',
      ...(videoCodec ? { videoCodec } : {}),
      ...(audioCodec ? { audioCodec } : {}),
      hasVideoTrack: Boolean(videoCodec),
    };
  }
  const brand = bytes.byteLength >= 12 ? String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) : undefined;
  const videoCodec = (['avc1', 'hvc1', 'hev1', 'vp09', 'av01', 'mp4v'] as const).find((c) => windowText.includes(c));
  const audioCodec = (['mp4a', 'Opus', 'ac-3'] as const).find((c) => windowText.includes(c));
  return {
    container: 'mp4',
    ...(brand ? { brand } : {}),
    ...(videoCodec ? { videoCodec } : {}),
    ...(audioCodec ? { audioCodec } : {}),
    hasVideoTrack: true,
  };
}

export function inspectAudioDurationHeader(bytes: Uint8Array, format: GameAssetFormat): number | undefined {
  if (
    format === 'wav' &&
    bytes.byteLength >= 44 &&
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF' &&
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WAVE'
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const byteRate = view.getUint32(28, true);
    const dataSize = Math.max(0, bytes.byteLength - 44);
    if (byteRate > 0) return Number((dataSize / byteRate).toFixed(2));
  }
  return undefined;
}


export function isGameAssetBytesMatchingFormat(format: GameAssetFormat, bytes: Uint8Array): boolean {
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.subarray(start, start + length));
  const startsWith = (signature: number[]) =>
    bytes.byteLength >= signature.length && signature.every((value, index) => bytes[index] === value);

  switch (format) {
    case 'png': {
      if (!startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || bytes.byteLength < 24 || ascii(12, 4) !== 'IHDR') return false;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return view.getUint32(16, false) > 0 && view.getUint32(20, false) > 0;
    }
    case 'jpeg':
      return bytes.byteLength >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8
        && bytes[bytes.byteLength - 2] === 0xff && bytes[bytes.byteLength - 1] === 0xd9;
    case 'webp':
      return bytes.byteLength >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP';
    case 'gif': {
      if (bytes.byteLength < 10) return false;
      const sig = ascii(0, 6);
      if (sig !== 'GIF87a' && sig !== 'GIF89a') return false;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return view.getUint16(6, true) > 0 && view.getUint16(8, true) > 0;
    }
    case 'svg': {
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trimStart();
        const withoutPreamble = text
          .replace(/^(?:<\?xml[^>]*>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE\b[^[>]*(?:\[[\s\S]*?\])?\s*>\s*)*/i, '');
        return /^<svg(?:\s|>)/i.test(withoutPreamble) && /<\/svg>\s*$/i.test(withoutPreamble);
      } catch {
        return false;
      }
    }
    case 'atlas-json':
      try {
        const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        return !!value && typeof value === 'object' && !Array.isArray(value);
      } catch {
        return false;
      }
    case 'atlas-txt':
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        return text.trim().length > 0 && !text.includes('\u0000');
      } catch {
        return false;
      }
    case 'glb': {
      if (!startsWith([0x67, 0x6c, 0x54, 0x46]) || bytes.byteLength < 20) return false;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return view.getUint32(4, true) === 2
        && view.getUint32(8, true) === bytes.byteLength
        && view.getUint32(16, true) === 0x4e4f534a
        && view.getUint32(12, true) >= 2
        && 20 + view.getUint32(12, true) <= bytes.byteLength;
    }
    case 'gltf':
      try {
        const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as { asset?: { version?: unknown } };
        return !!value && typeof value === 'object' && value.asset?.version === '2.0';
      } catch {
        return false;
      }
    case 'fbx': {
      const binary = bytes.byteLength >= 27
        && ascii(0, 21) === 'Kaydara FBX Binary  \0'
        && bytes[21] === 0x1a
        && bytes[22] === 0x00;
      if (binary) return true;
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, Math.min(bytes.byteLength, 4096)));
        return /^\s*;\s*FBX\s+[\d.]+/i.test(text) && /(?:Objects\s*:|FBXHeaderExtension)/i.test(text);
      } catch {
        return false;
      }
    }
    case 'ogg':
      return startsWith([0x4f, 0x67, 0x67, 0x53]);
    case 'webm':
      return startsWith([0x1a, 0x45, 0xdf, 0xa3]);
    case 'mp4':
      return bytes.byteLength >= 12 && ascii(4, 4) === 'ftyp';
    case 'mp3':
      return bytes.byteLength >= 3 && (ascii(0, 3) === 'ID3'
        || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
    case 'aac':
      return bytes.byteLength >= 4 && bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0;
    case 'midi':
      return bytes.byteLength >= 14 && ascii(0, 4) === 'MThd';
    case 'wav':
      return bytes.byteLength >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE';
    default:
      return false;
  }
}

export function parseBundledGameAssetBytes(
  fileNameRaw: string,
  bytes: Uint8Array,
  index = 0
): BundledGameAsset {
  const safeName = sanitizeAssetFileName(fileNameRaw);
  const detected = detectFormatAndRole(safeName);
  if (!detected) {
    throw new Error(`Format aset "${safeName}" belum didukung.`);
  }
  if (bytes.byteLength === 0) {
    throw new Error(`File "${safeName}" kosong.`);
  }
  if (bytes.byteLength > MAX_SINGLE_ASSET_BYTES) {
    throw new Error(
      `Ukuran "${safeName}" (${Math.round(bytes.byteLength / 1024)} KB) melebihi batas mobile ${Math.round(MAX_SINGLE_ASSET_BYTES / 1024)} KB.`
    );
  }

  if (!isGameAssetBytesMatchingFormat(detected.format, bytes)) {
    throw new Error('ASSET_SIGNATURE_MISMATCH: isi file tidak cocok dengan format yang dinyatakan.');
  }

  const { format, role, godotFolder } = detected;
  let safeBytes = bytes;
  if (format === 'svg') {
    safeBytes = sanitizeSvgBytes(bytes);
  }
  const mimeType = GAME_ASSET_EXTRA_MIME_BY_FORMAT[format] ?? getAssetMimeType(format);
  if (!mimeType) throw new Error('ASSET_MIME_UNSUPPORTED');
  const base64 = bytesToBase64(safeBytes);
  const dataUrl = `data:${mimeType};base64,${base64}`;
  const id = buildAssetId(safeName, index);
  const godotPath = `assets/${godotFolder}/${safeName}`;

  const asset: BundledGameAsset = {
    id,
    name: safeName,
    role,
    format,
    mimeType,
    byteLength: safeBytes.byteLength,
    dataUrl,
    godotPath,
    summary: `${format.toUpperCase()} (${(safeBytes.byteLength / 1024).toFixed(1)} KB)`,
  };

  if (format === 'png' || format === 'webp' || format === 'gif' || format === 'svg') {
    const dims = parseImageDimensionsFromBytes(safeBytes, format);
    if (dims) {
      asset.width = dims.width;
      asset.height = dims.height;
      asset.summary = `${role === 'spritesheet' ? 'Spritesheet' : 'Sprite'} ${format.toUpperCase()} ${dims.width}×${dims.height}px`;
    }
    if (format === 'gif') {
      const anim = inspectGifAnimation(safeBytes);
      if (anim) {
        asset.animationInfo = anim;
        if (anim.animated) {
          asset.summary = `GIF Animasi ${dims ? `${dims.width}×${dims.height}px · ` : ''}${anim.frameCount} frame (${(anim.durationMs / 1000).toFixed(2)}s)`;
        }
      }
    }
    if (role === 'spritesheet') {
      asset.cols = 4;
      asset.rows = 1;
    }
  } else if (format === 'atlas-json' || format === 'atlas-txt') {
    const text = new TextDecoder().decode(bytes);
    const frames = parseSpriteAtlasFrames(text);
    asset.atlasFrames = frames;
    asset.summary = `Atlas ${frames.length} frame (${(bytes.byteLength / 1024).toFixed(1)} KB)`;
  } else if (format === 'glb' || format === 'gltf' || format === 'fbx') {
    const modelInfo = parse3DModelSummary(bytes, format);
    asset.modelInfo = modelInfo;
    asset.summary = `${modelInfo.format} · ${modelInfo.meshCount} mesh · ${modelInfo.materialCount} mat · ${modelInfo.animationCount} anim`;
  } else if (format === 'midi') {
    const midiInfo = parseMidiSmf(bytes);
    if (midiInfo) {
      asset.midiInfo = midiInfo;
      asset.durationSec = midiInfo.durationSec;
      asset.summary = `MIDI ${midiInfo.bpm} BPM · ${midiInfo.noteCount} nada · ${midiInfo.durationSec}s`;
    } else {
      asset.summary = `MIDI SMF (${(bytes.byteLength / 1024).toFixed(1)} KB)`;
    }
  } else if (format === 'webm' || format === 'mp4') {
    const videoInfo = inspectVideoContainer(bytes, format);
    asset.videoInfo = videoInfo;
    if (videoInfo.hasVideoTrack) {
      asset.role = 'video';
      asset.mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';
      asset.dataUrl = `data:${asset.mimeType};base64,${base64}`;
      asset.summary = `Video ${format.toUpperCase()}${videoInfo.videoCodec ? ` (${videoInfo.videoCodec})` : ''} (${(safeBytes.byteLength / 1024).toFixed(1)} KB)`;
    } else {
      asset.summary = `Audio ${format.toUpperCase()} (${(safeBytes.byteLength / 1024).toFixed(1)} KB)`;
    }
  } else {
    const dur = inspectAudioDurationHeader(bytes, format);
    if (dur !== undefined) asset.durationSec = dur;
    asset.summary = `Audio ${format.toUpperCase()}${dur ? ` · ${dur}s` : ''} (${(bytes.byteLength / 1024).toFixed(1)} KB)`;
  }

  return asset;
}

export async function parseBrowserAssetFile(file: File, index = 0): Promise<BundledGameAsset> {
  const buf = await file.arrayBuffer();
  return parseBundledGameAssetBytes(file.name, new Uint8Array(buf), index);
}

/** Synthesizes a valid minimal 1-track chiptune SMF MIDI binary for immediate testing in Asset Studio. */
export function buildSampleMidiBuffer(): Uint8Array {
  // Tempo 135 BPM (~444444 us/beat), 4 arcade arpeggio notes in MThd + MTrk
  const events: number[] = [
    0x00, 0xff, 0x51, 0x03, 0x06, 0xc8, 0x1c,
    0x00, 0x90, 60, 100, 0x60, 0x80, 60, 0,
    0x00, 0x90, 64, 104, 0x60, 0x80, 64, 0,
    0x00, 0x90, 67, 110, 0x60, 0x80, 67, 0,
    0x00, 0x90, 72, 118, 0x78, 0x80, 72, 0,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const mtrkLen = events.length;
  const out = new Uint8Array(14 + 8 + mtrkLen);
  out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0], 0);
  out.set([0x4d, 0x54, 0x72, 0x6b, (mtrkLen >>> 24) & 0xff, (mtrkLen >>> 16) & 0xff, (mtrkLen >>> 8) & 0xff, mtrkLen & 0xff], 14);
  out.set(events, 22);
  return out;
}

/** Generates a lightweight playable Web Audio preview handle for parsed MIDI events (zero external libs). */
export function playMidiEventsWithWebAudio(events: MidiNoteTuple[]): { stop: () => void } {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx || !events.length) return { stop: () => {} };
  const ctx = new AudioCtx();
  // Called directly from the user's Play action so mobile browsers can unlock audio.
  void ctx.resume().catch(() => {});
  const base = ctx.currentTime + 0.04;
  const activeOscs: OscillatorNode[] = [];

  for (const [startSec, midiNote, durSec, vel] of events.slice(0, 128)) {
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = midiNote < 52 ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(freq, base + startSec);
    const t0 = base + startSec;
    const t1 = t0 + Math.max(0.05, durSec);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.min(0.18, vel * 0.16), t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.02);
    activeOscs.push(osc);
  }

  return {
    stop: () => {
      for (const osc of activeOscs) {
        try {
          osc.stop();
        } catch {
          // ignore already stopped oscillators
        }
      }
      void ctx.close().catch(() => {});
    },
  };
}
