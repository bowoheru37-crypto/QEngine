/**
 * Shared, deterministic multi-pass refinement contract for QEngine's offline generators.
 *
 * This is procedural refinement (constraint checks, signal/field smoothing and bounded
 * enhancement), not a substitute for learned diffusion inference. Image diffusion stays
 * in localDiffusion.ts; structured/audio/geometry generators can reuse the same schedule.
 */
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
