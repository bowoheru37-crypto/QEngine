import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import test from 'node:test';
import { buildOfflineGamePlan, computeOfflinePbrShading, createOfflineSeed, generateConstrainedWorldGrid, generateOfflineFaceLandmarks68, generateOfflineGame, offlineFbm2D, quantizeOfflineNotan5, solveOfflineTwoBoneIk } from './offlineGameGenerator.ts';
import { sanitizeSvgBytes } from './svgSanitizer.ts';

test('offline game generation works without provider configuration', () => {
  const game = generateOfflineGame({ prompt: 'Create a cyberpunk tower defense game', seed: 123 });
  assert.equal(game.genre, 'Tower Defense');
  assert.equal(game.dimension, '2D');
  assert.equal(game.godotProject, '');
  assert.ok(game.htmlGame.includes('Offline procedural prototype'));
  assert.ok(game.htmlGame.includes('tower-defense'));
  assert.equal(game.bundledAssets?.length, 2);
  assert.equal(game.bundledAssets?.[0]?.role, 'sprite');
  assert.equal(game.bundledAssets?.[0]?.format, 'svg');
  assert.equal(game.bundledAssets?.[1]?.role, 'audio');
  assert.equal(game.bundledAssets?.[1]?.format, 'wav');
  const wav = atob(game.bundledAssets?.[1]?.dataUrl.split(',', 2)[1] ?? '');
  assert.equal(wav.slice(0, 4), 'RIFF');
  assert.equal(wav.slice(8, 12), 'WAVE');
});

test('offline audio synthesis is deterministic per seed and varies by seed and archetype', () => {
  const render = (prompt: string, seed: number) => {
    const game = generateOfflineGame({ prompt, seed });
    const audio = game.bundledAssets?.find((asset) => asset.role === 'audio');
    assert.ok(audio);
    assert.equal(audio.format, 'wav');
    assert.equal(audio.durationSec, 2);
    const bytes = Uint8Array.from(
      atob(audio.dataUrl.split(',', 2)[1] ?? ''),
      (char) => char.charCodeAt(0)
    );
    assert.equal(bytes.byteLength, 64_044);
    assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'RIFF');
    assert.equal(new TextDecoder().decode(bytes.slice(8, 12)), 'WAVE');
    return bytes;
  };

  const prompt = 'A cyberpunk survival arena with synth music';
  const first = render(prompt, 321);
  const replay = render(prompt, 321);
  const differentSeed = render(prompt, 322);
  const differentArchetype = render('An endless runner with synth music', 321);
  assert.deepEqual(first, replay);
  assert.notDeepEqual(first, differentSeed);
  assert.notDeepEqual(first, differentArchetype);
});

test('different prompt content produces different archetypes and fingerprints', () => {
  const tower = buildOfflineGamePlan({ prompt: 'tower defense against robots', seed: 10 });
  const puzzle = buildOfflineGamePlan({ prompt: 'match 3 puzzle with gems', seed: 10 });
  assert.equal(tower.archetype, 'tower-defense');
  assert.equal(puzzle.archetype, 'puzzle');
  assert.notEqual(tower.fingerprint, puzzle.fingerprint);
  assert.notEqual(tower.title, puzzle.title);
});

test('same prompt can generate distinct but replayable visual variants', () => {
  const prompt = 'A space survival arena with glowing comets';
  const a = buildOfflineGamePlan({ prompt, seed: 21 });
  const b = buildOfflineGamePlan({ prompt, seed: 22 });
  const replay = buildOfflineGamePlan({ prompt, seed: 21 });
  assert.notEqual(a.seed, b.seed);
  assert.notDeepEqual(a.palette, b.palette);
  assert.deepEqual(a, replay);
});

test('user-taught palette preference influences offline output without overriding explicit prompt colors', () => {
  const prompt = 'Create a fantasy action arena game';
  const defaultPlan = buildOfflineGamePlan({ prompt, seed: 202 });
  const taughtPlan = buildOfflineGamePlan({
    prompt,
    seed: 202,
    localMemoryContext: 'USER-TAUGHT LOCAL KNOWLEDGE: prefer cool, cool palette, and restrained visual treatment.',
  });
  assert.notDeepEqual(taughtPlan.palette, defaultPlan.palette);
  const explicitPrompt = buildOfflineGamePlan({
    prompt: 'Create a fantasy blue and gold arena game',
    seed: 202,
    localMemoryContext: 'Prefer warm, warm palette and earthy colors.',
  });
  const noMemoryExplicit = buildOfflineGamePlan({
    prompt: 'Create a fantasy blue and gold arena game',
    seed: 202,
  });
  assert.deepEqual(explicitPrompt.palette, noMemoryExplicit.palette);
});

test('supported local archetypes expose appropriate controls and mechanics', () => {
  const runner = generateOfflineGame({ prompt: 'endless runner, jump over laser obstacles', seed: 2 });
  const puzzle = generateOfflineGame({ prompt: 'tile puzzle match adjacent gems', seed: 2 });
  const arena = generateOfflineGame({ prompt: 'survival shooter arena', seed: 2 });
  assert.match(runner.controls.join(' '), /jump/i);
  assert.match(puzzle.controls.join(' '), /matching tiles/i);
  assert.match(arena.controls.join(' '), /WASD/);
  assert.match(runner.htmlGame, /player\.vy/);
  assert.match(puzzle.htmlGame, /clearGroup/);
});

test('generated HTML escapes prompt-derived text and has parseable inline script', () => {
  const game = generateOfflineGame({
    prompt: '</script><img src=x onerror=alert(1)> puzzle game',
    seed: 44,
  });
  assert.ok(!game.htmlGame.includes('</script><img'));
  const scripts = [...game.htmlGame.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Script(scripts[0]![1]!));
});

test('character prompts include an 8-direction orthographic SVG atlas with frame metadata', () => {
  const game = generateOfflineGame({
    prompt: 'Create a fantasy knight hero character sprite sheet',
    seed: 81,
  });
  const atlas = game.bundledAssets?.find((asset) => asset.role === 'spritesheet');
  assert.ok(atlas);
  assert.equal(atlas.cols, 8);
  assert.equal(atlas.rows, 1);
  assert.deepEqual(atlas.atlasFrames?.map((frame) => frame.name), [
    'front', 'front-right', 'right', 'rear-right', 'back', 'rear-left', 'left', 'front-left',
  ]);
  assert.deepEqual(atlas.atlasFrames?.map((frame) => frame.x), [0, 128, 256, 384, 512, 640, 768, 896]);
  const svg = decodeURIComponent(atlas.dataUrl.split(',', 2)[1] ?? '');
  assert.match(svg, /<svg[^>]+width="1024"[^>]+height="256"/);
  assert.doesNotMatch(svg, /<script|foreignObject|https:/i);
  assert.match(atlas.summary, /Loomis-informed/i);
  assert.match(svg, /data-methods="Vilppu Loomis Reilly Bridgman Asaro Hampton Bargue Notan"/);
  assert.match(svg, /data-view="front-right" data-yaw="45" data-projection="orthographic"/);
  assert.match(svg, /data-view="rear-left" data-yaw="225" data-projection="orthographic"/);
  assert.match(svg, /<ellipse[^>]+rx=/);
  const cameraAtlas = game.bundledAssets?.find((asset) => asset.name.includes('Camera Study'));
  assert.ok(cameraAtlas);
  assert.equal(cameraAtlas.cols, 4);
  assert.equal(cameraAtlas.rows, 2);
  assert.deepEqual(cameraAtlas.atlasFrames?.map((frame) => frame.name), [
    'front-ortho', 'side-ortho', 'rear-ortho', 'eye-level', 'high-angle', 'low-angle', 'isometric',
  ]);
  assert.deepEqual(cameraAtlas.atlasFrames?.map((frame) => [frame.x, frame.y]), [
    [0, 0], [256, 0], [512, 0], [768, 0], [0, 256], [256, 256], [512, 256],
  ]);
  const cameraSvg = decodeURIComponent(cameraAtlas.dataUrl.split(',', 2)[1] ?? '');
  assert.match(cameraSvg, /width="1024" height="512"/);
  assert.match(cameraSvg, /data-view="high-angle" data-yaw="35" data-projection="perspective" data-elevation="35"/);
  assert.match(cameraSvg, /data-view="low-angle" data-yaw="35" data-projection="perspective" data-elevation="-25"/);
  assert.match(cameraSvg, /data-view="isometric" data-yaw="45" data-projection="orthographic" data-elevation="35\.264"/);
  assert.doesNotMatch(cameraSvg, /<script|foreignObject|https:/i);
  for (const svgText of [svg, cameraSvg]) {
    const sanitized = new TextDecoder().decode(sanitizeSvgBytes(new TextEncoder().encode(svgText)));
    assert.match(sanitized, /<svg(?:\s|>)/i);
    assert.doesNotMatch(sanitized, /<script|foreignObject|javascript:/i);
  }
  const model = game.bundledAssets?.find((asset) => asset.format === 'glb');
  assert.ok(model);
  assert.equal(model.modelInfo?.animationCount, 0);
  const glb = Uint8Array.from(atob(model.dataUrl.split(',', 2)[1] ?? ''), (char) => char.charCodeAt(0));
  const view = new DataView(glb.buffer);
  assert.equal(view.getUint32(0, true), 0x46546c67);
  assert.equal(view.getUint32(4, true), 2);
  assert.equal(view.getUint32(8, true), glb.byteLength);
  const jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + jsonLength))) as {
    asset?: { version?: string };
    meshes?: unknown[];
    materials?: unknown[];
    animations?: unknown[];
  };
  assert.equal(gltf.asset?.version, '2.0');
  assert.equal(gltf.meshes?.length, 1);
  assert.equal(gltf.materials?.length, 1);
  assert.equal(gltf.animations?.length ?? 0, 0);
});

test('procedural scene SVG is embedded into the local playable canvas', () => {
  const game = generateOfflineGame({ prompt: 'A cosmic endless runner', seed: 71 });
  const scene = game.bundledAssets?.[0];
  assert.ok(scene);
  assert.match(scene.summary, /procedural cosmic scene/i);
  assert.ok(game.htmlGame.includes('sceneImage.src=C.sceneDataUrl'));
  assert.ok(game.htmlGame.includes('ctx.drawImage(sceneImage,0,0,W,H)'));
});

test('invalid prompt and seed values are rejected', () => {
  assert.throws(() => buildOfflineGamePlan({ prompt: '  ', seed: 1 }), /OFFLINE_GAME_PROMPT/);
  assert.throws(() => buildOfflineGamePlan({ prompt: 'puzzle', seed: -1 }), /OFFLINE_GAME_SEED/);
});


test('offline seed generation uses the non-zero fallback when Web Crypto is unavailable', () => {
  const expected = (12345 ^ Math.floor(0.5 * 0xffffffff)) >>> 0;
  assert.equal(createOfflineSeed(null, 12345, 0.5), expected);
  assert.notEqual(createOfflineSeed(null, 12345, 0.5), 0);
});

test('offline seed generation uses the cryptographic source when available', () => {
  const seed = createOfflineSeed({
    getRandomValues<T extends ArrayBufferView | null>(array: T): T {
      const view = array as unknown as Uint32Array;
      view[0] = 0x12345678;
      return array;
    },
  });
  assert.equal(seed, 0x12345678);
});


test('offline scene assets are reproducible per seed and visibly vary across seeds', () => {
  const prompt = 'A moonlit fantasy forest survival arena with a hero character';
  const first = generateOfflineGame({ prompt, seed: 501 });
  const replay = generateOfflineGame({ prompt, seed: 501 });
  const alternate = generateOfflineGame({ prompt, seed: 502 });
  const sceneOf = (game: ReturnType<typeof generateOfflineGame>) =>
    game.bundledAssets?.[0]?.dataUrl;
  assert.ok(sceneOf(first));
  assert.equal(sceneOf(first), sceneOf(replay));
  assert.notEqual(sceneOf(first), sceneOf(alternate));
  const atlasOf = (game: ReturnType<typeof generateOfflineGame>) =>
    game.bundledAssets?.find((asset) => asset.role === 'spritesheet')?.dataUrl;
  assert.equal(atlasOf(first), atlasOf(replay));
  assert.notEqual(atlasOf(first), atlasOf(alternate));
});


test('semantic environment prompts produce distinct theme-specific scene motifs with the same seed', () => {
  const prompts = [
    ['A haunted horror ghost village', 'Nocturne'],
    ['A magical fantasy dragon kingdom', 'Mythic'],
    ['A dense forest and jungle adventure', 'Wildwood'],
    ['A steampunk clockwork airship adventure', 'Clockwork'],
  ] as const;
  const scenes = prompts.map(([prompt, expectedTheme]) => {
    const game = generateOfflineGame({ prompt, seed: 707 });
    const scene = game.bundledAssets?.[0];
    assert.ok(scene);
    const svg = decodeURIComponent(scene.dataUrl.split(',', 2)[1] ?? '');
    assert.match(svg, new RegExp(`data-theme="${expectedTheme}"`));
    return svg;
  });
  assert.equal(new Set(scenes).size, prompts.length);
});


test('Loomis facial landmark kernel returns 68 stable points and changes with yaw', () => {
  const front = generateOfflineFaceLandmarks68(120, 90, 24, 0);
  const profile = generateOfflineFaceLandmarks68(120, 90, 24, Math.PI / 2);
  assert.equal(front.length, 68);
  assert.equal(profile.length, 68);
  assert.notDeepEqual(front, profile);
  assert.ok(front.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y)));
});

test('analytic two-bone IK respects limb lengths and clamps unreachable targets', () => {
  const root = { x: 0, y: 0 };
  const target = { x: 6, y: 0 };
  const solved = solveOfflineTwoBoneIk(root, target, 4, 4, 1);
  assert.equal(solved.clamped, false);
  assert.ok(Math.abs(Math.hypot(solved.joint.x, solved.joint.y) - 4) < 1e-6);
  assert.ok(Math.abs(Math.hypot(target.x - solved.joint.x, target.y - solved.joint.y) - 4) < 1e-6);
  const clamped = solveOfflineTwoBoneIk(root, { x: 20, y: 0 }, 4, 4, -1);
  assert.equal(clamped.clamped, true);
  assert.ok(Math.hypot(clamped.end.x, clamped.end.y) < 8);
  assert.throws(() => solveOfflineTwoBoneIk(root, target, 0, 4), /OFFLINE_IK_INPUT_INVALID/);
});

test('PBR and Notan shading kernels remain finite and within normalized ranges', () => {
  const lit = computeOfflinePbrShading([0.2, 0.3, 0.9], [0.4, 0.7, 0.5]);
  const shadow = computeOfflinePbrShading([0, 0, -1], [0.2, 0.4, 1]);
  assert.ok(lit.total >= 0 && lit.total <= 1);
  assert.ok(shadow.total >= 0 && shadow.total <= 1);
  assert.ok([0, 0.25, 0.5, 0.75, 1].includes(lit.notan5));
  assert.equal(quantizeOfflineNotan5(-1), 0);
  assert.equal(quantizeOfflineNotan5(2), 1);
});

test('fBm and constrained tile-map kernels are deterministic and seed-sensitive', () => {
  assert.equal(offlineFbm2D(2.2, 1.7, 4, 77), offlineFbm2D(2.2, 1.7, 4, 77));
  assert.notEqual(offlineFbm2D(2.2, 1.7, 4, 77), offlineFbm2D(2.2, 1.7, 4, 78));
  const first = generateConstrainedWorldGrid(8, 5, 77);
  const replay = generateConstrainedWorldGrid(8, 5, 77);
  const alternate = generateConstrainedWorldGrid(8, 5, 78);
  assert.deepEqual(first, replay);
  assert.notDeepEqual(first, alternate);
  const allowed = {
    water: ['water', 'grass', 'plaza'],
    grass: ['grass', 'water', 'road', 'plaza'],
    road: ['road', 'grass', 'plaza', 'building'],
    plaza: ['plaza', 'road', 'building', 'grass', 'water'],
    building: ['building', 'road', 'plaza'],
  } as const;
  for (let row = 0; row < first.length; row += 1) {
    for (let col = 0; col < first[row].length; col += 1) {
      if (col > 0) assert.ok(allowed[first[row][col - 1]].includes(first[row][col] as never));
      if (row > 0) assert.ok(allowed[first[row - 1][col]].includes(first[row][col] as never));
    }
  }
});

test('offline character atlases carry IK, 68-point face and PBR construction metadata', () => {
  const game = generateOfflineGame({ prompt: 'A heroic fantasy knight character', seed: 411 });
  const atlas = game.bundledAssets?.find((asset) => asset.role === 'spritesheet');
  assert.ok(atlas);
  const svg = decodeURIComponent(atlas.dataUrl.split(',', 2)[1] ?? '');
  assert.match(svg, /data-face-landmarks=/);
  assert.match(svg, /data-pbr-notan=/);
  assert.match(svg, /data-ik-clamped=/);
  assert.match(svg, /data-yaw="315"/);
});

test('urban offline scenes use a seeded constrained tile map instead of a fixed skyline', () => {
  const first = generateOfflineGame({ prompt: 'A futuristic urban cityscape survival arena', seed: 700 });
  const replay = generateOfflineGame({ prompt: 'A futuristic urban cityscape survival arena', seed: 700 });
  const alternate = generateOfflineGame({ prompt: 'A futuristic urban cityscape survival arena', seed: 701 });
  const sceneOf = (game: ReturnType<typeof generateOfflineGame>) => decodeURIComponent(game.bundledAssets?.[0]?.dataUrl.split(',', 2)[1] ?? '');
  const scene = sceneOf(first);
  assert.equal(scene, sceneOf(replay));
  assert.notEqual(scene, sceneOf(alternate));
  assert.equal((scene.match(/data-tile=/g) ?? []).length, 40);
});
