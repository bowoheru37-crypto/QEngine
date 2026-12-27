/**
 * Shared, deterministic multi-pass refinement contract for QEngine's offline generators.
 *
 * This is procedural refinement (constraint checks, signal/field smoothing and bounded
 * enhancement), not a substitute for learned diffusion inference. Image diffusion stays
 * in localDiffusion.ts; structured/audio/geometry generators can reuse the same schedule.
 */
/** Stable FNV-1a string hash shared by offline procedural generators. */
export function hashString32(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Seeded Mulberry32 stream for reproducible, non-security creative variation. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * Create a 32-bit unsigned seed for creative variation only (never for security).
 * Uses Web Crypto when available and falls back safely when absent or throwing.
 */
export function createCreativeSeed32(
  cryptoSource: Pick<Crypto, 'getRandomValues'> | null = globalThis.crypto,
  fallbackNow = Date.now(),
  fallbackRandom = Math.random()
): number {
  try {
    if (cryptoSource && typeof cryptoSource.getRandomValues === 'function') {
      const value = new Uint32Array(1);
      cryptoSource.getRandomValues(value);
      return value[0]!;
    }
  } catch {
    // Creative variation only; this seed is not used for security decisions.
  }
  return (fallbackNow ^ Math.floor(fallbackRandom * 0xffffffff)) >>> 0;
}

export type ProceduralAssetDomain =
  | 'image' | 'scene' | 'sprite' | 'tile' | 'spritesheet' | 'atlas'
  | 'mesh' | 'vertex' | 'shader' | 'vfx' | 'parallax' | 'texture'
  | 'audio' | 'video' | 'source-code' | 'game';

export type RefinementQuality = 'fast' | 'balanced' | 'detail';

export interface ProceduralRefinementStage {
  id: 'coarse' | 'structure' | 'detail' | 'consistency' | 'finish';
  strength: number;
}

export interface ProceduralRefinementOptions {
  domain: ProceduralAssetDomain;
  quality?: RefinementQuality;
  seed: number;
}

const STAGES: Record<RefinementQuality, readonly ProceduralRefinementStage[]> = {
  fast: [
    { id: 'coarse', strength: 0.06 },
    { id: 'consistency', strength: 0.04 },
  ],
  balanced: [
    { id: 'coarse', strength: 0.05 },
    { id: 'structure', strength: 0.07 },
    { id: 'detail', strength: 0.06 },
    { id: 'consistency', strength: 0.05 },
  ],
  detail: [
    { id: 'coarse', strength: 0.04 },
    { id: 'structure', strength: 0.07 },
    { id: 'detail', strength: 0.09 },
    { id: 'consistency', strength: 0.07 },
    { id: 'finish', strength: 0.04 },
  ],
};

const DOMAIN_BUDGET: Record<ProceduralAssetDomain, number> = {
  image: 5, scene: 5, sprite: 5, tile: 5, spritesheet: 5, atlas: 5,
  mesh: 5, vertex: 5, shader: 5, vfx: 5, parallax: 5, texture: 5,
  audio: 5, video: 5, 'source-code': 3, game: 5,
};

export function createProceduralRefinementSchedule(
  options: ProceduralRefinementOptions
): readonly ProceduralRefinementStage[] {
  if (!Number.isSafeInteger(options.seed) || options.seed < 0 || options.seed > 0xffffffff) {
    throw new RangeError('PROCEDURAL_REFINEMENT_SEED_INVALID');
  }
  const quality = options.quality ?? 'balanced';
  const stages = STAGES[quality];
  if (!stages || !DOMAIN_BUDGET[options.domain]) {
    throw new TypeError('PROCEDURAL_REFINEMENT_DOMAIN_INVALID');
  }
  return stages.slice(0, DOMAIN_BUDGET[options.domain]).map((stage) => ({ ...stage }));
}

/** Apply a bounded refinement pass sequence; caller owns domain-specific invariants. */
export function runProceduralRefinement<T>(
  initial: T,
  stages: readonly ProceduralRefinementStage[],
  refine: (current: T, stage: ProceduralRefinementStage, index: number) => T,
  signal?: AbortSignal
): T {
  if (stages.length > 5) throw new RangeError('PROCEDURAL_REFINEMENT_STAGE_LIMIT');
  let current = initial;
  for (let index = 0; index < stages.length; index += 1) {
    if (signal?.aborted) throw new DOMException('Refinement cancelled', 'AbortError');
    const stage = stages[index]!;
    if (!Number.isFinite(stage.strength) || stage.strength < 0 || stage.strength > 0.25) {
      throw new RangeError('PROCEDURAL_REFINEMENT_STRENGTH_INVALID');
    }
    current = refine(current, stage, index);
  }
  return current;
}

/**
 * Lightweight multi-pass denoising for procedural numeric fields/audio buffers.
 * It is deterministic, bounded, edge-aware and preserves the original buffer length.
 */
export function refineProceduralSignal(
  input: Float32Array,
  stages: readonly ProceduralRefinementStage[]
): Float32Array {
  if (!(input instanceof Float32Array) || input.length > 2_000_000) {
    throw new TypeError('PROCEDURAL_REFINEMENT_SIGNAL_INVALID');
  }
  return runProceduralRefinement(
    new Float32Array(input),
    stages,
    (current, stage) => {
      if (current.length < 3 || stage.strength === 0) return current;
      const next = new Float32Array(current.length);
      next[0] = current[0]!;
      next[current.length - 1] = current[current.length - 1]!;
      for (let index = 1; index < current.length - 1; index += 1) {
        const center = current[index]!;
        const left = current[index - 1]!;
        const right = current[index + 1]!;
        const localMean = (left + 2 * center + right) * 0.25;
        const localDelta = Math.abs(center - localMean);
        const edgePreservation = 1 / (1 + localDelta * 8);
        const amount = Math.min(0.25, stage.strength * edgePreservation);
        next[index] = center + (localMean - center) * amount;
      }
      return next;
    }
  );
}


export interface ProceduralMeshData {
  positions: Float32Array;
  indices: Uint32Array;
}

/**
 * Domain-native SVG refinement: bounded normalization and structural/security
 * checks. It deliberately does not pretend that text transforms are diffusion.
 */
export function refineProceduralSvg(
  input: string,
  stages: readonly ProceduralRefinementStage[],
  seed: number
): string {
  if (typeof input !== 'string' || input.length === 0 || input.length > 4_000_000) {
    throw new TypeError('PROCEDURAL_REFINEMENT_SVG_INVALID');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('PROCEDURAL_REFINEMENT_SEED_INVALID');
  }
  return runProceduralRefinement(input, stages, (current, stage) => {
    let value = current.replace(/\r\n?/g, '\n').trim();
    if (stage.id === 'structure') {
      if (!/^<svg\b[\s\S]*<\/svg>$/i.test(value) || !/\bviewBox=["'][^"']+["']/i.test(value)) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SVG_STRUCTURE_INVALID');
      }
    }
    if (stage.id === 'consistency') {
      if (/<\s*(script|foreignObject)\b|\son[a-z]+\s*=|(?:href|src)=["']https?:/i.test(value)) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SVG_UNSAFE_CONTENT');
      }
      if (/\b(?:NaN|Infinity)\b/.test(value)) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SVG_NONFINITE_VALUE');
      }
    }
    if (stage.id === 'finish') {
      value = value.replace('<svg ', '<svg data-qengine-refined="true" ');
      if (!value.includes('data-qengine-refined="true"')) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SVG_FINISH_FAILED');
      }
    }
    return value;
  });
}

/**
 * Refine indexed triangle geometry without smoothing away authored silhouettes:
 * finite/bounded coordinates, exact-vertex welding and degenerate-face removal.
 */
export function refineProceduralMesh(
  input: ProceduralMeshData,
  stages: readonly ProceduralRefinementStage[]
): ProceduralMeshData {
  if (!(input.positions instanceof Float32Array) || !(input.indices instanceof Uint32Array)
    || input.positions.length === 0 || input.positions.length % 3 !== 0
    || input.indices.length % 3 !== 0 || input.positions.length > 3_000_000
    || input.indices.length > 9_000_000) {
    throw new TypeError('PROCEDURAL_REFINEMENT_MESH_INVALID');
  }
  return runProceduralRefinement(
    { positions: new Float32Array(input.positions), indices: new Uint32Array(input.indices) },
    stages,
    (mesh, stage) => {
      if (stage.id === 'coarse') {
        for (let i = 0; i < mesh.positions.length; i += 1) {
          const value = mesh.positions[i]!;
          if (!Number.isFinite(value) || Math.abs(value) > 100_000) {
            throw new RangeError('PROCEDURAL_REFINEMENT_MESH_COORDINATE_INVALID');
          }
        }
      }
      if (stage.id === 'detail') {
        const remap = new Map<string, number>();
        const welded: number[] = [];
        const nextIndices = new Uint32Array(mesh.indices.length);
        for (let vertex = 0; vertex < mesh.positions.length / 3; vertex += 1) {
          const offset = vertex * 3;
          const x = mesh.positions[offset]!, y = mesh.positions[offset + 1]!, z = mesh.positions[offset + 2]!;
          const key = `${x.toPrecision(8)},${y.toPrecision(8)},${z.toPrecision(8)}`;
          let target = remap.get(key);
          if (target === undefined) {
            target = welded.length / 3;
            remap.set(key, target);
            welded.push(x, y, z);
          }
          remap.set(`#${vertex}`, target);
        }
        for (let i = 0; i < mesh.indices.length; i += 1) {
          const mapped = remap.get(`#${mesh.indices[i]}`);
          if (mapped === undefined) throw new RangeError('PROCEDURAL_REFINEMENT_MESH_INDEX_INVALID');
          nextIndices[i] = mapped;
        }
        return { positions: new Float32Array(welded), indices: nextIndices };
      }
      if (stage.id === 'consistency') {
        const valid: number[] = [];
        for (let i = 0; i < mesh.indices.length; i += 3) {
          const a = mesh.indices[i]!, b = mesh.indices[i + 1]!, c = mesh.indices[i + 2]!;
          const count = mesh.positions.length / 3;
          if (a >= count || b >= count || c >= count) throw new RangeError('PROCEDURAL_REFINEMENT_MESH_INDEX_INVALID');
          if (a === b || b === c || a === c) continue;
          const ax = mesh.positions[a * 3]!, ay = mesh.positions[a * 3 + 1]!, az = mesh.positions[a * 3 + 2]!;
          const bx = mesh.positions[b * 3]!, by = mesh.positions[b * 3 + 1]!, bz = mesh.positions[b * 3 + 2]!;
          const cx = mesh.positions[c * 3]!, cy = mesh.positions[c * 3 + 1]!, cz = mesh.positions[c * 3 + 2]!;
          const abx = bx - ax, aby = by - ay, abz = bz - az;
          const acx = cx - ax, acy = cy - ay, acz = cz - az;
          const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
          if (nx * nx + ny * ny + nz * nz <= 1e-16) continue;
          valid.push(a, b, c);
        }
        return { ...mesh, indices: new Uint32Array(valid) };
      }
      return mesh;
    }
  );
}

/**
 * Domain-specific shader refinement/preflight for Godot shader source.
 * It normalizes line endings and checks shader type, token budget and balanced
 * delimiters while respecting comments and quoted strings. Compilation remains
 * the Godot toolchain's responsibility.
 */
export function refineProceduralShader(
  input: string,
  stages: readonly ProceduralRefinementStage[],
  seed: number,
  expectedType?: 'spatial' | 'canvas_item'
): string {
  if (typeof input !== 'string' || input.trim().length === 0 || input.length > 160_000) {
    throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_INVALID');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('PROCEDURAL_REFINEMENT_SEED_INVALID');
  }

  return runProceduralRefinement(input, stages, (current, stage) => {
    const source = current.replace(/\r\n?/g, '\n').trim();
    if (stage.id === 'coarse') {
      if (/\b(?:NaN|Infinity)\b/.test(source)) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_NONFINITE');
      }
    }
    if (stage.id === 'structure') {
      const header = source.match(/^shader_type\s+(spatial|canvas_item|particles|sky|fog)\s*;/m);
      if (!header) throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_TYPE_MISSING');
      if (expectedType && header[1] !== expectedType) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_TYPE_MISMATCH');
      }
      if ((source.match(/^shader_type\s+/gm) ?? []).length !== 1) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_TYPE_DUPLICATE');
      }
    }
    if (stage.id === 'consistency') {
      const stack: string[] = [];
      let state: 'code' | 'line' | 'block' | 'single' | 'double' = 'code';
      for (let index = 0; index < source.length; index += 1) {
        const char = source[index]!;
        const next = source[index + 1] ?? '';
        if (state === 'line') {
          if (char === '\n') state = 'code';
          continue;
        }
        if (state === 'block') {
          if (char === '*' && next === '/') { state = 'code'; index += 1; }
          continue;
        }
        if (state === 'single' || state === 'double') {
          if (char === '\\') { index += 1; continue; }
          if ((state === 'single' && char === "'") || (state === 'double' && char === '"')) state = 'code';
          continue;
        }
        if (char === '/' && next === '/') { state = 'line'; index += 1; continue; }
        if (char === '/' && next === '*') { state = 'block'; index += 1; continue; }
        if (char === "'") { state = 'single'; continue; }
        if (char === '"') { state = 'double'; continue; }
        if (char === '{' || char === '(' || char === '[') stack.push(char);
        if (char === '}' || char === ')' || char === ']') {
          const opening = stack.pop();
          const matches = (opening === '{' && char === '}')
            || (opening === '(' && char === ')')
            || (opening === '[' && char === ']');
          if (!matches) throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_DELIMITER_INVALID');
        }
      }
      if (state === 'block' || state === 'single' || state === 'double' || stack.length > 0) {
        throw new TypeError('PROCEDURAL_REFINEMENT_SHADER_UNCLOSED_TOKEN');
      }
    }
    return source;
  });
}

/** Stable, ordered parallax layer metadata with explicit depth and transform bounds. */
export interface ProceduralParallaxLayer {
  id: string;
  depth: number;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  opacity?: number;
}

export function refineProceduralParallaxLayers(
  layers: readonly ProceduralParallaxLayer[],
  stages: readonly ProceduralRefinementStage[]
): ProceduralParallaxLayer[] {
  if (!Array.isArray(layers) || layers.length < 2 || layers.length > 16) {
    throw new RangeError('PROCEDURAL_REFINEMENT_PARALLAX_LAYER_COUNT');
  }
  return runProceduralRefinement(layers.map((layer) => ({ ...layer })), stages, (current, stage) => {
    const ids = new Set<string>();
    for (const layer of current) {
      if (!/^[a-z0-9][a-z0-9_-]{0,47}$/i.test(layer.id) || ids.has(layer.id)) {
        throw new TypeError('PROCEDURAL_REFINEMENT_PARALLAX_ID_INVALID');
      }
      ids.add(layer.id);
      const values = [layer.depth, layer.offsetX ?? 0, layer.offsetY ?? 0, layer.scale ?? 1, layer.opacity ?? 1];
      if (values.some((value) => !Number.isFinite(value))) {
        throw new TypeError('PROCEDURAL_REFINEMENT_PARALLAX_VALUE_INVALID');
      }
      if (layer.depth < 0 || layer.depth > 1 || Math.abs(layer.offsetX ?? 0) > 100_000
        || Math.abs(layer.offsetY ?? 0) > 100_000 || (layer.scale ?? 1) <= 0
        || (layer.scale ?? 1) > 100 || (layer.opacity ?? 1) < 0 || (layer.opacity ?? 1) > 1) {
        throw new RangeError('PROCEDURAL_REFINEMENT_PARALLAX_RANGE_INVALID');
      }
    }
    if (stage.id === 'consistency') return [...current].sort((a, b) => a.depth - b.depth);
    return current;
  });
}

/**
 * Remove background-coloured fringes around existing transparent sprite edges.
 * RGB from nearby nearly-opaque pixels is propagated outward for a small bounded
 * radius; alpha is never changed. This is post-processing only: it does not remove
 * backgrounds, infer masks or replace a model's transparency capability.
 *
 * The one-megapixel cap keeps temporary distance/colour buffers bounded on mobile.
 */
export function refineProceduralRgbaAlphaEdges(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  stages: readonly ProceduralRefinementStage[],
  radius = 4
): Uint8ClampedArray {
  if (!(input instanceof Uint8ClampedArray) || !Number.isInteger(width) || !Number.isInteger(height)
    || width < 4 || height < 4 || width > 1024 || height > 1024
    || width * height > 1_048_576 || input.length !== width * height * 4) {
    throw new TypeError('PROCEDURAL_REFINEMENT_RGBA_ALPHA_INVALID');
  }
  if (!Number.isInteger(radius) || radius < 1 || radius > 6) {
    throw new RangeError('PROCEDURAL_REFINEMENT_RGBA_ALPHA_RADIUS_INVALID');
  }
  return runProceduralRefinement(new Uint8ClampedArray(input), stages, (current, stage) => {
    if (stage.id !== 'consistency') return current;
    const pixelCount = width * height;
    const distance = new Uint8Array(pixelCount);
    distance.fill(255);
    const nearestRgb = new Uint8ClampedArray(pixelCount * 3);
    let opaqueAnchors = 0;
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      const rgbaOffset = pixel * 4;
      if ((current[rgbaOffset + 3] ?? 0) < 240) continue;
      distance[pixel] = 0;
      const rgbOffset = pixel * 3;
      nearestRgb[rgbOffset] = current[rgbaOffset] ?? 0;
      nearestRgb[rgbOffset + 1] = current[rgbaOffset + 1] ?? 0;
      nearestRgb[rgbOffset + 2] = current[rgbaOffset + 2] ?? 0;
      opaqueAnchors += 1;
    }
    if (opaqueAnchors === 0) return current;

    for (let step = 1; step <= radius; step += 1) {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const pixel = y * width + x;
          if (distance[pixel] !== 255) continue;
          let red = 0;
          let green = 0;
          let blue = 0;
          let neighbors = 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            const neighborY = y + dy;
            if (neighborY < 0 || neighborY >= height) continue;
            for (let dx = -1; dx <= 1; dx += 1) {
              if (dx === 0 && dy === 0) continue;
              const neighborX = x + dx;
              if (neighborX < 0 || neighborX >= width) continue;
              const neighbor = neighborY * width + neighborX;
              if (distance[neighbor] !== step - 1) continue;
              const rgbOffset = neighbor * 3;
              red += nearestRgb[rgbOffset] ?? 0;
              green += nearestRgb[rgbOffset + 1] ?? 0;
              blue += nearestRgb[rgbOffset + 2] ?? 0;
              neighbors += 1;
            }
          }
          if (neighbors === 0) continue;
          const rgbOffset = pixel * 3;
          nearestRgb[rgbOffset] = Math.round(red / neighbors);
          nearestRgb[rgbOffset + 1] = Math.round(green / neighbors);
          nearestRgb[rgbOffset + 2] = Math.round(blue / neighbors);
          distance[pixel] = step;
        }
      }
    }

    let changed = false;
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      const rgbaOffset = pixel * 4;
      const alpha = current[rgbaOffset + 3] ?? 0;
      const edgeDistance = distance[pixel] ?? 255;
      if (alpha >= 255 || edgeDistance < 1 || edgeDistance > radius) continue;
      const rgbOffset = pixel * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        const value = nearestRgb[rgbOffset + channel] ?? 0;
        if (current[rgbaOffset + channel] !== value) {
          current[rgbaOffset + channel] = value;
          changed = true;
        }
      }
    }
    return changed ? current : current;
  });
}

/**
 * Seam refinement for a decoded RGBA tile/texture. Opposite border bands are
 * blended symmetrically so first/last edge pixels match exactly while the
 * interior remains intact. This is a pixel-boundary operation, not semantic
 * material synthesis; normal/roughness/height channels must be processed as
 * their own linear data, not as sRGB color.
 */
export function refineProceduralRgbaTile(
  input: Uint8ClampedArray,
  width: number,
  height: number,
  stages: readonly ProceduralRefinementStage[]
): Uint8ClampedArray {
  if (!(input instanceof Uint8ClampedArray) || !Number.isInteger(width) || !Number.isInteger(height)
    || width < 4 || height < 4 || width > 2048 || height > 2048
    || input.length !== width * height * 4) {
    throw new TypeError('PROCEDURAL_REFINEMENT_RGBA_TILE_INVALID');
  }
  return runProceduralRefinement(new Uint8ClampedArray(input), stages, (current, stage) => {
    if (stage.id !== 'consistency' && stage.id !== 'finish') return current;
    const next = new Uint8ClampedArray(current);
    const band = Math.min(24, Math.max(1, Math.floor(Math.min(width, height) * 0.08)));
    const blend = (aIndex: number, bIndex: number, amount: number) => {
      for (let channel = 0; channel < 4; channel += 1) {
        const a = next[aIndex + channel]!;
        const b = next[bIndex + channel]!;
        const value = Math.round(a + (b - a) * amount);
        next[aIndex + channel] = value;
        next[bIndex + channel] = value;
      }
    };
    for (let offset = 0; offset < band; offset += 1) {
      const amount = stage.id === 'finish'
        ? 1
        : Math.min(1, stage.strength * 20 * (1 - offset / band));
      const rightX = width - 1 - offset;
      for (let y = 0; y < height; y += 1) {
        const leftIndex = (y * width + offset) * 4;
        const rightIndex = (y * width + rightX) * 4;
        blend(leftIndex, rightIndex, amount);
      }
      const bottomY = height - 1 - offset;
      for (let x = 0; x < width; x += 1) {
        const topIndex = (offset * width + x) * 4;
        const bottomIndex = (bottomY * width + x) * 4;
        blend(topIndex, bottomIndex, amount);
      }
    }
    return next;
  });
}
