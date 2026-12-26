import {
  buildLocalDiffusionPrompt,
  createLocalDiffusionSeed,
  generateLocalDiffusionImage,
  checkLocalDiffusionServer,
  supportsLocalDiffusionReferenceImages,
  type LocalDiffusionAssetRole,
  type LocalDiffusionCameraView,
  type LocalDiffusionImage,
  type LocalDiffusionOptions,
  LOCAL_DIFFUSION_CAMERA_VIEWS,
} from './localDiffusion.ts';

export const LOCAL_DIFFUSION_TURNAROUND_VIEWS = LOCAL_DIFFUSION_CAMERA_VIEWS.slice(0, 8);

export interface LocalDiffusionTurnaroundOptions extends Omit<LocalDiffusionOptions, 'prompt' | 'seed'> {
  prompt: string;
  role?: LocalDiffusionAssetRole;
  seed?: number;
  onProgress?: (completed: number, total: number, view: LocalDiffusionCameraView) => void;
}

export interface LocalDiffusionTurnaroundFrame {
  view: LocalDiffusionCameraView;
  seed: number;
  image: LocalDiffusionImage;
}

export interface LocalDiffusionTurnaroundResult {
  seed: number;
  frames: LocalDiffusionTurnaroundFrame[];
  referenceConditioningApplied: boolean;
}

function deriveViewSeed(seed: number, index: number): number {
  return (seed + Math.imul(index + 1, 0x9e3779b1)) >>> 0;
}

function buildViewerRelativeSideMap(view: LocalDiffusionCameraView): string {
  switch (view) {
    case 'front-0':
      return 'Side map: anatomical left appears on viewer-right; anatomical right appears on viewer-left.';
    case 'front-right-45':
      return 'Side map: anatomical right is nearest the camera and left recedes; retain the front-right three-quarter silhouette.';
    case 'right-90':
      return 'Side map: anatomical right side faces the camera; anatomical left is the far side.';
    case 'rear-right-135':
      return 'Side map: anatomical right is nearest the camera and left recedes; retain the rear-right three-quarter silhouette.';
    case 'back-180':
      return 'Side map: anatomical left appears on viewer-left and anatomical right appears on viewer-right in the true rear view.';
    case 'rear-left-225':
      return 'Side map: anatomical left is nearest the camera and right recedes; retain the rear-left three-quarter silhouette.';
    case 'left-270':
      return 'Side map: anatomical left side faces the camera; anatomical right is the far side.';
    case 'front-left-315':
      return 'Side map: anatomical left is nearest the camera and right recedes; retain the front-left three-quarter silhouette.';
    default:
      return 'Side map: preserve the reference anatomy and do not mirror or exchange left/right identity markers.';
  }
}

/**
 * Generate a deterministic eight-view character study with one request in flight.
 * Sequential execution bounds memory on mobile and keeps the caller in control of
 * partial-result policy. When the model advertises ref_images, the first view is
 * reused as a reference anchor for the remaining seven views. This improves identity
 * continuity but does not guarantee identical anatomy, costume or geometry.
 */
export async function generateLocalDiffusionTurnaround(
  options: LocalDiffusionTurnaroundOptions
): Promise<LocalDiffusionTurnaroundResult> {
  const prompt = options.prompt.trim();
  if (!prompt) throw new Error('LOCAL_DIFFUSION_PROMPT_REQUIRED');
  const seed = options.seed ?? createLocalDiffusionSeed();
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('LOCAL_DIFFUSION_SEED_INVALID');
  }

  const capabilities = await checkLocalDiffusionServer(options.baseUrl, options.fetchImpl, options.signal);
  const referenceConditioningApplied = supportsLocalDiffusionReferenceImages(capabilities);
  const frames: LocalDiffusionTurnaroundFrame[] = [];
  const views = LOCAL_DIFFUSION_TURNAROUND_VIEWS;
  for (let index = 0; index < views.length; index += 1) {
    if (options.signal?.aborted) throw new DOMException('Generation aborted', 'AbortError');
    const view = views[index]!.value;
    const viewSeed = deriveViewSeed(seed, index);
    const viewIdentityRules = [
      'Identity ledger: preserve the same subject identity, face, costume, proportions, silhouette, materials, palette and ground pivot across all eight views; preserve asymmetric identity markers and never mirror or flip.',
      'Map anatomical left/right to viewer-relative placement for this camera view; keep the same anatomical hand on every held item with visible grip contact and plausible object orientation.',
      'Preserve the original art-style words and rendering method from the user brief; do not drift or redesign.',
      ...(view === 'right-90' || view === 'left-270'
        ? ['Strict profile view: show a true 90-degree side silhouette, not a three-quarter front view.']
        : []),
      ...(view === 'back-180'
        ? ['True rear view: show the back of the head, shoulders, torso, clothing and footwear; do not reuse or mirror the front-facing composition.']
        : []),
    ].concat(buildViewerRelativeSideMap(view)).join(' ');
    const viewPrompt = buildLocalDiffusionPrompt(
      `Eight-view character turnaround; same subject identity, face, costume, proportions, silhouette, materials, palette, lighting, orthographic scale and ground pivot. View ${index + 1}/8. ${viewIdentityRules} ${referenceConditioningApplied && index > 0 ? 'Use the first-view reference as the immutable identity anchor; change only orthographic yaw.' : ''} ${prompt}`,
      options.role ?? 'character',
      view,
      seed,
      prompt
    );
    const image = await generateLocalDiffusionImage({
      ...options,
      prompt: viewPrompt,
      seed: viewSeed,
      ...(referenceConditioningApplied && index > 0 && frames[0]
        ? { referenceImage: frames[0].image.bytes }
        : {}),
    });
    frames.push({ view, seed: viewSeed, image });
    options.onProgress?.(index + 1, views.length, view);
  }

  return { seed, frames, referenceConditioningApplied };
}
