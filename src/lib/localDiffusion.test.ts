import assert from 'node:assert/strict';
import test from 'node:test';
import { VISUAL_LEXICON } from './visualLexicon.ts';
import { createProceduralRefinementSchedule, refineProceduralSignal, runProceduralRefinement, refineProceduralSvg, refineProceduralMesh, refineProceduralShader, refineProceduralParallaxLayers, refineProceduralRgbaAlphaEdges, refineProceduralRgbaTile } from './proceduralRefinement.ts';
import { CAMERA_ELEVATION_PRESETS, CAMERA_VIEW_PRESETS, EIGHT_DIRECTION_VIEWS, OFFLINE_CAMERA_STUDY_VIEWS } from './cameraDirections';
import {
  buildLocalDiffusionPrompt,
  buildLocalDiffusionNegativePrompt,
  buildLocalDiffusionVisualDirection,
  LOCAL_DIFFUSION_CAMERA_VIEWS,
  checkLocalDiffusionServer,
  createLocalDiffusionSeed,
  generateLocalDiffusionImage,
  inspectWebpDimensions,
  normalizeLocalDiffusionBaseUrl,
  probeLocalDiffusionRuntime,
  supportsLocalDiffusionRefinement,
  supportsLocalDiffusionReferenceImages,
} from './localDiffusion.ts';

const webp = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x08, 0, 0, 0,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
const encoded = Buffer.from(webp).toString('base64');

test('all generator paths share one canonical eight-direction and camera preset registry', () => {
  assert.deepEqual(LOCAL_DIFFUSION_CAMERA_VIEWS.slice(0, 8).map((view) => view.value),
    EIGHT_DIRECTION_VIEWS.map((view) => view.value));
  assert.deepEqual(LOCAL_DIFFUSION_CAMERA_VIEWS.map((view) => view.value),
    CAMERA_VIEW_PRESETS.map((view) => view.value));
  assert.deepEqual(EIGHT_DIRECTION_VIEWS.map((view) => view.azimuthDeg),
    [0, 45, 90, 135, 180, 225, 270, 315]);
  assert.deepEqual(CAMERA_ELEVATION_PRESETS, [10, 25, 45]);
  assert.equal(OFFLINE_CAMERA_STUDY_VIEWS.length, 7);
});

test('local diffusion accepts loopback and private LAN endpoints only', () => {
  assert.equal(normalizeLocalDiffusionBaseUrl('http://127.0.0.1:8368/'), 'http://127.0.0.1:8368');
  assert.equal(normalizeLocalDiffusionBaseUrl('http://192.168.1.22:8368'), 'http://192.168.1.22:8368');
  assert.equal(normalizeLocalDiffusionBaseUrl('http://qengine.local:8368'), 'http://qengine.local:8368');
  assert.throws(() => normalizeLocalDiffusionBaseUrl('https://api.example.com'), /LOCAL_HOST_REQUIRED/);
  assert.throws(() => normalizeLocalDiffusionBaseUrl('http://fc.example.com:8368'), /LOCAL_HOST_REQUIRED/);
  assert.throws(() => normalizeLocalDiffusionBaseUrl('http://user:pass@127.0.0.1:8368'), /LOCAL_HOST_REQUIRED/);
});

test('local seed uses crypto when available and a fallback when explicitly unavailable', () => {
  assert.equal(createLocalDiffusionSeed({
    getRandomValues<T extends ArrayBufferView | null>(array: T): T {
      (array as unknown as Uint32Array)[0] = 123456;
      return array;
    },
  }), 123456);
  assert.equal(typeof createLocalDiffusionSeed(null), 'number');
});

test('capability check calls only the local stable-diffusion.cpp endpoint', async () => {
  let called = '';
  const result = await checkLocalDiffusionServer('http://127.0.0.1:8368', async (input) => {
    called = String(input);
    return new Response(JSON.stringify({ supported_modes: ['img_gen'], model: { name: 'fixture-model' }, output_formats_by_mode: { img_gen: ['png', 'webp'] } }), { status: 200 });
  });
  assert.equal(called, 'http://127.0.0.1:8368/sdcpp/v1/capabilities');
  assert.deepEqual(result.supported_modes, ['img_gen']);
});

test('capability check rejects an API that responds but has no loaded model', async () => {
  await assert.rejects(
    checkLocalDiffusionServer('http://127.0.0.1:8368', async () =>
      new Response(JSON.stringify({ supported_modes: ['img_gen'], model: { name: '' }, output_formats_by_mode: { img_gen: ['webp'] } }), { status: 200 })
    ),
    /LOCAL_DIFFUSION_MODEL_NOT_LOADED/
  );
});

test('capability check rejects runtimes without image generation or WebP support', async () => {
  await assert.rejects(
    checkLocalDiffusionServer('http://127.0.0.1:8368', async () =>
      new Response(JSON.stringify({ supported_modes: ['vid_gen'], model: { name: 'fixture-model' }, output_formats_by_mode: { img_gen: ['png'] } }), { status: 200 })
    ),
    /LOCAL_DIFFUSION_IMAGE_GENERATION_UNSUPPORTED/
  );
  await assert.rejects(
    checkLocalDiffusionServer('http://127.0.0.1:8368', async () =>
      new Response(JSON.stringify({ supported_modes: ['img_gen'], model: { name: 'fixture-model' }, output_formats_by_mode: { img_gen: ['png'] } }), { status: 200 })
    ),
    /LOCAL_DIFFUSION_WEBP_UNSUPPORTED/
  );
});

test('image generation sends seed and bounded settings, then validates WebP bytes', async () => {
  let requestUrl = '';
  let requestBody: Record<string, unknown> = {};
  const result = await generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'a photorealistic game hero',
    negativePrompt: 'blurry',
    width: 512,
    height: 512,
    steps: 4,
    refinement: { steps: 6, denoisingStrength: 0.25, upscaler: 'Latent' },
    seed: 42,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  assert.equal(requestUrl, 'http://127.0.0.1:8368/v1/images/generations');
  assert.equal(result.seed, 42);
  assert.deepEqual(Array.from(result.bytes), Array.from(webp));
  const prompt = String(requestBody.prompt);
  assert.match(prompt, /a photorealistic game hero/);
  assert.match(prompt, /"seed":42/);
  assert.match(prompt, /"negative_prompt":"blurry"/);
  assert.match(prompt, /"sample_steps":4/);
  assert.equal(requestBody.output_format, 'webp');
  assert.equal(requestBody.output_compression, 65);
});

test('image generation leaves sampling steps to the loaded model defaults when unspecified', async () => {
  let requestBody: Record<string, unknown> = {};
  await generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'a photorealistic game hero',
    seed: 43,
    fetchImpl: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  const prompt = String(requestBody.prompt);
  assert.match(prompt, /"seed":43/);
  assert.doesNotMatch(prompt, /sample_steps/);
});


test('second-pass refinement is enabled only when the local model advertises hires and Latent upscaling', () => {
  assert.equal(supportsLocalDiffusionRefinement({
    features_by_mode: { img_gen: { hires: true } },
    upscalers: [{ name: 'Latent', model: false }],
  }), true);
  assert.equal(supportsLocalDiffusionRefinement({
    features_by_mode: { img_gen: { hires: false } },
    upscalers: [{ name: 'Latent', model: false }],
  }), false);
  assert.equal(supportsLocalDiffusionRefinement({
    features_by_mode: { img_gen: { hires: true } },
    upscalers: [{ name: 'Lanczos', model: false }],
  }), false);
  assert.equal(supportsLocalDiffusionRefinement({
    features_by_mode: { img_gen: { hires: true } },
  }), false);
  assert.equal(supportsLocalDiffusionRefinement({
    features_by_mode: [{ hires: true }],
    upscalers: [{ name: 'Latent', model: false }],
  }), false);
});

test('image generation rejects invalid prompt, dimensions, oversized and malformed responses', async () => {
  const base = { baseUrl: 'http://127.0.0.1:8368', prompt: 'hero' };
  await assert.rejects(generateLocalDiffusionImage({ ...base, prompt: ' ' }), /PROMPT_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({ ...base, width: 500 }), /DIMENSIONS_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({ ...base, steps: 31 }), /STEPS_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({ ...base, refinement: { steps: 21, denoisingStrength: 0.25 } }), /REFINEMENT_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({ ...base, refinement: { steps: 4, denoisingStrength: 0.8 } }), /REFINEMENT_INVALID/);
  await assert.rejects(generateLocalDiffusionImage({
    ...base,
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ b64_json: 'bm90LWltYWdl' }] }), { status: 200 }),
  }), /NOT_WEBP/);
  const largeWebp = Buffer.alloc(360 * 1024);
  largeWebp.set(webp);
  await assert.rejects(generateLocalDiffusionImage({
    ...base,
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ b64_json: largeWebp.toString('base64') }] }), { status: 200 }),
  }), /EXCEEDS_MOBILE_ASSET_LIMIT/);
});


test('role-aware prompt conditioning preserves the brief and changes the asset direction, including seamless textures', () => {
  const brief = 'A silver-haired ranger in a moonlit forest, emerald cloak';
  const character = buildLocalDiffusionPrompt(brief, 'character');
  const scene = buildLocalDiffusionPrompt(brief, 'scene');
  assert.ok(character.startsWith(brief));
  assert.match(character, /full-body game character/);
  assert.match(scene, /game environment background/);
  assert.notEqual(character, scene);
  const texture = buildLocalDiffusionPrompt('weathered basalt with fine mineral flecks', 'texture');
  assert.match(texture, /seamless, tileable PBR-ready game texture/);
  assert.match(texture, /weathered basalt with fine mineral flecks/);
  assert.notEqual(texture, scene);

  const sprite = buildLocalDiffusionPrompt('a silver ranger idle pose', 'sprite');
  const spritesheet = buildLocalDiffusionPrompt('a silver ranger eight-frame run cycle', 'spritesheet');
  const tile = buildLocalDiffusionPrompt('mossy stone floor', 'tile');
  const atlas = buildLocalDiffusionPrompt('hand-painted armor atlas', 'atlas');
  const vfx = buildLocalDiffusionPrompt('blue magical burst', 'vfx');
  assert.match(sprite, /one game-ready 2D sprite/);
  assert.match(sprite, /exactly solid #FF00FF only when a downstream chroma-key extraction is explicitly requested/);
  assert.doesNotMatch(sprite, /always use magenta/i);
  assert.match(spritesheet, /strict equal-cell grid/);
  assert.match(spritesheet, /exactly the requested frame count/);
  assert.match(spritesheet, /front, front-right, right, rear-right, back, rear-left, left, front-left/);
  assert.match(spritesheet, /direction and time as separate axes/);
  assert.match(spritesheet, /last-to-first loop closure/);
  assert.match(tile, /All four edges must match/);
  assert.match(tile, /real 2x2 repeat/);
  assert.match(tile, /no unique landmark/);
  assert.match(character, /one identity ledger/);
  assert.match(character, /same anatomical hand with visible grip contact/);
  const hud = buildLocalDiffusionPrompt('minimal fantasy HUD', 'hud');
  assert.match(hud, /legible at 32 pixels/);
  assert.match(hud, /nine-slice-safe borders/);
  assert.match(atlas, /strict evenly spaced grid/);
  assert.match(vfx, /frame-by-frame progression/);
  assert.equal(new Set([sprite, spritesheet, tile, atlas, vfx]).size, 5);
  assert.throws(() => buildLocalDiffusionPrompt('   ', 'scene'), /LOCAL_DIFFUSION_PROMPT_REQUIRED/);
});


test('camera prompt system covers eight yaw directions and perspective studies', () => {
  const yawViews = LOCAL_DIFFUSION_CAMERA_VIEWS.filter((view) => /^(front|right|rear|back|left)/.test(view.value));
  assert.equal(yawViews.length, 8);
  assert.equal(new Set(yawViews.map((view) => view.value)).size, 8);
  const prompts = yawViews.map((view) => buildLocalDiffusionPrompt('A silver ranger', 'character', view.value));
  assert.equal(new Set(prompts).size, 8);
  assert.match(buildLocalDiffusionPrompt('A fantasy city', 'scene', 'isometric-orthographic'), /true isometric orthographic projection/);
  assert.match(buildLocalDiffusionPrompt('A fantasy city', 'scene', 'high-angle-perspective'), /high-angle perspective camera/);
});


test('shared procedural refinement exposes bounded multi-pass schedules for every generator domain', () => {
  const domains = ['image', 'scene', 'sprite', 'tile', 'spritesheet', 'atlas', 'mesh', 'vertex', 'shader', 'vfx', 'parallax', 'texture', 'audio', 'video', 'source-code', 'game'] as const;
  for (const domain of domains) {
    const schedule = createProceduralRefinementSchedule({ domain, quality: 'detail', seed: 42 });
    assert.ok(schedule.length >= 2 && schedule.length <= 5, domain);
    assert.ok(schedule.every((stage) => stage.strength >= 0 && stage.strength <= 0.25), domain);
  }
});

test('procedural refinement is deterministic, multi-pass and preserves signal dimensions', () => {
  const input = Float32Array.from([0, 0.2, 0.9, -0.8, 0.1, 0]);
  const stages = createProceduralRefinementSchedule({ domain: 'audio', quality: 'detail', seed: 9 });
  const first = refineProceduralSignal(input, stages);
  const second = refineProceduralSignal(input, stages);
  assert.equal(first.length, input.length);
  assert.deepEqual(Array.from(first), Array.from(second));
  assert.notDeepEqual(Array.from(first), Array.from(input));
});

test('procedural refinement enforces stage bounds and supports cancellation', () => {
  assert.throws(() => runProceduralRefinement(1, Array.from({ length: 6 }, () => ({ id: 'detail' as const, strength: 0.1 })), (value) => value + 1), /STAGE_LIMIT/);
  assert.throws(() => runProceduralRefinement(1, [{ id: 'detail', strength: 0.5 }], (value) => value + 1), /STRENGTH_INVALID/);
  const controller = new AbortController();
  controller.abort();
  assert.throws(() => runProceduralRefinement(1, [{ id: 'detail', strength: 0.1 }], (value) => value + 1, controller.signal), /AbortError/);
});


test('SVG refinement applies bounded structural and safety passes', () => {
  const stages = createProceduralRefinementSchedule({ domain: 'scene', quality: 'detail', seed: 7 });
  const svg = refineProceduralSvg('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>', stages, 7);
  assert.match(svg, /data-qengine-refined="true"/);
  assert.throws(() => refineProceduralSvg('<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>', stages, 7), /SVG_UNSAFE_CONTENT/);
  assert.throws(() => refineProceduralSvg('<svg width="1" height="1"></svg>', stages, 7), /SVG_STRUCTURE_INVALID/);
});

test('mesh refinement welds duplicate vertices and removes degenerate faces without invalid indices', () => {
  const stages = createProceduralRefinementSchedule({ domain: 'mesh', quality: 'detail', seed: 11 });
  const refined = refineProceduralMesh({
    positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0]),
    indices: Uint32Array.from([0, 1, 2, 0, 3, 1]),
  }, stages);
  assert.equal(refined.positions.length, 9);
  assert.deepEqual(Array.from(refined.indices), [0, 1, 2]);
  assert.ok(Array.from(refined.indices).every((index) => index < refined.positions.length / 3));
  assert.throws(() => refineProceduralMesh({
    positions: Float32Array.from([0, 0, Number.NaN]),
    indices: Uint32Array.from([0, 0, 0]),
  }, stages), /COORDINATE_INVALID/);
});


test('shader refinement validates Godot shader domain and balanced source', () => {
  const stages = createProceduralRefinementSchedule({ domain: 'shader', quality: 'detail', seed: 99 });
  const shader = [
    'shader_type spatial;',
    'render_mode diffuse_lambert;',
    'uniform float pulse = 1.0;',
    'void fragment() {',
    '  ALBEDO = vec3(pulse); // braces in comment: }',
    '  EMISSION = vec3(0.0);',
    '}',
  ].join('\n');
  assert.equal(refineProceduralShader(shader, stages, 99, 'spatial'), shader);
  assert.throws(() => refineProceduralShader(shader, stages, 99, 'canvas_item'), /TYPE_MISMATCH/);
  assert.throws(() => refineProceduralShader('void fragment() {', stages, 99), /TYPE_MISSING/);
  assert.throws(() => refineProceduralShader('shader_type spatial; void fragment() { ALBEDO = vec3(1.0);', stages, 99), /UNCLOSED_TOKEN/);
  assert.throws(() => refineProceduralShader('shader_type spatial; void fragment() { ALBEDO = vec3(NaN); }', stages, 99), /NONFINITE/);
});

test('parallax refinement validates, deduplicates and orders depth layers', () => {
  const stages = createProceduralRefinementSchedule({ domain: 'parallax', quality: 'balanced', seed: 100 });
  const refined = refineProceduralParallaxLayers([
    { id: 'foreground', depth: 0.9, offsetX: 2 },
    { id: 'background', depth: 0.1, opacity: 0.8 },
    { id: 'midground', depth: 0.5, scale: 1.1 },
  ], stages);
  assert.deepEqual(refined.map((layer) => layer.id), ['background', 'midground', 'foreground']);
  assert.throws(() => refineProceduralParallaxLayers([
    { id: 'same', depth: 0.1 }, { id: 'same', depth: 0.2 },
  ], stages), /PARALLAX_ID_INVALID/);
  assert.throws(() => refineProceduralParallaxLayers([
    { id: 'far', depth: 1.5 }, { id: 'near', depth: 0.1 },
  ], stages), /PARALLAX_RANGE_INVALID/);
});


test('RGBA tile refinement makes opposite pixel edges match while preserving the interior', () => {
  const width = 64;
  const height = 64;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      pixels[index] = x < width / 2 ? 255 : 0;
      pixels[index + 1] = y < height / 2 ? 0 : 255;
      pixels[index + 2] = (x * 3 + y * 7) & 0xff;
      pixels[index + 3] = 255;
    }
  }
  const stages = createProceduralRefinementSchedule({ domain: 'tile', quality: 'balanced', seed: 12 });
  const refined = refineProceduralRgbaTile(pixels, width, height, stages);
  for (let y = 0; y < height; y += 1) {
    assert.deepEqual(Array.from(refined.slice((y * width) * 4, (y * width) * 4 + 4)),
      Array.from(refined.slice((y * width + width - 1) * 4, (y * width + width) * 4)));
  }
  for (let x = 0; x < width; x += 1) {
    assert.deepEqual(Array.from(refined.slice(x * 4, x * 4 + 4)),
      Array.from(refined.slice(((height - 1) * width + x) * 4, ((height - 1) * width + x) * 4 + 4)));
  }
  const center = (32 * width + 32) * 4;
  assert.deepEqual(Array.from(refined.slice(center, center + 4)), Array.from(pixels.slice(center, center + 4)));
  assert.throws(() => refineProceduralRgbaTile(new Uint8ClampedArray(12), 4, 4, stages), /RGBA_TILE_INVALID/);
});


test('reference-image conditioning is available only when the loaded model advertises it', () => {
  assert.equal(supportsLocalDiffusionReferenceImages({
    features_by_mode: { img_gen: { ref_images: true } },
  }), true);
  assert.equal(supportsLocalDiffusionReferenceImages({
    features_by_mode: { img_gen: { ref_images: false } },
  }), false);
  assert.equal(supportsLocalDiffusionReferenceImages({
    features_by_mode: { img_gen: [] },
  }), false);
  assert.equal(supportsLocalDiffusionReferenceImages({}), false);
});

test('image generation transmits an explicitly supplied validated WebP reference image', async () => {
  let requestPrompt = '';
  await generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'same character, right side view',
    referenceImage: webp,
    seed: 808,
    fetchImpl: async (_input, init) => {
      const request = JSON.parse(String(init?.body)) as { prompt: string };
      requestPrompt = request.prompt;
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  const match = requestPrompt.match(/<sd_cpp_extra_args>([^<]+)<\/sd_cpp_extra_args>/);
  assert.ok(match);
  const args = JSON.parse(match[1]!) as Record<string, unknown>;
  assert.deepEqual(args.ref_images, [`data:image/webp;base64,${encoded}`]);
  await assert.rejects(generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'invalid reference',
    referenceImage: Uint8Array.from([1, 2, 3]),
    fetchImpl: async () => new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 }),
  }), /RESPONSE_NOT_WEBP/);
});


test('local character diffusion uses constructive anatomy and conditional photorealism guidance', () => {
  const realistic = buildLocalDiffusionPrompt(
    'Photorealistic full-body fantasy ranger with a leather cloak',
    'character'
  );
  assert.match(realistic, /Constructive drawing plan: category=humanoid/);
  assert.ok(realistic.includes('Vilppu C/S/I Gesture Flow'));
  assert.match(realistic, /Loomis scaffold/);
  assert.match(realistic, /Bridgman/);
  assert.match(realistic, /Reilly/);
  assert.match(realistic, /Asaro/);
  assert.match(realistic, /Photorealism review:/);
  assert.match(realistic, /planner guidance only, not a guarantee of photorealistic output/);
  assert.ok(realistic.length <= 4000);

  const stylized = buildLocalDiffusionPrompt('Chibi pixel-art knight character', 'character');
  assert.match(stylized, /Preserve explicit body proportions and stylization/);
  assert.match(stylized, /Constructive drawing plan: category=humanoid/);
  assert.doesNotMatch(stylized, /Photorealism review:/);

  const excluded = buildLocalDiffusionPrompt('A fantasy knight, not photorealistic', 'character');
  assert.doesNotMatch(excluded, /Photorealism review:/);
});

test('local diffusion art direction varies with seed and replays exactly for the same prompt and seed', () => {
  const brief = 'A fantasy ranger with silver hair and an emerald cloak';
  const first = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 1701);
  const replay = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 1701);
  const alternate = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 1702);
  assert.equal(first, replay);
  assert.notEqual(first, alternate);
  assert.ok(first.startsWith(brief));
  assert.match(first, /Creative exploration \(deterministic set seed 1701\)/);
  assert.match(first, /Lock identity, anatomy, pose, silhouette, costume structure/);
});

test('explicit composition, lighting and material constraints are not replaced by random art direction', () => {
  const brief = 'A silver ranger in a centered asymmetrical composition, moonlit side-lit scene, weathered bronze armor';
  const prompt = buildLocalDiffusionPrompt(brief, 'character', 'front-0', 881);
  assert.match(prompt, /retain the composition and framing specified by the user/);
  assert.match(prompt, /retain the lighting and time-of-day specified by the user/);
  assert.match(prompt, /retain the material, finish and surface features specified by the user/);
  assert.doesNotMatch(prompt, /broad soft key light with restrained fill/);
  assert.doesNotMatch(prompt, /fine edge wear at contact points/);

  const tile = buildLocalDiffusionPrompt('Seamless stone tile with explicitly requested dramatic side-lit reflections', 'tile', 'front-0', 882);
  assert.match(tile, /retain the lighting and time-of-day specified by the user/);
  assert.match(tile, /if the brief explicitly requires directional light, retain it and require a visual seam check/);
});

test('local diffusion expands seeded art direction across line, art-director, silhouette and detail axes', () => {
  const brief = 'A fantasy ranger with silver hair and an emerald cloak';
  const first = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 3101, brief);
  const replay = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 3101, brief);
  const alternate = buildLocalDiffusionPrompt(brief, 'character', 'front-right-45', 3102, brief);
  const extractAxes = (value: string) => value.split('\n')
    .find((line) => line.startsWith('Creative exploration (')) ?? '';
  assert.equal(extractAxes(first), extractAxes(replay));
  assert.notEqual(extractAxes(first), extractAxes(alternate));
  assert.match(first, /line language /);
  assert.match(first, /art director /);
  assert.match(first, /silhouette /);
  assert.match(first, /detail density /);
});

test('explicit line, art-director, silhouette and detail requests lock the added variation axes', () => {
  const prompt = 'A silver ranger with expressive gesture linework, cinematic art direction, strong anatomical-flow silhouette and sparse focal detail';
  const result = buildLocalDiffusionPrompt(prompt, 'character', 'front-0', 991, prompt);
  const variation = result.split('\n').find((line) => line.startsWith('Creative exploration (')) ?? '';
  assert.match(variation, /retain the line, contour and edge treatment specified by the user/);
  assert.match(variation, /retain the artistic direction and visual discipline specified by the user/);
  assert.match(variation, /retain the silhouette and shape construction specified by the user/);
  assert.match(variation, /retain the requested detail density and ornament level/);
  assert.doesNotMatch(variation, /variable ink weight and lost edges/);
});

test('eight-direction turnaround shares the same creative variation while camera views remain distinct', () => {
  const brief = 'A fantasy ranger with a left-cheek scar and a brass lantern in the right hand';
  const front = buildLocalDiffusionPrompt('View 1/8; front orthographic. ' + brief, 'character', 'front-0', 51, brief);
  const rear = buildLocalDiffusionPrompt('View 5/8; true rear orthographic. ' + brief, 'character', 'back-180', 51, brief);
  const variation = (value: string) => value.split('\n').find((entry) => entry.startsWith('Creative exploration (deterministic set seed 51):'));
  assert.ok(variation(front));
  assert.equal(variation(front), variation(rear));
  assert.notEqual(front, rear);
  assert.match(front, /front view, 0 degree yaw/);
  assert.match(rear, /back view, 180 degree yaw/);
});

test('local diffusion rejects invalid art-direction seeds', () => {
  assert.throws(() => buildLocalDiffusionPrompt('A ranger', 'character', 'front-0', -1), /VARIATION_SEED_INVALID/);
});

test('extraDirective keeps variation checks scoped to the clean user brief', () => {
  const brief = 'A silver ranger with a cloak';
  const base = buildLocalDiffusionPrompt(brief, 'character', 'front-0', 55, brief);
  const withExtra = buildLocalDiffusionPrompt(
    brief,
    'character',
    'front-0',
    55,
    brief,
    'Preserve lighting, materials, composition and palette across views.'
  );
  const variationLine = (text: string) => text.split('\n').find((line) => line.startsWith('Creative exploration ('));
  assert.equal(variationLine(base), variationLine(withExtra));
  assert.match(withExtra, /Preserve lighting, materials, composition and palette across views\./);
});

test('inspectWebpDimensions parses VP8X, VP8L and VP8 headers safely', () => {
  // VP8X 512x512 (stored as width-1=511=0x01ff, height-1=511=0x01ff)
  const vp8x = new Uint8Array(30);
  vp8x.set([0x52, 0x49, 0x46, 0x46, 22, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58]);
  vp8x[24] = 0xff; vp8x[25] = 0x01; vp8x[26] = 0;
  vp8x[27] = 0xff; vp8x[28] = 0x01; vp8x[29] = 0;
  assert.deepEqual(inspectWebpDimensions(vp8x), { width: 512, height: 512 });

  // VP8 lossy 256x512
  const vp8 = new Uint8Array(30);
  vp8.set([0x52, 0x49, 0x46, 0x46, 22, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20]);
  vp8[23] = 0x9d; vp8[24] = 0x01; vp8[25] = 0x2a;
  vp8[26] = 0x00; vp8[27] = 0x01; // 256
  vp8[28] = 0x00; vp8[29] = 0x02; // 512
  assert.deepEqual(inspectWebpDimensions(vp8), { width: 256, height: 512 });

  assert.equal(inspectWebpDimensions(webp), null);
});

test('probeLocalDiffusionRuntime emits honest live, fixture and unreachable acceptance reports', async () => {
  const capPayload = {
    model: { name: 'sd-local-q4' },
    supported_modes: ['img_gen', 'vid_gen'],
    output_formats_by_mode: { img_gen: ['webp'], vid_gen: ['webm'] },
    features_by_mode: { img_gen: { hires: true, ref_images: true }, vid_gen: { high_noise: true } },
    upscalers: [{ name: 'Latent' }],
  };
  const live = await probeLocalDiffusionRuntime(
    'http://127.0.0.1:8368',
    async () => new Response(JSON.stringify(capPayload), { status: 200 }),
    undefined,
    'live'
  );
  assert.equal(live.proofStatus, 'live-verified');
  assert.equal(live.modelName, 'sd-local-q4');
  assert.equal(live.imgGenWebp, true);
  assert.equal(live.vidGenWebm, true);
  assert.equal(live.hiresRefinementSupported, true);
  assert.equal(live.referenceImagesSupported, true);
  assert.equal(live.highNoiseVideoSupported, true);
  assert.equal(live.error, null);

  const fixture = await probeLocalDiffusionRuntime(
    'http://127.0.0.1:8368',
    async () => new Response(JSON.stringify(capPayload), { status: 200 }),
    undefined,
    'fixture'
  );
  assert.equal(fixture.proofStatus, 'fixture-only');

  const down = await probeLocalDiffusionRuntime(
    'http://127.0.0.1:8368',
    async () => { throw new Error('ECONNREFUSED'); }
  );
  assert.equal(down.proofStatus, 'unreachable');
  assert.equal(down.modelName, null);
  assert.equal(down.imgGenWebp, false);
  assert.match(down.error ?? '', /ECONNREFUSED/);
});


test('local image generation stops before dispatch when already aborted', async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;
  await assert.rejects(
    generateLocalDiffusionImage({
      baseUrl: 'http://127.0.0.1:8368',
      prompt: 'hero',
      signal: controller.signal,
      fetchImpl: async () => {
        called = true;
        return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
      },
    }),
    (error: unknown) => error instanceof DOMException && error.name === 'AbortError',
  );
  assert.equal(called, false);
});

test('local image generation forwards AbortSignal and stops an in-flight request', async () => {
  const controller = new AbortController();
  const pending = generateLocalDiffusionImage({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'hero',
    signal: controller.signal,
    fetchImpl: async (_input, init) => {
      assert.equal(init?.signal, controller.signal);
      return new Promise<Response>((_resolve, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(new DOMException('Image generation cancelled', 'AbortError'));
        }, { once: true });
      });
    },
  });
  controller.abort();
  await assert.rejects(pending, (error: unknown) => error instanceof DOMException && error.name === 'AbortError');
});

test('sprite alpha edge refinement removes nearby colour fringe without changing alpha or distant transparent pixels', () => {
  const width = 7;
  const height = 7;
  const input = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * 4;
    input[offset] = 245;
    input[offset + 1] = 245;
    input[offset + 2] = 245;
    input[offset + 3] = 0;
  }
  for (let y = 2; y <= 4; y += 1) {
    for (let x = 2; x <= 4; x += 1) {
      const offset = (y * width + x) * 4;
      input[offset] = 220;
      input[offset + 1] = 40;
      input[offset + 2] = 30;
      input[offset + 3] = 255;
    }
  }
  const softEdgeOffset = (3 * width + 1) * 4;
  input[softEdgeOffset] = 245;
  input[softEdgeOffset + 1] = 245;
  input[softEdgeOffset + 2] = 245;
  input[softEdgeOffset + 3] = 128;
  const original = new Uint8ClampedArray(input);
  const stages = createProceduralRefinementSchedule({ domain: 'sprite', quality: 'balanced', seed: 441 });
  const refined = refineProceduralRgbaAlphaEdges(input, width, height, stages, 1);
  const replay = refineProceduralRgbaAlphaEdges(input, width, height, stages, 1);

  assert.deepEqual(refined, replay, 'same image and refinement policy must be deterministic');
  assert.deepEqual(input, original, 'refinement must not mutate the caller-owned image');
  assert.deepEqual(Array.from(refined.slice(softEdgeOffset, softEdgeOffset + 4)), [220, 40, 30, 128],
    'soft-alpha fringe RGB must use nearby foreground colour without changing opacity');

  const distantTransparentOffset = (3 * width) * 4;
  assert.deepEqual(Array.from(refined.slice(distantTransparentOffset, distantTransparentOffset + 4)), [245, 245, 245, 0],
    'pixels outside the bounded radius must remain untouched');

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    assert.equal(refined[pixel * 4 + 3], input[pixel * 4 + 3], 'alpha channel must be preserved exactly');
  }
  assert.throws(() => refineProceduralRgbaAlphaEdges(input, width, height, stages, 0), /RGBA_ALPHA_RADIUS_INVALID/);
  assert.throws(() => refineProceduralRgbaAlphaEdges(input, width, height, stages, 7), /RGBA_ALPHA_RADIUS_INVALID/);
  assert.throws(() => refineProceduralRgbaAlphaEdges(input, 2048, 2048, stages), /RGBA_ALPHA_INVALID/);
});

test('local diffusion prompts consume the Visual Lexicon v2 under a bounded conflict-safe budget', () => {
  const direction = buildLocalDiffusionVisualDirection(
    'Underwater coral reef scene with clear blue water, sunlight caustics and floating particles',
    'scene',
    'balanced',
  );
  assert.equal(direction.presetId, 'underwater');
  assert.ok(direction.selectedTermIds.length > 0);
  assert.ok(direction.positive.length <= 900);
  for (const group of VISUAL_LEXICON.conflicts) {
    assert.ok(group.filter((id) => direction.selectedTermIds.includes(id)).length <= 1,
      'mutually exclusive lexicon terms must never be selected together');
  }
  const prompt = buildLocalDiffusionPrompt(
    'Underwater coral reef scene with clear blue water and sunlight caustics',
    'scene',
    'front-right-45',
    1402,
  );
  assert.match(prompt, /Visual Lexicon v2/);
  assert.match(prompt, /underwater/i);
});

test('local diffusion negative prompts merge user exclusions before lexicon constraints', () => {
  const negative = buildLocalDiffusionNegativePrompt(
    'A photorealistic fantasy ranger character in a forest',
    'character',
    'watermark, subtitles',
  );
  assert.ok(negative.startsWith('watermark, subtitles'));
  assert.match(negative, /plastic skin/i);
  assert.match(negative, /extra fingers/i);
  assert.ok(negative.length <= 1200);
  assert.throws(() => buildLocalDiffusionNegativePrompt('scene', 'scene', '', 'balanced', 9000), /NEGATIVE_BUDGET/);
});


test('local diffusion prompt planning preserves the mapped Visual Lexicon tier', () => {
  const prompt = 'A rainy neon night city with wet asphalt and reflective vehicles';
  const potato = buildLocalDiffusionVisualDirection(prompt, 'scene', 'potato');
  const cinematic = buildLocalDiffusionVisualDirection(prompt, 'scene', 'cinematic');
  assert.equal(potato.tier, 'potato');
  assert.equal(cinematic.tier, 'cinematic');
  const promptText = buildLocalDiffusionPrompt(prompt, 'scene', 'front-right-45', 91, prompt, '', 'potato');
  assert.match(promptText, /Visual Lexicon v2 \(potato;/);
});


test('local diffusion Visual Lexicon tags do not reintroduce negated preset features', () => {
  const direction = buildLocalDiffusionVisualDirection(
    'A rainy neon night city, but no neon, no rain and no wet street reflections.',
    'scene',
    'balanced',
  );
  assert.ok(!direction.tags.includes('neon'));
  assert.ok(!direction.tags.includes('rain'));
  assert.ok(!direction.tags.includes('wet'));
  assert.ok(direction.tags.includes('night'));
});


test('Visual Lexicon role tags prioritize props, HUD and VFX without leaking character anatomy', () => {
  const prop = buildLocalDiffusionVisualDirection('A scratched steel key prop with a wooden handle', 'prop', 'balanced');
  assert.ok(prop.tags.includes('props'));
  assert.ok(prop.tags.includes('metal'));
  assert.ok(prop.selectedTermIds.includes('edgeWear'));
  assert.ok(!prop.selectedTermIds.includes('skinPores'));

  const hud = buildLocalDiffusionVisualDirection('A health bar and inventory panel HUD', 'hud', 'balanced');
  assert.ok(hud.tags.includes('poster'));
  assert.ok(hud.selectedTermIds.includes('negativeSpace'));
  assert.ok(!hud.selectedTermIds.includes('skinPores'));

  const vfx = buildLocalDiffusionVisualDirection('A smoke explosion with sparks', 'vfx', 'balanced');
  assert.ok(vfx.tags.includes('particles'));
  assert.ok(vfx.selectedTermIds.some((id) => ['softParticles', 'flipbookSmoke', 'stretchedSparks', 'shockwave', 'debrisChunks'].includes(id)));
  assert.ok(!vfx.selectedTermIds.includes('skinPores'));

  const sprite = buildLocalDiffusionVisualDirection('A gold coin sprite', 'sprite', 'balanced');
  assert.ok(!sprite.tags.includes('character'));
  assert.ok(!sprite.selectedTermIds.includes('skinPores'));
});
