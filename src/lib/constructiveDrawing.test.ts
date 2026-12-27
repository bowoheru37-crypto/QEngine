import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCameraCoverageDescriptors } from './cameraDirections';
import {
  buildConstructiveDrawingPlan,
  computeLoomisAtelierMetrics,
  generateConstructiveFaceLandmarks68,
  inferDrawingCategory,
  inferShapeLanguage,
  sampleConstructiveFbm2D,
  sampleConstructiveValueNoise2D,
  sampleConstructiveVoronoi2D,
  solveConstructiveTwoBoneIk2D,
} from './constructiveDrawing';

test('constructive drawing classifies all supported subject families', () => {
  const cases = [
    ['armored knight hero', 'humanoid'],
    ['red fox running', 'animal'],
    ['ancient dragon with wings', 'creature'],
    ['bamboo tree and orchid', 'plant'],
    ['isometric stone temple', 'building'],
    ['wooden chair', 'furniture'],
    ['retro motorcycle', 'vehicle'],
    ['crystal lantern artifact', 'object'],
  ] as const;
  for (const [prompt, expected] of cases) assert.equal(inferDrawingCategory(prompt), expected, prompt);
});

test('primary subject wins over later generic character words and negated subjects are ignored', () => {
  assert.equal(inferDrawingCategory('A dragon boss character with wings'), 'creature');
  assert.equal(inferDrawingCategory('A character concept of a dragon with wings'), 'creature');
  assert.equal(inferDrawingCategory('A knight with a dragon companion'), 'humanoid');
  assert.equal(inferDrawingCategory('A wolf character companion'), 'animal');
  assert.equal(inferDrawingCategory('A character concept'), 'humanoid');
  assert.equal(inferDrawingCategory('A knight hero, not a dragon'), 'humanoid');
});

test('shape language is prompt-conditioned and deterministic', () => {
  assert.equal(inferShapeLanguage('fierce dragon with blades'), 'triangle');
  assert.equal(inferShapeLanguage('cute round rabbit'), 'circle');
  assert.equal(inferShapeLanguage('armored knight with shield'), 'square');
});

test('Loomis metrics preserve explicit proportions and bound construction values', () => {
  const chibi = computeLoomisAtelierMetrics('chibi cute hero', 'humanoid', 'circle', 12);
  const heroic = computeLoomisAtelierMetrics('heroic warrior in front view', 'humanoid', 'triangle', 12);
  const profile = computeLoomisAtelierMetrics('portrait in profile', 'humanoid', 'square', 13);
  assert.equal(chibi.headUnits, 4.2);
  assert.equal(heroic.headUnits, 8);
  assert.equal(heroic.cranialYawDeg, 0);
  assert.ok(Math.abs(profile.cranialYawDeg) === 35);
  assert.ok(Math.abs(heroic.ribcageTiltDeg) <= 12);
  assert.ok(Math.abs(heroic.pelvisCounterTiltDeg) <= 10);
  assert.ok(heroic.shoulderToPelvisRatio >= 0.95 && heroic.shoulderToPelvisRatio <= 1.55);
  assert.ok(heroic.jawWedgeRatio >= 0.58 && heroic.jawWedgeRatio <= 0.92);
});

test('constructive plans are reproducible, seed-varied and include the complete direction/camera contract', () => {
  const prompt = 'Photorealistic heroic ranger running with leather armor and a bow';
  const first = buildConstructiveDrawingPlan(prompt, 1234);
  const replay = buildConstructiveDrawingPlan(prompt, 1234);
  const variant = buildConstructiveDrawingPlan(prompt, 1235);
  assert.deepEqual(first, replay);
  assert.notDeepEqual(first.loomisMetrics, variant.loomisMetrics);
  assert.equal(first.category, 'humanoid');
  assert.equal(first.photorealismProfile.enabled, true);
  assert.equal(first.photorealismProfile.evidenceBoundary, 'planner-constraints-only');
  assert.deepEqual(first.photorealismProfile.directionalViews.map((view) => view.azimuthDeg),
    [0, 45, 90, 135, 180, 225, 270, 315]);
  assert.deepEqual(first.photorealismProfile.directionalViews.map((view) => view.direction),
    ['front', 'front-right', 'right', 'rear-right', 'back', 'rear-left', 'left', 'front-left']);
  assert.equal(first.photorealismProfile.cameraSystem.perspectiveFocalLengthMm, 50);
  assert.equal(first.photorealismProfile.cameraSystem.orthographicForSpriteSheets, true);
  assert.match(first.promptGuidance, /Loomis scaffold/);
  assert.match(first.promptGuidance, /Notan 2-value check/);
  assert.ok(first.masterMethods.includes('Andrew Loomis Proportional Head & Body Scaffold'));
  assert.ok(first.masterMethods.includes('Hogarth Dynamic Foreshortening'));
  assert.ok(first.validationChecks.length >= 3);
});

test('negative realism clauses do not enable the photorealism construction profile', () => {
  const excluded = buildConstructiveDrawingPlan('A fantasy knight, not photorealistic', 9);
  const avoided = buildConstructiveDrawingPlan('Avoid realistic anatomy; create a stylized chibi guardian', 9);
  const requested = buildConstructiveDrawingPlan('A photorealistic fantasy knight', 9);
  assert.equal(excluded.photorealismProfile.enabled, false);
  assert.equal(excluded.photorealismProfile.target, 'stylized');
  assert.equal(excluded.visualFocusGuides.some((guide) => guide.startsWith('Photorealism & Atelier Optics pass')), false);
  assert.equal(inferDrawingCategory('No dragon, a knight hero'), 'humanoid');
  assert.equal(inferShapeLanguage('not fierce; friendly rabbit'), 'circle');
  assert.equal(computeLoomisAtelierMetrics('not chibi; heroic warrior', 'humanoid', 'triangle', 12).headUnits, 8);
  assert.equal(avoided.photorealismProfile.enabled, false);
  assert.equal(requested.photorealismProfile.enabled, true);
  assert.equal(requested.photorealismProfile.target, 'photoreal');
});

test('stylized prompts do not force photorealistic anatomy', () => {
  const plan = buildConstructiveDrawingPlan('chibi pixel-art knight', 5);
  assert.equal(plan.photorealismProfile.enabled, false);
  assert.equal(plan.photorealismProfile.target, 'stylized');
  assert.match(plan.promptGuidance, /preserve intentional asymmetry/);
});

test('two-bone IK clamps unreachable targets and returns finite joints', () => {
  const reachable = solveConstructiveTwoBoneIk2D(0, 0, 4, 0, 3, 3);
  assert.equal(reachable.clamped, false);
  assert.deepEqual(reachable.end, { x: 4, y: 0 });
  const unreachable = solveConstructiveTwoBoneIk2D(0, 0, 10, 0, 3, 3);
  assert.equal(unreachable.clamped, true);
  assert.ok(Number.isFinite(unreachable.elbow.x) && Number.isFinite(unreachable.elbow.y));
  assert.ok(Math.hypot(unreachable.end.x, unreachable.end.y) < 6);
  assert.throws(() => solveConstructiveTwoBoneIk2D(0, 0, 1, 1, 0, 3), /BONE_LENGTHS_MUST_BE_POSITIVE/);
});

test('facial construction emits 68 finite landmarks with yaw and expression support', () => {
  const neutral = generateConstructiveFaceLandmarks68(0, 0, 1);
  const turned = generateConstructiveFaceLandmarks68(0, 0, 1, Math.PI / 4, 0.1, 'smile');
  assert.equal(neutral.length, 68);
  assert.equal(turned.length, 68);
  assert.ok(neutral.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));
  assert.notDeepEqual(neutral, turned);
  assert.throws(() => generateConstructiveFaceLandmarks68(0, 0, 0), /RADIUS_MUST_BE_POSITIVE/);
});

test('seeded value noise, FBM and Voronoi fields are bounded and replayable', () => {
  const value = sampleConstructiveValueNoise2D(1.25, 4.75, 99);
  assert.equal(value, sampleConstructiveValueNoise2D(1.25, 4.75, 99));
  assert.notEqual(value, sampleConstructiveValueNoise2D(1.25, 4.75, 100));
  const fbm = sampleConstructiveFbm2D(2.1, 3.7, 5, 99);
  const voronoi = sampleConstructiveVoronoi2D(2.1, 3.7, 99);
  assert.ok(value >= 0 && value <= 1);
  assert.ok(fbm >= 0 && fbm <= 1);
  assert.ok(voronoi >= 0 && voronoi <= 1);
  assert.throws(() => sampleConstructiveFbm2D(0, 0, 9, 1), /OCTAVES_OUT_OF_RANGE/);
});


test('camera coverage matrix emits bounded unique 8-direction × elevation × projection × orbit descriptors', () => {
  const views = buildCameraCoverageDescriptors();
  assert.equal(views.length, 8 * 3 * 2 * 2);
  assert.equal(new Set(views.map((view) => view.coverageId)).size, views.length);
  assert.deepEqual(
    [...new Set(views.map((view) => view.direction))],
    ['front', 'front-right', 'right', 'rear-right', 'back', 'rear-left', 'left', 'front-left'],
  );
  assert.deepEqual([...new Set(views.map((view) => view.elevationDeg))], [10, 25, 45]);
  assert.deepEqual([...new Set(views.map((view) => view.projection))], ['perspective', 'orthographic']);
  assert.deepEqual([...new Set(views.map((view) => view.cameraOrbitMode))], ['fixed', 'per-direction']);
  assert.ok(views.every((view) => view.target.every(Number.isFinite)
    && view.cameraPosition.every(Number.isFinite)
    && view.framingDistance > 0));

  const closeElevations = buildCameraCoverageDescriptors({
    elevationsDeg: [12.0001, 12.0002],
    projections: ['orthographic'],
    cameraOrbitModes: ['fixed'],
  });
  assert.equal(closeElevations.length, 16);
  assert.equal(new Set(closeElevations.map((view) => view.coverageId)).size, 16,
    'distinct custom elevations must retain unique coverage identities');
});

test('camera orbit modes separate fixed world cameras from per-direction turnaround coverage', () => {
  const views = buildCameraCoverageDescriptors({
    elevationsDeg: [25],
    projections: ['orthographic'],
    cameraOrbitModes: ['fixed', 'per-direction'],
    cameraOrbitAzimuthDeg: 15,
  });
  const fixed = views.filter((view) => view.cameraOrbitMode === 'fixed');
  const tracking = views.filter((view) => view.cameraOrbitMode === 'per-direction');
  assert.equal(fixed.length, 8);
  assert.equal(tracking.length, 8);
  assert.ok(fixed.every((view) => view.cameraOrbitAzimuthDeg === 15));
  assert.deepEqual(tracking.map((view) => view.cameraOrbitAzimuthDeg), [15, 60, 105, 150, 195, 240, 285, 330]);
  assert.deepEqual(tracking.map((view) => view.subjectYawDeg), [0, 45, 90, 135, 180, 225, 270, 315]);

  const fixedZero = buildCameraCoverageDescriptors({
    elevationsDeg: [25], projections: ['orthographic'], cameraOrbitModes: ['fixed'], cameraOrbitAzimuthDeg: 0,
  });
  const fixedOffset = buildCameraCoverageDescriptors({
    elevationsDeg: [25], projections: ['orthographic'], cameraOrbitModes: ['fixed'], cameraOrbitAzimuthDeg: 15,
  });
  assert.notEqual(fixedZero[0]!.coverageId, fixedOffset[0]!.coverageId,
    'different camera orbit offsets must not collide in the coverage identity');
});

test('camera coverage derives perspective FOV and bounded framing from lens and subject dimensions', () => {
  const [portrait] = buildCameraCoverageDescriptors({
    elevationsDeg: [25],
    projections: ['perspective'],
    cameraOrbitModes: ['fixed'],
    focalLengthMm: 50,
    sensorHeightMm: 24,
    aspectRatio: 1,
    subjectRadius: 2,
    framingPadding: 1.5,
  });
  assert.ok(portrait);
  assert.ok(Math.abs((portrait.verticalFovDeg ?? 0) - 26.99146656) < 0.001);
  assert.ok(portrait.framingDistance > 2 * 1.5);
  assert.equal(portrait.orthographicHeight, null);
  assert.equal(portrait.orthographicWidth, null);

  const [orthographic] = buildCameraCoverageDescriptors({
    elevationsDeg: [25],
    projections: ['orthographic'],
    cameraOrbitModes: ['fixed'],
    aspectRatio: 2,
    subjectRadius: 2,
    framingPadding: 1.5,
  });
  assert.ok(orthographic);
  assert.equal(orthographic.verticalFovDeg, null);
  assert.equal(orthographic.orthographicHeight, 6);
  assert.equal(orthographic.orthographicWidth, 12);

  const [portraitOrthographic] = buildCameraCoverageDescriptors({
    elevationsDeg: [25], projections: ['orthographic'], cameraOrbitModes: ['fixed'],
    aspectRatio: 0.5, subjectRadius: 2, framingPadding: 1.5,
  });
  assert.ok(portraitOrthographic);
  assert.equal(portraitOrthographic.orthographicHeight, 12);
  assert.equal(portraitOrthographic.orthographicWidth, 6);
  assert.ok(portraitOrthographic.orthographicWidth >= 2 * 2 * 1.5,
    'portrait framing must preserve the full subject diameter horizontally');
});

test('camera coverage rejects unsafe lens, projection, range and descriptor budgets', () => {
  assert.throws(() => buildCameraCoverageDescriptors({ elevationsDeg: [90] }), /CAMERA_COVERAGE_ELEVATIONS_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ aspectRatio: 0 }), /CAMERA_COVERAGE_ASPECT_RATIO_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ aspectRatio: 0.01 }), /CAMERA_COVERAGE_ASPECT_RATIO_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ focalLengthMm: 0 }), /CAMERA_COVERAGE_LENS_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ verticalFovDeg: 120 }), /CAMERA_COVERAGE_FOV_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ framingPadding: 0.5 }), /CAMERA_COVERAGE_PADDING_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ subjectRadius: Number.NaN }), /CAMERA_COVERAGE_SUBJECT_RADIUS_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ maxViews: 8 }), /CAMERA_COVERAGE_VIEW_BUDGET_EXCEEDED/);
  assert.throws(() => buildCameraCoverageDescriptors({ projections: ['fisheye' as never] }), /CAMERA_COVERAGE_PROJECTIONS_INVALID/);
  assert.throws(() => buildCameraCoverageDescriptors({ cameraOrbitModes: ['automatic' as never] }), /CAMERA_COVERAGE_ORBIT_MODES_INVALID/);
});
