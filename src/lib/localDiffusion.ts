/**
 * Zero-provider-fee image generation through a user-owned local stable-diffusion.cpp server.
 * This module never falls back to a public inference endpoint and never sends API keys.
 */

import { buildConstructiveDrawingPlan } from './constructiveDrawing';
import { CAMERA_VIEW_PRESETS, type CameraViewPreset } from './cameraDirections';
import { createCreativeSeed32, hashString32 } from './proceduralRefinement';
import { hasPositivePromptMatch } from './promptSemantics';
import { base64ToBytes, bytesToBase64, MAX_SINGLE_ASSET_BYTES } from './gameAssets';
import { VISUAL_LEXICON, buildNegative, getVisualRoleTags, isVisualTagNegated, matchesPositiveVisualTag, resolveVisualPreset, selectVisualTerms, type VisualTier } from './visualLexicon.ts';

export type LocalDiffusionAssetRole = 'scene' | 'character' | 'prop' | 'hud' | 'parallax' | 'texture' | 'sprite' | 'spritesheet' | 'tile' | 'atlas' | 'vfx';

export const LOCAL_DIFFUSION_CAMERA_VIEWS = CAMERA_VIEW_PRESETS;

export type LocalDiffusionCameraView = CameraViewPreset;

function getCameraDirective(view: LocalDiffusionCameraView): string {
  return LOCAL_DIFFUSION_CAMERA_VIEWS.find((camera) => camera.value === view)?.directive
    ?? LOCAL_DIFFUSION_CAMERA_VIEWS[1].directive;
}

const LOCAL_DIFFUSION_ROLE_DIRECTIVES: Record<LocalDiffusionAssetRole, string> = {
  scene: 'Create a game environment background with deliberate playable-space composition, clear foreground/midground/background depth, coherent horizon and camera, no HUD overlay.',
  character: 'Create one full-body game character, centered with the complete silhouette visible, coherent anatomy and consistent costume details, neutral readable pose, no extra characters and no cropped limbs. Preserve explicit body proportions and stylization; do not force realistic anatomy onto chibi or deliberately stylized subjects. For multi-view work, preserve one identity ledger: face, hair part, scars, costume fasteners, equipment, palette, scale and ground pivot must remain stable; preserve anatomical left/right asymmetry and never mirror a view to fake a camera turn. Held props stay in the same anatomical hand with visible grip contact. Avoid extra limbs/digits, fused hands, broken attachments and inconsistent costume details.',
  prop: 'Create one distinct game prop, fully visible and isolated, centered in the selected camera view, readable silhouette, believable material and scale, no duplicate objects.',
  hud: 'Create a polished game HUD interface asset with clean alignment, readable hierarchy, crisp edges, consistent spacing and restrained visual effects. Keep icons legible at 32 pixels, use consistent stroke/fill weight, preserve nine-slice-safe borders where applicable, and leave localizable text areas blank unless exact copy is requested.',
  parallax: 'Create one game parallax background layer with an explicit depth role, wide composition, consistent horizon and lighting, and clear silhouette separation. Keep objects within their assigned layer; align horizontal edges only when a looping layer is requested. No foreground characters or HUD elements.',
  texture: 'Create a seamless, tileable PBR-ready game texture or material surface with uniform stochastic detail and no distinctive repeating hero motif. Use edge-matched details, even texel density, controlled roughness cues and even nondirectional lighting; no perspective, lighting gradients, text, border or isolated object. The texture must survive a real 2x2 repeat without visible seams or tone bands.',
  sprite: 'Create one game-ready 2D sprite with a clean readable silhouette, consistent pivot, stable pixel scale and baseline, complete uncropped subject, crisp edges and no unintended shadow outside the sprite bounds. Use transparency by default; use exactly solid #FF00FF only when a downstream chroma-key extraction is explicitly requested.',
  spritesheet: 'Create a tightly aligned game spritesheet on a strict equal-cell grid with exactly the requested frame count and no extra or missing frames. Every cell must have identical dimensions; keep the complete subject inside its own cell with stable bounding box, scale, pivot, baseline, lighting and identity. Preserve chronological action order and a plausible last-to-first loop closure when looping is requested. For one-pose eight-direction turnarounds, use a 4-column by 2-row grid in this exact order: front, front-right, right, rear-right, back, rear-left, left, front-left. If both directions and animation are requested, keep direction and time as separate axes; never substitute camera studies for animation frames. Keep wide projectiles and detached effects in separate sheets. Use transparency by default; use exactly solid #FF00FF only when chroma-key extraction is explicitly requested. No labels, borders, cell dividers, gaps or overlap.',
  tile: 'Create a seamless top-down or requested-projection game tile with uniform stochastic detail and no unique landmark that becomes conspicuous when repeated. All four edges must match; use even lighting and texel density, with no directional shadow, perspective distortion, border, text or isolated object. The tile must survive a real 2x2 repeat without visible seams or tone bands.',
  atlas: 'Create a game-ready texture or sprite atlas with a strict evenly spaced grid, exact requested cell count, consistent cell dimensions, clean transparent gutters, stable pivots and no overlap, labels or cropped content. Preserve requested UV/frame grouping as a clear regular layout and keep detached wide effects separate.',
  vfx: 'Create a game VFX sprite-sheet study with a clear chronological frame-by-frame progression, consistent canvas and pivot, transparent background, particles and trails contained inside their intended cells, no labels and no overlap. Preserve the requested effect trajectory and loop closure where applicable; keep the effect readable at small mobile-game display sizes.',
};


const LOCAL_COMPOSITION_VARIATIONS = [
  'use a restrained asymmetrical balance with one clear focal anchor and deliberate negative space',
  'arrange secondary forms in a diagonal rhythm while keeping the primary silhouette unmistakable',
  'use layered depth bands and controlled overlap to guide the eye toward the gameplay focal area',
  'cluster secondary forms with an open silhouette zone and a readable path through the composition',
  'use a radial secondary rhythm around the main subject without changing its scale or pose',
  'use staggered visual rhythm and restrained foreground framing without obscuring the subject',
] as const;

const LOCAL_LIGHTING_VARIATIONS = [
  'broad soft key light with restrained fill and natural highlight roll-off',
  'directional side key with readable form shadows and controlled reflected bounce',
  'subtle rim separation with balanced ambient fill; keep highlights away from important facial features',
  'diffuse overcast illumination with gentle value transitions and low glare',
  'warm key and cool fill separation with saturation reserved for focal accents',
  'soft top key with restrained contact shadows and material-appropriate specular response',
] as const;

const LOCAL_SURFACE_VARIATIONS = [
  'cluster micro-detail near functional and focal transitions while keeping broad surfaces calm',
  'use subtle material breakup and varied roughness only where physically plausible',
  'place fine edge wear at contact points and structural intersections, not uniformly across the asset',
  'use controlled organic irregularity that follows the underlying form and growth direction',
  'reinforce seams, panel breaks and material boundaries without adding new accessories',
  'use a restrained patina and scale variation; avoid repeated procedural stamps and high-frequency noise',
] as const;

const LOCAL_TILE_DISTRIBUTION_VARIATIONS = [
  'distribute small motifs uniformly with no central hero object or directional flow',
  'use balanced fine-grain clusters with consistent density at all four edges',
  'vary micro-pattern scale gradually while keeping the texture statistically uniform',
  'use sparse and dense micro-clusters in a balanced field with no isolated focal motif',
] as const;

const LOCAL_LINE_LANGUAGE_VARIATIONS = [
  'use clean controlled contours with selective line-weight changes at focal edges',
  'use variable ink weight and lost edges to separate near and far forms',
  'use painterly lost-and-found edges with a few crisp structural accents',
  'use precise technical contours and restrained internal linework',
  'use expressive gesture-led strokes while keeping anatomy and silhouette readable',
  'prioritize a strong outer silhouette and simplify secondary internal marks',
  'use soft edge transitions with minimal hard outlines except at focal boundaries',
] as const;

const LOCAL_ART_DIRECTOR_VARIATIONS = [
  'form-and-gesture direction: prioritize clear construction, rhythm and believable weight',
  'atelier-painter direction: organize value masses, edge control and material transitions',
  'cinematic-worldbuilder direction: establish atmosphere, scale cues and a readable focal story',
  'graphic-designer direction: simplify shape hierarchy, contrast and negative space',
  'material-sculptor direction: make surface response follow the underlying three-dimensional form',
  'architectural-draughtsperson direction: emphasize structural rhythm, proportion and perspective',
] as const;

const LOCAL_SILHOUETTE_VARIATIONS = [
  'mass contrast: separate primary, secondary and background shapes with clear value groups',
  'graphic shape language: use simple distinctive masses without changing subject identity',
  'anatomical flow: align limb, torso and gesture contours with believable form direction',
  'architectural rhythm: repeat structural masses with controlled spacing and scale',
  'layered overlap: establish depth through deliberate overlap without hiding required forms',
  'negative-space design: keep gaps between important forms distinct and readable',
] as const;

const LOCAL_DETAIL_DENSITY_VARIATIONS = [
  'sparse focal detail: reserve the finest detail for one or two important areas',
  'balanced detail: distribute detail according to material and visual hierarchy',
  'ornamental detail: concentrate decorative motifs at structural and costume boundaries',
  'micro-dense detail: add fine controlled surface information without noisy uniform texture',
] as const;

const LOCAL_ROLE_INVARIANTS: Record<LocalDiffusionAssetRole, string> = {
  scene: 'Keep playable paths, landmark readability, horizon and foreground/midground/background order coherent; do not add HUD.',
  character: 'Lock identity, anatomy, pose, silhouette, costume structure, held props, handedness and asymmetric identity markers across views; add no limbs or accessories.',
  prop: 'Keep exactly one isolated object with the same functional silhouette, scale, material identity and pivot.',
  hud: 'Keep UI hierarchy, text regions, safe areas, touch targets and non-overlapping control positions fixed.',
  parallax: 'Preserve depth-layer order, horizon, scroll direction and loop-safe boundaries.',
  texture: 'Prefer nondirectional illumination and preserve texel density and seamless 2x2 edge statistics; if the brief explicitly requires directional light, retain it and require a visual seam check.',
  sprite: 'Preserve the complete silhouette, transparent bounds, pixel scale, baseline and pivot.',
  spritesheet: 'Preserve exact frame count, equal cell grid, action timing, character identity, per-frame scale and pivot; keep direction and time as separate axes.',
  tile: 'Preserve edge-matched seamlessness on all four sides, uniform texel density and 2x2 repeat safety; if the brief explicitly requires directional light, retain it and require a visual seam check.',
  atlas: 'Preserve cell dimensions, transparent gutters, padding, pivots and non-overlapping atlas bounds.',
  vfx: 'Preserve temporal order, trajectory, pivot and frame bounds; keep particles and trails inside their intended cells.',
};

/**
 * Seeded art-direction exploration supplements sampler noise with controlled prompt
 * variation. It never changes a camera preset and skips dimensions explicitly specified
 * by the brief. variationKey stays constant across a multi-view turnaround.
 */
function buildLocalDiffusionVariationDirective(
  prompt: string,
  role: LocalDiffusionAssetRole,
  seed: number,
  variationKey: string
): string {
  const key = variationKey.normalize('NFC').trim().toLocaleLowerCase('en-US') + '|' + role + '|' + (seed >>> 0);
  const choose = <T,>(axis: string, values: readonly T[]): T =>
    values[hashString32(key + '|' + axis) % values.length]!;

  const explicitlyMatches = (pattern: RegExp): boolean => hasPositivePromptMatch(prompt, pattern);
  const compositionExplicit = explicitlyMatches(/\b(?:composition|framing|frame layout|centered|centred|symmetr(?:y|ical)|asymmetr(?:y|ical)|rule of thirds|negative space|diagonal layout|left aligned|right aligned|foreground framing|top.?down layout)\b/i);
  const lightingExplicit = explicitlyMatches(/\b(?:lighting|light source|key light|fill light|rim light|backlight|backlit|side.?lit|shadow|moonlit|daylight|night(?:time)?|sunrise|sunset|dawn|dusk|overcast|softbox|neon lighting)\b/i);
  const surfaceExplicit = explicitlyMatches(/\b(?:material|roughness|metallic|matte|glossy|weathered|worn|polished|brushed|fabric|cloth|leather|wood|wooden|stone|marble|glass|bronze|steel|copper|fur|feather|scale|skin|patina|seam|embroidery|PBR)\b/i);
  const lineExplicit = explicitlyMatches(/\b(?:line language|linework|line weight|outline|outlines|contour|contours|ink|stroke|strokes|crosshatch|cross-hatch|no outline|without outline|tanpa garis)\b/i);
  const directorExplicit = explicitlyMatches(/\b(?:art director|art direction|atelier|cinematic|graphic design|material study|architectural draught|architectural drawing|gesture drawing|form and gesture|painterly)\b/i);
  const silhouetteExplicit = explicitlyMatches(/\b(?:silhouette|shape language|mass contrast|anatomical flow|negative shape|negative space|readable outline)\b/i);
  const detailExplicit = explicitlyMatches(/\b(?:detail density|detail level|micro.?detail|micro.?dense|ornamental|sparse focal detail|focal detail|sparse detail|balanced detail|minimal detail|low detail|high detail|fine detail)\b/i);

  const tileLike = role === 'texture' || role === 'tile';
  const composition = compositionExplicit
    ? 'retain the composition and framing specified by the user'
    : choose('composition', tileLike ? LOCAL_TILE_DISTRIBUTION_VARIATIONS : LOCAL_COMPOSITION_VARIATIONS);
  const lighting = lightingExplicit
    ? 'retain the lighting and time-of-day specified by the user'
    : tileLike
      ? 'uniform nondirectional illumination with no gradient or directional cast shadow'
      : choose('lighting', LOCAL_LIGHTING_VARIATIONS);
  const surface = surfaceExplicit
    ? 'retain the material, finish and surface features specified by the user'
    : choose('surface', LOCAL_SURFACE_VARIATIONS);
  const lineLanguage = lineExplicit
    ? 'retain the line, contour and edge treatment specified by the user'
    : choose('line-language', LOCAL_LINE_LANGUAGE_VARIATIONS);
  const artDirector = directorExplicit
    ? 'retain the artistic direction and visual discipline specified by the user'
    : choose('art-director', LOCAL_ART_DIRECTOR_VARIATIONS);
  const silhouette = silhouetteExplicit
    ? 'retain the silhouette and shape construction specified by the user'
    : choose('silhouette', LOCAL_SILHOUETTE_VARIATIONS);
  const detailDensity = detailExplicit
    ? 'retain the requested detail density and ornament level'
    : choose('detail-density', LOCAL_DETAIL_DENSITY_VARIATIONS);

  return 'Creative exploration (deterministic set seed ' + (seed >>> 0) + '): composition ' + composition +
    '; lighting ' + lighting + '; surface ' + surface + '; line language ' + lineLanguage +
    '; art director ' + artDirector + '; silhouette ' + silhouette + '; detail density ' + detailDensity +
    '. ' + LOCAL_ROLE_INVARIANTS[role];
}

function resolveLocalVisualTags(prompt: string, role: LocalDiffusionAssetRole, presetTags: readonly string[]): string[] {
  const tags = new Set<string>(['all', role, ...getVisualRoleTags(role, prompt)]);
  for (const tag of presetTags) {
    if (!isVisualTagNegated(prompt, tag)) tags.add(tag);
  }
  for (const term of VISUAL_LEXICON.terms) {
    for (const tag of term.tags) {
      if (tag !== 'all' && !tags.has(tag) && matchesPositiveVisualTag(prompt, tag)) tags.add(tag);
    }
  }
  return [...tags];
}

/** Lexicon guidance is prompt-only; actual effects still depend on the local model/runtime. */
export function buildLocalDiffusionVisualDirection(
  prompt: string,
  role: LocalDiffusionAssetRole,
  tier: VisualTier = 'balanced',
  budgetChars = 900,
): { presetId: string | null; tier: VisualTier; tags: string[]; positive: string; negativePrompt: string; selectedTermIds: string[] } {
  const preset = resolveVisualPreset(prompt);
  const tags = resolveLocalVisualTags(prompt, role, preset?.preset.tags ?? []);
  const selection = selectVisualTerms(VISUAL_LEXICON, [prompt, preset?.preset.mood ?? '', role].join(', '), tags, tier, budgetChars, prompt);
  return {
    presetId: preset?.id ?? null,
    tier,
    tags,
    positive: selection.prompt,
    negativePrompt: buildNegative(tags),
    selectedTermIds: selection.terms.map((term) => term.id),
  };
}

/** Merge the user's negative clauses first, then add tag-specific lexicon exclusions. */
export function buildLocalDiffusionNegativePrompt(
  prompt: string,
  role: LocalDiffusionAssetRole,
  userNegative = '',
  tier: VisualTier = 'balanced',
  maxLength = 1200,
): string {
  if (!Number.isSafeInteger(maxLength) || maxLength < 0 || maxLength > 6000) {
    throw new RangeError('LOCAL_DIFFUSION_NEGATIVE_BUDGET_INVALID');
  }
  const direction = buildLocalDiffusionVisualDirection(prompt, role, tier, 0);
  const candidates = [...userNegative.split(/[,;\n]+/), ...direction.negativePrompt.split(',')];
  const selected: string[] = [];
  const seen = new Set<string>();
  for (const raw of candidates) {
    const phrase = raw.trim().replace(/\s+/g, ' ');
    const key = phrase.toLocaleLowerCase('en-US');
    if (!phrase || seen.has(key)) continue;
    const next = [...selected, phrase].join(', ');
    if (next.length > maxLength) continue;
    selected.push(phrase);
    seen.add(key);
  }
  return selected.join(', ');
}

/** Add role-specific art direction without changing the user's original brief. */
export function buildLocalDiffusionPrompt(
  prompt: string,
  role: LocalDiffusionAssetRole,
  cameraView: LocalDiffusionCameraView = 'front-right-45',
  constructionSeed = 0,
  variationKey = prompt,
  extraDirective = '',
  visualTier: VisualTier = 'balanced'
): string {
  const brief = prompt.trim();
  if (!brief) throw new Error('LOCAL_DIFFUSION_PROMPT_REQUIRED');
  if (!Number.isSafeInteger(constructionSeed) || constructionSeed < 0 || constructionSeed > 0xffffffff) {
    throw new Error('LOCAL_DIFFUSION_VARIATION_SEED_INVALID');
  }
  const cleanExtra = extraDirective.trim().replace(/\s+/g, ' ');
  const construction = buildConstructiveDrawingPlan(brief, constructionSeed);
  const variationDirective = buildLocalDiffusionVariationDirective(brief, role, constructionSeed, variationKey);
  const metrics = construction.loomisMetrics;
  const directionContract = role === 'character' || role === 'spritesheet'
    ? `Direction order: ${construction.photorealismProfile.directionalViews.map((view) => view.direction).join(' -> ')}; elev ${construction.photorealismProfile.cameraSystem.orbitElevationDeg.join('/')}deg; ${construction.photorealismProfile.cameraSystem.perspectiveFocalLengthMm}mm; ortho sheets=${construction.photorealismProfile.cameraSystem.orthographicForSpriteSheets}.`
    : '';
  const constructionDirective = [
    `\nConstructive drawing plan: category=${construction.category}; shape=${construction.shapeLanguage}; methods=${construction.masterMethods.slice(0, 6).join(', ')}.`,
    `Loomis scaffold: ${metrics.headUnits} head-units; jaw wedge ${metrics.jawWedgeRatio}; shoulder/pelvis ${metrics.shoulderToPelvisRatio}; cranial yaw/pitch ${metrics.cranialYawDeg}/${metrics.cranialPitchDeg}; ribcage/pelvis tilt ${metrics.ribcageTiltDeg}/${metrics.pelvisCounterTiltDeg}; ${metrics.lineOfActionKind} line of action.`,
    `Form: ${construction.silhouetteProfile}; ${construction.proportionGuide}; ${construction.perspectiveGuide}; ${construction.anatomyOrStructureGuide}.`,
    construction.validationChecks.slice(0, 2).join('; '),
    directionContract,
    ...(construction.photorealismProfile.enabled ? [`Photorealism review: ${construction.photorealismProfile.constructionPasses.slice(0, 6).join(' -> ')}; material channels ${construction.photorealismProfile.materialChannels.slice(0, 3).join(', ')}; evidence boundary=${construction.photorealismProfile.evidenceBoundary}. planner guidance only, not a guarantee of photorealistic output.`] : []),
  ].filter(Boolean).join('\n');
  const extraBlock = cleanExtra ? `\n${cleanExtra}` : '';
  const fixedPromptLength = brief.length + LOCAL_DIFFUSION_ROLE_DIRECTIVES[role].length +
    variationDirective.length + constructionDirective.length + extraBlock.length + getCameraDirective(cameraView).length + 500;
  const visualBudget = Math.max(0, Math.min(900, MAX_PROMPT_LENGTH - fixedPromptLength));
  const visualDirection = buildLocalDiffusionVisualDirection(brief, role, visualTier, visualBudget);
  const lexiconDirective = visualDirection.positive ? `\nVisual Lexicon v${VISUAL_LEXICON.version} (${visualDirection.tier}; ${visualDirection.presetId ?? 'scene-adaptive'} preset; ${visualBudget}-character token budget): ${visualDirection.positive}. These are conditioning hints, not runtime effects.` : '';
  const result = `${brief}\n\nQEngine asset role: ${role}. ${LOCAL_DIFFUSION_ROLE_DIRECTIVES[role]}\n${variationDirective}${constructionDirective}${lexiconDirective}${extraBlock}\nCamera system: ${getCameraDirective(cameraView)}. Keep the selected projection and camera angle explicit.\nPreserve all explicit subject, style, palette, gameplay and exclusion constraints from the user's brief.`;
  if (result.length > MAX_PROMPT_LENGTH) throw new Error('LOCAL_DIFFUSION_PROMPT_INVALID');
  return result;
}

export interface LocalDiffusionRefinement {
  steps: number;
  denoisingStrength: number;
  upscaler?: 'Latent';
}

export interface LocalDiffusionOptions {
  baseUrl: string;
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  refinement?: LocalDiffusionRefinement;
  /** Optional WebP reference; caller must verify the model's ref_images capability first. */
  referenceImage?: Uint8Array;
  seed?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/** Model capability is advertised per generation mode by stable-diffusion.cpp. */
export function supportsLocalDiffusionRefinement(capabilities: Record<string, unknown>): boolean {
  const modes = capabilities.features_by_mode;
  if (!modes || typeof modes !== 'object' || Array.isArray(modes)) return false;
  const imageFeatures = (modes as Record<string, unknown>).img_gen;
  if (!imageFeatures || typeof imageFeatures !== 'object' || Array.isArray(imageFeatures)) return false;
  const hires = (imageFeatures as Record<string, unknown>).hires === true;
  const upscalers = capabilities.upscalers;
  const hasLatent = Array.isArray(upscalers) && upscalers.some((item) =>
    Boolean(item && typeof item === 'object' && (item as Record<string, unknown>).name === 'Latent')
  );
  return hires && hasLatent;
}

/** Model must advertise ref_images in features_by_mode.img_gen. */
export function supportsLocalDiffusionReferenceImages(capabilities: Record<string, unknown>): boolean {
  const modes = capabilities.features_by_mode;
  if (!modes || typeof modes !== 'object' || Array.isArray(modes)) return false;
  const imageFeatures = (modes as Record<string, unknown>).img_gen;
  return Boolean(imageFeatures && typeof imageFeatures === 'object'
    && !Array.isArray(imageFeatures)
    && (imageFeatures as Record<string, unknown>).ref_images === true);
}

export interface LocalDiffusionImage {
  bytes: Uint8Array;
  seed: number;
  width: number;
  height: number;
  mimeType: 'image/webp';
}

const MAX_PROMPT_LENGTH = 4000;
const MAX_NEGATIVE_PROMPT_LENGTH = 1200;
export const MAX_LOCAL_DIFFUSION_OUTPUT_BYTES = MAX_SINGLE_ASSET_BYTES;
const MAX_OUTPUT_BYTES = MAX_LOCAL_DIFFUSION_OUTPUT_BYTES;

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return false;
  const octets = parts.map(Number);
  if (octets.some((part) => part < 0 || part > 255)) return false;
  return octets[0] === 10 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 127) ||
    (octets[0] === 169 && octets[1] === 254);
}

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' ||
    host === '::1' ||
    /^(?:fc|fd)[0-9a-f]{2}:/i.test(host) ||
    host.startsWith('fe80:') ||
    host.endsWith('.local') ||
    isPrivateIpv4(host);
}

/** Restrict the adapter to loopback/private LAN hosts; public inference URLs are rejected. */
export function normalizeLocalDiffusionBaseUrl(raw: string): string {
  if (typeof raw !== 'string' || raw.trim().length === 0 || raw.length > 512) {
    throw new Error('LOCAL_DIFFUSION_URL_INVALID');
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error('LOCAL_DIFFUSION_URL_INVALID');
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !isLocalHost(url.hostname)
  ) {
    throw new Error('LOCAL_DIFFUSION_LOCAL_HOST_REQUIRED');
  }
  return url.toString().replace(/\/+$/, '');
}

export const createLocalDiffusionSeed = (
  cryptoSource: Pick<Crypto, 'getRandomValues'> | null = globalThis.crypto
): number => createCreativeSeed32(cryptoSource);

function decodeBase64(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw new Error('LOCAL_DIFFUSION_RESPONSE_INVALID_BASE64');
  }
  return base64ToBytes(value);
}

/** Parse pixel dimensions from a WebP container (VP8X, VP8L, or VP8) without decoding pixels. */
export function inspectWebpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.byteLength < 26 ||
    bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
    bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50) {
    return null;
  }
  const chunk = String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
  if (chunk === 'VP8X' && bytes.byteLength >= 30) {
    const width = 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
    const height = 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16));
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunk === 'VP8L' && bytes.byteLength >= 25 && bytes[20] === 0x2f) {
    const b1 = bytes[21]!, b2 = bytes[22]!, b3 = bytes[23]!, b4 = bytes[24]!;
    const width = 1 + (b1 | ((b2 & 0x3f) << 8));
    const height = 1 + (((b2 & 0xc0) >> 6) | (b3 << 2) | ((b4 & 0x0f) << 10));
    return width > 0 && height > 0 ? { width, height } : null;
  }
  if (chunk === 'VP8 ' && bytes.byteLength >= 30 &&
    bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    const width = (bytes[26]! | (bytes[27]! << 8)) & 0x3fff;
    const height = (bytes[28]! | (bytes[29]! << 8)) & 0x3fff;
    return width > 0 && height > 0 ? { width, height } : null;
  }
  return null;
}

export type LocalDiffusionProofStatus = 'live-verified' | 'fixture-only' | 'unreachable';

export interface LocalDiffusionAcceptanceReport {
  schemaVersion: 1;
  checkedAt: string;
  proofStatus: LocalDiffusionProofStatus;
  runtimeUrl: string;
  modelName: string | null;
  supportedModes: string[];
  imgGenWebp: boolean;
  vidGenWebm: boolean;
  hiresRefinementSupported: boolean;
  referenceImagesSupported: boolean;
  highNoiseVideoSupported: boolean;
  capabilityLatencyMs: number;
  mobileByteLimit: number;
  error: string | null;
  evidenceNote: string;
}

/**
 * Probe a user-owned local stable-diffusion.cpp server and emit an honest
 * acceptance report. Never falls back to cloud endpoints and never fabricates
 * live verification when the runtime is unreachable.
 */
export async function probeLocalDiffusionRuntime(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal,
  proofMode: 'live' | 'fixture' = 'live'
): Promise<LocalDiffusionAcceptanceReport> {
  const startedAt = Date.now();
  const checkedAt = new Date(startedAt).toISOString();
  let normalizedUrl = String(baseUrl || '').trim();
  try {
    normalizedUrl = normalizeLocalDiffusionBaseUrl(normalizedUrl);
    const capabilities = await checkLocalDiffusionServer(normalizedUrl, fetchImpl, signal);
    const latency = Math.max(0, Date.now() - startedAt);
    const modelObj = capabilities.model && typeof capabilities.model === 'object' && !Array.isArray(capabilities.model)
      ? capabilities.model as Record<string, unknown>
      : null;
    const modelName = typeof modelObj?.name === 'string' && modelObj.name.trim() ? modelObj.name.trim() : null;
    const supportedModes = Array.isArray(capabilities.supported_modes)
      ? capabilities.supported_modes.filter((mode): mode is string => typeof mode === 'string')
      : [];
    const formats = capabilities.output_formats_by_mode && typeof capabilities.output_formats_by_mode === 'object' && !Array.isArray(capabilities.output_formats_by_mode)
      ? capabilities.output_formats_by_mode as Record<string, unknown>
      : {};
    const imgFormats = Array.isArray(formats.img_gen) ? formats.img_gen : [];
    const vidFormats = Array.isArray(formats.vid_gen) ? formats.vid_gen : [];
    const features = capabilities.features_by_mode && typeof capabilities.features_by_mode === 'object' && !Array.isArray(capabilities.features_by_mode)
      ? capabilities.features_by_mode as Record<string, unknown>
      : {};
    const vidFeatures = features.vid_gen && typeof features.vid_gen === 'object' && !Array.isArray(features.vid_gen)
      ? features.vid_gen as Record<string, unknown>
      : null;
    return {
      schemaVersion: 1,
      checkedAt,
      proofStatus: proofMode === 'fixture' ? 'fixture-only' : 'live-verified',
      runtimeUrl: normalizedUrl,
      modelName,
      supportedModes,
      imgGenWebp: supportedModes.includes('img_gen') && imgFormats.includes('webp'),
      vidGenWebm: supportedModes.includes('vid_gen') && vidFormats.includes('webm'),
      hiresRefinementSupported: supportsLocalDiffusionRefinement(capabilities),
      referenceImagesSupported: supportsLocalDiffusionReferenceImages(capabilities),
      highNoiseVideoSupported: vidFeatures?.high_noise === true,
      capabilityLatencyMs: latency,
      mobileByteLimit: MAX_OUTPUT_BYTES,
      error: null,
      evidenceNote: proofMode === 'fixture'
        ? 'Capability check executed against a test fixture; physical sd-server inference is still required for live proof.'
        : 'Live capability handshake succeeded on local host. Run an actual image/turnaround/video generation to verify decoded pixel quality and low-end Android performance.',
    };
  } catch (error) {
    const latency = Math.max(0, Date.now() - startedAt);
    return {
      schemaVersion: 1,
      checkedAt,
      proofStatus: 'unreachable',
      runtimeUrl: normalizedUrl,
      modelName: null,
      supportedModes: [],
      imgGenWebp: false,
      vidGenWebm: false,
      hiresRefinementSupported: false,
      referenceImagesSupported: false,
      highNoiseVideoSupported: false,
      capabilityLatencyMs: latency,
      mobileByteLimit: MAX_OUTPUT_BYTES,
      error: error instanceof Error ? error.message.slice(0, 240) : 'LOCAL_DIFFUSION_UNREACHABLE',
      evidenceNote: 'No reachable local stable-diffusion.cpp runtime responded with loaded model + WebP img_gen capability.',
    };
  }
}

function validateImageBytes(bytes: Uint8Array): void {
  const isWebp = bytes.byteLength >= 16 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 &&
    bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 &&
    bytes[10] === 0x42 && bytes[11] === 0x50;
  if (!isWebp) throw new Error('LOCAL_DIFFUSION_RESPONSE_NOT_WEBP');
  if (bytes.byteLength > MAX_OUTPUT_BYTES) {
    throw new Error('LOCAL_DIFFUSION_OUTPUT_EXCEEDS_MOBILE_ASSET_LIMIT');
  }
}

async function readError(response: Response): Promise<string> {
  const detail = (await response.text().catch(() => '')).replace(/[\r\n\t]+/g, ' ').slice(0, 240);
  return detail ? `LOCAL_DIFFUSION_HTTP_${response.status}: ${detail}` : `LOCAL_DIFFUSION_HTTP_${response.status}`;
}

export async function checkLocalDiffusionServer(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  const base = normalizeLocalDiffusionBaseUrl(baseUrl);
  const response = await fetchImpl(`${base}/sdcpp/v1/capabilities`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(await readError(response));
  const payload = await response.json() as unknown;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('LOCAL_DIFFUSION_CAPABILITIES_INVALID');
  }

  const capabilities = payload as Record<string, unknown>;
  const model = capabilities.model;
  const modelName = model && typeof model === 'object' && !Array.isArray(model)
    ? (model as Record<string, unknown>).name
    : undefined;
  if (typeof modelName !== 'string' || modelName.trim().length === 0) {
    throw new Error('LOCAL_DIFFUSION_MODEL_NOT_LOADED');
  }

  const supportedModes = capabilities.supported_modes;
  if (!Array.isArray(supportedModes) || !supportedModes.includes('img_gen')) {
    throw new Error('LOCAL_DIFFUSION_IMAGE_GENERATION_UNSUPPORTED');
  }

  const formatsByMode = capabilities.output_formats_by_mode;
  const imageFormats = formatsByMode && typeof formatsByMode === 'object' && !Array.isArray(formatsByMode)
    ? (formatsByMode as Record<string, unknown>).img_gen
    : undefined;
  if (!Array.isArray(imageFormats) || !imageFormats.includes('webp')) {
    throw new Error('LOCAL_DIFFUSION_WEBP_UNSUPPORTED');
  }

  return capabilities;
}

export async function generateLocalDiffusionImage(
  options: LocalDiffusionOptions
): Promise<LocalDiffusionImage> {
  const base = normalizeLocalDiffusionBaseUrl(options.baseUrl);
  const prompt = options.prompt.trim();
  const negativePrompt = (options.negativePrompt || '').trim();
  const width = options.width ?? 512;
  const height = options.height ?? 512;
  const steps = options.steps;
  const seed = options.seed ?? createLocalDiffusionSeed();

  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) throw new Error('LOCAL_DIFFUSION_PROMPT_INVALID');
  if (negativePrompt.length > MAX_NEGATIVE_PROMPT_LENGTH) throw new Error('LOCAL_DIFFUSION_NEGATIVE_PROMPT_INVALID');
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 256 || height < 256 || width > 768 || height > 768 ||
      width % 64 !== 0 || height % 64 !== 0) {
    throw new Error('LOCAL_DIFFUSION_DIMENSIONS_INVALID');
  }
  if (steps !== undefined && (!Number.isInteger(steps) || steps < 1 || steps > 30)) {
    throw new Error('LOCAL_DIFFUSION_STEPS_INVALID');
  }
  const refinement = options.refinement;
  if (options.referenceImage) validateImageBytes(options.referenceImage);
  if (refinement && (
    !Number.isInteger(refinement.steps) || refinement.steps < 1 || refinement.steps > 20 ||
    !Number.isFinite(refinement.denoisingStrength) ||
    refinement.denoisingStrength < 0.05 || refinement.denoisingStrength > 0.5 ||
    (refinement.upscaler !== undefined && refinement.upscaler !== 'Latent')
  )) {
    throw new Error('LOCAL_DIFFUSION_REFINEMENT_INVALID');
  }
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('LOCAL_DIFFUSION_SEED_INVALID');
  }
  if (options.signal?.aborted) throw new DOMException('Image generation cancelled', 'AbortError');

  // Native stable-diffusion.cpp controls are carried by its documented extension tag.
  const nativeArgs = {
    seed,
    negative_prompt: negativePrompt,
    ...(steps === undefined ? {} : { sample_params: { sample_steps: steps } }),
    ...(options.referenceImage ? { ref_images: [`data:image/webp;base64,${bytesToBase64(options.referenceImage)}`] } : {}),
    ...(refinement ? {
      hires: {
        enabled: true,
        upscaler: refinement.upscaler ?? 'Latent',
        scale: 1,
        target_width: width,
        target_height: height,
        steps: refinement.steps,
        denoising_strength: refinement.denoisingStrength,
        upscale_tile_size: 128,
      },
    } : {}),
  };
  const promptWithControls = `${prompt} <sd_cpp_extra_args>${JSON.stringify(nativeArgs)}</sd_cpp_extra_args>`;
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(`${base}/v1/images/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      prompt: promptWithControls,
      n: 1,
      size: `${width}x${height}`,
      output_format: 'webp',
      output_compression: 65,
    }),
    signal: options.signal,
  });
  if (options.signal?.aborted) throw new DOMException('Image generation cancelled', 'AbortError');
  if (!response.ok) throw new Error(await readError(response));

  const payload = await response.json() as {
    data?: Array<{ b64_json?: unknown }>;
  };
  if (options.signal?.aborted) throw new DOMException('Image generation cancelled', 'AbortError');
  const encoded = payload.data?.[0]?.b64_json;
  if (typeof encoded !== 'string') throw new Error('LOCAL_DIFFUSION_RESPONSE_MISSING_IMAGE');
  const bytes = decodeBase64(encoded);
  validateImageBytes(bytes);

  return { bytes, seed, width, height, mimeType: 'image/webp' };
}
