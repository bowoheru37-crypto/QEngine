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
