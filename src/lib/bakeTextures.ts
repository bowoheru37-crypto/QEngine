import { VISUAL_LEXICON, type VisualTier } from './visualLexicon.ts';
import { listStoredAssets, saveStoredAssets } from './assetStore';
import { inspectProjectAssetFile } from './projectAssetImport';
import { sha256Hex } from './projectAssetBundle';
import { serializeAssetManifest, validateAssetManifest } from './assetManifest';
import { getStoredProjectGraph, saveStoredProjectGraph } from './projectGraphStore';
import type { QEngineAssetRecord } from '../types/assets';

export type ProceduralMaterialKind = 'stone' | 'wood' | 'metal' | 'soil' | 'fabric' | 'organic' | 'generic';
export interface WeatheringIntensity {
  edgeWear?: number;
  rust?: number;
  grime?: number;
  dust?: number;
  wetness?: number;
}
export interface BakeTextureOptions {
  seed: number;
  tier?: VisualTier;
  width?: number;
  height?: number;
  baseColor?: string;
  material?: ProceduralMaterialKind;
  roughness?: number;
  metallic?: number;
  normalStrength?: number;
  weathering?: WeatheringIntensity;
  signal?: AbortSignal;
}
export interface BakedTextureMap {
  width: number;
  height: number;
  channels: 4;
  data: Uint8ClampedArray;
  colorSpace: 'srgb' | 'linear';
  semantic: 'albedo' | 'tangent-normal' | 'orm' | 'curvature' | 'weathering' | 'height';
  checksum: string;
}
export interface BakedTextureSet {
  schemaVersion: 1;
  seed: number;
  tier: VisualTier;
  material: ProceduralMaterialKind;
  presetId: string | null;
  width: number;
  height: number;
  seamless: true;
  maps: {
    albedo: BakedTextureMap;
    normal: BakedTextureMap;
    orm: BakedTextureMap;
    curvature: BakedTextureMap;
    weathering: BakedTextureMap;
    height: BakedTextureMap;
  };
  packing: {
    orm: { r: 'ambient-occlusion'; g: 'roughness'; b: 'metallic'; a: 'unused' };
    weathering: { r: 'edge-wear'; g: 'rust'; b: 'grime'; a: 'dust' };
    albedoColorSpace: 'srgb';
    dataMapColorSpace: 'linear';
  };
}
const MAX_DIMENSION = 512;
const MAX_PIXELS = MAX_DIMENSION * MAX_DIMENSION;
const TIER_SIZE: Record<VisualTier, number> = { potato: 128, balanced: 256, cinematic: 512 };
const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => { const x = clamp(t); return x * x * (3 - 2 * x); };
const byte = (v: number): number => Math.round(clamp(v) * 255);

function parseColor(value = '#8b8174'): [number, number, number] {
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new TypeError('BAKE_TEXTURE_BASE_COLOR_INVALID');
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as [number, number, number];
}
function seedNoise(x: number, y: number, seed: number): number {
  let h = (seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15; h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 0xffffffff;
}
function periodicValueNoise(x: number, y: number, seed: number, periodX: number, periodY: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = smooth(x - x0), ty = smooth(y - y0);
  const wrap = (value: number, period: number): number => ((value % period) + period) % period;
  const sample = (sx: number, sy: number): number =>
    seedNoise(wrap(sx, periodX), wrap(sy, periodY), seed);
  const a = mix(sample(x0, y0), sample(x0 + 1, y0), tx);
  const b = mix(sample(x0, y0 + 1), sample(x0 + 1, y0 + 1), tx);
  return mix(a, b, ty) * 2 - 1;
}
function periodicFbm(
  x: number, y: number, seed: number, octaves: number, periodX: number, periodY: number,
): number {
  let amplitude = 0.5, frequency = 1, total = 0, norm = 0;
  for (let octave = 0; octave < octaves; octave++) {
    total += periodicValueNoise(
      x * frequency, y * frequency, seed + octave * 1013,
      periodX * frequency, periodY * frequency,
    ) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return norm ? total / norm : 0;
}
function materialHeight(u: number, v: number, seed: number, kind: ProceduralMaterialKind, octaves: number): number {
  const warpX = periodicFbm(u * 4, v * 4, seed ^ 0x51ed270b, 3, 4, 4) * 0.12;
  const warpY = periodicFbm(u * 4, v * 4, seed ^ 0x68bc21eb, 3, 4, 4) * 0.12;
  const x = u + warpX, y = v + warpY;
  const macro = periodicFbm(x * 4, y * 4, seed, octaves, 4, 4);
  const micro = periodicFbm(x * 16, y * 16, seed ^ 0x2c1b3c6d, Math.min(3, octaves), 16, 16);
  let pattern = macro * 0.72 + micro * 0.28;
  if (kind === 'wood') {
    const grainWarp = periodicFbm(x * 2, y * 2, seed + 71, 2, 2, 2) * 0.8;
    const grain = periodicValueNoise(x * 4 + grainWarp, y * 36, seed + 17, 4, 36);
    pattern = pattern * 0.3 + grain * 0.7;
  } else if (kind === 'metal') {
    const scratches = periodicValueNoise(x * 54, y * 5, seed + 29, 54, 5);
    pattern = macro * 0.78 + scratches * 0.22;
  } else if (kind === 'fabric') {
    const warp = periodicValueNoise(x * 48, y * 3, seed + 41, 48, 3);
    const weft = periodicValueNoise(x * 3, y * 48, seed + 43, 3, 48);
    pattern = macro * 0.35 + (warp + weft) * 0.325;
  } else if (kind === 'soil') {
    const ridged = Math.pow(1 - Math.abs(periodicFbm(x * 5, y * 5, seed + 59, octaves, 5, 5)), 2) * 2 - 1;
    pattern = macro * 0.45 + ridged * 0.55;
  } else if (kind === 'stone') {
    const cellular = Math.abs(periodicValueNoise(x * 9, y * 9, seed + 83, 9, 9));
    pattern = macro * 0.65 + (0.5 - cellular) * 0.35;
  }
  return clamp(0.5 + pattern * 0.22, 0, 1);
}

function checksum(data: Uint8ClampedArray): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i]!;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
function makeMap(width: number, height: number, semantic: BakedTextureMap['semantic'], colorSpace: BakedTextureMap['colorSpace'], data: Uint8ClampedArray): BakedTextureMap {
  // Store an explicit duplicated border so every encoded map remains seamless
  // even when a downstream material-specific operation introduces edge drift.
  // Copy rows first, then columns; the second pass also fixes all four corners.
  for (let y = 0; y < height; y += 1) {
    const first = y * width * 4;
    const last = (y * width + width - 1) * 4;
    data.copyWithin(last, first, first + 4);
  }
  const firstRow = 0;
  const lastRow = (height - 1) * width * 4;
  data.copyWithin(lastRow, firstRow, firstRow + width * 4);
  return { width, height, channels: 4, data, colorSpace, semantic, checksum: checksum(data) };
}
function abortIfNeeded(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Texture baking cancelled', 'AbortError');
}
function intensity(value: number | undefined, fallback: number): number {
  const result = value ?? fallback;
  if (!Number.isFinite(result) || result < 0 || result > 1) throw new RangeError('BAKE_TEXTURE_WEATHERING_OUT_OF_RANGE');
  return result;
}

/** Deterministic CPU-only PBR map baker. Albedo is unlit sRGB; all data maps are linear. */
export function bakeProceduralTextures(options: BakeTextureOptions): BakedTextureSet {
  if (!options || !Number.isSafeInteger(options.seed) || options.seed < 0 || options.seed > 0xffffffff) {
    throw new RangeError('BAKE_TEXTURE_SEED_INVALID');
  }
  const tier = options.tier ?? 'balanced';
  const width = options.width ?? TIER_SIZE[tier];
  const height = options.height ?? width;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 16 || height < 16 ||
      width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) {
    throw new RangeError('BAKE_TEXTURE_DIMENSIONS_OUT_OF_BOUNDS');
  }
  const material = options.material ?? 'generic';
  if (!['stone', 'wood', 'metal', 'soil', 'fabric', 'organic', 'generic'].includes(material)) {
    throw new TypeError('BAKE_TEXTURE_MATERIAL_INVALID');
  }
  const roughness = options.roughness ?? 0.72;
  const metallic = options.metallic ?? (material === 'metal' ? 0.9 : 0);
  const normalStrength = options.normalStrength ?? 2.2;
  if (!Number.isFinite(roughness) || roughness < 0 || roughness > 1 ||
      !Number.isFinite(metallic) || metallic < 0 || metallic > 1 ||
      !Number.isFinite(normalStrength) || normalStrength < 0 || normalStrength > 8) {
    throw new RangeError('BAKE_TEXTURE_MATERIAL_PARAMETER_INVALID');
  }
  const weather = {
    edge: intensity(options.weathering?.edgeWear, 0.55),
    rust: intensity(options.weathering?.rust, material === 'metal' ? 0.35 : 0),
    grime: intensity(options.weathering?.grime, 0.45),
    dust: intensity(options.weathering?.dust, 0.25),
    wet: intensity(options.weathering?.wetness, 0),
  };
  const base = parseColor(options.baseColor);
  const octaves = tier === 'potato' ? 3 : tier === 'balanced' ? 4 : 5;
  const pixels = width * height;
  const heightField = new Float32Array(pixels);
  const curvatureField = new Float32Array(pixels);
  const aoField = new Float32Array(pixels);
  const edgeField = new Float32Array(pixels);
  const rustField = new Float32Array(pixels);
  const grimeField = new Float32Array(pixels);
  const dustField = new Float32Array(pixels);
  const wetField = new Float32Array(pixels);
  for (let y = 0; y < height; y++) {
    abortIfNeeded(options.signal);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const u = x / Math.max(1, width - 1), v = y / Math.max(1, height - 1);
      heightField[i] = materialHeight(u, v, options.seed, material, octaves);
    }
  }
  const at = (x: number, y: number): number => {
    const wrap = (value: number, period: number): number => ((value % period) + period) % period;
    const wrappedX = wrap(x, width - 1);
    const wrappedY = wrap(y, height - 1);
    return heightField[wrappedY * width + wrappedX]!;
  };
  for (let y = 0; y < height; y++) {
    abortIfNeeded(options.signal);
    for (let x = 0; x < width; x++) {
      const i = y * width + x, center = at(x, y);
      const left = at(x - 1, y), right = at(x + 1, y), up = at(x, y - 1), down = at(x, y + 1);
      const dx = (right - left) * 0.5, dy = (down - up) * 0.5;
      const laplace = left + right + up + down - center * 4;
      curvatureField[i] = laplace;
      aoField[i] = clamp(1 - Math.max(0, -laplace) * 3.5 - Math.hypot(dx, dy) * 0.4, 0.55, 1);
      const noise = (periodicValueNoise(x, y, options.seed ^ 0x4cf5ad43, width - 1, height - 1) + 1) * 0.5;
      edgeField[i] = clamp((laplace - 0.008) * 38) * weather.edge * (0.55 + noise * 0.45);
      rustField[i] = material === 'metal' ? smooth((noise - 0.35) * 2.4) * weather.rust : 0;
      grimeField[i] = clamp((1 - aoField[i]!) * 3.2 + (1 - center) * 0.25) * weather.grime;
      const upward = clamp(1 - Math.hypot(dx, dy) * 6);
      dustField[i] = upward * smooth((noise - 0.42) * 2.2) * weather.dust;
      wetField[i] = weather.wet * smooth((noise - 0.3) * 2.1);
    }
  }
  const albedo = new Uint8ClampedArray(pixels * 4);
  const normal = new Uint8ClampedArray(pixels * 4);
  const orm = new Uint8ClampedArray(pixels * 4);
  const curvature = new Uint8ClampedArray(pixels * 4);
  const weathering = new Uint8ClampedArray(pixels * 4);
  const heightMap = new Uint8ClampedArray(pixels * 4);
  for (let y = 0; y < height; y++) {
    abortIfNeeded(options.signal);
    for (let x = 0; x < width; x++) {
      const i = y * width + x, p = i * 4;
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
      const nx = -dx * normalStrength, ny = -dy * normalStrength, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      normal[p] = byte(nx * inv * 0.5 + 0.5);
      normal[p + 1] = byte(ny * inv * 0.5 + 0.5);
      normal[p + 2] = byte(nz * inv * 0.5 + 0.5);
      normal[p + 3] = 255;
      const ao = aoField[i]!, edge = edgeField[i]!, rust = rustField[i]!, grime = grimeField[i]!, dust = dustField[i]!, wet = wetField[i]!;
      const surfaceNoise = (heightField[i]! - 0.5) * 0.18;
      const darken = clamp(grime * 0.62 + rust * 0.18);
      const rustColor: [number, number, number] = [0.42, 0.19, 0.075];
      const edgeColor: [number, number, number] = [0.62, 0.56, 0.45];
      const dustColor: [number, number, number] = [0.72, 0.68, 0.58];
      for (let channel = 0; channel < 3; channel++) {
        let color = clamp(base[channel]! + surfaceNoise);
        color = mix(color, edgeColor[channel]!, edge);
        color = mix(color, rustColor[channel]!, rust);
        color = mix(color, dustColor[channel]!, dust);
        color *= 1 - darken;
        color *= 1 - wet * 0.16;
        albedo[p + channel] = byte(color);
      }
      albedo[p + 3] = 255;
      orm[p] = byte(ao);
      orm[p + 1] = byte(clamp(roughness + surfaceNoise * 0.45 + grime * 0.12 - wet * 0.48 + rust * 0.18, 0.04, 1));
      orm[p + 2] = byte(clamp(metallic * (1 - rust * 0.94)));
      orm[p + 3] = 255;
      const convex = clamp(0.5 + curvatureField[i]! * 18);
      const concave = clamp(0.5 - curvatureField[i]! * 18);
      curvature[p] = byte(convex);
      curvature[p + 1] = byte(concave);
      curvature[p + 2] = byte(1 - ao);
      curvature[p + 3] = 255;
      weathering[p] = byte(edge);
      weathering[p + 1] = byte(rust);
      weathering[p + 2] = byte(grime);
      weathering[p + 3] = byte(dust);
      const h = byte(heightField[i]!);
      heightMap[p] = h; heightMap[p + 1] = h; heightMap[p + 2] = h; heightMap[p + 3] = 255;
    }
  }
  return {
    schemaVersion: 1, seed: options.seed >>> 0, tier, material, presetId: null, width, height, seamless: true,
    maps: {
      albedo: makeMap(width, height, 'albedo', 'srgb', albedo),
      normal: makeMap(width, height, 'tangent-normal', 'linear', normal),
      orm: makeMap(width, height, 'orm', 'linear', orm),
      curvature: makeMap(width, height, 'curvature', 'linear', curvature),
      weathering: makeMap(width, height, 'weathering', 'linear', weathering),
      height: makeMap(width, height, 'height', 'linear', heightMap),
    },
    packing: {
      orm: { r: 'ambient-occlusion', g: 'roughness', b: 'metallic', a: 'unused' },
      weathering: { r: 'edge-wear', g: 'rust', b: 'grime', a: 'dust' },
      albedoColorSpace: 'srgb', dataMapColorSpace: 'linear',
    },
  };
}

function safeResourcePath(path: string): string {
  if (!/^res:\/\/[A-Za-z0-9_./-]+$/.test(path) || path.includes('..') || path.includes('//', 6)) {
    throw new TypeError('GODOT_TEXTURE_RESOURCE_PATH_INVALID');
  }
  return path;
}
/** Godot 4 StandardMaterial3D resource with explicit ORM channel mapping and no Forward+-only features. */
export function buildGodotStandardMaterialTres(options: {
  resourceName: string;
  albedoPath: string;
  normalPath: string;
  ormPath: string;
  normalScale?: number;
}): string {
  const name = options.resourceName.trim().replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 64);
  if (!name) throw new TypeError('GODOT_MATERIAL_NAME_INVALID');
  const normalScale = options.normalScale ?? 1;
  if (!Number.isFinite(normalScale) || normalScale < 0 || normalScale > 4) throw new RangeError('GODOT_MATERIAL_NORMAL_SCALE_INVALID');
  const albedo = safeResourcePath(options.albedoPath);
  const normal = safeResourcePath(options.normalPath);
  const orm = safeResourcePath(options.ormPath);
  return [
    '[gd_resource type="StandardMaterial3D" load_steps=4 format=3]',
    '',
    '[ext_resource type="Texture2D" path="' + albedo + '" id="1_albedo"]',
    '[ext_resource type="Texture2D" path="' + normal + '" id="2_normal"]',
    '[ext_resource type="Texture2D" path="' + orm + '" id="3_orm"]',
    '',
    '[resource]',
    'resource_name = "' + name + '"',
    'albedo_color = Color(1, 1, 1, 1)',
    'albedo_texture = ExtResource("1_albedo")',
    'metallic = 1.0',
    'metallic_texture = ExtResource("3_orm")',
    'metallic_texture_channel = 2',
    'roughness = 1.0',
    'roughness_texture = ExtResource("3_orm")',
    'roughness_texture_channel = 1',
    'ao_enabled = true',
    'ao_texture = ExtResource("3_orm")',
    'ao_texture_channel = 0',
    'normal_enabled = true',
    'normal_scale = ' + normalScale.toFixed(3),
    'normal_texture = ExtResource("2_normal")',
    '',
  ].join('\n');
}


/** Resolve the preset and bake only lexicon features whose tier mode is explicitly baked. */
export function bakePresetMaterialTextures(
  options: BakeTextureOptions & { presetId: string },
): BakedTextureSet {
  const preset = VISUAL_LEXICON.presets[options.presetId];
  if (!preset) throw new TypeError('BAKE_TEXTURE_PRESET_UNKNOWN');
  const tier = options.tier ?? 'balanced';
  const tags = new Set(preset.tags);
  const mode = (id: string): string =>
    VISUAL_LEXICON.terms.find((term) => term.id === id)?.modes[tier] ?? 'o';
  const material = options.material ?? 'generic';
  const defaults: WeatheringIntensity = {
    edgeWear: mode('edgeWear') === 'b' && (material === 'metal' || tags.has('vehicle') || tags.has('building')) ? 0.58 : 0,
    rust: mode('rustCorrosion') === 'b' && material === 'metal' ? 0.38 : 0,
    grime: mode('grimeDirt') === 'b' ? 0.42 : 0,
    dust: mode('dustLayer') === 'b' && (tags.has('desert') || tags.has('interior')) ? 0.32 : 0,
    // Wetness is fake/real in the lexicon tiers, not a baked feature.
    wetness: 0,
  };
  return {
    ...bakeProceduralTextures({
      ...options,
      material,
      weathering: { ...defaults, ...options.weathering },
    }),
    presetId: options.presetId,
  };
}


/** Preset-aware .tres wrapper; it deliberately emits only Compatibility-safe StandardMaterial3D features. */
export function buildGodotPresetMaterialTres(options: {
  presetId: string;
  albedoPath: string;
  normalPath: string;
  ormPath: string;
  normalScale?: number;
}): string {
  const preset = VISUAL_LEXICON.presets[options.presetId];
  if (!preset) throw new TypeError('GODOT_MATERIAL_PRESET_UNKNOWN');
  return buildGodotStandardMaterialTres({
    resourceName: options.presetId,
    albedoPath: options.albedoPath,
    normalPath: options.normalPath,
    ormPath: options.ormPath,
    normalScale: options.normalScale,
  });
}


export type BakedTextureMapName = keyof BakedTextureSet['maps'];
export interface EncodedBakedTextureSet {
  blobs: Record<BakedTextureMapName, Blob>;
  formats: Record<BakedTextureMapName, 'png' | 'webp'>;
  totalBytes: number;
}
export interface EncodeBakedTextureOptions {
  /** WebP is lossy; it is therefore allowed only for the perceptual albedo map. */
  albedoFormat?: 'png' | 'webp';
  maxTotalBytes?: number;
  signal?: AbortSignal;
}
const MAX_ENCODED_TEXTURE_SET_BYTES = 12 * 1024 * 1024;
const MAX_ENCODED_TEXTURE_MAP_BYTES = 3 * 1024 * 1024;
const TEXTURE_MAP_NAMES: readonly BakedTextureMapName[] = [
  'albedo', 'normal', 'orm', 'curvature', 'weathering', 'height',
];

/** Encodes maps sequentially to keep the transient canvas allocation bounded on mobile. */
export async function encodeBakedTextureSet(
  baked: BakedTextureSet,
  options: EncodeBakedTextureOptions = {},
): Promise<EncodedBakedTextureSet> {
  if (!baked || baked.schemaVersion !== 1 || !baked.maps) throw new TypeError('BAKED_TEXTURE_SET_INVALID');
  abortIfNeeded(options.signal);
  const maxTotalBytes = options.maxTotalBytes ?? MAX_ENCODED_TEXTURE_SET_BYTES;
  if (!Number.isSafeInteger(maxTotalBytes) || maxTotalBytes < 1 || maxTotalBytes > MAX_ENCODED_TEXTURE_SET_BYTES) {
    throw new RangeError('BAKED_TEXTURE_ENCODE_BUDGET_INVALID');
  }
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    throw new Error('BAKED_TEXTURE_CANVAS_UNAVAILABLE');
  }

  const blobs = {} as Record<BakedTextureMapName, Blob>;
  const formats = {} as Record<BakedTextureMapName, 'png' | 'webp'>;
  let totalBytes = 0;

  for (const name of TEXTURE_MAP_NAMES) {
    abortIfNeeded(options.signal);
    const map = baked.maps[name];
    if (!map || map.width !== baked.width || map.height !== baked.height
      || map.data.byteLength !== map.width * map.height * 4) {
      throw new TypeError('BAKED_TEXTURE_MAP_INVALID');
    }
    const format = name === 'albedo' ? (options.albedoFormat ?? 'png') : 'png';
    const mimeType = format === 'webp' ? 'image/webp' : 'image/png';
    const canvas = document.createElement('canvas');
    canvas.width = map.width;
    canvas.height = map.height;
    try {
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('BAKED_TEXTURE_CANVAS_CONTEXT_UNAVAILABLE');
      const image = context.createImageData(map.width, map.height);
      image.data.set(map.data);
      context.putImageData(image, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => {
          if (!value) reject(new Error('BAKED_TEXTURE_ENCODE_FAILED'));
          else resolve(value);
        }, mimeType, format === 'webp' ? 0.9 : undefined);
      });
      abortIfNeeded(options.signal);
      if (blob.type !== mimeType || blob.size <= 0 || blob.size > MAX_ENCODED_TEXTURE_MAP_BYTES) {
        throw new Error('BAKED_TEXTURE_ENCODED_MAP_INVALID');
      }
      totalBytes += blob.size;
      if (!Number.isSafeInteger(totalBytes) || totalBytes > maxTotalBytes) {
        throw new Error('BAKED_TEXTURE_ENCODED_SET_LIMIT');
      }
      blobs[name] = blob;
      formats[name] = format;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
  return { blobs, formats, totalBytes };
}

async function syncBakedTextureReferences(
  projectId: string,
  ownerId: string,
  assets: Record<BakedTextureMapName, QEngineAssetRecord>,
  baked: BakedTextureSet,
  signal?: AbortSignal,
): Promise<void> {
  const preset = (baked.presetId ?? 'custom').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32);
  const setPrefix = `pbr.${baked.material}.${preset}.${baked.seed}`;
  const pbrRoles = TEXTURE_MAP_NAMES.map((name) => `${setPrefix}.${name}`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    abortIfNeeded(signal);
    const [current, storedAssets] = await Promise.all([
      getStoredProjectGraph(projectId),
      listStoredAssets(projectId),
    ]);
    const updatedAt = new Date().toISOString();
    const preservedReferences = (current?.assetManifest.references ?? []).filter((reference) =>
      !(reference.ownerType === 'game' && reference.ownerId === ownerId
        && (pbrRoles.includes(reference.role) || TEXTURE_MAP_NAMES.some((name) => reference.role === `pbr.${name}`))),
    );
    const assetManifest = validateAssetManifest({
      schemaVersion: 'qengine.assets/v1',
      projectId,
      updatedAt,
      assets: storedAssets,
      references: [
        ...preservedReferences,
        ...TEXTURE_MAP_NAMES.map((name) => ({
          assetId: assets[name].id,
          ownerType: 'game' as const,
          ownerId,
          role: `${setPrefix}.${name}`,
        })),
      ],
      ...(current?.assetManifest.legacyEntries ? { legacyEntries: current.assetManifest.legacyEntries } : {}),
    });
    try {
      await saveStoredProjectGraph({
        schemaVersion: 'qengine.project-graph/v1',
        projectId,
        name: current?.name ?? `Project ${projectId}`,
        createdAt: current?.createdAt ?? updatedAt,
        updatedAt,
        revision: current?.revision ?? 0,
        documents: current?.documents ?? [],
        assetManifest,
      }, { expectedRevision: current?.revision ?? 0 });
      return;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'PROJECT_GRAPH_REVISION_CONFLICT' || attempt === 2) {
        throw error;
      }
    }
  }
  throw new Error('PROJECT_GRAPH_REFERENCE_SYNC_FAILED');
}

/** CPU-baked PBR set persistence plus CAS-safe game-role references in the canonical project graph. */
export async function persistBakedTextureSet(
  projectId: string,
  baked: BakedTextureSet,
  encoded: EncodedBakedTextureSet,
  options: { signal?: AbortSignal; ownerId?: string } = {},
): Promise<Record<BakedTextureMapName, QEngineAssetRecord>> {
  if (!projectId || !/^[a-zA-Z0-9_-]{1,80}$/.test(projectId)) throw new TypeError('ASSET_PROJECT_ID_INVALID');
  const ownerId = options.ownerId || projectId;
  if (!ownerId.trim() || ownerId.length > 128) throw new TypeError('ASSET_OWNER_ID_INVALID');
  const existing = await listStoredAssets(projectId);
  const byChecksum = new Map(existing.map((asset) => [asset.sha256, asset]));
  const newByChecksum = new Map<string, QEngineAssetRecord>();
  const entries: Array<{ asset: QEngineAssetRecord; blob: Blob }> = [];
  const result = {} as Record<BakedTextureMapName, QEngineAssetRecord>;
  const preset = (baked.presetId ?? 'custom').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32);
  const setPrefix = `pbr.${baked.material}.${preset}.${baked.seed}`;

  for (const name of TEXTURE_MAP_NAMES) {
    abortIfNeeded(options.signal);
    const blob = encoded.blobs[name];
    const format = encoded.formats[name];
    if (!(blob instanceof Blob) || !['png', 'webp'].includes(format)) {
      throw new TypeError('BAKED_TEXTURE_ENCODED_MAP_INVALID');
    }
    if (name !== 'albedo' && format !== 'png') throw new TypeError('BAKED_TEXTURE_DATA_MAP_MUST_BE_LOSSLESS');
    const fileName = `qengine-${baked.material}-${preset}-${name}-${baked.seed}.${format}`;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const inspected = inspectProjectAssetFile(fileName, bytes);
    if (inspected.kind !== 'image' || inspected.format !== format
      || inspected.width !== baked.width || inspected.height !== baked.height) {
      throw new Error('BAKED_TEXTURE_MEDIA_VALIDATION_FAILED');
    }
    const digest = await sha256Hex(bytes);
    const cached = byChecksum.get(digest) ?? newByChecksum.get(digest);
    if (cached) {
      if (cached.format !== format || cached.width !== baked.width || cached.height !== baked.height) {
        throw new Error('BAKED_TEXTURE_CHECKSUM_METADATA_CONFLICT');
      }
      result[name] = cached;
      continue;
    }
    const id = `asset_${digest.slice(0, 32)}`;
    const asset: QEngineAssetRecord = {
      id,
      name: fileName,
      path: `assets/image/${id}.${format}`,
      kind: 'image',
      format,
      mimeType: format === 'webp' ? 'image/webp' : 'image/png',
      sizeBytes: blob.size,
      sha256: digest,
      importedAt: new Date().toISOString(),
      source: 'generated',
      validation: 'validated',
      preview: { available: true, mode: 'image' },
      dependencies: [],
      width: baked.width,
      height: baked.height,
    };
    newByChecksum.set(digest, asset);
    entries.push({ asset, blob });
    result[name] = asset;
  }
  const uniqueAssets = Array.from(new Map(
    TEXTURE_MAP_NAMES.map((name) => [result[name].id, result[name]]),
  ).values());
  const updatedAt = uniqueAssets.map((asset) => asset.importedAt).sort().at(-1) ?? new Date().toISOString();
  const manifestJson = serializeAssetManifest({
    schemaVersion: 'qengine.assets/v1',
    projectId,
    updatedAt,
    assets: uniqueAssets,
    references: TEXTURE_MAP_NAMES.map((name) => ({
      assetId: result[name].id,
      ownerType: 'game' as const,
      ownerId,
      role: `${setPrefix}.${name}`,
    })),
  });
  const manifestBytes = new TextEncoder().encode(manifestJson);
  const manifestDigest = await sha256Hex(manifestBytes);
  const manifestName = `qengine-pbrset-${baked.material}-${preset}-${baked.seed}.json`;
  const manifestRecord: QEngineAssetRecord = {
    id: `asset_${manifestDigest.slice(0, 32)}`,
    name: manifestName,
    path: `assets/project/asset_${manifestDigest.slice(0, 32)}.json`,
    kind: 'project',
    format: 'json',
    mimeType: 'application/json',
    sizeBytes: manifestBytes.byteLength,
    sha256: manifestDigest,
    importedAt: updatedAt,
    source: 'generated',
    validation: 'validated',
    preview: { available: true, mode: 'json' },
    dependencies: [],
  };
  const cachedManifest = byChecksum.get(manifestDigest) ?? newByChecksum.get(manifestDigest);
  if (cachedManifest) {
    if (cachedManifest.kind !== 'project' || cachedManifest.format !== 'json'
      || cachedManifest.name !== manifestName) {
      throw new Error('BAKED_TEXTURE_SET_MANIFEST_CONFLICT');
    }
  } else {
    entries.push({
      asset: manifestRecord,
      blob: new Blob([manifestBytes], { type: 'application/json' }),
    });
  }
  abortIfNeeded(options.signal);
  if (entries.length) await saveStoredAssets(projectId, entries, options);
  await syncBakedTextureReferences(projectId, ownerId, result, baked, options.signal);
  return result;
}
