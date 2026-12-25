import { createHash } from 'node:crypto';

export type CreativeCamera =
  | 'portrait'
  | 'full-body'
  | 'three-quarter'
  | 'isometric'
  | 'orthographic'
  | 'wide-cinematic'
  | 'macro-detail';

export type CreativePalette =
  | 'warm-analogous'
  | 'cool-analogous'
  | 'complementary'
  | 'earth-muted'
  | 'high-key-pastel'
  | 'low-key-dramatic'
  | 'limited-accent'
  | 'naturalistic';

export type CreativeLineLanguage =
  | 'clean-contour'
  | 'variable-ink'
  | 'painterly-lost-edge'
  | 'technical-precision'
  | 'expressive-gesture'
  | 'silhouette-first'
  | 'soft-edge';

export type CreativeSurface =
  | 'cel-ramp'
  | 'layered-wash'
  | 'dry-brush'
  | 'crosshatch'
  | 'soft-airbrush'
  | 'faceted-shading'
  | 'micro-detail'
  | 'flat-cutout';

export type CreativeComposition =
  | 'rule-of-thirds'
  | 'central-iconic'
  | 'diagonal-action'
  | 's-curve'
  | 'frame-within-frame'
  | 'negative-space'
  | 'golden-ratio';

export interface CreativeVariationInput {
  prompt: string;
  visualStyle?: string;
  /** Fresh per-request salt. Reuse it to replay the exact same plan. */
  seed: number;
  variationIndex: number;
}

export interface CreativeVariationPlan {
  schemaVersion: 1;
  promptFingerprint: string;
  variationId: string;
  seed: number;
  variationIndex: number;
  visualStyle: string;
  camera: CreativeCamera;
  palette: CreativePalette;
  lineLanguage: CreativeLineLanguage;
  surface: CreativeSurface;
  composition: CreativeComposition;
  artDirector: string;
  lighting: string;
  silhouette: string;
  detailDensity: string;
  constraints: string[];
  characterAsset: boolean;
  direction: string;
}

const CAMERAS: readonly CreativeCamera[] = [
  'portrait', 'full-body', 'three-quarter', 'isometric', 'orthographic', 'wide-cinematic', 'macro-detail',
];
const PALETTES: readonly CreativePalette[] = [
  'warm-analogous', 'cool-analogous', 'complementary', 'earth-muted',
  'high-key-pastel', 'low-key-dramatic', 'limited-accent', 'naturalistic',
];
const LINES: readonly CreativeLineLanguage[] = [
  'clean-contour', 'variable-ink', 'painterly-lost-edge', 'technical-precision',
  'expressive-gesture', 'silhouette-first', 'soft-edge',
];
const SURFACES: readonly CreativeSurface[] = [
  'cel-ramp', 'layered-wash', 'dry-brush', 'crosshatch',
  'soft-airbrush', 'faceted-shading', 'micro-detail', 'flat-cutout',
];
const COMPOSITIONS: readonly CreativeComposition[] = [
  'rule-of-thirds', 'central-iconic', 'diagonal-action', 's-curve',
  'frame-within-frame', 'negative-space', 'golden-ratio',
];
const DIRECTORS = [
  'form-and-gesture', 'atelier-painter', 'cinematic-worldbuilder',
  'graphic-designer', 'material-sculptor', 'architectural-draughtsperson',
] as const;
const LIGHTING = [
  'front-soft', 'side-key', 'back-rim', 'top-diffuse', 'underlight', 'environment-wrap',
] as const;
const SILHOUETTES = [
  'mass-contrast', 'graphic-shape', 'anatomical-flow',
  'architectural-rhythm', 'layered-overlap', 'negative-space',
] as const;
const DETAIL = ['sparse-focal', 'balanced', 'ornamental', 'micro-dense'] as const;

function fingerprint(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex').slice(0, 16);
}

function seedHash(value: string): number {
  return createHash('sha256').update(value, 'utf8').digest().readUInt32LE(0);
}

function pick<T>(items: readonly T[], base: number, variation: number, stride: number): T {
  return items[(base + (variation % items.length) * stride) % items.length]!;
}

function positiveMatch(prompt: string, pattern: RegExp): RegExpExecArray | null {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
  let match: RegExpExecArray | null;
  while ((match = re.exec(prompt)) !== null) {
    const prefix = prompt.slice(Math.max(0, match.index - 36), match.index);
    if (!/\b(no|not|without|exclude|tanpa|bukan|jangan)\s+(?:\w+\s+){0,3}$/i.test(prefix)) return match;
    if (re.lastIndex === match.index) re.lastIndex += 1;
  }
  return null;
}

function explicitCamera(prompt: string): CreativeCamera | undefined {
  if (/\b(isometric|isometrik)\b/i.test(prompt)) return 'isometric';
  if (/\b(orthographic|front view|side view|profile view|tampak depan|tampak samping)\b/i.test(prompt)) return 'orthographic';
  if (/\b(macro|close.?up|detail shot|close up)\b/i.test(prompt)) return 'macro-detail';
  if (/\b(full.?body|head.?to.?toe|seluruh tubuh)\b/i.test(prompt)) return 'full-body';
  if (/\b(portrait|bust|headshot|potret)\b/i.test(prompt)) return 'portrait';
  if (/\b(wide shot|establishing shot|panorama)\b/i.test(prompt)) return 'wide-cinematic';
  return undefined;
}

function extractConstraints(prompt: string): string[] {
  const result: string[] = [];
  const colors = /\b(red|blue|green|yellow|purple|pink|orange|black|white|brown|gold|silver|cyan|teal|magenta|navy|beige|cream|maroon|turquoise|merah|biru|hijau|kuning|ungu|hitam|putih|cokelat|emas|perak|jingga|nila|krem)\b/gi;
  const seenColors = new Set<string>();
  let color: RegExpExecArray | null;
  while ((color = colors.exec(prompt)) !== null && seenColors.size < 12) {
    const prefix = prompt.slice(Math.max(0, color.index - 48), color.index);
    if (/\b(no|not|without|exclude|avoid|tanpa|bukan|jangan|hindari)\s+(?:\w+\s+){0,3}$/i.test(prefix)) continue;
    const key = color[0].toLocaleLowerCase('en-US');
    if (!seenColors.has(key)) {
      seenColors.add(key);
      result.push(\`Preserve requested color: \${color[0]}.\`);
    }
  }
  const exclusions = /\b(no text|without text|no logo|without logo|no watermark|without watermark|no border|without border|transparent background|plain background|tanpa teks|tanpa logo|tanpa watermark|tanpa bingkai|tanpa latar)\b/gi;
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = exclusions.exec(prompt)) !== null && seen.size < 12) {
    const key = match[0].toLocaleLowerCase('en-US');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(\`Honor explicit exclusion: \${match[0]}.\`);
    }
  }
  return result;
}

function isCharacterAsset(prompt: string): boolean {
  return /\b(character|karakter|humanoid|hero|protagonist|npc|enemy|monster|creature|sprite|spritesheet|turnaround|walk.?cycle|game asset|asset karakter)\b/i.test(prompt);
}

/**
 * Creates a bounded visual direction plan. This is prompt orchestration, not an
 * image model: it increases controlled diversity while preserving user constraints.
 */
export function buildCreativeVariationPlan(input: CreativeVariationInput): CreativeVariationPlan {
  if (!input || typeof input.prompt !== 'string') throw new TypeError('CREATIVE_PROMPT_MUST_BE_A_STRING');
  if (!Number.isSafeInteger(input.seed) || input.seed < 0) throw new RangeError('CREATIVE_SEED_MUST_BE_A_NON_NEGATIVE_SAFE_INTEGER');
  if (!Number.isSafeInteger(input.variationIndex) || input.variationIndex < 0) {
    throw new RangeError('CREATIVE_VARIATION_INDEX_MUST_BE_A_NON_NEGATIVE_SAFE_INTEGER');
  }

  const prompt = input.prompt.normalize('NFC').slice(0, 16_384);
  const normalized = prompt.toLowerCase();
  const seed = input.seed >>> 0;
  const base = seedHash(`${normalized}|seed:${seed}`);
  const variation = input.variationIndex;
  const requestedCamera = explicitCamera(prompt);
  const camera = requestedCamera ?? pick(CAMERAS, base >>> 3, variation, 1);
  const visualStyle = (input.visualStyle?.trim() || '').slice(0, 100) ||
    positiveMatch(prompt, /\b(pixel.?art|anime|photorealistic|photoreal|realistic|watercolor|low.?poly|isometric|cyberpunk|cartoon|hand.?drawn)\b/i)?.[0] ||
    'provider-neutral art direction';
  const palette = pick(PALETTES, base >>> 7, variation, 1);
  const lineLanguage = pick(LINES, base >>> 11, variation, 1);
  const surface = pick(SURFACES, base >>> 15, variation, 1);
  const composition = pick(COMPOSITIONS, base >>> 19, variation, 1);
  const artDirector = pick(DIRECTORS, base >>> 5, variation, 1);
  const lighting = pick(LIGHTING, base >>> 9, variation, 1);
  const silhouette = pick(SILHOUETTES, base >>> 13, variation, 1);
  const detailDensity = pick(DETAIL, base >>> 17, variation, 1);
  const constraints = extractConstraints(prompt);
  const characterAsset = isCharacterAsset(prompt);
  const promptFingerprint = fingerprint(normalized);
  const variationId = fingerprint(`${promptFingerprint}:${seed}:${variation}`);

  const characterDirective = characterAsset
    ? [
        'CHARACTER CONSTRUCTION: use gesture and line-of-action first; establish a Loomis cranial sphere, brow/centerline orientation, jaw wedge, ribcage and pelvis masses, shoulder/hip counter-tilt, limb joint landmarks, believable weight-bearing and negative-space silhouette.',
        'ANATOMY CROSS-CHECK: reconcile Loomis head units, Asaro facial planes, Reilly rhythm flow, Bridgman structural masses, Hampton landmarks and muscle origin/insertion. Keep anatomy plausible; do not treat named methods as a substitute for observation or reference.',
        'GAME-READY TURNAROUND: create eight distinct yaw views in this fixed order: front, front-right 3/4, right profile, rear-right 3/4, back, rear-left 3/4, left profile, front-left 3/4. Keep identity, proportions, costume, material response, scale, lighting and ground contact consistent across views.',
        'CAMERA STUDIES ARE SEPARATE FROM YAW: provide orthographic front/side/rear references for modeling plus clearly labeled perspective studies at eye-level, high-angle, low-angle and isometric. Do not distort the canonical turnaround by changing camera elevation between its eight direction cells.',
        'SPRITE ATLAS: use equal-size cells, consistent pivot and baseline, no cell overlap, no cropped extremities, transparent or explicitly requested background, and metadata mapping direction to cell coordinates. Keep animation pose/action consistent across all eight directions.',
      ].join('\n')
    : '';

  const direction = [
    `CREATIVE VARIATION ${variationId}: vary the visual solution for this generation, not the requested subject.`,
    `Art style: ${visualStyle}; camera: ${camera}; palette: ${palette}; line language: ${lineLanguage}; surface: ${surface}; composition: ${composition}.`,
    `Art direction: ${artDirector}; lighting: ${lighting}; silhouette: ${silhouette}; detail density: ${detailDensity}.`,
    "Preserve the user's subject, action, named entities, explicit colors, framing and exclusions. Never randomize hard constraints.",
    ...constraints,
    characterDirective,
  ].filter(Boolean).join('\n');

  return {
    schemaVersion: 1,
    promptFingerprint,
    variationId,
    seed,
    variationIndex: variation,
    visualStyle,
    camera,
    palette,
    lineLanguage,
    surface,
    composition,
    artDirector,
    lighting,
    silhouette,
    detailDensity,
    constraints,
    characterAsset,
    direction,
  };
}
