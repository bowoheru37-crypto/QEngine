/**
 * Canonical prompt contracts distilled from QEngine's accepted asset pipeline
 * and the user-supplied game-asset skill pack. Shared by online prompt planning
 * and local diffusion; this module contains no provider or browser dependency.
 */

export type QEngineAssetRole =
  | 'scene'
  | 'character'
  | 'prop'
  | 'hud'
  | 'parallax'
  | 'tileset'
  | 'sprite'
  | 'icon'
  | 'texture';

export type QEngineCameraView =
  | 'front'
  | 'front-right'
  | 'right'
  | 'rear-right'
  | 'back'
  | 'rear-left'
  | 'left'
  | 'front-left'
  | 'eye-level'
  | 'high-angle'
  | 'low-angle'
  | 'isometric'
  | 'top-down';

export interface SpriteGridLayout {
  frameCount: number;
  cols: number;
  rows: number;
  directional: boolean;
  directions: readonly string[];
}

export interface AssetPromptContract {
  role: QEngineAssetRole;
  camera: QEngineCameraView;
  positive: string;
  negative: string;
  qualityChecks: readonly string[];
  spriteGrid: SpriteGridLayout | null;
}

export function resolveSpriteGridLayout(frameCount = 8, directional = false): SpriteGridLayout {
  if (directional) {
    return {
      frameCount: 8,
      cols: 4,
      rows: 2,
      directional: true,
      directions: ['front', 'front-right', 'right', 'rear-right', 'back', 'rear-left', 'left', 'front-left'],
    };
  }
  if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 16) {
    throw new RangeError('SPRITE_FRAME_COUNT_OUT_OF_RANGE');
  }
  const layouts: Record<number, readonly [number, number]> = {
    1: [1, 1],
    2: [1, 2],
    3: [2, 2],
    4: [2, 2],
    5: [3, 2],
    6: [3, 2],
    7: [4, 2],
    8: [4, 2],
    9: [3, 3],
    10: [4, 3],
    11: [4, 3],
    12: [4, 3],
    13: [4, 4],
    14: [4, 4],
    15: [4, 4],
    16: [4, 4],
  };
  const [cols, rows] = layouts[frameCount];
  return {
    frameCount,
    cols,
    rows,
    directional: false,
    directions: [],
  };
}

const CAMERA_DIRECTIVES: Record<QEngineCameraView, string> = {
  front: 'Strict orthographic front view, yaw 0 degrees, neutral eye-level elevation, full subject visible.',
  'front-right': 'Strict orthographic front-right three-quarter view, yaw 45 degrees, same neutral elevation and scale as the canonical front view.',
  right: 'Strict orthographic right profile, yaw 90 degrees; nose, chest, knees and toes point to the right edge.',
  'rear-right': 'Strict orthographic rear-right three-quarter view, yaw 135 degrees, same neutral elevation and scale.',
  back: 'Strict orthographic rear view, yaw 180 degrees; show the back of the head, torso, outfit and equipment.',
  'rear-left': 'Strict orthographic rear-left three-quarter view, yaw 225 degrees, same neutral elevation and scale.',
  left: 'Strict orthographic left profile, yaw 270 degrees; nose, chest, knees and toes point to the left edge.',
  'front-left': 'Strict orthographic front-left three-quarter view, yaw 315 degrees, same neutral elevation and scale.',
  'eye-level': 'Eye-level perspective camera, natural focal length, neutral horizon, no exaggerated distortion.',
  'high-angle': 'High-angle perspective camera looking down, show top planes and grounded contact relationships.',
  'low-angle': 'Low-angle perspective camera looking up, believable foreshortening and grounded anatomy.',
  isometric: 'Orthographic isometric projection, approximately 35.264 degree elevation and 45 degree yaw; keep parallel edges parallel.',
  'top-down': 'Top-down orthographic camera, straight down, consistent scale and readable gameplay footprint.',
};

const ROLE_DIRECTIVES: Record<QEngineAssetRole, { positive: string; negative: string; checks: readonly string[] }> = {
  scene: {
    positive: 'Create a game-ready environment background. Establish readable foreground, midground and background depth, a deliberate focal path, gameplay-safe negative space, coherent horizon and consistent light direction. Do not bake HUD or text into the scene.',
    negative: 'watermark, logo, random lettering, UI overlay, cropped focal landmarks, inconsistent horizon, duplicate focal objects',
    checks: ['Foreground, midground and background remain visually separable.', 'Gameplay-critical space stays readable.', 'No unwanted text, watermark or baked HUD.'],
  },
  character: {
    positive: 'Create one single full-body game character, centered and fully visible from top of head to soles of feet. Keep the body inside the central 65 percent safe area, consistent head-to-body proportions, clear silhouette, believable weight-bearing, plausible joints and hands, readable costume layers and coherent materials. Preserve the same identity, face, outfit, equipment, scale and palette across requested views. Use gesture and line of action, Loomis cranial sphere/centerline/jaw wedge, Asaro planes, Reilly rhythms, Bridgman masses, Hampton landmarks, Vilppu gesture, Bargue comparative proportion and Notan value grouping as construction checks.',
    negative: 'cropped head, cropped feet, extra limbs, extra fingers, fused hands, duplicated body parts, floating weapon, inconsistent outfit, different face, text, watermark, detached effects, multiple characters',
    checks: ['One subject only; full body inside safe area.', 'Check silhouette, negative spaces, joints, hands and weight-bearing.', 'For turnarounds, use the same orthographic elevation, scale, pivot, baseline and lighting for all eight yaw views.', 'Treat eye-level, high-angle, low-angle and isometric studies as separate camera outputs, not as turnaround cells.', 'Without image-reference conditioning or a shared 3D rig, cross-view identity is best-effort and must be reviewed.'],
  },
  prop: {
    positive: 'Create one isolated game prop or item, fully visible, centered with safe margins, clear readable silhouette, believable material response and neutral studio lighting. Use a plain or transparent background. Keep detached effects and ground shadows separate unless explicitly requested.',
    negative: 'multiple unrelated objects, cropped edges, floating parts, text, watermark, perspective mismatch, baked UI',
    checks: ['One prop per asset unless a coherent prop pack is requested.', 'Keep collision-bearing platforms and long props out of compact square prop grids.', 'Maintain consistent light direction with the target tileset.'],
  },
  hud: {
    positive: 'Create one coherent game HUD/UI component with clean geometry, consistent stroke weight, scalable padding, high contrast and clear empty text areas for localization. Design for nine-slice-safe borders where applicable. Treat normal, hover and pressed as separate states with identical geometry.',
    negative: 'garbled text, random letters, watermark, mixed icon stroke weights, inconsistent padding, busy background, cropped border',
    checks: ['Icon or control remains readable at 32 pixels.', 'All icons share stroke, fill, palette and padding rules.', 'Keep text blank unless exact copy is requested.'],
  },
  parallax: {
    positive: 'Create a single parallax environment layer with explicit depth role, horizontally coherent edges, consistent perspective and lighting, and no foreground character or UI. Preserve clear separation from the adjacent layers.',
    negative: 'seam breaks, inconsistent horizon, duplicate landmarks, character, HUD, watermark, text',
    checks: ['Layer role and depth are named.', 'Adjacent horizontal edges align for looping where requested.', 'No object crosses into another layer unintentionally.'],
  },
  tileset: {
    positive: 'Create a seamless tileable game texture or transition tileset. Use uniform stochastic detail, edge-to-edge continuity, even lighting and no distinctive repeated hero motif. For a 3x3 transition set, center is the inner fill, edge cells face outward and corner cells are directional corners.',
    negative: 'visible seams, grid lines, cell borders, text, watermark, strong directional shadow, perspective distortion, repeated unique landmark',
    checks: ['Verify a real 2x2 repeat for seams, repeated motifs and tone gradients.', 'Check transition directionality for every edge and corner.', 'Document which tiles are safe to rotate in-engine.'],
  },
  sprite: {
    positive: 'Create one animation family or one directional sprite set. Use equal-size cells, no dividers, stable subject scale, centered body, consistent feet/bottom anchor and a 30–35 percent safe margin. Keep weapons, hair, capes, projectiles and detached effects inside their own intended cells; generate wide FX separately.',
    negative: 'unequal cells, borders, frame labels, cropped limbs, body crossing cell boundaries, changing scale, teleporting pose, detached effect overlap, watermark',
    checks: ['Choose a multi-row grid for raw body animation sheets; do not use a one-row strip for characters.', 'Verify frame order and loop closure last-to-first.', 'Keep body animation separate from wide projectile/impact effects.', 'Generate and review each action family before assembling a mixed engine atlas.'],
  },
  icon: {
    positive: 'Create one game icon in a consistent icon-system style, with a single clear silhouette, uniform stroke or fill treatment, deliberate padding, limited palette and legibility at 32 pixels.',
    negative: 'tiny detail, inconsistent line weight, text, watermark, mixed outline and filled styles, cluttered background',
    checks: ['Read at 32 pixels.', 'Compare side by side with the existing icon set.', 'Keep normal, hover and pressed geometry identical.'],
  },
  texture: {
    positive: 'Create a seamless, evenly lit, tileable material texture with consistent stochastic detail and no focal object. Keep material response coherent and avoid directional shadows unless explicitly requested.',
    negative: 'seam lines, focal object, text, watermark, uneven exposure, obvious repeating motif, perspective',
    checks: ['Test a 2x2 repeat.', 'Check edge color and gradient continuity.', 'Verify roughness/normal detail does not create baked lighting.'],
  },
};

export function inferQEngineAssetRole(prompt: string): QEngineAssetRole {
  const p = prompt.toLocaleLowerCase('id');
  if (/\b(tileset|tile set|autotile|seamless tile|terrain transition)\b/.test(p)) return 'tileset';
  if (/\b(hud|ui kit|game ui|inventory icon|health bar|minimap|button state)\b/.test(p)) return 'hud';
  if (/\b(parallax|background layer|foreground layer|midground layer)\b/.test(p)) return 'parallax';
  if (/\b(sprite|spritesheet|sprite sheet|walk cycle|animation sheet|frame sheet)\b/.test(p)) return 'sprite';
  if (/\b(icon|ikon|emblem|badge)\b/.test(p)) return 'icon';
  if (/\b(prop|props|weapon|sword|potion|chest|loot|item)\b/.test(p)) return 'prop';
  if (/\b(character|karakter|hero|npc|enemy|monster|creature|humanoid|portrait|person)\b/.test(p)) return 'character';
  if (/\b(texture|material|albedo|normal map|roughness map)\b/.test(p)) return 'texture';
  return 'scene';
}

export function inferQEngineCameraView(prompt: string): QEngineCameraView {
  const p = prompt.toLocaleLowerCase('id');
  if (/\b(front.?right|front right|kanan depan)\b/.test(p)) return 'front-right';
  if (/\b(rear.?right|back.?right|belakang kanan)\b/.test(p)) return 'rear-right';
  if (/\b(rear.?left|back.?left|belakang kiri)\b/.test(p)) return 'rear-left';
  if (/\b(front.?left|front left|kiri depan)\b/.test(p)) return 'front-left';
  if (/\b(right profile|right side|tampak kanan)\b/.test(p)) return 'right';
  if (/\b(left profile|left side|tampak kiri)\b/.test(p)) return 'left';
  if (/\b(back view|rear view|tampak belakang)\b/.test(p)) return 'back';
  if (/\b(front view|front facing|tampak depan)\b/.test(p)) return 'front';
  if (/\b(high.?angle|bird.?eye|sudut tinggi)\b/.test(p)) return 'high-angle';
  if (/\b(low.?angle|worm.?eye|sudut rendah)\b/.test(p)) return 'low-angle';
  if (/\b(top.?down|overhead|dari atas)\b/.test(p)) return 'top-down';
  if (/\b(isometric|isometrik)\b/.test(p)) return 'isometric';
  return 'eye-level';
}

export function buildAssetPromptContract(
  role: QEngineAssetRole,
  camera: QEngineCameraView,
  options: { frameCount?: number; directional?: boolean } = {},
): AssetPromptContract {
  const directive = ROLE_DIRECTIVES[role];
  const spriteGrid = role === 'sprite'
    ? resolveSpriteGridLayout(options.frameCount ?? 8, options.directional ?? false)
    : null;
  const spriteLayout = spriteGrid
    ? spriteGrid.directional
      ? 'DIRECTIONAL TURNAROUND ATLAS: exactly eight orthographic yaw views in a 4-column by 2-row grid, ordered front 0°, front-right 45°, right 90°, rear-right 135°, back 180°, rear-left 225°, left 270°, front-left 315°. Keep one identity, same camera elevation, scale, lighting, pivot and baseline. Do not change perspective between direction cells.'
      : `ANIMATION ATLAS: exactly ${spriteGrid.frameCount} frames in ${spriteGrid.cols} columns by ${spriteGrid.rows} rows. Use one action family, chronological motion phases, equal-size cells and stable body scale.`
    : '';
  const cameraDirective = spriteGrid?.directional
    ? 'Separate camera studies (eye-level, high-angle, low-angle and isometric) must be separate assets, not turnaround cells.'
    : CAMERA_DIRECTIVES[camera];
  return {
    role,
    camera,
    positive: [directive.positive, spriteLayout, `CAMERA: ${cameraDirective}`].filter(Boolean).join(' '),
    negative: directive.negative,
    qualityChecks: directive.checks,
    spriteGrid,
  };
}
