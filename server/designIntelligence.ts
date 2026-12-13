import {
  validateUniversalGameDNA,
  type ArtDirection,
  type AudioVisualProfile,
  type CrossModalEvent,
  type PresentationChannel,
  type CameraProfile,
  type FeatureAxis,
  type UniversalGameDNA,
  type WeightedTag,
} from './universalGameDNA.ts';

export const DESIGN_INTELLIGENCE_SCHEMA = 'qengine.design-intelligence/v1' as const;
export const DESIGN_PROMPT_EXPORT_SCHEMA = 'qengine.design-prompt-exports/v1' as const;

export interface DesignAssetPromptExport {
  kind: 'image' | 'audio';
  status: 'prepared' | 'insufficient-source-material';
  prompt: string | null;
  sourcePaths: string[];
  providerCapability: 'not-evaluated';
  targetCapabilityStatus: 'not-declared' | 'declared-unsupported';
  unsupportedTargetCapabilities: string[];
  warnings: string[];
}
export interface DesignPromptExports {
  schemaVersion: typeof DESIGN_PROMPT_EXPORT_SCHEMA;
  sourceChecksum: string;
  image: DesignAssetPromptExport;
  audio: DesignAssetPromptExport;
  artifactGenerated: false;
}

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
  crossModalEventCount: number;
  unresolvedCrossModalCueCount: number;
}
export interface DesignCoherenceReport {
  validDNA: boolean;
  metrics: DesignCoherenceMetrics;
  diagnostics: DesignDiagnostic[];
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function cleanPromptValue(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}
function formatPromptTags(tags: WeightedTag[]): string {
  return normalizeTags(tags)
    .map((tag) => `${cleanPromptValue(tag.id)} (${(tag.weight * 100).toFixed(1)}%)`)
    .join(', ');
}
function formatCrossModalEvents(
  events: CrossModalEvent[] | undefined,
  allowedChannels: readonly PresentationChannel[]
): string | undefined {
  const lines = (events ?? []).flatMap((event) => {
    const cues = event.cues.filter((cue) => allowedChannels.includes(cue.channel)).map((cue) => {
      const details = [
        cue.intensity === undefined ? '' : `intensity ${cue.intensity}`,
        cue.durationMs === undefined ? '' : `${cue.durationMs} ms`,
      ].filter(Boolean);
      return `${cue.channel}: ${cue.action}${details.length ? ` (${details.join(', ')})` : ''}`;
    });
    return cues.length ? [`${event.id} on ${event.trigger}: ${cues.join('; ')}`] : [];
  });
  return lines.length ? lines.join(' | ') : undefined;
}

function createAssetPromptExport(
  kind: 'image' | 'audio',
  dna: UniversalGameDNA,
  entries: Array<{ path: string; label: string; value: string | undefined; primary?: boolean }>
): DesignAssetPromptExport {
  const lines: string[] = [];
  const sourcePaths: string[] = [];
  let hasPrimaryMaterial = false;
  for (const entry of entries) {
    if (!entry.value?.trim()) continue;
    lines.push(`${entry.label}: ${cleanPromptValue(entry.value)}`);
    sourcePaths.push(entry.path);
    if (entry.primary !== false) hasPrimaryMaterial = true;
  }
  const pattern = kind === 'image'
    ? /(image|render|camera|vfx|texture|shader|material|canvas|3d|mesh)/i
    : /(audio|music|sound|voice|caption|spatial)/i;
  const unsupportedTargetCapabilities = dna.runtime.capabilities
    .filter((capability) => capability.status === 'unsupported' && pattern.test(capability.id))
    .map((capability) => capability.id);
  const warnings = [
    'This is a text prompt export only; no image/audio asset has been generated and no provider was called.',
    'Provider capability and output quality have not been evaluated.',
  ];
  if (!hasPrimaryMaterial) warnings.push('The Game DNA does not contain enough explicit source material for this asset prompt.');
  if (unsupportedTargetCapabilities.length > 0) {
    warnings.push('The selected runtime explicitly marks related capabilities unsupported: ' + unsupportedTargetCapabilities.join(', ') + '.');
  }
  return {
    kind,
    status: hasPrimaryMaterial ? 'prepared' : 'insufficient-source-material',
    prompt: hasPrimaryMaterial ? lines.join('\n') : null,
    sourcePaths,
    providerCapability: 'not-evaluated',
    targetCapabilityStatus: unsupportedTargetCapabilities.length > 0 ? 'declared-unsupported' : 'not-declared',
    unsupportedTargetCapabilities,
    warnings,
  };
}

/**
 * Export deterministic image/audio prompt text from explicit Game DNA fields.
 * These are provider-neutral instructions, not generated assets or a live provider
 * capability check. Unsupported target declarations are surfaced without overriding intent.
 */
export function composeDesignPromptExports(dna: UniversalGameDNA): DesignPromptExports {
  const validation = validateUniversalGameDNA(dna);
  if (!validation.valid) throw new TypeError(`DESIGN_DNA_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  const characters = dna.characters.flatMap((character) => {
    const details = [
      character.role,
      character.archetype,
      formatPromptTags(character.traits ?? []),
    ].filter((value) => Boolean(value?.trim()));
    return details.length > 0 ? [`${character.id}: ${details.join('; ')}`] : [];
  });
  const imageEntries = [
    { path: 'identity.name', label: 'Game', value: dna.identity.name, primary: false },
    { path: 'identity.summary', label: 'Concept', value: dna.identity.summary, primary: false },
    { path: 'identity.pillars', label: 'Identity pillars', value: dna.identity.pillars.join(', '), primary: false },
    { path: 'experience.genres', label: 'Genre composition', value: formatPromptTags(dna.experience.genres), primary: false },
    { path: 'experience.moods', label: 'Experience moods', value: formatPromptTags(dna.experience.moods), primary: false },
    { path: 'world.setting', label: 'World setting', value: dna.world.setting },
    { path: 'world.themes', label: 'World themes', value: dna.world.themes?.join(', ') },
    { path: 'camera', label: 'Camera', value: dna.camera.view === 'unspecified' && dna.camera.projection === 'unspecified'
      ? undefined : [dna.camera.view, dna.camera.projection, dna.camera.fov === undefined ? '' : `FOV ${dna.camera.fov}`, dna.camera.follow ?? ''].filter(Boolean).join(', ') },
    { path: 'art.style', label: 'Art styles', value: formatPromptTags(dna.art.style) },
    { path: 'art.rendering', label: 'Rendering', value: dna.art.rendering ? formatPromptTags(dna.art.rendering) : undefined },
    { path: 'art.palette', label: 'Palette', value: dna.art.palette?.join(', ') },
    { path: 'art.lighting', label: 'Lighting', value: dna.art.lighting?.join(', ') },
    { path: 'art.materials', label: 'Materials', value: dna.art.materials?.join(', ') },
    { path: 'art.visualHierarchy', label: 'Visual hierarchy', value: dna.art.visualHierarchy?.join(', ') },
    { path: 'art.consistencyNotes', label: 'Style consistency', value: dna.art.consistencyNotes?.join('; ') },
    { path: 'characters', label: 'Character visual direction', value: characters.join(' | ') },
    { path: 'audioVisual.vfx', label: 'Visual effects', value: dna.audioVisual.vfx ? formatPromptTags(dna.audioVisual.vfx) : undefined },
    { path: 'audioVisual.events', label: 'Synchronized visual cues', value: formatCrossModalEvents(dna.audioVisual.events, ['camera', 'vfx', 'lighting']) },
    { path: 'runtime.dimension', label: 'Target dimension', value: dna.runtime.dimension === 'unspecified' ? undefined : dna.runtime.dimension },
  ];
  const audioEntries = [
    { path: 'identity.name', label: 'Game', value: dna.identity.name, primary: false },
    { path: 'identity.summary', label: 'Concept context', value: dna.identity.summary, primary: false },
    { path: 'experience.moods', label: 'Player experience moods', value: formatPromptTags(dna.experience.moods) },
    { path: 'experience.pacing', label: 'Pacing', value: dna.experience.pacing },
    { path: 'audioVisual.music.mood', label: 'Music moods', value: dna.audioVisual.music?.mood ? formatPromptTags(dna.audioVisual.music.mood) : undefined },
    { path: 'audioVisual.music.adaptiveLayers', label: 'Adaptive music layers', value: dna.audioVisual.music?.adaptiveLayers === undefined ? undefined : String(dna.audioVisual.music.adaptiveLayers) },
    { path: 'audioVisual.ambience', label: 'Ambience', value: dna.audioVisual.ambience?.join(', ') },
    { path: 'audioVisual.soundEffects', label: 'Sound effects', value: dna.audioVisual.soundEffects?.join(', ') },
    { path: 'audioVisual.voice', label: 'Voice', value: dna.audioVisual.voice
      ? [dna.audioVisual.voice.enabled ? 'enabled' : 'disabled', dna.audioVisual.voice.style, dna.audioVisual.voice.localization?.join(', ')].filter(Boolean).join('; ') : undefined },
    { path: 'audioVisual.spatialAudio', label: 'Spatial audio', value: dna.audioVisual.spatialAudio },
    { path: 'audioVisual.synchronizationEvents', label: 'Audio-visual synchronization events', value: dna.audioVisual.synchronizationEvents?.join(', ') },
    { path: 'audioVisual.events', label: 'Synchronized audio cues', value: formatCrossModalEvents(dna.audioVisual.events, ['music', 'ambience', 'sound-effect', 'voice']) },
  ];
  return {
    schemaVersion: DESIGN_PROMPT_EXPORT_SCHEMA,
    sourceChecksum: dna.provenance.sourceChecksum,
    image: createAssetPromptExport('image', dna, imageEntries),
    audio: createAssetPromptExport('audio', dna, audioEntries),
    artifactGenerated: false,
  };
}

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
        crossModalEventCount: 0,
        unresolvedCrossModalCueCount: 0,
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

  const crossModalEvents = dna.audioVisual.events ?? [];
  let unresolvedCrossModalCueCount = 0;
  const hasChannelSource = (channel: PresentationChannel): boolean => {
    switch (channel) {
      case 'camera': return camera.view !== 'unspecified' || camera.projection !== 'unspecified';
      case 'music': return Boolean(dna.audioVisual.music);
      case 'ambience': return Boolean(dna.audioVisual.ambience?.length);
      case 'sound-effect': return Boolean(dna.audioVisual.soundEffects?.length);
      case 'voice': return dna.audioVisual.voice?.enabled === true;
      case 'vfx': return Boolean(dna.audioVisual.vfx?.length);
      case 'lighting': return Boolean(dna.art.lighting?.length);
    }
  };
  crossModalEvents.forEach((event, eventIndex) => event.cues.forEach((cue, cueIndex) => {
    if (!hasChannelSource(cue.channel)) {
      unresolvedCrossModalCueCount += 1;
      diagnostics.push({
        severity: 'warning',
        code: 'design.cross_modal_source_missing',
        path: `audioVisual.events[${eventIndex}].cues[${cueIndex}]`,
        message: `The ${cue.channel} cue has no corresponding authored source declaration; add the source or mark the cue as intentionally external.`,
      });
    }
  }));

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
      crossModalEventCount: crossModalEvents.length,
      unresolvedCrossModalCueCount,
    },
    diagnostics,
  };
}
