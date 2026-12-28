import {
  buildLocalDiffusionPrompt,
  createLocalDiffusionSeed,
  generateLocalDiffusionImage,
  checkLocalDiffusionServer,
  inspectWebpDimensions,
  MAX_LOCAL_DIFFUSION_OUTPUT_BYTES,
  supportsLocalDiffusionReferenceImages,
  type LocalDiffusionAssetRole,
  type LocalDiffusionCameraView,
  type LocalDiffusionImage,
  type LocalDiffusionOptions,
  LOCAL_DIFFUSION_CAMERA_VIEWS,
} from './localDiffusion.ts';
import type { VisualTier } from './visualLexicon.ts';

export const LOCAL_DIFFUSION_TURNAROUND_VIEWS = LOCAL_DIFFUSION_CAMERA_VIEWS.slice(0, 8);

export interface LocalDiffusionTurnaroundOptions extends Omit<LocalDiffusionOptions, 'prompt' | 'seed' | 'referenceImage'> {
  prompt: string;
  role?: LocalDiffusionAssetRole;
  seed?: number;
  visualTier?: VisualTier;
  onProgress?: (completed: number, total: number, view: LocalDiffusionCameraView) => void;
}

export interface LocalDiffusionTurnaroundFrame {
  view: LocalDiffusionCameraView;
  seed: number;
  image: LocalDiffusionImage;
}

export interface TurnaroundPixelMetrics {
  view: LocalDiffusionCameraView;
  width: number;
  height: number;
  /** Fraction of frame covered by foreground subject [0..1]. */
  coverageRatio: number;
  /** Normalized subject bounding box height [0..1]. */
  bboxHeightRatio: number;
  /** Normalized bottom edge (feet/baseline) [0..1]. */
  baselineYRatio: number;
  /** Normalized horizontal centroid [0..1]. */
  centroidXRatio: number;
  /** Normalized vertical centroid [0..1]. */
  centroidYRatio: number;
  /** Normalized top edge [0..1]. */
  topYRatio: number;
  /** Normalized subject bounding box width [0..1]. */
  bboxWidthRatio: number;
  /** Average foreground RGB tuple [0..255]. */
  meanRgb: readonly [number, number, number];
  /** Rec.709 weighted average luminance [0..255]. */
  meanLuminance: number;
  /** Fraction of foreground pixels at or above the Notan light threshold [0..1]. */
  notanLightRatio: number;
}

export interface LocalDiffusionTurnaroundConsistencyReport {
  frameCount: number;
  canonicalOrderValid: boolean;
  uniformDimensions: boolean;
  dimensionsLabel: string | null;
  allUnderMobileByteLimit: boolean;
  maxByteLength: number;
  totalByteLength: number;
  uniqueSeedCount: number;
  uniqueImageHashCount: number;
  duplicateByteViews: boolean;
  pixelMetricsStatus: 'measured' | 'not-provided';
  scaleDriftRatio: number | null;
  baselineDriftRatio: number | null;
  centroidDriftRatio: number | null;
  maxColorDelta: number | null;
  verticalCentroidDriftRatio: number | null;
  topAlignmentDriftRatio: number | null;
  opposingHeightDiffRatio: number | null;
  opposingWidthDiffRatio: number | null;
  heightCoefficientOfVariation: number | null;
  luminanceDrift: number | null;
  notanRatioSpread: number | null;
  issues: string[];
  passed: boolean;
}

export interface LocalDiffusionTurnaroundResult {
  seed: number;
  frames: LocalDiffusionTurnaroundFrame[];
  referenceConditioningApplied: boolean;
  consistency: LocalDiffusionTurnaroundConsistencyReport;
}

function deriveViewSeed(seed: number, index: number): number {
  return (seed + Math.imul(index + 1, 0x9e3779b1)) >>> 0;
}

function hashBytes32(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < bytes.length; index += 1) {
    hash ^= bytes[index]!;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Compute lightweight silhouette/baseline/palette metrics from a decoded RGBA frame.
 * Assumes corners represent the background tone when alpha is opaque.
 */
export function measureTurnaroundFrameRgba(
  view: LocalDiffusionCameraView,
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): TurnaroundPixelMetrics {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const pixelAt = (x: number, y: number): [number, number, number, number] => {
    const idx = (y * safeW + x) * 4;
    return [rgba[idx] ?? 0, rgba[idx + 1] ?? 0, rgba[idx + 2] ?? 0, rgba[idx + 3] ?? 255];
  };
  const corners = [
    pixelAt(0, 0),
    pixelAt(safeW - 1, 0),
    pixelAt(0, safeH - 1),
    pixelAt(safeW - 1, safeH - 1),
  ];
  const hasTransparency = corners.some((c) => c[3] < 200);
  const bgR = corners.reduce((s, c) => s + c[0], 0) / 4;
  const bgG = corners.reduce((s, c) => s + c[1], 0) / 4;
  const bgB = corners.reduce((s, c) => s + c[2], 0) / 4;

  let minX = safeW, maxX = -1, minY = safeH, maxY = -1;
  let sumX = 0, sumY = 0, count = 0, sumR = 0, sumG = 0, sumB = 0;
  let sumLuminance = 0, lightPixels = 0;
  const stride = safeW * safeH > 65_536 ? 2 : 1;

  for (let y = 0; y < safeH; y += stride) {
    for (let x = 0; x < safeW; x += stride) {
      const idx = (y * safeW + x) * 4;
      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      const a = rgba[idx + 3] ?? 255;
      const isFg = hasTransparency
        ? a > 32
        : Math.hypot(r - bgR, g - bgG, b - bgB) > 28;
      if (!isFg) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      sumY += y;
      sumR += r;
      sumG += g;
      sumB += b;
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumLuminance += luminance;
      if (luminance >= 128) lightPixels += 1;
      count += 1;
    }
  }

  const sampledTotal = Math.ceil(safeW / stride) * Math.ceil(safeH / stride);
  if (count === 0 || maxY < minY || maxX < minX) {
    return {
      view,
      width: safeW,
      height: safeH,
      coverageRatio: 0,
      bboxHeightRatio: 0,
      baselineYRatio: 0,
      centroidXRatio: 0.5,
      centroidYRatio: 0.5,
      topYRatio: 0,
      bboxWidthRatio: 0,
      meanRgb: [0, 0, 0],
      meanLuminance: 0,
      notanLightRatio: 0,
    };
  }
  return {
    view,
    width: safeW,
    height: safeH,
    coverageRatio: Number((count / Math.max(1, sampledTotal)).toFixed(4)),
    bboxHeightRatio: Number(((maxY - minY + 1) / safeH).toFixed(4)),
    baselineYRatio: Number(((maxY + 1) / safeH).toFixed(4)),
    centroidXRatio: Number(((sumX / count) / safeW).toFixed(4)),
    centroidYRatio: Number(((sumY / count) / safeH).toFixed(4)),
    topYRatio: Number((minY / safeH).toFixed(4)),
    bboxWidthRatio: Number(((maxX - minX + 1) / safeW).toFixed(4)),
    meanRgb: [
      Math.round(sumR / count),
      Math.round(sumG / count),
      Math.round(sumB / count),
    ],
    meanLuminance: Number((sumLuminance / count).toFixed(2)),
    notanLightRatio: Number((lightPixels / count).toFixed(4)),
  };
}

/**
 * Validate structural and optional pixel-level consistency across an 8-direction turnaround.
 * Checks canonical yaw order, byte limits, uniform dimensions, unique seeds/bytes,
 * and (when pixelMetrics are provided) silhouette scale, baseline, centering and palette drift.
 */
export function validateLocalDiffusionTurnaround(
  frames: readonly LocalDiffusionTurnaroundFrame[],
  pixelMetrics?: readonly TurnaroundPixelMetrics[]
): LocalDiffusionTurnaroundConsistencyReport {
  const issues: string[] = [];
  const expectedViews = LOCAL_DIFFUSION_TURNAROUND_VIEWS.map((view) => view.value);
  const frameCount = frames.length;
  if (frameCount !== 8) {
    issues.push(`Expected 8 turnaround views, got ${frameCount}.`);
  }

  const canonicalOrderValid = frameCount === expectedViews.length &&
    frames.every((frame, index) => frame.view === expectedViews[index]);
  if (!canonicalOrderValid) {
    issues.push('Turnaround views do not match canonical 0°..315° yaw order.');
  }

  const dimensionKeys = new Set<string>();
  let maxByteLength = 0;
  let totalByteLength = 0;
  let allUnderMobileByteLimit = true;
  const seedSet = new Set<number>();
  const hashSet = new Set<string>();

  for (const frame of frames) {
    const bytes = frame.image.bytes;
    maxByteLength = Math.max(maxByteLength, bytes.byteLength);
    totalByteLength += bytes.byteLength;
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_LOCAL_DIFFUSION_OUTPUT_BYTES) {
      allUnderMobileByteLimit = false;
    }
    const parsedDims = inspectWebpDimensions(bytes);
    const width = parsedDims?.width ?? frame.image.width;
    const height = parsedDims?.height ?? frame.image.height;
    dimensionKeys.add(`${width}x${height}`);
    seedSet.add(frame.seed);
    hashSet.add(hashBytes32(bytes));
  }

  const uniformDimensions = dimensionKeys.size === 1;
  if (!uniformDimensions && frameCount > 0) {
    issues.push(`Non-uniform turnaround dimensions: ${[...dimensionKeys].join(', ')}.`);
  }
  if (!allUnderMobileByteLimit) {
    issues.push(`One or more frames violate the ${Math.round(MAX_LOCAL_DIFFUSION_OUTPUT_BYTES / 1024)} KB mobile byte limit.`);
  }
  const uniqueSeedCount = seedSet.size;
  if (frameCount > 1 && uniqueSeedCount < frameCount) {
    issues.push(`Duplicate seeds detected (${uniqueSeedCount}/${frameCount} unique).`);
  }
  const uniqueImageHashCount = hashSet.size;
  const duplicateByteViews = frameCount > 1 && uniqueImageHashCount < frameCount;
  if (duplicateByteViews) {
    issues.push(`Identical image payloads detected (${uniqueImageHashCount}/${frameCount} unique). Views may be duplicated rather than rotated.`);
  }

  let pixelMetricsStatus: 'measured' | 'not-provided' = 'not-provided';
  let scaleDriftRatio: number | null = null;
  let baselineDriftRatio: number | null = null;
  let centroidDriftRatio: number | null = null;
  let maxColorDelta: number | null = null;
  let verticalCentroidDriftRatio: number | null = null;
  let topAlignmentDriftRatio: number | null = null;
  let opposingHeightDiffRatio: number | null = null;
  let opposingWidthDiffRatio: number | null = null;
  let heightCoefficientOfVariation: number | null = null;
  let luminanceDrift: number | null = null;
  let notanRatioSpread: number | null = null;

  if (pixelMetrics && pixelMetrics.length === frameCount && frameCount > 0) {
    pixelMetricsStatus = 'measured';
    const heights = pixelMetrics.map((m) => m.bboxHeightRatio);
    const baselines = pixelMetrics.map((m) => m.baselineYRatio);
    const centroids = pixelMetrics.map((m) => m.centroidXRatio);
    scaleDriftRatio = Number((Math.max(...heights) - Math.min(...heights)).toFixed(4));
    baselineDriftRatio = Number((Math.max(...baselines) - Math.min(...baselines)).toFixed(4));
    centroidDriftRatio = Number((Math.max(...centroids) - Math.min(...centroids)).toFixed(4));

    const ref = pixelMetrics[0]!.meanRgb;
    maxColorDelta = Math.round(Math.max(...pixelMetrics.map((m) =>
      Math.hypot(m.meanRgb[0] - ref[0], m.meanRgb[1] - ref[1], m.meanRgb[2] - ref[2])
    )));

    const verticalCentroids = pixelMetrics.map((m) => m.centroidYRatio);
    const topEdges = pixelMetrics.map((m) => m.topYRatio);
    const luminances = pixelMetrics.map((m) => m.meanLuminance);
    const notanRatios = pixelMetrics.map((m) => m.notanLightRatio);
    verticalCentroidDriftRatio = Number((Math.max(...verticalCentroids) - Math.min(...verticalCentroids)).toFixed(4));
    topAlignmentDriftRatio = Number((Math.max(...topEdges) - Math.min(...topEdges)).toFixed(4));
    luminanceDrift = Number((Math.max(...luminances) - Math.min(...luminances)).toFixed(2));
    notanRatioSpread = Number((Math.max(...notanRatios) - Math.min(...notanRatios)).toFixed(4));

    const opposingPairs = [[0, 4], [2, 6], [1, 7], [3, 5]] as const;
    let maxOpposingHeight = 0;
    let maxOpposingWidth = 0;
    for (const [aIndex, bIndex] of opposingPairs) {
      const a = pixelMetrics[aIndex];
      const b = pixelMetrics[bIndex];
      if (!a || !b) continue;
      maxOpposingHeight = Math.max(maxOpposingHeight,
        Math.abs(a.bboxHeightRatio - b.bboxHeightRatio) /
          Math.max(0.0001, a.bboxHeightRatio, b.bboxHeightRatio));
      maxOpposingWidth = Math.max(maxOpposingWidth,
        Math.abs(a.bboxWidthRatio - b.bboxWidthRatio) /
          Math.max(0.0001, a.bboxWidthRatio, b.bboxWidthRatio));
    }
    opposingHeightDiffRatio = Number(maxOpposingHeight.toFixed(4));
    opposingWidthDiffRatio = Number(maxOpposingWidth.toFixed(4));

    const meanHeight = heights.reduce((sum, value) => sum + value, 0) / heights.length;
    const heightVariance = heights.reduce((sum, value) => sum + (value - meanHeight) ** 2, 0) / heights.length;
    heightCoefficientOfVariation = Number((meanHeight > 0 ? Math.sqrt(heightVariance) / meanHeight : 0).toFixed(4));

    if (pixelMetrics.some((m) => m.coverageRatio < 0.02)) {
      issues.push('One or more turnaround views appear empty or nearly blank.');
    }
    if (scaleDriftRatio > 0.14) {
      issues.push(`Silhouette scale (height) drift too high (${Math.round(scaleDriftRatio * 100)}%).`);
    }
    if (baselineDriftRatio > 0.08) {
      issues.push(`Ground baseline drift too high (${Math.round(baselineDriftRatio * 100)}%).`);
    }
    if (centroidDriftRatio > 0.12) {
      issues.push(`Horizontal centering drift too high (${Math.round(centroidDriftRatio * 100)}%).`);
    }
    if (maxColorDelta > 65) {
      issues.push(`Palette drift between views exceeds threshold (ΔRGB=${maxColorDelta}).`);
    }
    if (verticalCentroidDriftRatio > 0.08) {
      issues.push(`Vertical subject-centroid drift too high (${Math.round(verticalCentroidDriftRatio * 100)}%).`);
    }
    if (topAlignmentDriftRatio > 0.08) {
      issues.push(`Top/head alignment drift too high (${Math.round(topAlignmentDriftRatio * 100)}%).`);
    }
    if (opposingHeightDiffRatio > 0.14) {
      issues.push(`Opposing-view silhouette height mismatch too high (${Math.round(opposingHeightDiffRatio * 100)}%).`);
    }
    if (opposingWidthDiffRatio > 0.25) {
      issues.push(`Opposing-view silhouette width mismatch too high (${Math.round(opposingWidthDiffRatio * 100)}%).`);
    }
    if (heightCoefficientOfVariation > 0.09) {
      issues.push(`Cross-view silhouette height coefficient of variation too high (${Math.round(heightCoefficientOfVariation * 100)}%).`);
    }
    if (luminanceDrift > 36) {
      issues.push(`Cross-view luminance drift too high (${Math.round(luminanceDrift)}).`);
    }
    if (notanRatioSpread > 0.35) {
      issues.push(`Cross-view Notan light-ratio spread too high (${Math.round(notanRatioSpread * 100)}%).`);
    }
  }

  return {
    frameCount,
    canonicalOrderValid,
    uniformDimensions,
    dimensionsLabel: dimensionKeys.size === 1 ? [...dimensionKeys][0]! : null,
    allUnderMobileByteLimit,
    maxByteLength,
    totalByteLength,
    uniqueSeedCount,
    uniqueImageHashCount,
    duplicateByteViews,
    pixelMetricsStatus,
    scaleDriftRatio,
    baselineDriftRatio,
    centroidDriftRatio,
    maxColorDelta,
    verticalCentroidDriftRatio,
    topAlignmentDriftRatio,
    opposingHeightDiffRatio,
    opposingWidthDiffRatio,
    heightCoefficientOfVariation,
    luminanceDrift,
    notanRatioSpread,
    issues,
    passed: issues.length === 0,
  };
}

function buildViewerRelativeSideMap(view: LocalDiffusionCameraView): string {
  switch (view) {
    case 'front-0':
      return 'Side map: anatomical left appears on viewer-right; anatomical right appears on viewer-left.';
    case 'front-right-45':
      return 'Side map: anatomical right is nearest the camera and anatomical left recedes (front-right 3/4).';
    case 'right-90':
      return 'Side map: anatomical right side faces the camera; left is far side.';
    case 'rear-right-135':
      return 'Side map: anatomical right is nearest the camera and anatomical left recedes (rear-right 3/4).';
    case 'back-180':
      return 'Side map: anatomical left appears on viewer-left; anatomical right appears on viewer-right (true rear).';
    case 'rear-left-225':
      return 'Side map: anatomical left is nearest the camera and anatomical right recedes (rear-left 3/4).';
    case 'left-270':
      return 'Side map: anatomical left side faces the camera; right is far side.';
    case 'front-left-315':
      return 'Side map: anatomical left is nearest the camera and anatomical right recedes (front-left 3/4).';
    default:
      return 'Side map: preserve reference anatomy; do not mirror left/right markers.';
  }
}

function buildTurnaroundViewPrompt(params: {
  prompt: string;
  role: LocalDiffusionAssetRole;
  view: LocalDiffusionCameraView;
  viewIndex: number;
  setSeed: number;
  referenceConditioningApplied: boolean;
  visualTier?: VisualTier;
}): string {
  const { prompt, role, view, viewIndex, setSeed, referenceConditioningApplied, visualTier } = params;
  // Keep turnaround rules in extraDirective so buildLocalDiffusionPrompt runs
  // constructive planning and variation checks solely on the clean user brief.
  const viewIdentityRules = [
    `Turnaround view ${viewIndex + 1}/8: same subject identity, proportions, silhouette, costume, ground pivot; preserve asymmetric identity markers; same anatomical hand with visible grip contact; never mirror or flip; preserve brief style words.`,
    ...(view === 'right-90' || view === 'left-270'
      ? ['Strict profile view: true 90-degree side silhouette, not 3/4.']
      : []),
    ...(view === 'back-180'
      ? ['True rear view: show back of head, shoulders, clothing, footwear; do not reuse front.']
      : []),
    ...(referenceConditioningApplied && viewIndex > 0
      ? ['Anchor identity to view-1 ref_images; change only orthographic yaw.']
      : []),
    buildViewerRelativeSideMap(view),
  ].join(' ');
  return buildLocalDiffusionPrompt(
    prompt,
    role,
    view,
    setSeed,
    prompt,
    viewIdentityRules,
    visualTier
  );
}

/**
 * Regenerate one view of an existing 8-direction turnaround while preserving
 * the shared art-direction seed, side map, and optional view-0 reference anchor.
 */
export async function regenerateLocalDiffusionTurnaroundView(
  options: Omit<LocalDiffusionTurnaroundOptions, 'onProgress'> & {
    view: LocalDiffusionCameraView;
    viewSeed?: number;
    anchorReferenceImage?: Uint8Array;
  }
): Promise<LocalDiffusionTurnaroundFrame> {
  const prompt = options.prompt.trim();
  if (!prompt) throw new Error('LOCAL_DIFFUSION_PROMPT_REQUIRED');
  const setSeed = options.seed ?? createLocalDiffusionSeed();
  if (!Number.isSafeInteger(setSeed) || setSeed < 0 || setSeed > 0xffffffff) {
    throw new Error('LOCAL_DIFFUSION_SEED_INVALID');
  }
  const viewIndex = LOCAL_DIFFUSION_TURNAROUND_VIEWS.findIndex((item) => item.value === options.view);
  if (viewIndex < 0) throw new Error('LOCAL_DIFFUSION_VIEW_INVALID');
  // Reuse the canonical eight-view seed schedule when callers do not request an explicit reroll.
  const viewSeed = options.viewSeed ?? deriveViewSeed(setSeed, viewIndex);
  if (!Number.isSafeInteger(viewSeed) || viewSeed < 0 || viewSeed > 0xffffffff) {
    throw new Error('LOCAL_DIFFUSION_SEED_INVALID');
  }

  const capabilities = await checkLocalDiffusionServer(options.baseUrl, options.fetchImpl, options.signal);
  const referenceConditioningApplied = supportsLocalDiffusionReferenceImages(capabilities) &&
    Boolean(options.anchorReferenceImage) &&
    viewIndex > 0;
  const viewPrompt = buildTurnaroundViewPrompt({
    prompt,
    role: options.role ?? 'character',
    view: options.view,
    viewIndex,
    setSeed,
    referenceConditioningApplied,
    visualTier: options.visualTier,
  });
  const image = await generateLocalDiffusionImage({
    baseUrl: options.baseUrl,
    negativePrompt: options.negativePrompt,
    width: options.width,
    height: options.height,
    steps: options.steps,
    refinement: options.refinement,
    signal: options.signal,
    fetchImpl: options.fetchImpl,
    prompt: viewPrompt,
    seed: viewSeed,
    ...(referenceConditioningApplied && options.anchorReferenceImage
      ? { referenceImage: options.anchorReferenceImage }
      : {}),
  });
  return { view: options.view, seed: viewSeed, image };
}

/**
 * Generate a deterministic eight-view character study with one request in flight.
 * Sequential execution bounds memory on mobile and keeps the caller in control of
 * partial-result policy. When the model advertises ref_images, the first view is
 * reused as a reference anchor for the remaining seven views.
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
  const role = options.role ?? 'character';

  for (let index = 0; index < views.length; index += 1) {
    if (options.signal?.aborted) throw new DOMException('Generation aborted', 'AbortError');
    const view = views[index]!.value;
    const viewSeed = deriveViewSeed(seed, index);
    const viewPrompt = buildTurnaroundViewPrompt({
      prompt,
      role,
      view,
      viewIndex: index,
      setSeed: seed,
      referenceConditioningApplied,
      visualTier: options.visualTier,
    });
    const image = await generateLocalDiffusionImage({
      baseUrl: options.baseUrl,
      negativePrompt: options.negativePrompt,
      width: options.width,
      height: options.height,
      steps: options.steps,
      refinement: options.refinement,
      signal: options.signal,
      fetchImpl: options.fetchImpl,
      prompt: viewPrompt,
      seed: viewSeed,
      ...(referenceConditioningApplied && index > 0 && frames[0]
        ? { referenceImage: frames[0].image.bytes }
        : {}),
    });
    frames.push({ view, seed: viewSeed, image });
    options.onProgress?.(index + 1, views.length, view);
  }

  return {
    seed,
    frames,
    referenceConditioningApplied,
    consistency: validateLocalDiffusionTurnaround(frames),
  };
}
