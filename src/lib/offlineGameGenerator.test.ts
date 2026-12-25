import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import test from 'node:test';
import { buildOfflineGamePlan, generateOfflineGame } from './offlineGameGenerator.ts';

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
  assert.match(atlas.summary, /vector proxy/i);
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
