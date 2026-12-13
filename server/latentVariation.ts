import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  validateUniversalGameDNA,
  type FeatureAxis,
  type UniversalGameDNA,
  type WeightedTag,
} from './universalGameDNA.ts';

export const LATENT_VARIATION_SCHEMA = 'qengine.latent-variation/v1' as const;
export const MAX_VARIATION_STRENGTH = 1;
export const MAX_VARIATION_CANDIDATES = 100;
export const DEFAULT_MIN_PAIRWISE_DIVERSITY = 0.75;

export interface VariationOptions {
  seed: number;
  strength?: number;
  paths?: string[];
}
export interface VariationCandidateInput {
  id: string;
  dna: UniversalGameDNA;
}
export interface VariationSelectionOptions {
  /** Mean absolute feature-space distance in percentage points; provisional, not a learned semantic threshold. */
  minimumPairwiseDiversity?: number;
}
export interface VariationCandidateDecision {
  id: string;
  accepted: boolean;
  fingerprint: string | null;
  reason?: 'invalid-dna' | 'hard-lock-violation' | 'insufficient-diversity' | 'exact-duplicate' | 'near-duplicate';
  duplicateOf?: string;
  diversityFromBase: number;
  nearestAcceptedDiversity?: number;
  lineage: {
    parentIdentityId: string;
    parentSourceChecksum: string;
    seed: number | null;
  };
  diagnostics: string[];
}
export interface VariationSelectionResult {
  schemaVersion: typeof LATENT_VARIATION_SCHEMA;
  minimumPairwiseDiversity: number;
  decisions: VariationCandidateDecision[];
  acceptedIds: string[];
}
export interface VariationAssessment {
  validDNA: boolean;
  hardLocksPreserved: boolean;
  changedFeatureCount: number;
  diversityScore: number;
  featureFidelityScore: number;
  diagnostics: string[];
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
const lerp = (a: number, b: number, amount: number): number => a + (b - a) * amount;

function assertProgress(value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('INTERPOLATION_PROGRESS_OUT_OF_BOUNDS');
}
function assertVariationOptions(options: VariationOptions): void {
  if (!Number.isInteger(options.seed) || options.seed < 0 || options.seed > 0xffffffff) throw new RangeError('VARIATION_SEED_OUT_OF_BOUNDS');
  const strength = options.strength ?? 0.15;
  if (!Number.isFinite(strength) || strength < 0 || strength > MAX_VARIATION_STRENGTH) throw new RangeError('VARIATION_STRENGTH_OUT_OF_BOUNDS');
  if (options.paths !== undefined && (!Array.isArray(options.paths) || options.paths.some((path) => typeof path !== 'string' || !path.trim()))) {
    throw new TypeError('VARIATION_PATHS_INVALID');
  }
}
function assertCompatibleConcepts(base: UniversalGameDNA, target: UniversalGameDNA): void {
  if (!validateUniversalGameDNA(base).valid || !validateUniversalGameDNA(target).valid) throw new TypeError('DNA_INPUT_INVALID');
  if (base.schema !== target.schema || base.version !== target.version) throw new TypeError('DNA_SCHEMA_MISMATCH');
  if (base.identity.id !== target.identity.id) throw new TypeError('DNA_IDENTITY_MISMATCH');
  if (base.provenance.sourceChecksum !== target.provenance.sourceChecksum) throw new TypeError('DNA_SOURCE_MISMATCH');
}
function interpolateTags(left: WeightedTag[], right: WeightedTag[], amount: number): WeightedTag[] {
  const a = new Map(left.map((tag) => [tag.id, tag.weight]));
  const b = new Map(right.map((tag) => [tag.id, tag.weight]));
  const ids = [...a.keys(), ...[...b.keys()].filter((id) => !a.has(id)).sort()];
  return ids.map((id) => ({
    id,
    weight: clamp(lerp(a.get(id) ?? 0, b.get(id) ?? 0, amount), 0, 1),
  })).filter((tag) => tag.weight > 0 || a.has(tag.id));
}
function interpolateAxes(left: FeatureAxis[], right: FeatureAxis[], amount: number): FeatureAxis[] {
  const a = new Map(left.map((axis) => [axis.id, axis]));
  const b = new Map(right.map((axis) => [axis.id, axis]));
  const ids = [...a.keys(), ...[...b.keys()].filter((id) => !a.has(id)).sort()];
  return ids.map((id) => {
    const from = a.get(id);
    const to = b.get(id);
    const min = from?.min ?? to?.min ?? -1;
    const max = from?.max ?? to?.max ?? 1;
    const value = lerp(from?.value ?? 0, to?.value ?? 0, amount);
    return {
      id,
      value: clamp(value, min, max),
      ...(from?.min !== undefined || to?.min !== undefined ? { min } : {}),
      ...(from?.max !== undefined || to?.max !== undefined ? { max } : {}),
    };
  }).filter((axis) => a.has(axis.id) || (amount > 0 && axis.value !== 0));
}

function interpolateSemanticRepresentation(
  left: UniversalGameDNA['provenance']['semanticRepresentation'],
  right: UniversalGameDNA['provenance']['semanticRepresentation'],
  amount: number
): UniversalGameDNA['provenance']['semanticRepresentation'] {
  if (!left) return amount === 1 && right ? clone(right) : undefined;
  if (!right) return clone(left);
  if (left.provider !== right.provider || left.model !== right.model || left.modelVersion !== right.modelVersion || left.dimensions !== right.dimensions) {
    throw new TypeError('SEMANTIC_EMBEDDING_SPACE_MISMATCH');
  }
  let vector = left.vector.map((value, index) => lerp(value, right.vector[index]!, amount));
  const normalized = left.normalized && right.normalized;
  if (normalized) {
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    if (magnitude <= Number.EPSILON) throw new RangeError('SEMANTIC_EMBEDDING_ZERO_MAGNITUDE');
    vector = vector.map((value) => value / magnitude);
  }
  return { ...left, vector, normalized };
}

function blendOptionalNumber(left: number | undefined, right: number | undefined, amount: number): number | undefined {
  return left !== undefined && right !== undefined ? lerp(left, right, amount) : left;
}
function parsePath(path: string): string[] {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  if (!parts.length || parts.some((part) => ['__proto__', 'prototype', 'constructor'].includes(part))) {
    throw new TypeError('CONCEPT_LOCK_PATH_INVALID');
  }
  return parts;
}
function readPath(root: unknown, path: string): unknown {
  let current: unknown = root;
  for (const part of parsePath(path)) {
    if (Array.isArray(current) && /^\d+$/.test(part)) current = current[Number(part)];
    else if (current && typeof current === 'object' && Object.hasOwn(current, part)) current = (current as Record<string, unknown>)[part];
    else return undefined;
  }
  return current;
}
function writePath(root: unknown, path: string, value: unknown): void {
  const parts = parsePath(path);
  let current: unknown = root;
  for (const part of parts.slice(0, -1)) {
    if (Array.isArray(current) && /^\d+$/.test(part)) current = current[Number(part)];
    else if (current && typeof current === 'object' && Object.hasOwn(current, part)) current = (current as Record<string, unknown>)[part];
    else throw new TypeError('CONCEPT_LOCK_PATH_NOT_FOUND');
  }
  const last = parts.at(-1)!;
  if (Array.isArray(current) && /^\d+$/.test(last)) current[Number(last)] = clone(value);
  else if (current && typeof current === 'object' && Object.hasOwn(current, last)) (current as Record<string, unknown>)[last] = clone(value);
  else throw new TypeError('CONCEPT_LOCK_PATH_NOT_FOUND');
}
function preserveHardLocks(base: UniversalGameDNA, candidate: UniversalGameDNA): void {
  for (const lock of base.identity.locks.filter((entry) => entry.strength === 'hard')) {
    const sourceValue = readPath(base, lock.path);
    if (sourceValue === undefined || !isDeepStrictEqual(sourceValue, lock.value)) {
      throw new Error(`CONCEPT_LOCK_SOURCE_MISMATCH:${lock.id}`);
    }
    writePath(candidate, lock.path, lock.value);
  }
}
function validateCandidate(candidate: UniversalGameDNA): void {
  const result = validateUniversalGameDNA(candidate);
  if (!result.valid) throw new Error(`VARIATION_DNA_INVALID:${result.issues.map((issue) => issue.path).join(',')}`);
}
function selected(path: string, paths?: string[]): boolean {
  if (!paths?.length) return true;
  const normalize = (value: string) => value
    .replace(/\[(\d+)\]/g, '.$1')
    .replace(/\.+/g, '.')
    .replace(/^\.|\.$/g, '');
  const normalizedPath = normalize(path);
  return paths.some((item) => {
    const normalizedItem = normalize(item);
    return normalizedPath === normalizedItem ||
      normalizedPath.startsWith(normalizedItem + '.') ||
      normalizedItem.startsWith(normalizedPath + '.');
  });
}

/** Interpolate compositional feature profiles while retaining the base concept identity and locks. */
export function interpolateUniversalGameDNA(
  base: UniversalGameDNA,
  target: UniversalGameDNA,
  progress: number
): UniversalGameDNA {
  assertProgress(progress);
  assertCompatibleConcepts(base, target);
  const next = clone(base);
  next.experience.genres = interpolateTags(base.experience.genres, target.experience.genres, progress);
  next.experience.moods = interpolateTags(base.experience.moods, target.experience.moods, progress);
  next.experience.axes = interpolateAxes(base.experience.axes, target.experience.axes, progress);
  if (base.experience.playerAgency !== undefined && target.experience.playerAgency !== undefined) {
    next.experience.playerAgency = clamp(lerp(base.experience.playerAgency, target.experience.playerAgency, progress), 0, 1);
  }
  if (base.experience.challenge !== undefined && target.experience.challenge !== undefined) {
    next.experience.challenge = clamp(lerp(base.experience.challenge, target.experience.challenge, progress), 0, 1);
  }
  const semanticRepresentation = interpolateSemanticRepresentation(
    base.provenance.semanticRepresentation, target.provenance.semanticRepresentation, progress
  );
  if (semanticRepresentation) next.provenance.semanticRepresentation = semanticRepresentation;
  for (const key of ['fov', 'smoothing', 'lookAhead', 'shakeIntensity'] as const) {
    const value = blendOptionalNumber(base.camera[key], target.camera[key], progress);
    if (value !== undefined) next.camera[key] = value;
  }
  preserveHardLocks(base, next);
  validateCandidate(next);
  return next;
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0 || 0x6d2b79f5;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

/** Apply bounded, seeded perturbations to supported numeric feature spaces only. */
export function varyUniversalGameDNA(base: UniversalGameDNA, options: VariationOptions): UniversalGameDNA {
  assertVariationOptions(options);
  const baseValidation = validateUniversalGameDNA(base);
  if (!baseValidation.valid) throw new TypeError(`DNA_INPUT_INVALID:${baseValidation.issues.map((issue) => issue.path).join(',')}`);
  const strength = options.strength ?? 0.15;
  const random = createRandom(options.seed);
  const next = clone(base);
  const perturb = (value: number, range: number, min: number, max: number): number =>
    clamp(value + (random() * 2 - 1) * range * strength, min, max);

  next.experience.axes = next.experience.axes.map((axis, index) => selected(`experience.axes[${index}].value`, options.paths)
    ? { ...axis, value: perturb(axis.value, (axis.max ?? 1) - (axis.min ?? -1), axis.min ?? -1, axis.max ?? 1) }
    : axis);
  const varyTags = (tags: WeightedTag[], path: string): WeightedTag[] => tags.map((tag, index) =>
    selected(`${path}[${index}].weight`, options.paths)
      ? { ...tag, weight: perturb(tag.weight, 1, 0, 1) }
      : tag
  );
  next.experience.genres = varyTags(next.experience.genres, 'experience.genres');
  next.experience.moods = varyTags(next.experience.moods, 'experience.moods');
  next.art.style = varyTags(next.art.style, 'art.style');
  if (next.audioVisual.music?.mood) next.audioVisual.music.mood = varyTags(next.audioVisual.music.mood, 'audioVisual.music.mood');
  if (next.audioVisual.vfx) next.audioVisual.vfx = varyTags(next.audioVisual.vfx, 'audioVisual.vfx');

  for (const key of ['playerAgency', 'challenge'] as const) {
    const value = next.experience[key];
    if (value !== undefined && selected(`experience.${key}`, options.paths)) next.experience[key] = perturb(value, 1, 0, 1);
  }
  const cameraBounds = {
    fov: [35, 110], smoothing: [0, 1], lookAhead: [0, 5], shakeIntensity: [0, 1],
  } as const;
  for (const key of Object.keys(cameraBounds) as Array<keyof typeof cameraBounds>) {
    const value = next.camera[key];
    const [min, max] = cameraBounds[key];
    if (value !== undefined && selected(`camera.${key}`, options.paths)) next.camera[key] = perturb(value, max - min, min, max);
  }

  preserveHardLocks(base, next);
  next.provenance.seed = options.seed;
  validateCandidate(next);
  return next;
}

/** Quantitative feature-space diagnostics; these are not human semantic-quality scores. */
export function assessVariation(base: UniversalGameDNA, candidate: UniversalGameDNA): VariationAssessment {
  const diagnostics: string[] = [];
  let changedFeatureCount = 0;
  let totalDistance = 0;
  let comparedFeatures = 0;
  const compare = (left: number, right: number) => {
    comparedFeatures += 1;
    const distance = Math.abs(left - right);
    totalDistance += distance;
    if (distance > 1e-9) changedFeatureCount += 1;
  };
  const compareTags = (left: WeightedTag[], right: WeightedTag[]) => {
    const a = new Map(left.map((tag) => [tag.id, tag.weight]));
    const b = new Map(right.map((tag) => [tag.id, tag.weight]));
    for (const id of new Set([...a.keys(), ...b.keys()])) compare(a.get(id) ?? 0, b.get(id) ?? 0);
  };
  const compareAxes = (left: FeatureAxis[], right: FeatureAxis[]) => {
    const a = new Map(left.map((axis) => [axis.id, axis.value]));
    const b = new Map(right.map((axis) => [axis.id, axis.value]));
    for (const id of new Set([...a.keys(), ...b.keys()])) compare(a.get(id) ?? 0, b.get(id) ?? 0);
  };
  compareTags(base.experience.genres, candidate.experience.genres);
  compareTags(base.experience.moods, candidate.experience.moods);
  compareAxes(base.experience.axes, candidate.experience.axes);
  compareTags(base.art.style, candidate.art.style);
  compareTags(base.audioVisual.music?.mood ?? [], candidate.audioVisual.music?.mood ?? []);
  compareTags(base.audioVisual.vfx ?? [], candidate.audioVisual.vfx ?? []);

  // Include every scalar field that varyUniversalGameDNA can perturb. Treat an
  // absent optional value as zero so dropped/added values cannot disappear
  // from the diagnostic merely because one side omitted the property.
  for (const key of ['playerAgency', 'challenge'] as const) {
    const left = base.experience[key];
    const right = candidate.experience[key];
    if (left !== undefined || right !== undefined) compare(left ?? 0, right ?? 0);
  }
  for (const key of ['fov', 'smoothing', 'lookAhead', 'shakeIntensity'] as const) {
    const left = base.camera[key];
    const right = candidate.camera[key];
    if (left !== undefined || right !== undefined) compare(left ?? 0, right ?? 0);
  }
  const diversity = comparedFeatures ? totalDistance / comparedFeatures : 0;
  const hardLocksPreserved = base.identity.locks.filter((lock) => lock.strength === 'hard')
    .every((lock) => isDeepStrictEqual(readPath(candidate, lock.path), lock.value));
  if (!hardLocksPreserved) diagnostics.push('One or more hard Concept Locks differ from their declared values.');
  const validBaseDNA = validateUniversalGameDNA(base).valid;
  const validDNA = validBaseDNA && validateUniversalGameDNA(candidate).valid;
  if (!validBaseDNA) diagnostics.push('Base concept does not satisfy the Universal Game DNA validator.');
  if (!validateUniversalGameDNA(candidate).valid) diagnostics.push('Candidate does not satisfy the Universal Game DNA validator.');
  if (base.identity.id !== candidate.identity.id || base.provenance.sourceChecksum !== candidate.provenance.sourceChecksum) {
    diagnostics.push('Candidate identity or source provenance differs from the base concept.');
  }
  return {
    validDNA: validDNA && base.identity.id === candidate.identity.id && base.provenance.sourceChecksum === candidate.provenance.sourceChecksum,
    hardLocksPreserved,
    changedFeatureCount,
    diversityScore: Number((diversity * 100).toFixed(4)),
    featureFidelityScore: Number((clamp(1 - diversity, 0, 1) * 100).toFixed(4)),
    diagnostics,
  };
}


function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalize(item)]));
  }
  return value;
}

/**
 * Stable fingerprint of the feature families currently changed by latent variation.
 * This is an exact duplicate key, not a semantic-similarity or gameplay-quality score.
 */
export function fingerprintVariation(dna: UniversalGameDNA): string {
  const validation = validateUniversalGameDNA(dna);
  if (!validation.valid) throw new TypeError('DNA_INPUT_INVALID');
  const projection = {
    identityId: dna.identity.id,
    sourceChecksum: dna.provenance.sourceChecksum,
    experience: {
      genres: dna.experience.genres,
      moods: dna.experience.moods,
      axes: dna.experience.axes,
      playerAgency: dna.experience.playerAgency ?? null,
      challenge: dna.experience.challenge ?? null,
    },
    camera: {
      fov: dna.camera.fov ?? null,
      smoothing: dna.camera.smoothing ?? null,
      lookAhead: dna.camera.lookAhead ?? null,
      shakeIntensity: dna.camera.shakeIntensity ?? null,
    },
    artStyle: dna.art.style,
    audioVisual: {
      musicMood: dna.audioVisual.music?.mood ?? [],
      vfx: dna.audioVisual.vfx ?? [],
    },
    semanticRepresentation: dna.provenance.semanticRepresentation ?? null,
  };
  return createHash('sha256').update(JSON.stringify(canonicalize(projection)), 'utf8').digest('hex');
}

/**
 * Deterministically selects a bounded set of valid, hard-lock-preserving variants.
 * Exact and feature-space near duplicates are rejected in input order. The threshold
 * is a configurable heuristic over the currently measured feature families only.
 */
export function selectDistinctVariations(
  base: UniversalGameDNA,
  candidates: VariationCandidateInput[],
  options: VariationSelectionOptions = {}
): VariationSelectionResult {
  const baseValidation = validateUniversalGameDNA(base);
  if (!baseValidation.valid) throw new TypeError('DNA_INPUT_INVALID');
  if (!Array.isArray(candidates) || candidates.length > MAX_VARIATION_CANDIDATES) {
    throw new RangeError('VARIATION_CANDIDATE_COUNT_OUT_OF_BOUNDS');
  }
  const minimumPairwiseDiversity = options.minimumPairwiseDiversity ?? DEFAULT_MIN_PAIRWISE_DIVERSITY;
  if (!Number.isFinite(minimumPairwiseDiversity) || minimumPairwiseDiversity < 0 || minimumPairwiseDiversity > 100) {
    throw new RangeError('VARIATION_DIVERSITY_THRESHOLD_OUT_OF_BOUNDS');
  }
  const ids = new Set<string>();
  const accepted: Array<{ id: string; dna: UniversalGameDNA; fingerprint: string }> = [];
  const decisions: VariationCandidateDecision[] = [];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate.id !== 'string' || !candidate.id.trim() || candidate.id.length > 128) {
      throw new TypeError('VARIATION_CANDIDATE_ID_INVALID');
    }
    if (ids.has(candidate.id)) throw new TypeError('VARIATION_CANDIDATE_ID_DUPLICATE');
    ids.add(candidate.id);

    const assessment = assessVariation(base, candidate.dna);
    const fingerprint = assessment.validDNA ? fingerprintVariation(candidate.dna) : null;
    const lineage = {
      parentIdentityId: base.identity.id,
      parentSourceChecksum: base.provenance.sourceChecksum,
      seed: Number.isInteger(candidate.dna?.provenance?.seed) ? candidate.dna.provenance.seed! : null,
    };
    let reason: VariationCandidateDecision['reason'];
    let duplicateOf: string | undefined;
    let nearestAcceptedDiversity: number | undefined;

    if (!assessment.validDNA) reason = 'invalid-dna';
    else if (!assessment.hardLocksPreserved) reason = 'hard-lock-violation';
    else if (assessment.diversityScore < minimumPairwiseDiversity) reason = 'insufficient-diversity';
    else {
      const exactDuplicate = accepted.find((item) => item.fingerprint === fingerprint);
      if (exactDuplicate) {
        reason = 'exact-duplicate';
        duplicateOf = exactDuplicate.id;
      } else if (accepted.length > 0) {
        const comparisons = accepted.map((item) => ({
          item,
          score: assessVariation(item.dna, candidate.dna).diversityScore,
        })).sort((left, right) => left.score - right.score);
        nearestAcceptedDiversity = comparisons[0]!.score;
        if (nearestAcceptedDiversity < minimumPairwiseDiversity) {
          reason = 'near-duplicate';
          duplicateOf = comparisons[0]!.item.id;
        }
      }
    }

    const acceptedCandidate = !reason;
    if (acceptedCandidate) accepted.push({ id: candidate.id, dna: candidate.dna, fingerprint: fingerprint! });
    decisions.push({
      id: candidate.id,
      accepted: acceptedCandidate,
      fingerprint,
      ...(reason ? { reason } : {}),
      ...(duplicateOf ? { duplicateOf } : {}),
      diversityFromBase: assessment.diversityScore,
      ...(nearestAcceptedDiversity !== undefined ? { nearestAcceptedDiversity } : {}),
      lineage,
      diagnostics: assessment.diagnostics,
    });
  }

  return {
    schemaVersion: LATENT_VARIATION_SCHEMA,
    minimumPairwiseDiversity,
    decisions,
    acceptedIds: decisions.filter((decision) => decision.accepted).map((decision) => decision.id),
  };
}
