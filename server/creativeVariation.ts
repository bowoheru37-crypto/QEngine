import { createHash } from 'node:crypto';
import { isPromptClauseNegatedAt, positivePromptMatch } from '../src/lib/promptSemantics';
import { buildConstructiveDrawingPlan, type RecommendedConstructionMode } from '../src/lib/constructiveDrawing';
import { EIGHT_DIRECTION_VIEWS, OFFLINE_CAMERA_STUDY_VIEWS, type CameraDirectionName, type OfflineCameraStudyPreset } from '../src/lib/cameraDirections';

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
  id: CameraDirectionName;
  label: string;
  yawDeg: typeof EIGHT_DIRECTION_VIEWS[number]['azimuthDeg'];
  camera: 'orthographic';
}

export interface CharacterCameraStudy {
  id: OfflineCameraStudyPreset['id'];
  projection: OfflineCameraStudyPreset['projection'];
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
  recommendedConstructionMode: RecommendedConstructionMode;
  silhouetteChecks: readonly string[];
  materialChecks: readonly string[];
  directionViews: readonly CharacterDirectionView[];
  cameraStudies: readonly CharacterCameraStudy[];
}

export type ArtStyleFamily = 'photorealistic' | 'semi-realistic' | 'anime' | 'pixel-art' | 'watercolor' | 'hand-painted' | 'low-poly' | 'stylized-3d' | 'isometric' | 'comic-ink' | 'dark-fantasy' | 'vector-flat' | 'clay-toon' | 'adaptive';

export interface ArtStyleProfile {
  family: ArtStyleFamily;
  palette: CreativePalette;
  lineLanguage: CreativeLineLanguage;
  surface: CreativeSurface;
  renderingGuidance: string;
  formGuidance: string;
  edgeGuidance: string;
  materialGuidance: string;
  qualityChecks: readonly string[];
}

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
  artStyleProfile: ArtStyleProfile;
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
const ART_STYLE_PROFILES: ReadonlyArray<{ pattern: RegExp; profile: ArtStyleProfile }> = [
  { pattern: /^(?!.*semi.?real).*?(?:photoreal|photo.?real|realism|realistic)/i, profile: {
    family: 'photorealistic', palette: 'naturalistic', lineLanguage: 'technical-precision', surface: 'micro-detail',
    renderingGuidance: 'Use physically plausible light, coherent lens response and believable material microstructure.',
    formGuidance: 'Respect observed anatomy, gravity, scale and perspective; construct primary forms before detail.',
    edgeGuidance: 'Reserve crisp edges for focal detail; use natural edge falloff elsewhere.',
    materialGuidance: 'Separate base color, roughness, metallic, normal and opacity; do not bake lighting into reusable albedo.',
    qualityChecks: ['anatomical and perspective plausibility', 'material response matches physical scale', 'no oversharpened micro-detail'],
  }},
  { pattern: /semi.?real|stylized realism/i, profile: {
    family: 'semi-realistic', palette: 'naturalistic', lineLanguage: 'variable-ink', surface: 'soft-airbrush',
    renderingGuidance: 'Combine believable volume and material cues with simplified, deliberately designed shapes.',
    formGuidance: 'Use Loomis and Bridgman construction while selectively exaggerating silhouette and facial readability.',
    edgeGuidance: 'Use controlled hard focal edges and softer secondary transitions.',
    materialGuidance: 'Keep material families distinct but simplify microtexture for game-scale readability.',
    qualityChecks: ['readable thumbnail silhouette', 'consistent stylization across anatomy and props', 'clear focal hierarchy'],
  }},
  { pattern: /anime|manga|cel.?shad|toon|cartoon/i, profile: {
    family: 'anime', palette: 'complementary', lineLanguage: 'variable-ink', surface: 'cel-ramp',
    renderingGuidance: 'Use intentional contour hierarchy, designed facial features and discrete cel-shadow groups.',
    formGuidance: 'Preserve the chosen head-unit ratio; simplify anatomy without breaking joints or pose mechanics.',
    edgeGuidance: 'Keep outer contours decisive, vary interior line weight and avoid noisy sketch marks.',
    materialGuidance: 'Represent materials through consistent value bands instead of photorealistic texture noise.',
    qualityChecks: ['face and eye placement consistent across views', 'shadow bands follow form', 'stable line weight'],
  }},
  { pattern: /pixel.?art|8.?bit|16.?bit/i, profile: {
    family: 'pixel-art', palette: 'limited-accent', lineLanguage: 'clean-contour', surface: 'flat-cutout',
    renderingGuidance: 'Use deliberate pixel clusters, controlled palette, integer-scale forms and no subpixel blur.',
    formGuidance: 'Construct readable masses on the target pixel grid; simplify anatomy to the selected resolution.',
    edgeGuidance: 'Use stepped contours with intentional cluster rhythm; avoid isolated noisy pixels.',
    materialGuidance: 'Encode material separation with palette ramps and cluster shape, not smooth gradients.',
    qualityChecks: ['consistent pixel grid', 'limited coherent palette', 'silhouette readable at native resolution'],
  }},
  { pattern: /water.?colou?r|gouache|cat air/i, profile: {
    family: 'watercolor', palette: 'warm-analogous', lineLanguage: 'painterly-lost-edge', surface: 'layered-wash',
    renderingGuidance: 'Use transparent washes, pigment blooms, layered value masses and selective paper texture.',
    formGuidance: 'Establish gesture and large value groups before soft transitions and pigment accents.',
    edgeGuidance: 'Vary lost, found and soft edges; retain crisp edges only at focal landmarks.',
    materialGuidance: 'Keep wash texture subordinate to form and avoid uniform digital noise.',
    qualityChecks: ['clear value grouping', 'intentional lost-and-found edges', 'no muddy color mixtures'],
  }},
  { pattern: /hand.?paint|painted.?texture|painterly|brush.?paint/i, profile: {
    family: 'hand-painted', palette: 'warm-analogous', lineLanguage: 'painterly-lost-edge', surface: 'dry-brush',
    renderingGuidance: 'Use designed brush shapes, painted light and shadow, grouped texture and deliberate color variation.',
    formGuidance: 'Build large readable planes first; brushwork should describe volume rather than obscure it.',
    edgeGuidance: 'Vary edge sharpness by focal importance and plane change.',
    materialGuidance: 'Paint material cues with restrained directional strokes and consistent texel density.',
    qualityChecks: ['brushwork follows form', 'consistent painted lighting', 'texture does not overwhelm silhouette'],
  }},
  { pattern: /low.?poly|faceted|polygonal/i, profile: {
    family: 'low-poly', palette: 'limited-accent', lineLanguage: 'clean-contour', surface: 'faceted-shading',
    renderingGuidance: 'Use intentional planar facets, restrained polygon count and clear value breaks.',
    formGuidance: 'Prioritize primary masses, readable joints and silhouette over decorative topology.',
    edgeGuidance: 'Use crisp plane intersections and avoid accidental shading seams.',
    materialGuidance: 'Use a compact material set and stable normals; do not simulate detail with excessive geometry.',
    qualityChecks: ['facets reinforce form', 'no broken normals or shading seams', 'polygon budget suits target device'],
  }},
  { pattern: /stylized.?3d|3d.?stylized|stylized game art/i, profile: {
    family: 'stylized-3d', palette: 'warm-analogous', lineLanguage: 'clean-contour', surface: 'faceted-shading',
    renderingGuidance: 'Use appealing sculpted proportions, clean bevels, controlled gradients and cohesive stylized lighting.',
    formGuidance: 'Apply Loomis/Bridgman structure where appropriate, then simplify and exaggerate consistently.',
    edgeGuidance: 'Protect the outer silhouette; use bevel highlights only where they clarify shape.',
    materialGuidance: 'Use readable PBR ranges with simplified roughness and restrained texture frequency.',
    qualityChecks: ['consistent exaggeration across assets', 'clean neutral-light silhouette', 'mobile-friendly geometry and materials'],
  }},
  { pattern: /isometric|isometrik/i, profile: {
    family: 'isometric', palette: 'earth-muted', lineLanguage: 'clean-contour', surface: 'flat-cutout',
    renderingGuidance: 'Use stable orthographic isometric projection, consistent axis angles and modular forms.',
    formGuidance: 'Keep verticals consistent and construct objects from shared grid-aligned volumes.',
    edgeGuidance: 'Maintain clean contact edges and avoid perspective convergence.',
    materialGuidance: 'Use consistent light direction across modular pieces.',
    qualityChecks: ['shared projection across assets', 'ground contacts align to grid', 'no perspective drift'],
  }},
  { pattern: /comic|graphic.?novel|ink.?drawing|inked/i, profile: {
    family: 'comic-ink', palette: 'complementary', lineLanguage: 'variable-ink', surface: 'crosshatch',
    renderingGuidance: 'Use confident contour design, purposeful hatching and graphic value masses.',
    formGuidance: 'Use gesture and anatomical landmarks to keep action clear beneath stylized contours.',
    edgeGuidance: 'Prioritize silhouette and focal line weight; keep hatching directional and sparse.',
    materialGuidance: 'Describe materials with line pattern and value grouping rather than photo texture.',
    qualityChecks: ['line hierarchy supports focal point', 'hatching follows volume', 'critical forms remain separated'],
  }},
  { pattern: /dark.?fantasy|grimdark|gothic/i, profile: {
    family: 'dark-fantasy', palette: 'low-key-dramatic', lineLanguage: 'painterly-lost-edge', surface: 'dry-brush',
    renderingGuidance: 'Use restrained saturation, dramatic value grouping, atmospheric depth and selective luminous accents.',
    formGuidance: 'Keep anatomy and prop construction legible beneath costume complexity and mood.',
    edgeGuidance: 'Lose non-focal edges into atmosphere while protecting gameplay silhouettes.',
    materialGuidance: 'Separate dark metals, leather, stone and cloth through distinct roughness and highlights.',
    qualityChecks: ['gameplay forms visible in dark values', 'accent colors have hierarchy', 'materials distinguishable'],
  }},
  { pattern: /vector|flat.?design|flat.?color/i, profile: {
    family: 'vector-flat', palette: 'limited-accent', lineLanguage: 'clean-contour', surface: 'flat-cutout',
    renderingGuidance: 'Use clean geometric paths, flat color regions and a consistent stroke policy.',
    formGuidance: 'Reduce subjects to a small hierarchy of geometric masses and recognizable negative spaces.',
    edgeGuidance: 'Keep curves smooth and corners intentional.',
    materialGuidance: 'Represent materials through shape and color blocks rather than texture maps.',
    qualityChecks: ['clean path joins', 'consistent stroke system', 'legible at small UI scale'],
  }},
  { pattern: /clay|claymation|toy.?like|cute.?3d/i, profile: {
    family: 'clay-toon', palette: 'high-key-pastel', lineLanguage: 'soft-edge', surface: 'soft-airbrush',
    renderingGuidance: 'Use rounded sculptural forms, soft studio lighting and tactile but controlled surface response.',
    formGuidance: 'Favor clear primary masses and friendly proportions while preserving structural connections.',
    edgeGuidance: 'Use soft transitions but keep contact and silhouette edges readable.',
    materialGuidance: 'Use matte or satin response with subtle roughness variation; avoid plastic glare.',
    qualityChecks: ['rounded forms remain structurally clear', 'soft light preserves silhouette', 'restrained highlights'],
  }},
];

const ADAPTIVE_ART_STYLE_PROFILE: ArtStyleProfile = {
  family: 'adaptive', palette: 'naturalistic', lineLanguage: 'clean-contour', surface: 'soft-airbrush',
  renderingGuidance: 'Choose one coherent rendering language from the brief and keep it consistent across all assets.',
  formGuidance: 'Construct primary masses and perspective before secondary details.',
  edgeGuidance: 'Use a clear focal edge hierarchy and preserve gameplay silhouette readability.',
  materialGuidance: 'Separate material identity from lighting and avoid baking shadows into reusable textures.',
  qualityChecks: ['style consistency', 'clear silhouette', 'coherent value and color hierarchy'],
};

/** Resolve a named art style into a reusable, testable rendering contract. */
export function resolveArtStyleProfile(style: string): ArtStyleProfile {
  const normalized = typeof style === 'string' ? style.normalize('NFC').trim().slice(0, 120) : '';
  const match = normalized ? ART_STYLE_PROFILES.find((entry) => entry.pattern.test(normalized)) : undefined;
  const profile = match?.profile ?? ADAPTIVE_ART_STYLE_PROFILE;
  return { ...profile, qualityChecks: [...profile.qualityChecks] };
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

function explicitCamera(prompt: string): CreativeCamera | undefined {
  const candidates: ReadonlyArray<readonly [RegExp, CreativeCamera]> = [
    [/\b(isometric|isometrik)\b/i, 'isometric'],
    [/\b(orthographic|front view|side view|profile view|tampak depan|tampak samping)\b/i, 'orthographic'],
    [/\b(macro|close.?up|detail shot|close up)\b/i, 'macro-detail'],
    [/\b(full.?body|head.?to.?toe|seluruh tubuh)\b/i, 'full-body'],
    [/\b(portrait|bust|headshot|potret)\b/i, 'portrait'],
    [/\b(wide shot|establishing shot|panorama)\b/i, 'wide-cinematic'],
  ];
  return candidates.find(([pattern]) => positivePromptMatch(prompt, pattern))?.[1];
}

function extractConstraints(prompt: string): string[] {
  const result: string[] = [];
  const colors = /\b(red|blue|green|yellow|purple|pink|orange|black|white|brown|gold|silver|cyan|teal|magenta|navy|beige|cream|maroon|turquoise|merah|biru|hijau|kuning|ungu|hitam|putih|cokelat|emas|perak|jingga|nila|krem)\b/gi;
  const seenColors = new Set<string>();
  let color: RegExpExecArray | null;
  while ((color = colors.exec(prompt)) !== null && seenColors.size < 12) {
    if (isPromptClauseNegatedAt(prompt, color.index, 48)) continue;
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
  return rules.find(([pattern]) => positivePromptMatch(prompt, pattern) !== null)?.[1] ?? 'general';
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
  return rules.find(([pattern]) => positivePromptMatch(prompt, pattern) !== null)?.[1] ?? 'general';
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
    const matches = patterns.map((pattern) => positivePromptMatch(prompt, pattern)?.[0]).filter(Boolean);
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
  return positivePromptMatch(prompt, /\b(character|karakter|humanoid|hero|protagonist|npc|enemy|monster|creature|warrior|knight|paladin|samurai|archer|mage|wizard|soldier|villager|zombie|skeleton|android|robot|assassin|ranger|guardian|walk.?cycle|turnaround|tokoh|pahlawan|ksatria|pendekar)\b/i) !== null;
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
  const variation = input.variationIndex;
  const visualStyle = (input.visualStyle?.trim() || '').slice(0, 100) ||
    positivePromptMatch(prompt, /\b(pixel.?art|8.?bit|16.?bit|anime|manga|photorealistic|photoreal|realistic|semi.?realistic|watercolor|gouache|hand.?painted|painterly|low.?poly|isometric|cyberpunk|cartoon|stylized.?3d|dark.?fantasy|comic|vector|claymation)\b/i)?.[0] ||
    'provider-neutral art direction';
  const base = seedHash(`${normalized}|style:${visualStyle.toLowerCase()}|genre:${genre}|role:${assetRole}|seed:${seed}`);
  const requestedCamera = explicitCamera(prompt);
  const camera = requestedCamera ?? pick(CAMERAS, base >>> 3, variation, 1);
  const artStyleProfile = resolveArtStyleProfile(visualStyle);
  const palette = artStyleProfile.family !== 'adaptive' ? artStyleProfile.palette : pick(PALETTES, base >>> 7, variation, 1);
  const lineLanguage = artStyleProfile.family !== 'adaptive' ? artStyleProfile.lineLanguage : pick(LINES, base >>> 11, variation, 1);
  const surface = artStyleProfile.family !== 'adaptive' ? artStyleProfile.surface : pick(SURFACES, base >>> 15, variation, 1);
  const composition = pick(COMPOSITIONS, base >>> 19, variation, 1);
  const artDirector = pick(DIRECTORS, base >>> 5, variation, 1);
  const lighting = pick(LIGHTING, base >>> 9, variation, 1);
  const silhouette = pick(SILHOUETTES, base >>> 13, variation, 1);
  const detailDensity = pick(DETAIL, base >>> 17, variation, 1);
  const constraints = extractConstraints(prompt);
  const semanticSignals = extractSemanticSignals(prompt);
  const characterAsset = isCharacterAsset(prompt, assetRole);
  const drawingPlan = characterAsset
    ? buildConstructiveDrawingPlan(`${prompt}\n${visualStyle}`, (seed + Math.imul(variation + 1, 0x9e3779b1)) >>> 0)
    : null;
  const metrics = drawingPlan?.loomisMetrics;
  const characterConstruction: CharacterConstructionProfile | null = drawingPlan && metrics ? {
    methodStack: drawingPlan.masterMethods.map((method) => {
      const methodName = method.match(/Loomis|Vilppu|Hogarth|Reilly|Asaro|Bridgman|Hampton|Bargue|Notan|Gurney|Robertson|Ching/i)?.[0] ?? 'Drawing';
      return `${methodName}: ${method}`;
    }),
    headUnits: metrics.headUnits,
    lineOfAction: metrics.lineOfActionKind,
    cranialYawDeg: metrics.cranialYawDeg,
    cranialPitchDeg: metrics.cranialPitchDeg,
    jawWedgeRatio: metrics.jawWedgeRatio,
    ribcageTiltDeg: metrics.ribcageTiltDeg,
    pelvisCounterTiltDeg: metrics.pelvisCounterTiltDeg,
    shoulderToPelvisRatio: metrics.shoulderToPelvisRatio,
    notanTargetLightRatio: metrics.notanTargetLightRatio,
    goldenRatioFocalX: metrics.goldenRatioFocalX,
    goldenRatioFocalY: metrics.goldenRatioFocalY,
    recommendedConstructionMode: metrics.recommendedConstructionMode,
    silhouetteChecks: drawingPlan.validationChecks,
    materialChecks: [drawingPlan.materialResponseGuide, drawingPlan.lightingOpticsGuide],
    directionViews: EIGHT_DIRECTION_VIEWS.map((view) => ({
      id: view.direction,
      label: view.label.replace(/ · \d+°$/, ''),
      yawDeg: view.azimuthDeg,
      camera: 'orthographic' as const,
    })),
    cameraStudies: OFFLINE_CAMERA_STUDY_VIEWS.map((study) => ({
      id: study.id,
      projection: study.projection,
      elevationDeg: study.elevation,
      yawDeg: study.yaw,
    })),
  } : null;
  const promptFingerprint = fingerprint(normalized);
  const variationId = fingerprint(`${promptFingerprint}:${visualStyle.toLowerCase()}:${genre}:${assetRole}:${seed}:${variation}`);

  const characterDirective = drawingPlan && characterConstruction && metrics
    ? [
        `CHARACTER CONSTRUCTION: start with a Loomis cranial sphere, brow/centerline orientation and jaw wedge; then follow the shared constructive drawing plan: ${drawingPlan.promptGuidance}`,
        `ANATOMY CROSS-CHECK: ${characterConstruction.methodStack.join('; ')}. Inspect ${drawingPlan.photorealismProfile.anatomyLandmarks.slice(0, 10).join(', ')}.`,
        `STRUCTURED 8-DIRECTION YAW (orthographic, shared elevation): ${characterConstruction.directionViews.map((view) => `${view.id}=${view.yawDeg}deg${view.id === 'front-right' ? ' (front-right 3/4)' : ''}`).join(', ')}.`,
        `SEPARATE CAMERA STUDIES: ${characterConstruction.cameraStudies.map((study) => `${study.id} [${study.projection}, yaw ${study.yawDeg}deg, elevation ${study.elevationDeg}deg]`).join('; ')}; eye-level, high-angle, low-angle and isometric remain separate from the yaw views.`,
        'SPRITE ATLAS: use equal-size cells, consistent pivot and baseline, no cell overlap, no cropped extremities, transparent or explicitly requested background, and metadata mapping direction to cell coordinates. Keep animation pose/action consistent across all eight directions.',
        `CONSTRUCTION METRICS: ${metrics.headUnits} head-units; jaw wedge ${metrics.jawWedgeRatio}; line-of-action ${metrics.lineOfActionKind}; cranial yaw/pitch ${metrics.cranialYawDeg}/${metrics.cranialPitchDeg}deg; ribcage tilt ${metrics.ribcageTiltDeg}deg / pelvis counter-tilt ${metrics.pelvisCounterTiltDeg}deg; shoulder/pelvis ratio ${metrics.shoulderToPelvisRatio}; Notan light mass ${Math.round(metrics.notanTargetLightRatio * 100)}%; Golden-Ratio focal anchor (${metrics.goldenRatioFocalX}, ${metrics.goldenRatioFocalY}); recommended method ${metrics.recommendedConstructionMode}.`,
        ...(drawingPlan.photorealismProfile.enabled
          ? [`PHOTOREALISM CHECKS: ${drawingPlan.photorealismProfile.constructionPasses.join(' -> ')}; material channels ${drawingPlan.photorealismProfile.materialChannels.join(', ')}; evidence boundary=${drawingPlan.photorealismProfile.evidenceBoundary}. These are production constraints, not a guarantee of model fidelity.`]
          : ['Preserve the requested stylization; do not force photorealistic anatomy or materials.']),
      ].join('\n')
    : '';

  const direction = [
    `GAMEPLAY GENRE: ${genre}. Shape visual language, readability and encounter affordances for this genre.`,
    assetRoleDirective(assetRole),
    `CREATIVE VARIATION ${variationId}: vary the visual solution for this generation, not the requested subject.`,
    `Art style: ${visualStyle} [family: ${artStyleProfile.family}]; camera: ${camera}; palette: ${palette}; line language: ${lineLanguage}; surface: ${surface}; composition: ${composition}.`,
    `ART STYLE PROFILE: ${artStyleProfile.renderingGuidance} FORM: ${artStyleProfile.formGuidance} EDGES: ${artStyleProfile.edgeGuidance} MATERIALS: ${artStyleProfile.materialGuidance}`,
    `STYLE QUALITY GATES: ${artStyleProfile.qualityChecks.join('; ')}.`,
    'STYLE COHERENCE: rendering technique, edge treatment and surface response must reinforce the requested style; do not mix incompatible pixel, cel, watercolor and photoreal rendering conventions.',
    `Art direction: ${artDirector}; lighting: ${lighting}; silhouette: ${silhouette}; detail density: ${detailDensity}.`,
    "Preserve the user's subject, action, named entities, explicit colors, framing and exclusions. Never randomize hard constraints.",
    ...constraints,
    ...(semanticSignals.length ? [`SEMANTIC FEATURES: ${semanticSignals.join('; ')}. Use these concrete details to shape the asset rather than treating them as metadata only.`] : []),
    characterDirective,
  ].filter(Boolean).join('\n');

  return {
    schemaVersion: 1,
    promptFingerprint,
    variationId,
    seed,
    variationIndex: variation,
    visualStyle,
    artStyleProfile,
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
