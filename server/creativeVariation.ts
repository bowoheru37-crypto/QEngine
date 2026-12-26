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

export interface CharacterDirectionView {
  id: 'front' | 'front-right' | 'right' | 'rear-right' | 'back' | 'rear-left' | 'left' | 'front-left';
  label: string;
  yawDeg: 0 | 45 | 90 | 135 | 180 | 225 | 270 | 315;
  camera: 'orthographic';
}

export interface CharacterCameraStudy {
  id: 'front-ortho' | 'side-ortho' | 'rear-ortho' | 'eye-level' | 'high-angle' | 'low-angle' | 'isometric';
  projection: 'orthographic' | 'perspective';
  elevationDeg: number;
  yawDeg: number;
}

export interface CharacterConstructionProfile {
  methodStack: readonly string[];
  headUnits: number;
  lineOfAction: 'C' | 'S' | 'I';
  cranialYawDeg: number;
  cranialPitchDeg: number;
  jawWedgeRatio: number;
  ribcageTiltDeg: number;
  pelvisCounterTiltDeg: number;
  shoulderToPelvisRatio: number;
  notanTargetLightRatio: number;
  goldenRatioFocalX: number;
  goldenRatioFocalY: number;
  recommendedConstructionMode: 'loomis' | 'bridgman' | 'reilly' | 'asaro' | 'vilppu' | 'hogarth';
  silhouetteChecks: readonly string[];
  materialChecks: readonly string[];
  directionViews: readonly CharacterDirectionView[];
  cameraStudies: readonly CharacterCameraStudy[];
}

const CHARACTER_DIRECTION_VIEWS: readonly CharacterDirectionView[] = [
  { id: 'front', label: 'Front', yawDeg: 0, camera: 'orthographic' },
  { id: 'front-right', label: 'Front-right 3/4', yawDeg: 45, camera: 'orthographic' },
  { id: 'right', label: 'Right profile', yawDeg: 90, camera: 'orthographic' },
  { id: 'rear-right', label: 'Rear-right 3/4', yawDeg: 135, camera: 'orthographic' },
  { id: 'back', label: 'Back', yawDeg: 180, camera: 'orthographic' },
  { id: 'rear-left', label: 'Rear-left 3/4', yawDeg: 225, camera: 'orthographic' },
  { id: 'left', label: 'Left profile', yawDeg: 270, camera: 'orthographic' },
  { id: 'front-left', label: 'Front-left 3/4', yawDeg: 315, camera: 'orthographic' },
];

const CHARACTER_CAMERA_STUDIES: readonly CharacterCameraStudy[] = [
  { id: 'front-ortho', projection: 'orthographic', elevationDeg: 0, yawDeg: 0 },
  { id: 'side-ortho', projection: 'orthographic', elevationDeg: 0, yawDeg: 90 },
  { id: 'rear-ortho', projection: 'orthographic', elevationDeg: 0, yawDeg: 180 },
  { id: 'eye-level', projection: 'perspective', elevationDeg: 0, yawDeg: 35 },
  { id: 'high-angle', projection: 'perspective', elevationDeg: 35, yawDeg: 35 },
  { id: 'low-angle', projection: 'perspective', elevationDeg: -25, yawDeg: 35 },
  { id: 'isometric', projection: 'orthographic', elevationDeg: 35.264, yawDeg: 45 },
];

export interface CreativeVariationInput {
  prompt: string;
  visualStyle?: string;
  /** Explicit gameplay genre; included in variation identity and art direction. */
  genre?: string;
  /** Explicit target asset role; included in variation identity and task-specific constraints. */
  assetRole?: string;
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
  genre: string;
  assetRole: string;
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
  semanticSignals: string[];
  characterAsset: boolean;
  characterConstruction: CharacterConstructionProfile | null;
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

/** Keep randomly explored rendering dimensions coherent with an explicitly requested art style. */
function styleOverrides(style: string): {
  palette?: CreativePalette;
  lineLanguage?: CreativeLineLanguage;
  surface?: CreativeSurface;
} {
  const value = style.toLocaleLowerCase('en-US');
  if (/photo.?real|photoreal|realistic|realism/.test(value)) {
    return { palette: 'naturalistic', lineLanguage: 'technical-precision', surface: 'micro-detail' };
  }
  if (/pixel.?art|pixel art/.test(value)) {
    return { palette: 'limited-accent', lineLanguage: 'clean-contour', surface: 'flat-cutout' };
  }
  if (/watercolor|watercolour|cat air/.test(value)) {
    return { palette: 'warm-analogous', lineLanguage: 'painterly-lost-edge', surface: 'layered-wash' };
  }
  if (/cel.?shad|anime|toon|cartoon/.test(value)) {
    return { palette: 'complementary', lineLanguage: 'variable-ink', surface: 'cel-ramp' };
  }
  if (/low.?poly|faceted/.test(value)) {
    return { palette: 'limited-accent', lineLanguage: 'clean-contour', surface: 'faceted-shading' };
  }
  if (/pencil|charcoal|ink sketch|cross.?hatch/.test(value)) {
    return { palette: 'earth-muted', lineLanguage: 'expressive-gesture', surface: 'crosshatch' };
  }
  return {};
}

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
    if (!/\b(no|not|without|exclude|avoid|tanpa|bukan|jangan|hindari)\s+(?:\w+\s+){0,3}$/i.test(prefix)) return match;
    if (re.lastIndex === match.index) re.lastIndex += 1;
  }
  return null;
}

function explicitCamera(prompt: string): CreativeCamera | undefined {
  const candidates: ReadonlyArray<readonly [RegExp, CreativeCamera]> = [
    [/\b(isometric|isometrik)\b/i, 'isometric'],
    [/\b(orthographic|front view|side view|profile view|tampak depan|tampak samping)\b/i, 'orthographic'],
    [/\b(macro|close.?up|detail shot|close up)\b/i, 'macro-detail'],
    [/\b(full.?body|head.?to.?toe|seluruh tubuh)\b/i, 'full-body'],
    [/\b(portrait|bust|headshot|potret)\b/i, 'portrait'],
    [/\b(wide shot|establishing shot|panorama)\b/i, 'wide-cinematic'],
  ];
  return candidates.find(([pattern]) => positiveMatch(prompt, pattern))?.[1];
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
      result.push(`Preserve requested color: ${color[0]}.`);
    }
  }
  const exclusions = /\b(no text|without text|no logo|without logo|no watermark|without watermark|no border|without border|transparent background|plain background|tanpa teks|tanpa logo|tanpa watermark|tanpa bingkai|tanpa latar)\b/gi;
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = exclusions.exec(prompt)) !== null && seen.size < 12) {
    const key = match[0].toLocaleLowerCase('en-US');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(`Honor explicit exclusion: ${match[0]}.`);
    }
  }
  return result;
}

function inferCreativeGenre(prompt: string): string {
  const rules: ReadonlyArray<readonly [RegExp, string]> = [
    [/\b(horror|survival horror|hantu|horor)\b/i, 'horror'],
    [/\b(rpg|role.?playing|fantasy quest)\b/i, 'rpg'],
    [/\b(platformer|platform game|side.?scroll)\b/i, 'platformer'],
    [/\b(puzzle|match.?3|logic game)\b/i, 'puzzle'],
    [/\b(strategy|tower defense|tactical)\b/i, 'strategy'],
    [/\b(racing|racer|balapan)\b/i, 'racing'],
    [/\b(shooter|fps|tps|bullet hell)\b/i, 'shooter'],
    [/\b(simulation|simulator|farming sim)\b/i, 'simulation'],
    [/\b(survival|crafting|roguelike)\b/i, 'survival'],
    [/\b(adventure|exploration|petualangan)\b/i, 'adventure'],
    [/\b(action|combat|fighting|beat.?em.?up)\b/i, 'action'],
  ];
  return rules.find(([pattern]) => positiveMatch(prompt, pattern) !== null)?.[1] ?? 'general';
}

function inferAssetRole(prompt: string): string {
  const rules: ReadonlyArray<readonly [RegExp, string]> = [
    [/\b(hud|heads.?up display|ui overlay)\b/i, 'hud'],
    [/\b(spritesheet|sprite sheet|sprite atlas|atlas)\b/i, 'spritesheet'],
    [/\b(sprite|sprites|game icon|collectible icon)\b/i, 'sprite'],
    [/\b(character|karakter|humanoid|hero|protagonist|npc|enemy|monster|creature)\b/i, 'character'],
    [/\b(parallax|background layer)\b/i, 'parallax'],
    [/\b(tile.?set|tileset|seamless tile)\b/i, 'tile'],
    [/\b(texture|pbr material|albedo|roughness map)\b/i, 'texture'],
    [/\b(vfx|particle|visual effect)\b/i, 'vfx'],
    [/\b(mesh|3d model|gltf|glb)\b/i, 'mesh'],
    [/\b(shader)\b/i, 'shader'],
    [/\b(audio|sound effect|music|soundtrack)\b/i, 'audio'],
    [/\b(video|cinematic|cutscene)\b/i, 'video'],
    [/\b(prop|item|weapon|furniture|object)\b/i, 'prop'],
    [/\b(scene|environment|level|map|world)\b/i, 'scene'],
    [/\b(web|website|landing page)\b/i, 'web'],
  ];
  return rules.find(([pattern]) => positiveMatch(prompt, pattern) !== null)?.[1] ?? 'general';
}


/**
 * Extracts concrete, bounded semantic signals from a brief. These are added
 * to the art-direction prompt so different subjects, environments and actions
 * change the actual conditioning text, not just a fingerprint/variation ID.
 * This is deliberately rule-based and transparent; it is not an LLM parser.
 */
function extractSemanticSignals(prompt: string): string[] {
  const groups: ReadonlyArray<readonly [string, RegExp[]]> = [
    ['environment', [/\b(forest|woodland|jungle|hutan|rimba)\b/i, /\b(city|urban|metropolis|kota|perkotaan)\b/i, /\b(ruins|temple|castle|dungeon|reruntuhan|kuil|kastil|gua)\b/i, /\b(ocean|underwater|sea|laut|samudra|bawah laut)\b/i, /\b(desert|dune|gurun|padang pasir)\b/i, /\b(space|cosmic|galaxy|planet|angkasa|galaksi)\b/i, /\b(mountain|cliff|mountainous|gunung|tebing)\b/i]],
    ['atmosphere', [/\b(moonlit|moonlight|moonlit|rembulan|cahaya bulan)\b/i, /\b(glowing|bioluminescent|luminous|bercahaya|berpendar)\b/i, /\b(fog|mist|kabut|berkabut)\b/i, /\b(rain|storm|hujan|badai)\b/i, /\b(snow|snowfall|salju|bersalju)\b/i, /\b(sunrise|dawn|sunset|dusk|fajar|senja)\b/i, /\b(night|nighttime|malam)\b/i, /\b(daylight|daytime|siang)\b/i]],
    ['action', [/\b(run|running|sprint|berlari)\b/i, /\b(jump|jumping|leap|melompat)\b/i, /\b(attack|fighting|combat|menyerang|bertarung)\b/i, /\b(cast|casting|spell|magic|merapal|sihir)\b/i, /\b(sneak|stealth|menyelinap)\b/i, /\b(idle|standing|berdiri|diam)\b/i, /\b(dance|dancing|menari)\b/i]],
    ['material', [/\b(crystal|crystalline|kristal)\b/i, /\b(wood|wooden|kayu)\b/i, /\b(metal|metallic|steel|iron|logam|besi)\b/i, /\b(stone|rock|marble|batu|marmer)\b/i, /\b(glass|glasslike|kaca)\b/i, /\b(leather|kulit)\b/i, /\b(cloth|fabric|silk|kain|sutra)\b/i]],
    ['visual treatment', [/\b(pixel.?art|pixel art)\b/i, /\b(photorealistic|photoreal|realistic|realisme)\b/i, /\b(hand.?painted|painted|lukisan|dilukis tangan)\b/i, /\b(low.?poly|low poly)\b/i, /\b(watercolor|cat air)\b/i, /\b(cel.?shaded|cel shading|anime)\b/i]],
  ];
  const signals: string[] = [];
  for (const [category, patterns] of groups) {
    const matches = patterns.map((pattern) => positiveMatch(prompt, pattern)?.[0]).filter(Boolean);
    const unique = [...new Set(matches.map((value) => value!.toLocaleLowerCase('en-US')))];
    if (unique.length) signals.push(`${category}: ${unique.join(', ')}`);
  }
  return signals;
}

function assetRoleDirective(role: string): string {
  const directives: Record<string, string> = {
    character: 'ASSET ROLE: character; prioritize readable anatomy, silhouette, identity, pivot, consistent costume and animation-ready separation.',
    scene: 'ASSET ROLE: scene; prioritize playable-space composition, navigation landmarks, collision-readable ground plane and layered depth.',
    prop: 'ASSET ROLE: prop; isolate one reusable object with scale cues, clean silhouette, origin/pivot and material separation.',
    hud: 'ASSET ROLE: HUD; prioritize legibility at phone scale, safe areas, contrast, touch targets and non-overlapping hierarchy.',
    parallax: 'ASSET ROLE: parallax; separate depth layers with stable ordering, matching horizon and loop-safe edges.',
    sprite: 'ASSET ROLE: sprite; isolate one independently reusable sprite with a clear silhouette, transparent padding, stable origin/pivot and target-scale readability. Do not impose humanoid anatomy unless the subject is a character.',
    spritesheet: 'ASSET ROLE: spritesheet; use equal-size non-overlapping cells, consistent pivots, transparent padding and frame metadata. Keep per-frame identity and atlas metadata explicit.',
    tile: 'ASSET ROLE: tile; enforce seamless opposite edges, stable texel density and no visible seams.',
    texture: 'ASSET ROLE: texture; separate albedo, roughness, metallic, normal and ambient-occlusion intent; preserve material scale.',
    vfx: 'ASSET ROLE: VFX; use clear temporal staging, consistent frame bounds, readable alpha and no clipped particles.',
    mesh: 'ASSET ROLE: mesh; prioritize watertight topology where applicable, scale, normals, UVs and export validation.',
    shader: 'ASSET ROLE: shader; preserve target shading model, bounded complexity and mobile-friendly instruction cost.',
    audio: 'ASSET ROLE: audio; define sample rate, channel layout, loudness headroom, loop points and transient clarity.',
    video: 'ASSET ROLE: video; define shot continuity, frame cadence, motion direction, duration and codec constraints.',
    web: 'ASSET ROLE: web; prioritize responsive layout, accessible contrast, semantic structure and touch ergonomics.',
    general: 'ASSET ROLE: general reusable asset; keep scope explicit and output independently reusable.',
  };
  return directives[role] ?? directives.general!;
}

function isCharacterAsset(prompt: string, assetRole: string): boolean {
  // A sprite is a representation format, not proof that its subject is humanoid.
  // Only explicit character/creature intent or a resolved character role enables
  // Loomis/anatomy guidance; coins, icons, props and tiles must not inherit it.
  if (assetRole === 'character') return true;
  return positiveMatch(prompt, /\b(character|karakter|humanoid|hero|protagonist|npc|enemy|monster|creature|warrior|knight|paladin|samurai|archer|mage|wizard|soldier|villager|zombie|skeleton|android|robot|assassin|ranger|guardian|walk.?cycle|turnaround|tokoh|pahlawan|ksatria|pendekar)\b/i) !== null;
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
  const genre = (input.genre?.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 48) || inferCreativeGenre(prompt));
  const assetRole = (input.assetRole?.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 48) || inferAssetRole(prompt));
  const seed = input.seed >>> 0;
  const base = seedHash(`${normalized}|genre:${genre}|role:${assetRole}|seed:${seed}`);
  const variation = input.variationIndex;
  const requestedCamera = explicitCamera(prompt);
  const camera = requestedCamera ?? pick(CAMERAS, base >>> 3, variation, 1);
  const visualStyle = (input.visualStyle?.trim() || '').slice(0, 100) ||
    positiveMatch(prompt, /\b(pixel.?art|anime|photorealistic|photoreal|realistic|watercolor|low.?poly|isometric|cyberpunk|cartoon|hand.?drawn)\b/i)?.[0] ||
    'provider-neutral art direction';
  const style = styleOverrides(visualStyle);
  const palette = style.palette ?? pick(PALETTES, base >>> 7, variation, 1);
  const lineLanguage = style.lineLanguage ?? pick(LINES, base >>> 11, variation, 1);
  const surface = style.surface ?? pick(SURFACES, base >>> 15, variation, 1);
  const composition = pick(COMPOSITIONS, base >>> 19, variation, 1);
  const artDirector = pick(DIRECTORS, base >>> 5, variation, 1);
  const lighting = pick(LIGHTING, base >>> 9, variation, 1);
  const silhouette = pick(SILHOUETTES, base >>> 13, variation, 1);
  const detailDensity = pick(DETAIL, base >>> 17, variation, 1);
  const constraints = extractConstraints(prompt);
  const semanticSignals = extractSemanticSignals(prompt);
  const characterAsset = isCharacterAsset(prompt, assetRole);
  const chibi = positiveMatch(prompt, /\b(chibi|cute|mini|super.?deformed|mungil)\b/i) !== null;
  const heroic = positiveMatch(prompt, /\b(heroic|warrior|knight|paladin|samurai|titan|champion|ksatria|pendekar)\b/i) !== null;
  const slender = positiveMatch(prompt, /\b(slender|elf|graceful|slim|dancer|archer|mage|wizard|ramping)\b/i) !== null;
  const heavy = positiveMatch(prompt, /\b(heavy|tank|golem|brute|colossus|giant|raksasa)\b/i) !== null;
  const dynamicPose = positiveMatch(prompt, /\b(run|running|jump|jumping|dash|attack|leap|dance|dancing|fight|action|berlari|melompat|menyerang|menari)\b/i) !== null;
  const constructionHeadUnits = chibi ? 4.2 : heroic ? 8 : slender ? 7.8 : heavy ? 7 : 7.5;
  const constructionYaw = positiveMatch(prompt, /\b(profile|side view|tampak samping)\b/i) ? 90
    : positiveMatch(prompt, /\b(front view|frontal|straight on|tampak depan)\b/i) ? 0 : 25;
  const constructionPitch = positiveMatch(prompt, /\b(low.?angle|worm|hero shot|looking up)\b/i) ? 14
    : positiveMatch(prompt, /\b(high.?angle|bird|top.?down|looking down)\b/i) ? -14 : 0;
  const constructionShape = positiveMatch(prompt, /\b(chibi|cute|mini|super.?deformed|mungil|round|friendly|bubble)\b/i)
    ? 'circle'
    : positiveMatch(prompt, /\b(assassin|ninja|blade|razor|fierce|predator|spike|demon)\b/i)
      ? 'triangle'
      : 'square';
  const jawWedgeRatio = constructionShape === 'triangle' ? 0.62 : constructionShape === 'circle' ? 0.78 : 0.88;
  const tiltSign = (base & 1) === 0 ? 1 : -1;
  const ribcageTiltDeg = tiltSign * (dynamicPose ? 9 : 4);
  const pelvisCounterTiltDeg = -Math.round(ribcageTiltDeg * 0.78);
  const notanTargetLightRatio = positiveMatch(prompt, /\b(dark|noir|chiaroscuro|shadow|moonlit|night|horror|malam|gelap|dungeon)\b/i)
    ? 0.36
    : positiveMatch(prompt, /\b(bright|pastel|daylight|sunny|cheerful|snow|holy|cerah|siang)\b/i) ? 0.62 : 0.48;
  const facingLeft = positiveMatch(prompt, /\b(left-facing|facing left|turning left|left profile|tampak kiri|menghadap kiri)\b/i) !== null;
  const goldenRatioFocalX = facingLeft ? 0.618 : 0.382;
  const goldenRatioFocalY = positiveMatch(prompt, /\b(face|head|portrait|bust|wajah|kepala|potret)\b/i) ? 0.382 : 0.618;
  const recommendedConstructionMode: CharacterConstructionProfile['recommendedConstructionMode'] =
    positiveMatch(prompt, /\b(asaro|photoreal\w*|hyperreal\w*|realistic|pbr)\b/i) ? 'asaro'
      : positiveMatch(prompt, /\b(loomis|portrait|face|head|wajah|kepala)\b/i) ? 'loomis'
        : positiveMatch(prompt, /\b(reilly|anime|manga|chibi)\b/i) ? 'reilly'
          : positiveMatch(prompt, /\b(bridgman|foreshorten|hand|hands|foreshortening)\b/i) ? 'bridgman'
            : positiveMatch(prompt, /\b(hogarth|muscle|muscular|dynamic anatomy)\b/i) ? 'hogarth'
              : dynamicPose ? 'vilppu' : 'loomis';
  const characterConstruction: CharacterConstructionProfile | null = characterAsset ? {
    methodStack: [
      'Vilppu: gesture, line of action and weight-bearing',
      'Loomis: cranial sphere, centerline, brow line, jaw wedge and head-unit proportions',
      'Reilly: rhythmic facial flow and anatomical rhythm',
      'Bridgman: interlocking structural masses and limb block construction',
      'Asaro: planar head and form-plane transitions',
      'Hampton: anatomical landmarks, muscle groups and insertion logic',
      'Bargue: comparative proportion, value grouping and edge control',
      'Notan and five-value study: readable light/shadow grouping',
    ],
    headUnits: constructionHeadUnits,
    lineOfAction: dynamicPose ? 'S' : 'I',
    cranialYawDeg: constructionYaw,
    cranialPitchDeg: constructionPitch,
    jawWedgeRatio,
    ribcageTiltDeg,
    pelvisCounterTiltDeg,
    shoulderToPelvisRatio: heavy ? 1.2 : slender ? 1.05 : heroic ? 1.35 : 1.15,
    notanTargetLightRatio,
    goldenRatioFocalX,
    goldenRatioFocalY,
    recommendedConstructionMode,
    silhouetteChecks: [
      'Read the outer silhouette at thumbnail size before adding interior detail.',
      'Check negative spaces between arms, torso and legs.',
      'Keep center of gravity over the support polygon for the chosen pose.',
      'Verify overlap, foreshortening and limb attachment at every view.',
    ],
    materialChecks: [
      'Separate base color, roughness, metallic response, normal detail and ambient occlusion.',
      'Keep key/fill/rim lighting direction and exposure consistent across turnaround views.',
      'Use physically plausible skin, cloth, leather, wood and metal response; do not apply one shader to every material.',
    ],
    directionViews: CHARACTER_DIRECTION_VIEWS,
    cameraStudies: CHARACTER_CAMERA_STUDIES,
  } : null;
  const promptFingerprint = fingerprint(normalized);
  const variationId = fingerprint(`${promptFingerprint}:${genre}:${assetRole}:${seed}:${variation}`);

  const characterDirective = characterAsset
    ? [
        'CHARACTER CONSTRUCTION: use gesture and line-of-action first; establish a Loomis cranial sphere, brow/centerline orientation, jaw wedge, ribcage and pelvis masses, shoulder/hip counter-tilt, limb joint landmarks, believable weight-bearing and negative-space silhouette.',
        'ANATOMY CROSS-CHECK: reconcile Loomis head units, Asaro facial planes, Reilly rhythm flow, Bridgman structural masses, Hampton landmarks and muscle origin/insertion. Keep anatomy plausible; do not treat named methods as a substitute for observation or reference.',
        'GAME-READY TURNAROUND: create eight distinct yaw views in this fixed order: front, front-right 3/4, right profile, rear-right 3/4, back, rear-left 3/4, left profile, front-left 3/4. Keep identity, proportions, costume, material response, scale, lighting and ground contact consistent across views.',
        'CAMERA STUDIES ARE SEPARATE FROM YAW: provide orthographic front/side/rear references for modeling plus clearly labeled perspective studies at eye-level, high-angle, low-angle and isometric. Do not distort the canonical turnaround by changing camera elevation between its eight direction cells.',
        'SPRITE ATLAS: use equal-size cells, consistent pivot and baseline, no cell overlap, no cropped extremities, transparent or explicitly requested background, and metadata mapping direction to cell coordinates. Keep animation pose/action consistent across all eight directions.',
        'CAMERA MATRIX: keep the eight yaw views orthographic and at identical elevation; create separate orthographic front/side/rear sheets and perspective eye-level/high-angle/low-angle studies. Isometric is a separate projection, not a substitute for a yaw direction.',
        `CONSTRUCTION METRICS: ${constructionHeadUnits} head-units; jaw wedge ${jawWedgeRatio}; line-of-action ${dynamicPose ? 'S' : 'I'}; ribcage tilt ${ribcageTiltDeg}deg / pelvis counter-tilt ${pelvisCounterTiltDeg}deg; shoulder/pelvis ratio ${characterConstruction?.shoulderToPelvisRatio ?? 1.15}; Notan light mass ${Math.round(notanTargetLightRatio * 100)}%; Golden-Ratio focal anchor (${goldenRatioFocalX}, ${goldenRatioFocalY}); recommended method ${recommendedConstructionMode}. Preserve facial centerline, cranial pitch/yaw, joint landmarks and weight-bearing.`,
        'PHOTOREALISM CHECKS: use reference-led anatomy and material response, coherent light transport, roughness/metalness separation, contact shadows, ambient occlusion, edge hierarchy and controlled depth of field. These are production constraints, not a guarantee of model fidelity.',
      ].join('\n')
    : '';

  const direction = [
    `GAMEPLAY GENRE: ${genre}. Shape visual language, readability and encounter affordances for this genre.`,
    assetRoleDirective(assetRole),
    `CREATIVE VARIATION ${variationId}: vary the visual solution for this generation, not the requested subject.`,
    `Art style: ${visualStyle}; camera: ${camera}; palette: ${palette}; line language: ${lineLanguage}; surface: ${surface}; composition: ${composition}.`,
    'STYLE COHERENCE: rendering technique, edge treatment and surface response must reinforce the requested style; do not mix incompatible pixel, cel, watercolor and photoreal rendering conventions.',
    `Art direction: ${artDirector}; lighting: ${lighting}; silhouette: ${silhouette}; detail density: ${detailDensity}.`,
    "Preserve the user's subject, action, named entities, explicit colors, framing and exclusions. Never randomize hard constraints.",
    ...constraints,
    ...(semanticSignals.length ? [`SEMANTIC FEATURES: ${semanticSignals.join('; ')}. Use these concrete details to shape the asset rather than treating them as metadata only.`] : []),
    ...(characterConstruction ? [
      `STRUCTURED 8-DIRECTION YAW (orthographic, shared elevation): ${characterConstruction.directionViews.map((view) => `${view.id}=${view.yawDeg}deg`).join(', ')}.`,
      `SEPARATE CAMERA STUDIES: ${characterConstruction.cameraStudies.map((study) => `${study.id} [${study.projection}, yaw ${study.yawDeg}deg, elevation ${study.elevationDeg}deg]`).join('; ')}.`,
      `CONSTRUCTION: ${characterConstruction.headUnits} head-units; ${characterConstruction.lineOfAction}-curve gesture; cranial yaw ${characterConstruction.cranialYawDeg}deg, pitch ${characterConstruction.cranialPitchDeg}deg.`,
    ] : []),
    characterDirective,
  ].filter(Boolean).join('\n');

  return {
    schemaVersion: 1,
    promptFingerprint,
    variationId,
    seed,
    variationIndex: variation,
    visualStyle,
    genre,
    assetRole,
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
    semanticSignals,
    characterAsset,
    characterConstruction,
    direction,
  };
}
