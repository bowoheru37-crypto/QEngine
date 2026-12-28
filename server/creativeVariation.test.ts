import assert from 'node:assert/strict';
import test from 'node:test';
import { VISUAL_LEXICON, RUNTIME_COST_BUDGET, buildNegative, planRuntime, resolveVisualPreset, selectVisualTerms, getVisualRoleTags, validateVisualLexicon, visualTierForQualityPreset } from '../src/lib/visualLexicon.ts';
import { bakePresetMaterialTextures, bakeProceduralTextures, buildGodotPresetMaterialTres, buildGodotStandardMaterialTres } from '../src/lib/bakeTextures.ts';
import { buildCreativeVariationPlan, resolveArtStyleProfile } from './creativeVariation.ts';

test('creative variation is reproducible for the same seed and variation index', () => {
  const input = {
    prompt: 'A red fantasy warrior character, full-body, no text',
    visualStyle: 'photorealistic',
    seed: 731,
    variationIndex: 4,
  };
  assert.deepEqual(buildCreativeVariationPlan(input), buildCreativeVariationPlan(input));
});

test('a new variation index changes art direction without changing prompt identity', () => {
  const base = { prompt: 'A red fantasy warrior character, full-body, no text', seed: 731 };
  const first = buildCreativeVariationPlan({ ...base, variationIndex: 0 });
  const second = buildCreativeVariationPlan({ ...base, variationIndex: 1 });
  assert.equal(first.promptFingerprint, second.promptFingerprint);
  assert.notEqual(first.variationId, second.variationId);
  assert.notEqual(first.direction, second.direction);
  assert.equal(first.constraints.some((item) => item.includes('red')), true);
  assert.equal(first.constraints.some((item) => item.includes('no text')), true);
});

test('different seeds vary real creative dimensions while retaining prompt identity and hard constraints', () => {
  const base = {
    prompt: 'A photorealistic red fantasy warrior character, full-body, no text',
    visualStyle: 'photorealistic',
    variationIndex: 3,
  };
  const first = buildCreativeVariationPlan({ ...base, seed: 4101 });
  const second = buildCreativeVariationPlan({ ...base, seed: 4102 });
  const creativeDimensions = [
    'camera', 'palette', 'lineLanguage', 'surface', 'composition',
    'artDirector', 'lighting', 'silhouette', 'detailDensity',
  ] as const;
  assert.equal(first.promptFingerprint, second.promptFingerprint);
  assert.notEqual(first.variationId, second.variationId);
  assert.ok(creativeDimensions.some((key) => first[key] !== second[key]));
  assert.ok(first.constraints.some((item) => item.includes('red')));
  assert.ok(second.constraints.some((item) => item.includes('red')));
  assert.ok(first.constraints.some((item) => item.includes('no text')));
  assert.ok(second.constraints.some((item) => item.includes('no text')));
});

test('materially different prompt intent changes semantic conditioning with the same seed', () => {
  const desertTemple = buildCreativeVariationPlan({
    prompt: 'A photorealistic stone temple in a vast desert at sunrise',
    visualStyle: 'photorealistic',
    seed: 6502,
    variationIndex: 0,
  });
  const underwaterCity = buildCreativeVariationPlan({
    prompt: 'A photorealistic glass city underwater at night',
    visualStyle: 'photorealistic',
    seed: 6502,
    variationIndex: 0,
  });
  assert.notEqual(desertTemple.promptFingerprint, underwaterCity.promptFingerprint);
  assert.notDeepEqual(desertTemple.semanticSignals, underwaterCity.semanticSignals);
  assert.match(desertTemple.direction, /environment:.*desert/i);
  assert.match(underwaterCity.direction, /environment:.*(underwater|city)/i);
  assert.match(desertTemple.direction, /sunrise/i);
  assert.match(underwaterCity.direction, /night/i);
});

test('explicit camera and visual style remain hard constraints', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Isometric blue robot character, no logo',
    visualStyle: 'cel-shaded',
    seed: 12,
    variationIndex: 9,
  });
  assert.equal(plan.camera, 'isometric');
  assert.equal(plan.visualStyle, 'cel-shaded');
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(plan.constraints.some((item) => item.includes('no logo')));
});

test('negative camera clauses do not override the requested positive camera', () => {
  const cases = [
    { prompt: 'A fantasy knight, not isometric, use front view', expected: 'orthographic' },
    { prompt: 'A portrait character, not portrait, full-body view', expected: 'full-body' },
    { prompt: 'A character without macro framing, use a wide shot', expected: 'wide-cinematic' },
  ] as const;

  for (const [index, item] of cases.entries()) {
    const plan = buildCreativeVariationPlan({
      prompt: item.prompt,
      seed: 900 + index,
      variationIndex: index,
    });
    assert.equal(plan.camera, item.expected, item.prompt);
  }
});

test('avoid and hindari clauses are treated as negative intent across camera, style and asset role', () => {
  const avoidedCamera = buildCreativeVariationPlan({
    prompt: 'A fantasy knight, avoid isometric, use front view',
    seed: 901,
    variationIndex: 0,
  });
  assert.equal(avoidedCamera.camera, 'orthographic');

  const avoidedStyle = buildCreativeVariationPlan({
    prompt: 'Avoid photorealistic rendering; use watercolor illustration',
    seed: 902,
    variationIndex: 0,
  });
  assert.equal(avoidedStyle.visualStyle, 'watercolor');
  assert.equal(avoidedStyle.palette, 'warm-analogous');

  const avoidedHumanoid = buildCreativeVariationPlan({
    prompt: 'Hindari character; buat koin harta karun sebagai prop.',
    seed: 903,
    variationIndex: 0,
  });
  assert.equal(avoidedHumanoid.assetRole, 'prop');
  assert.equal(avoidedHumanoid.characterAsset, false);
  assert.equal(avoidedHumanoid.characterConstruction, null);
});

test('character assets receive Loomis construction and separated eight-direction camera guidance', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a game character sprite sheet for a fantasy knight',
    seed: 22,
    variationIndex: 2,
  });
  assert.equal(plan.characterAsset, true);
  assert.match(plan.direction, /Loomis cranial sphere/);
  assert.match(plan.direction, /front-right 3\/4/);
  assert.match(plan.direction, /eye-level, high-angle, low-angle and isometric/);
  assert.match(plan.direction, /equal-size cells/);
});

test('negative color clauses are not promoted to positive constraints', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A robot without red paint, use blue metal',
    seed: 1,
    variationIndex: 0,
  });
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(!plan.constraints.some((item) => item.includes('red')));
});

test('all requested colors and additional negative constraints are preserved', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A red and blue armor with gold trim, without watermark, no border',
    seed: 17,
    variationIndex: 3,
  });
  assert.ok(plan.constraints.some((item) => item.includes('red')));
  assert.ok(plan.constraints.some((item) => item.includes('blue')));
  assert.ok(plan.constraints.some((item) => item.includes('gold')));
  assert.ok(plan.constraints.some((item) => item.includes('without watermark')));
  assert.ok(plan.constraints.some((item) => item.includes('no border')));
});

test('character construction exposes eight orthographic yaw views and separate camera studies', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a heroic fantasy knight character, full-body, dynamic running pose',
    seed: 19,
    variationIndex: 2,
  });
  const construction = plan.characterConstruction;
  assert.ok(construction);
  assert.equal(construction.headUnits, 8);
  assert.deepEqual(construction.directionViews.map((view) => view.yawDeg), [0, 45, 90, 135, 180, 225, 270, 315]);
  assert.ok(construction.directionViews.every((view) => view.camera === 'orthographic'));
  assert.ok(construction.cameraStudies.some((study) => study.id === 'high-angle' && study.projection === 'perspective'));
  assert.ok(construction.cameraStudies.some((study) => study.id === 'isometric' && study.projection === 'orthographic'));
  assert.ok(construction.methodStack.some((method) => method.startsWith('Loomis:')));
  assert.ok(construction.methodStack.some((method) => method.startsWith('Asaro:')));
  assert.match(plan.direction, /front=0deg.*front-right=45deg.*right=90deg.*rear-right=135deg.*back=180deg.*rear-left=225deg.*left=270deg.*front-left=315deg/);
  assert.match(plan.direction, /high-angle \[perspective, yaw 35deg, elevation 35deg\]/);
});

test('non-character prompts do not receive a humanoid construction rig', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create an isometric medieval village environment scene',
    seed: 3,
    variationIndex: 1,
  });
  assert.equal(plan.characterConstruction, null);
});

test('invalid seeds and variation indexes are rejected', () => {
  assert.throws(() => buildCreativeVariationPlan({ prompt: 'robot', seed: -1, variationIndex: 0 }), /CREATIVE_SEED/);
  assert.throws(() => buildCreativeVariationPlan({ prompt: 'robot', seed: 1, variationIndex: -1 }), /CREATIVE_VARIATION_INDEX/);
});


test('visual style participates in variation identity without changing the prompt fingerprint', () => {
  const prompt = 'Create a fantasy knight character sprite sheet';
  const pixel = buildCreativeVariationPlan({ prompt, visualStyle: 'pixel art', seed: 42, variationIndex: 0, genre: 'action RPG', assetRole: 'character' });
  const realistic = buildCreativeVariationPlan({ prompt, visualStyle: 'photorealistic', seed: 42, variationIndex: 0, genre: 'action RPG', assetRole: 'character' });
  assert.equal(pixel.promptFingerprint, realistic.promptFingerprint);
  assert.notEqual(pixel.variationId, realistic.variationId);
  assert.notEqual(pixel.direction, realistic.direction);
});

test('genre and asset role participate in deterministic variation identity and role-specific direction', () => {
  const base = { prompt: 'Create a reusable fantasy arena asset', seed: 404, variationIndex: 2 };
  const horrorScene = buildCreativeVariationPlan({ ...base, genre: 'horror', assetRole: 'scene' });
  const racingHud = buildCreativeVariationPlan({ ...base, genre: 'racing', assetRole: 'hud' });
  const replay = buildCreativeVariationPlan({ ...base, genre: 'horror', assetRole: 'scene' });

  assert.deepEqual(horrorScene, replay);
  assert.notEqual(horrorScene.variationId, racingHud.variationId);
  assert.equal(horrorScene.genre, 'horror');
  assert.equal(horrorScene.assetRole, 'scene');
  assert.match(horrorScene.direction, /playable-space composition/);
  assert.match(racingHud.direction, /safe areas, contrast, touch targets/);
  assert.match(racingHud.direction, /GAMEPLAY GENRE: racing/);
});

test('genre and asset role are inferred from prompt when explicit metadata is absent', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Design a horror game HUD overlay with readable mobile controls',
    seed: 89,
    variationIndex: 1,
  });
  assert.equal(plan.genre, 'horror');
  assert.equal(plan.assetRole, 'hud');
  assert.match(plan.direction, /ASSET ROLE: HUD/);
});

test('non-character sprites and spritesheets do not receive humanoid Loomis construction', () => {
  const coinSheet = buildCreativeVariationPlan({
    prompt: 'Create a sprite sheet of glowing coins, potion bottles and collectible keys',
    seed: 91,
    variationIndex: 0,
  });
  assert.equal(coinSheet.assetRole, 'spritesheet');
  assert.equal(coinSheet.characterAsset, false);
  assert.equal(coinSheet.characterConstruction, null);
  assert.match(coinSheet.direction, /ASSET ROLE: spritesheet/);
  assert.doesNotMatch(coinSheet.direction, /CHARACTER CONSTRUCTION:/);

  const propSprite = buildCreativeVariationPlan({
    prompt: 'Create a 2D sprite of an ancient treasure chest',
    seed: 92,
    variationIndex: 0,
  });
  assert.equal(propSprite.assetRole, 'sprite');
  assert.equal(propSprite.characterAsset, false);
  assert.equal(propSprite.characterConstruction, null);
  assert.match(propSprite.direction, /ASSET ROLE: sprite/);
});

test('character sprites still receive construction guidance without changing their sprite role', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a 2D sprite of a fantasy knight with ornate armor',
    seed: 93,
    variationIndex: 0,
  });
  assert.equal(plan.assetRole, 'sprite');
  assert.equal(plan.characterAsset, true);
  assert.ok(plan.characterConstruction);
  assert.match(plan.direction, /Loomis cranial sphere/);
});

test('negative character and asset-role clauses do not trigger humanoid construction', () => {
  const coinsOnly = buildCreativeVariationPlan({
    prompt: 'Create a sprite sheet with no character, only coins, potion items and treasure keys',
    seed: 94,
    variationIndex: 0,
  });
  assert.equal(coinsOnly.assetRole, 'spritesheet');
  assert.equal(coinsOnly.characterAsset, false);
  assert.equal(coinsOnly.characterConstruction, null);

  const propsOnly = buildCreativeVariationPlan({
    prompt: 'Create a forest game scene with no character and no hero; focus on trees',
    seed: 95,
    variationIndex: 0,
  });
  assert.equal(propsOnly.assetRole, 'scene');
  assert.equal(propsOnly.characterAsset, false);
  assert.equal(propsOnly.characterConstruction, null);
});

test('negated anatomy, pose and camera descriptors do not alter character construction metrics', () => {
  const neutral = buildCreativeVariationPlan({
    prompt: 'A heroic knight, not chibi, not heavy, no tank build, not running, no profile view, not high-angle; use front view and eye-level camera',
    seed: 96,
    variationIndex: 0,
  });
  assert.equal(neutral.characterAsset, true);
  assert.equal(neutral.characterConstruction?.headUnits, 8);
  assert.equal(neutral.characterConstruction?.lineOfAction, 'I');
  assert.equal(neutral.characterConstruction?.shoulderToPelvisRatio, 1.35);
  assert.equal(neutral.characterConstruction?.cranialYawDeg, 0);
  assert.equal(neutral.characterConstruction?.cranialPitchDeg, 0);

  const positive = buildCreativeVariationPlan({
    prompt: 'A chibi tank knight running in profile from a low angle',
    seed: 97,
    variationIndex: 0,
  });
  assert.equal(positive.characterConstruction?.headUnits, 4.2);
  assert.equal(positive.characterConstruction?.lineOfAction, 'S');
  assert.equal(Math.abs(positive.characterConstruction?.cranialYawDeg ?? 0), 35);
  assert.equal(positive.characterConstruction?.cranialPitchDeg, 14);
});


test('distinct concrete prompt details become explicit semantic conditioning signals', () => {
  const moonlit = buildCreativeVariationPlan({
    prompt: 'A moonlit forest with a wooden ranger running through fog',
    seed: 707,
    variationIndex: 0,
  });
  const crystal = buildCreativeVariationPlan({
    prompt: 'A glowing forest with ancient crystal ruins and mushrooms',
    seed: 707,
    variationIndex: 0,
  });
  assert.ok(moonlit.semanticSignals.some((signal) => signal.includes('moonlit')));
  assert.ok(moonlit.semanticSignals.some((signal) => signal.includes('wood')));
  assert.ok(moonlit.semanticSignals.some((signal) => signal.includes('running')));
  assert.ok(crystal.semanticSignals.some((signal) => signal.includes('glowing')));
  assert.ok(crystal.semanticSignals.some((signal) => signal.includes('crystal')));
  assert.notDeepEqual(moonlit.semanticSignals, crystal.semanticSignals);
  assert.match(crystal.direction, /SEMANTIC FEATURES:/);
});

test('semantic extraction respects negative clauses', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A forest scene without fog, no crystal material, with wooden props',
    seed: 708,
    variationIndex: 0,
  });
  assert.ok(!plan.semanticSignals.some((signal) => signal.includes('fog')));
  assert.ok(!plan.semanticSignals.some((signal) => signal.includes('crystal')));
  assert.ok(plan.semanticSignals.some((signal) => signal.includes('wood')));
});


test('explicit rendering styles select coherent palette, line and surface techniques', () => {
  const make = (visualStyle: string) => buildCreativeVariationPlan({
    prompt: 'Create a reusable game character asset',
    visualStyle,
    seed: 811,
    variationIndex: 7,
  });

  const photoreal = make('photorealistic');
  assert.equal(photoreal.palette, 'naturalistic');
  assert.equal(photoreal.lineLanguage, 'technical-precision');
  assert.equal(photoreal.surface, 'micro-detail');

  const pixel = make('pixel art');
  assert.equal(pixel.palette, 'limited-accent');
  assert.equal(pixel.lineLanguage, 'clean-contour');
  assert.equal(pixel.surface, 'flat-cutout');

  const watercolor = make('watercolor');
  assert.equal(watercolor.lineLanguage, 'painterly-lost-edge');
  assert.equal(watercolor.surface, 'layered-wash');

  const cel = make('cel-shaded anime');
  assert.equal(cel.lineLanguage, 'variable-ink');
  assert.equal(cel.surface, 'cel-ramp');

  const lowPoly = make('low-poly');
  assert.equal(lowPoly.surface, 'faceted-shading');
});


test('character construction exposes deterministic Loomis, contrapposto, Notan and focal metrics', () => {
  const input = {
    prompt: 'A photorealistic heroic knight running at night, portrait framing',
    seed: 5150,
    variationIndex: 2,
  };
  const first = buildCreativeVariationPlan(input).characterConstruction;
  const replay = buildCreativeVariationPlan(input).characterConstruction;
  assert.ok(first);
  assert.deepEqual(first, replay);
  assert.equal(first.headUnits, 8);
  assert.equal(first.jawWedgeRatio, 0.88);
  assert.equal(first.lineOfAction, 'S');
  assert.ok(Math.abs(first.ribcageTiltDeg) <= 12);
  assert.equal(first.pelvisCounterTiltDeg, -Math.round(first.ribcageTiltDeg * 0.78));
  assert.equal(first.notanTargetLightRatio, 0.36);
  assert.equal(first.goldenRatioFocalX, 0.382);
  assert.equal(first.goldenRatioFocalY, 0.382);
  const leftFacing = buildCreativeVariationPlan({
    prompt: 'A left-facing heroic knight portrait',
    seed: 5153,
    variationIndex: 0,
  }).characterConstruction;
  assert.ok(leftFacing);
  assert.equal(leftFacing.goldenRatioFocalX, 0.618);
  assert.equal(first.recommendedConstructionMode, 'asaro');

  const chibi = buildCreativeVariationPlan({
    prompt: 'A cute chibi character portrait',
    seed: 5151,
    variationIndex: 0,
  }).characterConstruction;
  assert.ok(chibi);
  assert.equal(chibi.headUnits, 4.2);
  assert.equal(chibi.jawWedgeRatio, 0.78);

  const assassin = buildCreativeVariationPlan({
    prompt: 'A fierce assassin character',
    seed: 5152,
    variationIndex: 0,
  }).characterConstruction;
  assert.ok(assassin);
  assert.equal(assassin.jawWedgeRatio, 0.62);
});


test('art style profiles resolve distinct rendering contracts and quality gates', () => {
  const cases = [
    ['photorealistic', 'photorealistic', 'micro-detail'],
    ['semi-realistic fantasy', 'semi-realistic', 'soft-airbrush'],
    ['anime cel shading', 'anime', 'cel-ramp'],
    ['16-bit pixel art', 'pixel-art', 'flat-cutout'],
    ['watercolor concept art', 'watercolor', 'layered-wash'],
    ['hand-painted game texture', 'hand-painted', 'dry-brush'],
    ['low-poly 3D', 'low-poly', 'faceted-shading'],
    ['stylized 3D character', 'stylized-3d', 'faceted-shading'],
    ['isometric game assets', 'isometric', 'flat-cutout'],
    ['dark fantasy', 'dark-fantasy', 'dry-brush'],
    ['comic ink illustration', 'comic-ink', 'crosshatch'],
    ['vector flat design', 'vector-flat', 'flat-cutout'],
    ['claymation toy character', 'clay-toon', 'soft-airbrush'],
  ] as const;
  for (const [style, family, surface] of cases) {
    const profile = resolveArtStyleProfile(style);
    assert.equal(profile.family, family, style);
    assert.equal(profile.surface, surface, style);
    assert.ok(profile.renderingGuidance.length > 20);
    assert.ok(profile.qualityChecks.length >= 3);
  }
});

test('creative plan injects style-specific form, edge, material and QA constraints', () => {
  const pixel = buildCreativeVariationPlan({
    prompt: 'Create a 16-bit pixel art knight sprite',
    seed: 120,
    variationIndex: 0,
  });
  assert.equal(pixel.artStyleProfile.family, 'pixel-art');
  assert.equal(pixel.surface, 'flat-cutout');
  assert.match(pixel.direction, /ART STYLE PROFILE:/);
  assert.match(pixel.direction, /pixel clusters/);
  assert.match(pixel.direction, /STYLE QUALITY GATES:/);

  const painterly = buildCreativeVariationPlan({
    prompt: 'Create a hand-painted fantasy forest environment',
    seed: 120,
    variationIndex: 0,
  });
  assert.equal(painterly.artStyleProfile.family, 'hand-painted');
  assert.match(painterly.direction, /brushwork should describe volume/);
});

test('unknown styles remain adaptive instead of being silently mislabeled', () => {
  const profile = resolveArtStyleProfile('experimental mixed-media style');
  assert.equal(profile.family, 'adaptive');
  assert.ok(profile.qualityChecks.includes('style consistency'));
});


test('Visual Lexicon v2 validates 170 unique terms across 15 categories and 147/23 prompt-runtime partition', () => {
  assert.equal(VISUAL_LEXICON.terms.length, 170);
  assert.equal(Object.keys(VISUAL_LEXICON.categories).length, 15);
  assert.equal(VISUAL_LEXICON.terms.filter((term) => term.promptable).length, 147);
  assert.equal(VISUAL_LEXICON.terms.filter((term) => !term.promptable).length, 23);
  assert.equal(new Set(VISUAL_LEXICON.terms.map((term) => term.id)).size, 170);
  assert.equal(Object.keys(VISUAL_LEXICON.presets).length, 10);
});

test('Visual Lexicon prompt selection stays within 900 characters and excludes runtime-only terms', () => {
  const selection = selectVisualTerms(VISUAL_LEXICON, 'Wetness & Puddles rainy neon street scene', ['night', 'street', 'neon', 'wet', 'rain'], 'balanced', 900);
  assert.ok(selection.usedChars <= 900);
  assert.ok(selection.terms.every((term) => term.promptable));
  assert.ok(selection.terms.some((term) => term.id === 'cloudShadows' || term.id === 'wetness'));
  assert.ok(selection.implementationModes.promptOnly.every((id) => selection.terms.some((term) => term.id === id)));
});

test('Visual Lexicon runtime plans obey tier GPU budgets and never select conflicting alternatives', () => {
  for (const tier of ['potato', 'balanced', 'cinematic'] as const) {
    const plan = planRuntime(VISUAL_LEXICON, ['all', 'night', 'water', 'foliage'], tier);
    assert.ok(plan.totalCost <= RUNTIME_COST_BUDGET[tier]);
    assert.ok(plan.totalCost <= plan.budget);
    for (const group of VISUAL_LEXICON.conflicts) {
      assert.ok(group.filter((id) => plan.enabled.some((term) => term.id === id)).length <= 1);
    }
  }
});

test('Visual Lexicon resolves scene presets and builds tag-specific negative prompts', () => {
  assert.equal(resolveVisualPreset('Create a rainy neon night city with wet asphalt')?.id, 'neonNightCity');
  assert.match(buildNegative(['character', 'water']), /plastic skin/);
  assert.match(buildNegative(['character', 'water']), /solid blue water/);
});

test('creative variation attaches prompt tokens and a separate runtime plan from the same lexicon', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a rainy neon night street scene with wet asphalt and vehicles',
    seed: 1201,
    variationIndex: 2,
    visualTier: 'potato',
  });
  assert.equal(plan.visualTier, 'potato');
  assert.equal(plan.visualPreset, 'neonNightCity');
  assert.ok(plan.visualPromptTokens.length <= 900);
  assert.match(plan.visualNegativePrompt, /flat colors/);
  assert.ok(plan.visualRuntimePlan.totalCost <= plan.visualRuntimePlan.budget);
  assert.match(plan.direction, /VISUAL LEXICON V2/);
});


test('CPU PBR texture baker produces complete, bounded and correctly packed maps', () => {
  const baked = bakeProceduralTextures({
    seed: 90210, tier: 'potato', width: 32, height: 32, material: 'metal',
    baseColor: '#64748b', metallic: 0.9, roughness: 0.68,
    weathering: { edgeWear: 0.7, rust: 0.4, grime: 0.3, dust: 0.2 },
  });
  assert.equal(baked.width, 32);
  assert.equal(baked.height, 32);
  assert.equal(baked.maps.albedo.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.normal.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.orm.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.curvature.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.weathering.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.height.data.length, 32 * 32 * 4);
  assert.equal(baked.maps.albedo.colorSpace, 'srgb');
  assert.equal(baked.maps.normal.colorSpace, 'linear');
  assert.equal(baked.maps.orm.colorSpace, 'linear');
  assert.deepEqual(baked.packing.orm, { r: 'ambient-occlusion', g: 'roughness', b: 'metallic', a: 'unused' });
  assert.deepEqual(baked.packing.weathering, { r: 'edge-wear', g: 'rust', b: 'grime', a: 'dust' });
  assert.ok(baked.maps.albedo.checksum.length > 0);
});

test('CPU PBR texture baking is deterministic for a seed and varies for a new seed', () => {
  const options = { seed: 441, tier: 'potato' as const, width: 24, material: 'stone' as const };
  const first = bakeProceduralTextures(options);
  const replay = bakeProceduralTextures(options);
  const alternate = bakeProceduralTextures({ ...options, seed: 442 });
  assert.equal(first.maps.albedo.checksum, replay.maps.albedo.checksum);
  assert.equal(first.maps.normal.checksum, replay.maps.normal.checksum);
  assert.notEqual(first.maps.albedo.checksum, alternate.maps.albedo.checksum);
});

test('CPU PBR texture baker rejects unsafe dimensions, colors and material parameters', () => {
  assert.throws(() => bakeProceduralTextures({ seed: 1, width: 1024 }), /BAKE_TEXTURE_DIMENSIONS_OUT_OF_BOUNDS/);
  assert.throws(() => bakeProceduralTextures({ seed: 1, baseColor: 'red' }), /BAKE_TEXTURE_BASE_COLOR_INVALID/);
  assert.throws(() => bakeProceduralTextures({ seed: 1, metallic: 2 }), /BAKE_TEXTURE_MATERIAL_PARAMETER_INVALID/);
  assert.throws(() => bakeProceduralTextures({ seed: -1 }), /BAKE_TEXTURE_SEED_INVALID/);
});

test('CPU PBR texture baker supports cancellation before expensive work', () => {
  const controller = new AbortController();
  controller.abort();
  assert.throws(
    () => bakeProceduralTextures({ seed: 1, width: 32, signal: controller.signal }),
    (error: unknown) => error instanceof DOMException && error.name === 'AbortError',
  );
});

test('Godot StandardMaterial3D template maps ORM channels and rejects unsafe resource paths', () => {
  const tres = buildGodotStandardMaterialTres({
    resourceName: 'QEngine Stone',
    albedoPath: 'res://textures/stone_albedo.png',
    normalPath: 'res://textures/stone_normal.png',
    ormPath: 'res://textures/stone_orm.png',
  });
  assert.match(tres, /type="StandardMaterial3D"/);
  assert.match(tres, /metallic_texture_channel = 2/);
  assert.match(tres, /roughness_texture_channel = 1/);
  assert.match(tres, /ao_texture_channel = 0/);
  const presetTres = buildGodotPresetMaterialTres({
    presetId: 'desertRace',
    albedoPath: 'res://textures/desert_albedo.png',
    normalPath: 'res://textures/desert_normal.png',
    ormPath: 'res://textures/desert_orm.png',
  });
  assert.match(presetTres, /resource_name = "desertRace"/);
  assert.throws(() => buildGodotPresetMaterialTres({
    presetId: 'unknown', albedoPath: 'res://a.png', normalPath: 'res://n.png', ormPath: 'res://o.png',
  }), /GODOT_MATERIAL_PRESET_UNKNOWN/);
  assert.throws(() => buildGodotStandardMaterialTres({
    resourceName: 'unsafe', albedoPath: 'res://../secrets.png',
    normalPath: 'res://normal.png', ormPath: 'res://orm.png',
  }), /GODOT_TEXTURE_RESOURCE_PATH_INVALID/);
});


test('PBR texture baking uses the same scene preset and tiered lexicon bake modes', () => {
  const baked = bakePresetMaterialTextures({
    seed: 771, presetId: 'desertRace', tier: 'balanced', width: 24,
    material: 'metal', baseColor: '#777777',
  });
  assert.equal(baked.presetId, 'desertRace');
  assert.equal(baked.material, 'metal');
  assert.equal(baked.seed, 771);
  assert.ok(baked.maps.weathering.data.some((value) => value > 0));
  assert.equal(
    bakePresetMaterialTextures({
      seed: 771, presetId: 'desertRace', tier: 'balanced', width: 24,
      material: 'metal', baseColor: '#777777',
    }).maps.albedo.checksum,
    baked.maps.albedo.checksum,
  );
  assert.throws(
    () => bakePresetMaterialTextures({ seed: 1, presetId: 'not-a-preset' }),
    /BAKE_TEXTURE_PRESET_UNKNOWN/,
  );
});

test('Visual Lexicon knapsack selector chooses the globally higher-utility prompt set', () => {
  const tinyLexicon = {
    ...VISUAL_LEXICON,
    conflicts: [],
    terms: [
      { id: 'a', label: 'A', category: 'test', token: 'alphaAAA', cost: 0, impact: 10,
        modes: { potato: 'p', balanced: 'p', cinematic: 'p' }, tags: ['all', 'scene'], note: 'A', promptable: true },
      { id: 'b', label: 'B', category: 'test', token: 'brav', cost: 0, impact: 6,
        modes: { potato: 'p', balanced: 'p', cinematic: 'p' }, tags: ['all'], note: 'B', promptable: true },
      { id: 'c', label: 'C', category: 'test', token: 'cx', cost: 0, impact: 5,
        modes: { potato: 'p', balanced: 'p', cinematic: 'p' }, tags: ['all'], note: 'C', promptable: true },
    ],
  } as typeof VISUAL_LEXICON;
  const result = selectVisualTerms(tinyLexicon, 'alphaAAA brav cx', ['scene'], 'balanced', 8);
  assert.deepEqual(result.terms.map((term) => term.id), ['a']);
  assert.equal(result.prompt, 'alphaAAA');
  assert.equal(result.usedChars, 8);
});


test('Visual Lexicon deep validation rejects malformed nested records and references', () => {
  const malformedTags = structuredClone(VISUAL_LEXICON);
  malformedTags.terms[0]!.tags = ['valid', 42] as unknown as string[];
  assert.throws(() => validateVisualLexicon(malformedTags), /VISUAL_LEXICON_TERM_TAGS_INVALID/);

  const malformedPreset = structuredClone(VISUAL_LEXICON);
  malformedPreset.presets.neonNightCity!.mood = '' as string;
  assert.throws(() => validateVisualLexicon(malformedPreset), /VISUAL_LEXICON_PRESET_FIELDS_INVALID/);

  const duplicateConflict = structuredClone(VISUAL_LEXICON);
  duplicateConflict.conflicts[0]!.push(duplicateConflict.conflicts[0]![0]!);
  assert.throws(() => validateVisualLexicon(duplicateConflict), /VISUAL_LEXICON_CONFLICT_GROUP_INVALID/);

  const unknownConflict = structuredClone(VISUAL_LEXICON);
  unknownConflict.conflicts[0]![0] = 'missing-term';
  assert.throws(() => validateVisualLexicon(unknownConflict), /VISUAL_LEXICON_CONFLICT_REFERENCE_INVALID/);
});

test('Visual Lexicon preset resolution respects token boundaries and prompt negation', () => {
  assert.equal(resolveVisualPreset('A nightmare portrait with a quiet indoor background'), null);
  assert.equal(resolveVisualPreset('A rainy neon night city with wet asphalt')?.id, 'neonNightCity');
  assert.equal(resolveVisualPreset('A neon night city, but no neon'), null);
  assert.equal(resolveVisualPreset('No neon, no wet asphalt; make a calm daytime village market')?.id, 'villageMarket');
  assert.equal(resolveVisualPreset('bukan hutan hujan, buat kota siang yang bersih'), null);
  assert.equal(resolveVisualPreset('kota malam')?.id, 'neonNightCity');
  assert.equal(resolveVisualPreset('pasar desa')?.id, 'villageMarket');
});

test('quality presets map to deterministic Visual Lexicon tiers', () => {
  assert.equal(visualTierForQualityPreset('low-entry-android'), 'potato');
  assert.equal(visualTierForQualityPreset('mid-mobile'), 'balanced');
  assert.equal(visualTierForQualityPreset('desktop-ultra'), 'cinematic');
});


test('creative variation exposes a bounded versioned Visual Lexicon receipt', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A rainy neon night city racing game with wet asphalt',
    seed: 721,
    variationIndex: 2,
    visualTier: 'potato',
  });
  assert.equal(plan.visualLexiconVersion, 2);
  assert.equal(plan.visualTier, 'potato');
  assert.ok(plan.visualPromptTokens.length <= 900);
  assert.ok(plan.visualRuntimePlan.totalCost <= plan.visualRuntimePlan.budget);
  assert.deepEqual(
    Object.keys(plan.visualImplementationModes).sort(),
    ['baked', 'fake', 'promptOnly', 'real'].sort(),
  );
  const selected = Object.values(plan.visualImplementationModes).flat();
  assert.ok(selected.every((id) => id.length > 0));
});


test('online creative variation does not reintroduce explicitly negated visual tags', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'A neon night city, but no neon and no wet asphalt',
    seed: 811,
    variationIndex: 1,
  });
  assert.ok(!plan.visualNegativePrompt.includes('flat neon colors'));
  assert.ok(!plan.visualNegativePrompt.includes('mirror-flat surface'));
});



test('Visual Lexicon excludes explicitly negated terms from prompt and runtime plans without dropping positive shared tags', () => {
  const prompt = 'Outdoor forest environment, no volumetric fog and no ambient occlusion.';
  const plan = buildCreativeVariationPlan({ prompt, seed: 9271, variationIndex: 2 });
  assert.ok(!plan.visualPromptTokens.toLocaleLowerCase('en-US').includes('volumetric fog'));
  assert.ok(!plan.visualPromptTokens.toLocaleLowerCase('en-US').includes('ambient occlusion'));
  assert.ok(!plan.visualRuntimePlan.enabledTermIds.includes('volumetricFog'));
  assert.ok(!plan.visualRuntimePlan.enabledTermIds.includes('ambientOcclusion'));
  assert.ok(plan.visualRuntimePlan.enabledTermIds.includes('softShadows'), 'the positive outdoor tag must still select compatible lighting');
});
test('Visual Lexicon role vocabulary covers supported visual asset roles without audio leakage', () => {
  const roles: Array<[string, string]> = [
    ['character', 'character'],
    ['prop', 'props'],
    ['hud', 'poster'],
    ['parallax', 'landscape'],
    ['texture', 'texture'],
    ['sprite', 'poster'],
    ['spritesheet', 'poster'],
    ['atlas', 'poster'],
    ['tile', 'terrain'],
    ['vfx', 'particles'],
    ['mesh', 'props'],
    ['shader', 'texture'],
    ['video', 'video'],
    ['web', 'poster'],
  ];
  for (const [role, expectedTag] of roles) {
    assert.ok(getVisualRoleTags(role).includes(expectedTag), `missing role tag ${role} → ${expectedTag}`);
  }
  assert.deepEqual(getVisualRoleTags('audio'), []);
  assert.ok(!getVisualRoleTags('sprite', 'A gold coin sprite').includes('character'));
  assert.ok(getVisualRoleTags('spritesheet', 'A character sprite sheet').includes('character'));
});


test('audio-only creative tasks do not receive visual lexicon directives or runtime features', () => {
  const plan = buildCreativeVariationPlan({
    prompt: 'Create a 60-second ambient music soundtrack with warm synths and soft percussion.',
    assetRole: 'audio',
    seed: 901,
    variationIndex: 0,
  });
  assert.equal(plan.visualPreset, null);
  assert.equal(plan.visualPromptTokens, '');
  assert.equal(plan.visualNegativePrompt, '');
  assert.equal(plan.visualRuntimePlan.enabledTermIds.length, 0);
  assert.equal(Object.values(plan.visualImplementationModes).flat().length, 0);
  assert.doesNotMatch(plan.direction, /VISUAL LEXICON|VISUAL IMPLEMENTATION MODES|VISUAL RUNTIME BUDGET/);
});
