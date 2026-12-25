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
    const viewPrompt = buildLocalDiffusionPrompt(
      `Character turnaround study. Preserve the same subject identity, facial features, costume, proportions, silhouette, materials, palette, lighting, camera elevation, orthographic scale and ground pivot across all eight views. This is view ${index + 1} of 8. Do not redesign the character. ${referenceConditioningApplied && index > 0 ? 'Use the supplied first-view reference image as the immutable identity anchor; change only the orthographic yaw and do not reinterpret the face, costume or proportions.' : ''} ${prompt}`,
      options.role ?? 'character',
      view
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
