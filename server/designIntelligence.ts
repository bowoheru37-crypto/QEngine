import {
  validateUniversalGameDNA,
  type ArtDirection,
  type AudioVisualProfile,
  type CameraProfile,
  type FeatureAxis,
  type UniversalGameDNA,
  type WeightedTag,
} from './universalGameDNA.ts';

export const DESIGN_INTELLIGENCE_SCHEMA = 'qengine.design-intelligence/v1' as const;

export interface DesignIntent {
  schemaVersion: typeof DESIGN_INTELLIGENCE_SCHEMA;
  sourceChecksum: string;
  genreMix: WeightedTag[];
  moodMix: WeightedTag[];
  experienceAxes: FeatureAxis[];
  world: UniversalGameDNA['world'];
  camera: CameraProfile;
  art: ArtDirection;
  audioVisual: AudioVisualProfile;
}
export interface DesignDiagnostic {
  severity: 'info' | 'warning' | 'error';
  code: string;
  path: string;
  message: string;
}
export interface DesignCoherenceMetrics {
  genreEntropy: number;
  moodEntropy: number;
  audioMoodOverlap: number | null;
  cameraCompleteness: number;
  artDirectionCompleteness: number;
}
export interface DesignCoherenceReport {
  validDNA: boolean;
  metrics: DesignCoherenceMetrics;
  diagnostics: DesignDiagnostic[];
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Normalize an open-ended tag mixture; no genre or mood vocabulary is hard-coded. */
function normalizeTags(tags: WeightedTag[]): WeightedTag[] {
  const total = tags.reduce((sum, tag) => sum + tag.weight, 0);
  if (total <= Number.EPSILON) return [];
  return tags.map((tag) => ({ id: tag.id, weight: tag.weight / total }));
}

/** Normalized Shannon entropy in [0, 1], used only as a diversity descriptor. */
function normalizedEntropy(tags: WeightedTag[]): number {
  const active = normalizeTags(tags).filter((tag) => tag.weight > 0);
  if (active.length <= 1) return 0;
  const entropy = -active.reduce((sum, tag) => sum + tag.weight * Math.log(tag.weight), 0);
  return clamp(entropy / Math.log(active.length), 0, 1);
}

/** Exact-tag weighted Jaccard overlap; this is not a learned semantic similarity. */
function weightedOverlap(left: WeightedTag[], right: WeightedTag[]): number {
  const a = new Map(normalizeTags(left).map((tag) => [tag.id, tag.weight]));
  const b = new Map(normalizeTags(right).map((tag) => [tag.id, tag.weight]));
  const ids = new Set([...a.keys(), ...b.keys()]);
  if (ids.size === 0) return 1;
  let intersection = 0;
  let union = 0;
  for (const id of ids) {
    intersection += Math.min(a.get(id) ?? 0, b.get(id) ?? 0);
    union += Math.max(a.get(id) ?? 0, b.get(id) ?? 0);
  }
  return union <= Number.EPSILON ? 1 : clamp(intersection / union, 0, 1);
}

/**
 * Compose a provider-neutral design brief from the canonical DNA.
 * It normalizes weighted mixes but preserves free-form IDs and every authored camera,
 * art and audio-visual detail. It does not generate assets or impose genre templates.
 */
export function composeDesignIntent(dna: UniversalGameDNA): DesignIntent {
  const validation = validateUniversalGameDNA(dna);
  if (!validation.valid) throw new TypeError(`DESIGN_DNA_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  return {
    schemaVersion: DESIGN_INTELLIGENCE_SCHEMA,
    sourceChecksum: dna.provenance.sourceChecksum,
    genreMix: normalizeTags(dna.experience.genres),
    moodMix: normalizeTags(dna.experience.moods),
    experienceAxes: clone(dna.experience.axes),
    world: clone(dna.world),
    camera: clone(dna.camera),
    art: clone(dna.art),
    audioVisual: clone(dna.audioVisual),
  };
}

/**
 * Deterministic consistency diagnostics. Advisory warnings never silently rewrite
 * creative intent; exact tag overlap is explicitly not treated as semantic understanding.
 */
export function evaluateDesignCoherence(dna: UniversalGameDNA): DesignCoherenceReport {
  const validation = validateUniversalGameDNA(dna);
  const diagnostics: DesignDiagnostic[] = validation.issues.map((issue) => ({
    severity: 'error',
    code: issue.code,
    path: issue.path,
    message: issue.message,
  }));
  if (!validation.valid) {
    return {
      validDNA: false,
      metrics: {
        genreEntropy: 0,
        moodEntropy: 0,
        audioMoodOverlap: null,
        cameraCompleteness: 0,
        artDirectionCompleteness: 0,
      },
      diagnostics,
    };
  }
  const camera = dna.camera;
  const musicMood = dna.audioVisual.music?.mood ?? [];
  const audioMoodOverlap = dna.experience.moods.length > 0 && musicMood.length > 0
    ? weightedOverlap(dna.experience.moods, musicMood)
    : null;

  if (dna.experience.genres.length === 0) diagnostics.push({
    severity: 'info', code: 'design.genre_unspecified', path: 'experience.genres',
    message: 'No genre was specified; the design remains genre-neutral.',
  });
  if (dna.experience.moods.length > 0 && musicMood.length > 0 && audioMoodOverlap === 0) diagnostics.push({
    severity: 'info', code: 'design.audio_mood_unlinked', path: 'audioVisual.music.mood',
    message: 'Music mood tags have no exact ID overlap with experience mood tags; review intentionally different naming or alignment.',
  });
  if (camera.projection === 'orthographic' && camera.fov !== undefined) diagnostics.push({
    severity: 'warning', code: 'design.orthographic_fov_ignored', path: 'camera.fov',
    message: 'FOV is generally unused by orthographic projection; confirm this value is intentional for the selected renderer.',
  });
  if (camera.projection === 'perspective' && camera.fov === undefined) diagnostics.push({
    severity: 'info', code: 'design.perspective_fov_defaulted', path: 'camera.fov',
    message: 'Perspective camera has no explicit FOV; the eventual runtime must supply a documented default.',
  });
  if (dna.art.style.length === 0) diagnostics.push({
    severity: 'info', code: 'design.art_style_unspecified', path: 'art.style',
    message: 'No art style is locked; downstream generation may explore multiple coherent directions.',
  });

  const cameraFields = [camera.view, camera.projection, camera.follow, camera.collisionAvoidance, camera.occlusionHandling];
  const cameraCompleteness = cameraFields.filter((value) => value !== undefined && value !== 'unspecified').length / cameraFields.length;
  const artFields = [dna.art.style.length > 0, (dna.art.rendering?.length ?? 0) > 0, (dna.art.palette?.length ?? 0) > 0, (dna.art.lighting?.length ?? 0) > 0, (dna.art.materials?.length ?? 0) > 0];
  const artDirectionCompleteness = artFields.filter(Boolean).length / artFields.length;

  return {
    validDNA: validation.valid,
    metrics: {
      genreEntropy: normalizedEntropy(dna.experience.genres),
      moodEntropy: normalizedEntropy(dna.experience.moods),
      audioMoodOverlap,
      cameraCompleteness: Number(cameraCompleteness.toFixed(4)),
      artDirectionCompleteness: Number(artDirectionCompleteness.toFixed(4)),
    },
    diagnostics,
  };
}
