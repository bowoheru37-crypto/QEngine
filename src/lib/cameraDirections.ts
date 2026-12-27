export const EIGHT_DIRECTION_VIEWS = [
  { direction: 'front', azimuthDeg: 0, value: 'front-0', label: 'Front · 0°', directive: 'front view, 0 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'front-right', azimuthDeg: 45, value: 'front-right-45', label: 'Front-right · 45°', directive: 'front-right three-quarter view, 45 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'right', azimuthDeg: 90, value: 'right-90', label: 'Right · 90°', directive: 'right side view, 90 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'rear-right', azimuthDeg: 135, value: 'rear-right-135', label: 'Rear-right · 135°', directive: 'rear-right view, 135 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'back', azimuthDeg: 180, value: 'back-180', label: 'Back · 180°', directive: 'back view, 180 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'rear-left', azimuthDeg: 225, value: 'rear-left-225', label: 'Rear-left · 225°', directive: 'rear-left view, 225 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'left', azimuthDeg: 270, value: 'left-270', label: 'Left · 270°', directive: 'left side view, 270 degree yaw, orthographic camera, fixed elevation and scale' },
  { direction: 'front-left', azimuthDeg: 315, value: 'front-left-315', label: 'Front-left · 315°', directive: 'front-left view, 315 degree yaw, orthographic camera, fixed elevation and scale' },
] as const;

export const ADDITIONAL_CAMERA_VIEWS = [
  { value: 'eye-level-perspective', label: 'Eye-level perspective', directive: 'eye-level perspective camera, natural perspective convergence, neutral 50mm-equivalent lens' },
  { value: 'high-angle-perspective', label: 'High-angle perspective', directive: 'high-angle perspective camera looking down approximately 30 degrees, preserve spatial proportions' },
  { value: 'low-angle-perspective', label: 'Low-angle perspective', directive: 'low-angle perspective camera looking upward approximately 20 degrees, preserve spatial proportions' },
  { value: 'top-down-orthographic', label: 'Top-down orthographic', directive: 'top-down 90 degree orthographic camera, parallel projection, no perspective convergence' },
  { value: 'isometric-orthographic', label: 'Isometric orthographic', directive: 'true isometric orthographic projection, parallel axes, no perspective convergence' },
] as const;

export const CAMERA_VIEW_PRESETS = [...EIGHT_DIRECTION_VIEWS, ...ADDITIONAL_CAMERA_VIEWS] as const;

export const OFFLINE_CAMERA_STUDY_VIEWS = [
  { id: 'front-ortho', yaw: 0, projection: 'orthographic', elevation: 0 },
  { id: 'side-ortho', yaw: 90, projection: 'orthographic', elevation: 0 },
  { id: 'rear-ortho', yaw: 180, projection: 'orthographic', elevation: 0 },
  { id: 'eye-level', yaw: 35, projection: 'perspective', elevation: 0 },
  { id: 'high-angle', yaw: 35, projection: 'perspective', elevation: 35 },
  { id: 'low-angle', yaw: 35, projection: 'perspective', elevation: -25 },
  { id: 'isometric', yaw: 45, projection: 'orthographic', elevation: 35.264 },
] as const;

export const CAMERA_ELEVATION_PRESETS = [10, 25, 45] as const;
export const CAMERA_PERSPECTIVE_FOCAL_LENGTH_MM = 50 as const;
export const CAMERA_PROJECTION_MODES = ['perspective', 'orthographic'] as const;

export type CameraDirectionName = typeof EIGHT_DIRECTION_VIEWS[number]['direction'];
export type CameraViewPreset = typeof CAMERA_VIEW_PRESETS[number]['value'];
export type OfflineCameraStudyPreset = typeof OFFLINE_CAMERA_STUDY_VIEWS[number];

export const CAMERA_ORBIT_MODES = ['fixed', 'per-direction'] as const;
export type CameraOrbitMode = typeof CAMERA_ORBIT_MODES[number];

export interface CameraCoverageOptions {
  /** Elevation angles used for the independent camera-coverage pass. */
  elevationsDeg?: readonly number[];
  projections?: readonly (typeof CAMERA_PROJECTION_MODES[number])[];
  cameraOrbitModes?: readonly CameraOrbitMode[];
  /** Fixed camera orbit, or offset added to the subject yaw in per-direction mode. */
  cameraOrbitAzimuthDeg?: number;
  aspectRatio?: number;
  focalLengthMm?: number;
  sensorHeightMm?: number;
  /** Optional explicit vertical field-of-view override for perspective cameras. */
  verticalFovDeg?: number;
  /** Radius of the subject's bounding sphere in world units. */
  subjectRadius?: number;
  /** Framing multiplier; larger values leave more empty space around the subject. */
  framingPadding?: number;
  /** Hard cap on emitted descriptors; rendering remains a separate operation. */
  maxViews?: number;
}

export interface CameraCoverageDescriptor {
  coverageId: string;
  direction: CameraDirectionName;
  subjectYawDeg: number;
  elevationDeg: number;
  projection: typeof CAMERA_PROJECTION_MODES[number];
  cameraOrbitMode: CameraOrbitMode;
  cameraOrbitAzimuthDeg: number;
  aspectRatio: number;
  target: readonly [number, number, number];
  cameraPosition: readonly [number, number, number];
  focalLengthMm: number;
  sensorHeightMm: number;
  verticalFovDeg: number | null;
  orthographicHeight: number | null;
  orthographicWidth: number | null;
  framingDistance: number;
}

/** Normalize yaw to the canonical [0, 360) range. */
function normalizeCameraYaw(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

function cameraCoverageFov(focalLengthMm: number, sensorHeightMm: number): number {
  return (2 * Math.atan(sensorHeightMm / (2 * focalLengthMm)) * 180) / Math.PI;
}

function cameraCoverageNumber(value: number): string {
  // Preserve the full round-trippable number so close custom elevations cannot collide.
  return value.toString().replace(/-/g, 'm').replace(/\./g, 'p').replace(/\+/g, '');
}

/**
 * Build a bounded camera-coverage matrix for character turnarounds and camera studies.
 *
 * This adapts the descriptor/math portion of the owned GenQ humanoid camera workflow.
 * It deliberately emits plain metadata only: no Three.js scene, renderer, GPU work,
 * image rasterization, network request or additional model dependency is required.
 *
 * Default matrix: 8 subject directions × 3 elevations × 2 projections × 2 orbit
 * modes = 96 descriptors. Callers decide which descriptors to render; generation
 * of 96 frames is never triggered by this function.
 */
export function buildCameraCoverageDescriptors(
  options: CameraCoverageOptions = {},
): CameraCoverageDescriptor[] {
  const elevations = options.elevationsDeg ?? CAMERA_ELEVATION_PRESETS;
  const projections = options.projections ?? CAMERA_PROJECTION_MODES;
  const orbitModes = options.cameraOrbitModes ?? CAMERA_ORBIT_MODES;
  const orbitOffset = options.cameraOrbitAzimuthDeg ?? 0;
  const aspectRatio = options.aspectRatio ?? 1;
  const focalLengthMm = options.focalLengthMm ?? CAMERA_PERSPECTIVE_FOCAL_LENGTH_MM;
  const sensorHeightMm = options.sensorHeightMm ?? 24;
  const subjectRadius = options.subjectRadius ?? 1;
  const framingPadding = options.framingPadding ?? 1.2;
  const maxViews = options.maxViews ?? 96;
  const verticalFov = options.verticalFovDeg ?? cameraCoverageFov(focalLengthMm, sensorHeightMm);

  if (!Array.isArray(elevations) || elevations.length < 1 || elevations.length > 3
    || elevations.some((value) => !Number.isFinite(value) || value <= -89 || value >= 89)
    || new Set(elevations).size !== elevations.length) {
    throw new RangeError('CAMERA_COVERAGE_ELEVATIONS_INVALID');
  }
  if (!Array.isArray(projections) || projections.length < 1 || projections.length > CAMERA_PROJECTION_MODES.length
    || projections.some((value) => !CAMERA_PROJECTION_MODES.includes(value))
    || new Set(projections).size !== projections.length) {
    throw new TypeError('CAMERA_COVERAGE_PROJECTIONS_INVALID');
  }
  if (!Array.isArray(orbitModes) || orbitModes.length < 1 || orbitModes.length > CAMERA_ORBIT_MODES.length
    || orbitModes.some((value) => !CAMERA_ORBIT_MODES.includes(value))
    || new Set(orbitModes).size !== orbitModes.length) {
    throw new TypeError('CAMERA_COVERAGE_ORBIT_MODES_INVALID');
  }
  if (!Number.isFinite(orbitOffset) || Math.abs(orbitOffset) > 3600) {
    throw new RangeError('CAMERA_COVERAGE_ORBIT_AZIMUTH_INVALID');
  }
  if (!Number.isFinite(aspectRatio) || aspectRatio < 1 / 16 || aspectRatio > 16) {
    throw new RangeError('CAMERA_COVERAGE_ASPECT_RATIO_INVALID');
  }
  if (!Number.isFinite(focalLengthMm) || focalLengthMm < 1 || focalLengthMm > 1000
    || !Number.isFinite(sensorHeightMm) || sensorHeightMm < 1 || sensorHeightMm > 100) {
    throw new RangeError('CAMERA_COVERAGE_LENS_INVALID');
  }
  if (!Number.isFinite(verticalFov) || verticalFov <= 1 || verticalFov >= 120) {
    throw new RangeError('CAMERA_COVERAGE_FOV_INVALID');
  }
  if (!Number.isFinite(subjectRadius) || subjectRadius <= 0 || subjectRadius > 100_000) {
    throw new RangeError('CAMERA_COVERAGE_SUBJECT_RADIUS_INVALID');
  }
  if (!Number.isFinite(framingPadding) || framingPadding < 1 || framingPadding > 4) {
    throw new RangeError('CAMERA_COVERAGE_PADDING_INVALID');
  }
  if (!Number.isSafeInteger(maxViews) || maxViews < 1 || maxViews > 96) {
    throw new RangeError('CAMERA_COVERAGE_MAX_VIEWS_INVALID');
  }

  const viewCount = EIGHT_DIRECTION_VIEWS.length * elevations.length * projections.length * orbitModes.length;
  if (viewCount > maxViews) throw new RangeError('CAMERA_COVERAGE_VIEW_BUDGET_EXCEEDED');

  const descriptors: CameraCoverageDescriptor[] = [];
  for (const direction of EIGHT_DIRECTION_VIEWS) {
    for (const elevationDeg of elevations) {
      for (const projection of projections) {
        for (const cameraOrbitMode of orbitModes) {
          const cameraOrbitAzimuthDeg = normalizeCameraYaw(
            orbitOffset + (cameraOrbitMode === 'per-direction' ? direction.azimuthDeg : 0),
          );
          const yaw = (cameraOrbitAzimuthDeg * Math.PI) / 180;
          const elevation = (elevationDeg * Math.PI) / 180;
          const cosElevation = Math.cos(elevation);
          const sinElevation = Math.sin(elevation);
          const horizontalFov = 2 * Math.atan(Math.tan((verticalFov * Math.PI) / 360) * aspectRatio);
          const limitingHalfFov = Math.min(verticalFov, (horizontalFov * 180) / Math.PI) * Math.PI / 360;
          const framingDistance = projection === 'perspective'
            ? (subjectRadius * framingPadding) / Math.max(0.001, Math.sin(limitingHalfFov))
            : 0;
          const orthographicHeight = projection === 'orthographic'
            ? subjectRadius * 2 * framingPadding * Math.max(1, 1 / aspectRatio)
            : null;
          const orthographicWidth = orthographicHeight === null
            ? null
            : orthographicHeight * aspectRatio;
          const cameraDistance = projection === 'perspective'
            ? framingDistance
            : subjectRadius * 4 * framingPadding;
          const subjectYawDeg = direction.azimuthDeg;
          const coverageId = [
            direction.value,
            'e' + cameraCoverageNumber(elevationDeg),
            'o' + cameraCoverageNumber(cameraOrbitAzimuthDeg),
            projection,
            cameraOrbitMode,
          ].join('__');

          descriptors.push({
            coverageId,
            direction: direction.direction,
            subjectYawDeg,
            elevationDeg,
            projection,
            cameraOrbitMode,
            cameraOrbitAzimuthDeg,
            aspectRatio,
            target: [0, 0, 0],
            cameraPosition: [
              Math.sin(yaw) * cosElevation * cameraDistance,
              sinElevation * cameraDistance,
              Math.cos(yaw) * cosElevation * cameraDistance,
            ],
            focalLengthMm,
            sensorHeightMm,
            verticalFovDeg: projection === 'perspective' ? verticalFov : null,
            orthographicHeight,
            orthographicWidth,
            framingDistance: cameraDistance,
          });
        }
      }
    }
  }
  return descriptors;
}

