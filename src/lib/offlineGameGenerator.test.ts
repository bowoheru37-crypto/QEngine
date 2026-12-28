import assert from 'node:assert/strict';
import { VISUAL_LEXICON } from './visualLexicon.ts';
import { Script } from 'node:vm';
import test from 'node:test';
import { analyzeOfflineGamePrompt, buildOfflineGamePlan, createOfflineSeed, extractOfflineSemanticFeatures, generateOfflineGame, inferOfflineHumanoidProfile } from './offlineGameGenerator.ts';
import { sanitizeSvgBytes } from './svgSanitizer.ts';

test('offline game generation works without provider configuration', () => {
  const game = generateOfflineGame({ prompt: 'Create a cyberpunk tower defense game', seed: 123 });
  assert.equal(game.genre, 'Tower Defense');
  assert.equal(game.dimension, '2D');
  assert.equal(game.godotProject, '');
  assert.ok(game.htmlGame.includes('Offline procedural prototype'));
  assert.ok(game.htmlGame.includes('tower-defense'));
  assert.equal(game.bundledAssets?.length, 5);
  assert.equal(game.bundledAssets?.[0]?.role, 'sprite');
  assert.equal(game.bundledAssets?.[0]?.format, 'svg');
  assert.equal(game.bundledAssets?.[1]?.role, 'audio');
  assert.equal(game.bundledAssets?.[1]?.format, 'wav');
  assert.equal(game.bundledAssets?.[2]?.role, 'audio');
  assert.equal(game.bundledAssets?.[2]?.format, 'wav');
  assert.equal(game.bundledAssets?.[3]?.role, 'sprite');
  assert.equal(game.bundledAssets?.[3]?.format, 'svg');
  assert.equal(game.bundledAssets?.[4]?.role, 'spritesheet');
  assert.equal(game.bundledAssets?.[4]?.format, 'svg');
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
    assert.ok((audio.durationSec ?? 0) >= 6 && (audio.durationSec ?? 99) <= 14);
    const bytes = Uint8Array.from(
      atob(audio.dataUrl.split(',', 2)[1] ?? ''),
      (char) => char.charCodeAt(0)
    );
    assert.ok(bytes.byteLength > 44 && bytes.byteLength < 2 * 1024 * 1024);
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    assert.equal(header.getUint32(24, true), 22_050);
    assert.equal(header.getUint32(40, true), bytes.byteLength - 44);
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

test('offline game generation emits a separate short sound-effect asset', () => {
  const game = generateOfflineGame({ prompt: 'Create an endless runner with coin pickups', seed: 77 });
  const audioAssets = game.bundledAssets?.filter((asset) => asset.role === 'audio') ?? [];
  assert.equal(audioAssets.length, 2);
  assert.ok((audioAssets[0]?.durationSec ?? 0) >= 6);
  assert.ok((audioAssets[1]?.durationSec ?? 2) <= 1);
  assert.match(audioAssets[1]?.summary ?? '', /Seeded local coin sound effect/);
});

test('different prompt content produces different archetypes and fingerprints', () => {
  const tower = buildOfflineGamePlan({ prompt: 'tower defense against robots', seed: 10 });
  const puzzle = buildOfflineGamePlan({ prompt: 'match 3 puzzle with gems', seed: 10 });
  assert.equal(tower.archetype, 'tower-defense');
  assert.equal(puzzle.archetype, 'puzzle');
  assert.notEqual(tower.fingerprint, puzzle.fingerprint);
  assert.notEqual(tower.title, puzzle.title);
});

test('offline humanoid asset routing does not turn non-humanoid subjects into biped rigs', () => {
  const warriorPlan = buildOfflineGamePlan({ prompt: 'Create a heroic warrior game asset', seed: 301 });
  const dragonPlan = buildOfflineGamePlan({ prompt: 'Create a dragon boss character with wings', seed: 301 });
  const reversedDragonPlan = buildOfflineGamePlan({ prompt: 'Create a character concept of a dragon with wings', seed: 301 });
  const wolfPlan = buildOfflineGamePlan({ prompt: 'Create a wolf character companion', seed: 301 });
  const genericCharacterPlan = buildOfflineGamePlan({ prompt: 'Create a character concept', seed: 301 });

  assert.equal(warriorPlan.characterAsset, true, 'warrior is a supported humanoid construction subject');
  assert.equal(dragonPlan.characterAsset, false, 'a dragon must not be exported as a biped humanoid');
  assert.equal(reversedDragonPlan.characterAsset, false, 'a generic character label must not override a dragon subject');
  assert.equal(wolfPlan.characterAsset, false, 'an animal must not be exported as a biped humanoid');
  assert.equal(genericCharacterPlan.characterAsset, true, 'a generic character request falls back to the humanoid generator');

  const warrior = generateOfflineGame({ prompt: 'Create a heroic warrior game asset', seed: 301 });
  const dragon = generateOfflineGame({ prompt: 'Create a dragon boss character with wings', seed: 301 });
  assert.ok(warrior.bundledAssets?.some((asset) => asset.id.startsWith('offline-8dir-')));
  assert.ok(warrior.bundledAssets?.some((asset) => asset.format === 'glb'));
  assert.equal(dragon.bundledAssets?.some((asset) => asset.id.startsWith('offline-8dir-')), false);
  assert.equal(dragon.bundledAssets?.some((asset) => asset.format === 'glb'), false);
});

test('offline humanoid plans apply prompt-conditioned Loomis metrics and eight-direction construction guidance', () => {
  const chibi = buildOfflineGamePlan({ prompt: 'Create a chibi knight character', seed: 81 });
  const heroic = buildOfflineGamePlan({ prompt: 'Create a photorealistic heroic warrior character', seed: 81 });
  assert.ok(chibi.constructionPlan);
  assert.ok(heroic.constructionPlan);
  assert.equal(chibi.constructionPlan.loomisMetrics.headUnits, 4.2);
  assert.equal(heroic.constructionPlan.loomisMetrics.headUnits, 8);
  assert.equal(heroic.constructionPlan.photorealismProfile.enabled, true);
  assert.deepEqual(heroic.constructionPlan.photorealismProfile.directionalViews.map((view) => view.azimuthDeg),
    [0, 45, 90, 135, 180, 225, 270, 315]);

  const game = generateOfflineGame({ prompt: 'Create a photorealistic heroic warrior character', seed: 81 });
  assert.match(game.engineeringPrompt, /Loomis scaffold/);
  assert.match(game.engineeringPrompt, /planner-constraints-only/);
  const model = game.bundledAssets?.find((asset) => asset.format === 'glb');
  assert.ok(model);
  assert.match(model.summary, /8-head Loomis-proportioned/);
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

test('omitted seeds create fresh variations while explicit seeds remain reproducible', () => {
  const prompt = 'A moonlit crystal forest action game';
  const first = buildOfflineGamePlan({ prompt });
  const second = buildOfflineGamePlan({ prompt });
  assert.notEqual(first.seed, second.seed);
  assert.deepEqual(
    buildOfflineGamePlan({ prompt, seed: first.seed }),
    first,
  );
  const firstGame = generateOfflineGame({ prompt, seed: first.seed });
  const secondGame = generateOfflineGame({ prompt, seed: second.seed });
  const firstScene = firstGame.bundledAssets?.find((asset) => asset.id.startsWith('offline-scene-'));
  const secondScene = secondGame.bundledAssets?.find((asset) => asset.id.startsWith('offline-scene-'));
  assert.ok(firstScene && secondScene);
  assert.notEqual(firstScene.dataUrl, secondScene.dataUrl);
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

test('negated color words do not disable the selected art-style palette', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'Create a watercolor forest scene without red or blue',
    seed: 1,
  });
  assert.ok(
    ['#07111f', '#1b1220'].includes(plan.palette[0]),
    'watercolor palette family must remain active when color words are explicitly negated',
  );
});



test('local refinement adds supported visual landmarks without overriding explicit user exclusions', () => {
  const prompt = 'Create a forest platformer without village or waterfall.';
  const advisory = 'Add a moonlit waterfall, layered fog, village silhouettes and a stone bridge.';
  assert.deepEqual(
    extractOfflineSemanticFeatures(prompt, advisory),
    ['moonlit', 'fog', 'stone', 'bridge'],
  );
  const original = buildOfflineGamePlan({ prompt, seed: 88 });
  const refined = buildOfflineGamePlan({ prompt, seed: 88, localRefinementContext: advisory });
  assert.ok(refined.semanticFeatures.includes('moonlit'));
  assert.ok(refined.semanticFeatures.includes('fog'));
  assert.ok(refined.semanticFeatures.includes('stone'));
  assert.ok(refined.semanticFeatures.includes('bridge'));
  assert.equal(refined.semanticFeatures.includes('village'), false);
  assert.equal(refined.semanticFeatures.includes('waterfall'), false);
  assert.equal(refined.archetype, original.archetype);
  assert.equal(refined.genre, original.genre);
  assert.equal(refined.theme, original.theme);
  assert.equal(refined.title, original.title);
  assert.equal(refined.difficulty, original.difficulty);
  assert.equal(refined.characterAsset, original.characterAsset);
  assert.deepEqual(refined.constructionPlan, original.constructionPlan);
  assert.notEqual(refined.fingerprint, original.fingerprint);
  assert.deepEqual(refined, buildOfflineGamePlan({ prompt, seed: 88, localRefinementContext: advisory }));
});

test('local visual refinement respects user-taught palette preference and explicit prompt colors', () => {
  const prompt = 'Create a fantasy arena game without blue.';
  const plan = buildOfflineGamePlan({
    prompt,
    seed: 202,
    localMemoryContext: 'User prefers cool palette.',
    localRefinementContext: 'Use a warm sunset palette and red accents.',
  });
  const defaultPlan = buildOfflineGamePlan({ prompt, seed: 202 });
  const memoryOnlyPlan = buildOfflineGamePlan({
    prompt,
    seed: 202,
    localMemoryContext: 'User prefers cool palette.',
  });
  const explicitColorPlan = buildOfflineGamePlan({
    prompt: 'Create a fantasy blue and gold arena game.',
    seed: 202,
    localMemoryContext: 'User prefers cool palette.',
    localRefinementContext: 'Use a warm sunset palette and red accents.',
  });
  const explicitOnly = buildOfflineGamePlan({ prompt: 'Create a fantasy blue and gold arena game.', seed: 202 });
  assert.deepEqual(plan.palette, memoryOnlyPlan.palette);
  assert.deepEqual(explicitColorPlan.palette, explicitOnly.palette);
  const refinementOnlyPlan = buildOfflineGamePlan({
    prompt,
    seed: 202,
    localRefinementContext: 'Use a warm sunset palette.',
  });
  assert.notDeepEqual(refinementOnlyPlan.palette, defaultPlan.palette);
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
  assert.match(svg, /data-geometry-source="shared-3d-humanoid"/);
  assert.match(svg, /data-mesh-hash="[a-f0-9]+"/);
  assert.ok((svg.match(/<path\b/g) ?? []).length > 500, 'eight views must project the shared 3D triangle mesh');
  const viewTriangleCounts = [...svg.matchAll(/data-projection-triangles="(\d+)"/g)].map((match) => Number(match[1]));
  assert.equal(viewTriangleCounts.length, 8);
  assert.ok(viewTriangleCounts.every((count) => count >= 500), 'do not discard most anatomical mesh faces in the view atlas');
  const viewMeshHashes = [...svg.matchAll(/data-mesh-hash="([a-f0-9]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(viewMeshHashes).size, 1, 'all yaw views must derive from the same source mesh');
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
  assert.match(cameraSvg, /data-geometry-source="shared-3d-humanoid"/);
  assert.ok((cameraSvg.match(/<path\b/g) ?? []).length > 500, 'camera studies must project actual mesh triangles');
  const cameraTriangleCounts = [...cameraSvg.matchAll(/data-projection-triangles="(\d+)"/g)].map((match) => Number(match[1]));
  assert.equal(cameraTriangleCounts.length, 7);
  assert.ok(cameraTriangleCounts.every((count) => count >= 500), 'perspective studies must preserve the same anatomical mesh detail');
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
  assert.equal(model.modelInfo?.animationCount, 19);
  const glb = Uint8Array.from(atob(model.dataUrl.split(',', 2)[1] ?? ''), (char) => char.charCodeAt(0));
  const view = new DataView(glb.buffer);
  assert.equal(view.getUint32(0, true), 0x46546c67);
  assert.equal(view.getUint32(4, true), 2);
  assert.equal(view.getUint32(8, true), glb.byteLength);
  const jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + jsonLength))) as {
    asset?: { version?: string };
    meshes?: Array<{ primitives?: Array<{ attributes?: Record<string, number> }> }>;
    materials?: unknown[];
    animations?: Array<{ name?: string; samplers?: Array<{ input: number; output: number; interpolation?: string }>; channels?: Array<{ sampler: number; target: { node: number; path: string } }>; extras?: { loop?: boolean; category?: string } }>;
    nodes?: Array<{ name?: string; children?: number[]; skin?: number; mesh?: number; translation?: [number, number, number]; extras?: { triangleCount?: number; rigStatus?: string } }>;
    skins?: Array<{ joints?: number[]; skeleton?: number; inverseBindMatrices?: number }>;
    accessors?: Array<{ bufferView?: number; componentType?: number; count?: number; type?: string }>;
    bufferViews?: Array<{ byteOffset?: number; byteLength?: number }>;
  };
  assert.equal(gltf.asset?.version, '2.0');
  assert.equal(gltf.meshes?.length, 1);
  const triangleCount = gltf.nodes?.[0]?.extras?.triangleCount ?? 0;
  assert.ok(triangleCount >= 500 && triangleCount <= 800, 'mobile anatomical mesh must retain detail within the 800-triangle budget');
  const primitive = gltf.meshes?.[0]?.primitives?.[0];
  assert.ok(primitive?.attributes?.POSITION !== undefined);
  assert.ok(primitive?.attributes?.NORMAL !== undefined, 'anatomical GLB must include vertex normals');
  assert.ok(primitive?.attributes?.COLOR_0 !== undefined, 'anatomical GLB must include per-vertex material colors');
  assert.ok(primitive?.attributes?.JOINTS_0 !== undefined, 'skinned GLB must include four joint indices');
  assert.ok(primitive?.attributes?.WEIGHTS_0 !== undefined, 'skinned GLB must include four normalized weights');
  assert.equal(gltf.materials?.length, 1);
  assert.equal(gltf.animations?.length ?? 0, 19, 'offline humanoid GLB must include the canonical 19 animation clips');
  assert.equal(gltf.skins?.length, 1);
  const skin = gltf.skins?.[0];
  assert.equal(skin?.joints?.length, 29, 'humanoid must expose the canonical 29-bone rig');
  const boneNodes = new Map((gltf.nodes ?? []).map((node) => [node.name ?? '', node]));
  const symmetricPairs = [
    ['LeftShoulder', 'RightShoulder'],
    ['LeftUpperArm', 'RightUpperArm'],
    ['LeftLowerArm', 'RightLowerArm'],
    ['LeftHand', 'RightHand'],
    ['LeftUpperLeg', 'RightUpperLeg'],
    ['LeftLowerLeg', 'RightLowerLeg'],
    ['LeftFoot', 'RightFoot'],
  ] as const;
  for (const [leftName, rightName] of symmetricPairs) {
    const left = boneNodes.get(leftName)?.translation;
    const right = boneNodes.get(rightName)?.translation;
    assert.ok(left && right, leftName + '/' + rightName + ' must exist in the rig');
    const symmetryError = Math.hypot(left[0] + right[0], left[1] - right[1], left[2] - right[2]);
    assert.ok(symmetryError <= 0.015, leftName + '/' + rightName + ' must preserve bilateral rest-pose symmetry');
  }
  assert.equal(skin?.skeleton, 1);
  assert.equal(gltf.nodes?.[0]?.skin, 0);
  assert.equal(gltf.nodes?.length, 30);
  assert.equal(gltf.nodes?.[0]?.extras?.rigStatus, 'skinned-29-bone-animated');
  const inverseBindAccessor = gltf.accessors?.[skin?.inverseBindMatrices ?? -1];
  assert.equal(inverseBindAccessor?.type, 'MAT4');
  assert.equal(inverseBindAccessor?.componentType, 5126);
  assert.equal(inverseBindAccessor?.count, 29);

  const binaryChunkHeader = 20 + jsonLength;
  const binaryLength = view.getUint32(binaryChunkHeader, true);
  const binaryStart = binaryChunkHeader + 8;
  assert.ok(binaryLength > 0 && binaryStart + binaryLength <= glb.byteLength);
  const readAccessor = (accessorIndex: number) => {
    const accessor = gltf.accessors?.[accessorIndex];
    assert.ok(accessor?.bufferView !== undefined && accessor.count !== undefined);
    const bufferView = gltf.bufferViews?.[accessor.bufferView];
    assert.ok(bufferView);
    return { accessor, byteOffset: binaryStart + (bufferView.byteOffset ?? 0) };
  };
  const jointAccessorIndex = primitive.attributes.JOINTS_0!;
  const weightAccessorIndex = primitive.attributes.WEIGHTS_0!;
  const jointData = readAccessor(jointAccessorIndex);
  const weightData = readAccessor(weightAccessorIndex);
  assert.equal(jointData.accessor.componentType, 5123);
  assert.equal(jointData.accessor.type, 'VEC4');
  assert.equal(weightData.accessor.componentType, 5126);
  assert.equal(weightData.accessor.type, 'VEC4');
  const jointValues = new Uint16Array(glb.buffer, glb.byteOffset + jointData.byteOffset, jointData.accessor.count! * 4);
  const weightValues = new Float32Array(glb.buffer, glb.byteOffset + weightData.byteOffset, weightData.accessor.count! * 4);
  for (let vertex = 0; vertex < jointData.accessor.count!; vertex += 1) {
    let totalWeight = 0;
    for (let influence = 0; influence < 4; influence += 1) {
      const offset = vertex * 4 + influence;
      assert.ok(jointValues[offset]! < 29, 'joint index must resolve inside the 29-bone skin');
      const weight = weightValues[offset]!;
      assert.ok(Number.isFinite(weight) && weight >= 0);
      totalWeight += weight;
    }
    assert.ok(Math.abs(totalWeight - 1) <= 0.001, 'four skin weights must normalize to one');
  }
  const expectedAnimationNames = [
    'Start', 'Idle', 'Walk', 'Run', 'StrafeLeft', 'StrafeRight', 'Jump', 'Fall', 'Land',
    'Attack', 'AttackCombo', 'HitReact', 'Dodge', 'Block', 'Interact', 'EmoteWave', 'Turn', 'Stop', 'Death',
  ];
  assert.deepEqual(gltf.animations?.map((animation) => animation.name), expectedAnimationNames);
  for (const animation of gltf.animations ?? []) {
    assert.ok((animation.samplers?.length ?? 0) > 0, animation.name + ' must contain animation samplers');
    assert.equal(animation.channels?.length, animation.samplers?.length);
    for (const channel of animation.channels ?? []) {
      assert.ok(channel.target.node > 0 && channel.target.node < 30, 'animation target must be a humanoid bone node');
      assert.ok(channel.target.path === 'rotation' || channel.target.path === 'translation');
      const sampler = animation.samplers?.[channel.sampler];
      assert.ok(sampler);
      const timeData = readAccessor(sampler.input);
      assert.equal(timeData.accessor.type, 'SCALAR');
      assert.equal(timeData.accessor.count, 5);
      const times = new Float32Array(glb.buffer, glb.byteOffset + timeData.byteOffset, 5);
      assert.equal(times[0], 0);
      for (let key = 1; key < times.length; key += 1) assert.ok(times[key]! > times[key - 1]!, 'animation key times must increase');
      const outputData = readAccessor(sampler.output);
      assert.equal(outputData.accessor.count, 5);
      assert.equal(outputData.accessor.type, channel.target.path === 'rotation' ? 'VEC4' : 'VEC3');
      if (channel.target.path === 'rotation') {
        const quaternions = new Float32Array(glb.buffer, glb.byteOffset + outputData.byteOffset, 20);
        for (let key = 0; key < 5; key += 1) {
          const offset = key * 4;
          const norm = Math.hypot(quaternions[offset]!, quaternions[offset + 1]!, quaternions[offset + 2]!, quaternions[offset + 3]!);
          assert.ok(Math.abs(norm - 1) < 0.002, 'animation rotation quaternion must be normalized');
        }
      }
    }
  }
  const idleClip = gltf.animations?.find((animation) => animation.name === 'Idle');
  const walkClip = gltf.animations?.find((animation) => animation.name === 'Walk');
  const deathClip = gltf.animations?.find((animation) => animation.name === 'Death');
  assert.equal(idleClip?.extras?.loop, true);
  assert.equal(walkClip?.extras?.loop, true);
  assert.equal(deathClip?.extras?.loop, false);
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


test('different semantic prompts produce different procedural scene pixels with the same seed', () => {
  const firstPrompt = 'A moonlit forest survival arena with a ranger hero';
  const secondPrompt = 'A glowing forest survival arena with ancient ruins and crystal mushrooms';
  const first = generateOfflineGame({ prompt: firstPrompt, seed: 707 });
  const replay = generateOfflineGame({ prompt: firstPrompt, seed: 707 });
  const differentBrief = generateOfflineGame({ prompt: secondPrompt, seed: 707 });
  const sceneOf = (game: ReturnType<typeof generateOfflineGame>) => game.bundledAssets?.[0]?.dataUrl;
  assert.equal(sceneOf(first), sceneOf(replay));
  assert.notEqual(sceneOf(first), sceneOf(differentBrief));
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


test('offline scene exposes refined parallax groups with stable depth ordering', () => {
  const first = generateOfflineGame({ prompt: 'A cosmic runner through ancient star gates', seed: 909 });
  const replay = generateOfflineGame({ prompt: 'A cosmic runner through ancient star gates', seed: 909 });
  const svg = decodeURIComponent(first.bundledAssets?.[0]?.dataUrl.split(',', 2)[1] ?? '');
  const replaySvg = decodeURIComponent(replay.bundledAssets?.[0]?.dataUrl.split(',', 2)[1] ?? '');
  assert.match(svg, /data-parallax-contract="qengine\.parallax\/v1"/);
  assert.deepEqual([...svg.matchAll(/data-parallax-layer="([^"]+)" data-depth="([0-9.]+)"/g)].map((m) => [m[1], Number(m[2])]), [
    ['sky', 0.08], ['backdrop', 0.28], ['playfield', 0.62], ['foreground', 0.9],
  ]);
  assert.equal(svg, replaySvg);
});


test('offline generation emits a seamless repeat tile and a validated four-frame VFX sheet', () => {
  const game = generateOfflineGame({ prompt: 'A neon puzzle game in an ancient crystal temple', seed: 1204 });
  const tile = game.bundledAssets?.find((asset) => asset.name.includes('Seamless Tile'));
  const vfx = game.bundledAssets?.find((asset) => asset.name.includes('VFX Burst Sheet'));
  assert.ok(tile);
  assert.equal(tile.format, 'svg');
  const tileSvg = decodeURIComponent(tile.dataUrl.split(',', 2)[1] ?? '');
  assert.match(tileSvg, /data-tile-contract="qengine\.tile\/v1"/);
  assert.match(tileSvg, /patternUnits="userSpaceOnUse" width="64" height="64"/);
  const sanitizedTile = new TextDecoder().decode(sanitizeSvgBytes(new TextEncoder().encode(tileSvg)));
  assert.match(sanitizedTile, /<pattern/);

  assert.ok(vfx);
  assert.equal(vfx.role, 'spritesheet');
  assert.equal(vfx.cols, 4);
  assert.equal(vfx.rows, 1);
  assert.equal(vfx.atlasFrames?.length, 4);
  const vfxSvg = decodeURIComponent(vfx.dataUrl.split(',', 2)[1] ?? '');
  assert.equal((vfxSvg.match(/data-vfx-frame="/g) ?? []).length, 4);
  const sanitizedVfx = new TextDecoder().decode(sanitizeSvgBytes(new TextEncoder().encode(vfxSvg)));
  assert.match(sanitizedVfx, /^<svg(?:\s|>)/);
  assert.equal((sanitizedVfx.match(/<path\b/g) ?? []).length, 72);
});


test('explicit prompt colors condition actual offline scene palette and outrank taught memory', () => {
  const blueGold = buildOfflineGamePlan({
    prompt: 'Create a fantasy blue and gold arena game',
    seed: 202,
    localMemoryContext: 'Prefer warm red and orange palettes.',
  });
  const blueOnly = buildOfflineGamePlan({
    prompt: 'Create a fantasy blue arena game',
    seed: 202,
  });
  const greenGold = buildOfflineGamePlan({
    prompt: 'Create a fantasy green and gold arena game',
    seed: 202,
  });
  assert.equal(blueGold.palette[1], '#3b82f6');
  assert.equal(blueGold.palette[2], '#eab308');
  assert.equal(blueOnly.palette[1], '#3b82f6');
  assert.equal(greenGold.palette[1], '#22c55e');
  assert.notDeepEqual(blueGold.palette, greenGold.palette);
});

test('negated prompt colors do not become positive offline palette constraints', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'A forest arena without red, use blue metal',
    seed: 17,
  });
  assert.equal(plan.palette[1], '#3b82f6');
});


function getGeneratedSceneSvg(prompt: string, seed = 404): string {
  const game = generateOfflineGame({ prompt, seed });
  const scene = game.bundledAssets?.find((asset) => asset.id.startsWith('offline-scene-'));
  assert.ok(scene);
  assert.equal(scene.format, 'svg');
  return decodeURIComponent(scene.dataUrl.slice(scene.dataUrl.indexOf(',') + 1));
}

test('offline scene generation turns semantic landmark, atmosphere and material cues into visible composition', () => {
  const temple = getGeneratedSceneSvg('Forest scene with a moonlit stone temple and fog');
  const watchtower = getGeneratedSceneSvg('Forest scene with a sunrise wooden watchtower and rain');

  assert.match(temple, /data-qengine-feature="temple"/);
  assert.match(temple, /data-qengine-feature="moonlit"/);
  assert.match(temple, /data-qengine-feature="fog"/);
  assert.match(temple, /data-qengine-feature="stone"/);

  assert.match(watchtower, /data-qengine-feature="watchtower"/);
  assert.match(watchtower, /data-qengine-feature="sunrise"/);
  assert.match(watchtower, /data-qengine-feature="rain"/);
  assert.match(watchtower, /data-qengine-feature="wood"/);
  assert.notEqual(temple, watchtower);
});

test('offline scene semantic conditioning respects negative prompt clauses', () => {
  const svg = getGeneratedSceneSvg(
    'Forest environment without fog, no crystal, avoid temple; include a wooden watchtower',
  );

  assert.doesNotMatch(svg, /data-qengine-feature="fog"/);
  assert.doesNotMatch(svg, /data-qengine-feature="crystal"/);
  assert.doesNotMatch(svg, /data-qengine-feature="temple"/);
  assert.match(svg, /data-qengine-feature="watchtower"/);
  assert.match(svg, /data-qengine-feature="wood"/);
});

test('offline prompt inference ignores negated genre, theme and character cues', () => {
  const prompt = 'Create a forest action arena, not a puzzle, without cyberpunk styling and without a character';
  const plan = buildOfflineGamePlan({ prompt, seed: 73 });
  assert.equal(plan.archetype, 'arena');
  assert.equal(plan.genre, 'Survival Arena');
  assert.equal(plan.theme, 'Wildwood');
  assert.equal(plan.characterAsset, false);
  assert.equal(plan.constructionPlan, null);
});

test('offline scenes render additional positive landmarks and reject their negated counterparts', () => {
  const positive = getGeneratedSceneSvg('A mountain village beside a waterfall with a windmill and cave entrance');
  assert.match(positive, /data-qengine-feature="mountain"/);
  assert.match(positive, /data-qengine-feature="village"/);
  assert.match(positive, /data-qengine-feature="waterfall"/);
  assert.match(positive, /data-qengine-feature="windmill"/);
  assert.match(positive, /data-qengine-feature="cave"/);

  const constrained = getGeneratedSceneSvg('A forest without waterfall, no cave, avoid village; include a mountain and windmill');
  assert.doesNotMatch(constrained, /data-qengine-feature="waterfall"/);
  assert.doesNotMatch(constrained, /data-qengine-feature="cave"/);
  assert.doesNotMatch(constrained, /data-qengine-feature="village"/);
  assert.match(constrained, /data-qengine-feature="mountain"/);
  assert.match(constrained, /data-qengine-feature="windmill"/);
});

test('offline 8-direction character atlas renders Notan-shaded 3D planes and oriented facial landmarks', () => {
  const game = generateOfflineGame({
    prompt: 'A heroic knight character with blue armor and gold trim in a forest arena',
    seed: 313,
  });
  const sheet = game.bundledAssets?.find((asset) => asset.id.startsWith('offline-8dir-'));
  assert.ok(sheet);
  const svg = decodeURIComponent(sheet.dataUrl.slice(sheet.dataUrl.indexOf(',') + 1));
  assert.match(svg, /data-shading="notan-lambertian"/);
  const fills = new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1]!.toLowerCase()));
  assert.ok(fills.size >= 12, `expected rich shaded fills across 3D planes, got ${fills.size}`);

  const frontCell = svg.match(/data-view="front"[\s\S]*?<\/g>/)?.[0] ?? '';
  const rearCell = svg.match(/data-view="back"[\s\S]*?<\/g>/)?.[0] ?? '';
  assert.match(frontCell, /data-face-landmarks="68"/);
  assert.doesNotMatch(rearCell, /data-face-landmarks="68"/);
});

test('enriched offline scenes add atmospheric depth and heavy armored/cloaked characters stay inside mobile budgets', () => {
  const game = generateOfflineGame({
    prompt: 'Create a mystic mage character with spiky hair, royal crown, cloak, and staff in a ruined temple',
    seed: 42,
  });
  const sceneSvg = getGeneratedSceneSvg('Ruined temple in a moonlit forest');
  assert.match(sceneSvg, /id="atmoGlow"/);
  assert.match(sceneSvg, /id="midRidge"/);

  const sheet = game.bundledAssets?.find((asset) => asset.id.startsWith('offline-8dir-'));
  assert.ok(sheet);
  const svg = decodeURIComponent(sheet.dataUrl.slice(sheet.dataUrl.indexOf(',') + 1));
  const trisMatch = svg.match(/data-projection-triangles="(\d+)"/);
  const tris = Number(trisMatch?.[1] ?? 0);
  assert.ok(tris > 500 && tris <= 800, `expected 500 < tris <= 800, got ${tris}`);
  assert.ok(new TextEncoder().encode(svg).byteLength <= 512 * 1024);
});




test('offline plans resolve the shared art-style contract and preserve explicit prompt colors', () => {
  const photo = buildOfflineGamePlan({ prompt: 'photorealistic red armored knight character', visualStyle: 'photorealistic', seed: 81 });
  const pixel = buildOfflineGamePlan({ prompt: 'pixel art red armored knight character', visualStyle: 'pixel art', seed: 81 });
  assert.equal(photo.artStyleProfile.family, 'photorealistic');
  assert.equal(pixel.artStyleProfile.family, 'pixel-art');
  assert.notEqual(photo.artStyleProfile.surface, pixel.artStyleProfile.surface);
  assert.notDeepEqual(photo.palette, pixel.palette, 'explicit art styles must affect rendered scene palette');
  assert.equal(photo.palette[1], '#ef4444');
  assert.equal(pixel.palette[1], '#ef4444');
  assert.ok(photo.constructionPlan?.artDirectionGuide.includes('photorealistic'));
  assert.ok(pixel.constructionPlan?.artDirectionGuide.includes('pixel-art'));
});

test('offline style inference is deterministic for the same prompt and seed', () => {
  const input = { prompt: 'hand-painted forest ranger character', seed: 902 };
  assert.deepEqual(buildOfflineGamePlan(input).artStyleProfile, buildOfflineGamePlan(input).artStyleProfile);
});

test('offline music and sound effects vary with prompt identity while keeping exact replay deterministic', () => {
  const firstPrompt = 'A fantasy action arena with a peaceful forest, watercolor art, ambient music and coin pickup rewards';
  const secondPrompt = 'A fantasy action arena in an ancient forest with a violent boss battle, pixel-art chiptune soundtrack and laser blast attacks';
  const firstPlan = buildOfflineGamePlan({ prompt: firstPrompt, seed: 818 });
  const secondPlan = buildOfflineGamePlan({ prompt: secondPrompt, seed: 818 });
  const first = generateOfflineGame({ prompt: firstPrompt, seed: 818 });
  const replay = generateOfflineGame({ prompt: firstPrompt, seed: 818 });
  const second = generateOfflineGame({ prompt: secondPrompt, seed: 818 });

  // Hold broad game classification constant while checking prompt-specific audio semantics.
  assert.equal(firstPlan.theme, secondPlan.theme);
  assert.equal(firstPlan.archetype, secondPlan.archetype);
  assert.equal(firstPlan.genre, secondPlan.genre);
  assert.equal(first.genre, second.genre);
  const audioBytes = (game: ReturnType<typeof generateOfflineGame>) =>
    (game.bundledAssets ?? [])
      .filter((asset) => asset.role === 'audio')
      .map((asset) => Uint8Array.from(
        atob(asset.dataUrl.split(',', 2)[1] ?? ''),
        (character) => character.charCodeAt(0),
      ));

  const firstAudio = audioBytes(first);
  const replayAudio = audioBytes(replay);
  const secondAudio = audioBytes(second);
  const firstBgm = first.bundledAssets?.find((asset) => asset.name.includes('Music.wav'));
  const secondBgm = second.bundledAssets?.find((asset) => asset.name.includes('Music.wav'));
  const firstSfx = first.bundledAssets?.find((asset) => asset.name.includes('Sound Effect.wav'));
  const secondSfx = second.bundledAssets?.find((asset) => asset.name.includes('Sound Effect.wav'));
  assert.equal(firstAudio.length, 2);
  assert.equal(secondAudio.length, 2);
  assert.deepEqual(firstAudio, replayAudio, 'same prompt and seed must replay identical BGM and SFX');
  assert.notDeepEqual(firstAudio[0], secondAudio[0], 'BGM bytes must reflect prompt identity');
  assert.notDeepEqual(firstAudio[1], secondAudio[1], 'SFX bytes must reflect prompt identity');
  assert.match(firstBgm?.summary ?? '', /mode=ambient.*watercolor.*calm mood/i);
  assert.match(secondBgm?.summary ?? '', /mode=soundtrack.*pixel.*intense mood/i);
  assert.match(firstSfx?.summary ?? '', /coin sound effect/i);
  assert.match(secondSfx?.summary ?? '', /laser sound effect/i);
});

test('offline humanoid geometry follows explicit held-item type and left/right hand prompts', () => {
  const leftTorch = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a torch in her left hand',
    seed: 817,
  });
  const rightTorch = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a torch in her right hand',
    seed: 817,
  });
  const rightShield = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a shield in her right hand',
    seed: 817,
  });
  const rightLantern = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a lantern in her right hand',
    seed: 817,
  });
  const rightBook = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a spellbook in her right hand',
    seed: 817,
  });
  const rightOrb = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding an orb in her right hand',
    seed: 817,
  });
  const rightSpear = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a spear in her right hand',
    seed: 817,
  });
  const rightCompass = generateOfflineGame({
    prompt: 'Create a fantasy mage character holding a compass in her right hand',
    seed: 817,
  });

  const sharedMeshHash = (game: ReturnType<typeof generateOfflineGame>): string => {
    const atlas = game.bundledAssets?.find((asset) => asset.role === 'spritesheet');
    assert.ok(atlas, 'character generation must emit the canonical eight-view atlas');
    const svg = decodeURIComponent(atlas.dataUrl.split(',', 2)[1] ?? '');
    const hashes = [...svg.matchAll(/<g data-view="[^"]+"[^>]*data-mesh-hash="([a-f0-9]+)"/g)].map((match) => match[1]);
    assert.equal(hashes.length, 8, 'each yaw view must carry the source mesh hash');
    assert.equal(new Set(hashes).size, 1, 'all eight views must share one identity mesh');
    return hashes[0]!;
  };

  const propHashes = [
    sharedMeshHash(leftTorch),
    sharedMeshHash(rightTorch),
    sharedMeshHash(rightShield),
    sharedMeshHash(rightLantern),
    sharedMeshHash(rightBook),
    sharedMeshHash(rightOrb),
    sharedMeshHash(rightSpear),
    sharedMeshHash(rightCompass),
  ];
  assert.notEqual(propHashes[0], propHashes[1], 'explicit hand selection must change actual mesh geometry');
  assert.equal(new Set(propHashes).size, propHashes.length,
    'handedness and torch, shield, lantern, spellbook and orb prompts must compile to distinct mesh geometry');
});

test('resolved character profiles replay across paraphrases and vary by seed with eight-view identity', () => {
  const prompt = 'Create a fantasy ranger character with a short bow and leather cloak';
  const paraphrase = 'Generate a fantasy ranger character with a short bow and leather cloak';
  const sourceMeshHash = (seed: number, promptText = prompt): string => {
    const game = generateOfflineGame({ prompt: promptText, seed });
    const atlas = game.bundledAssets?.find((asset) => asset.id.startsWith('offline-8dir-'));
    assert.ok(atlas, 'character generation must emit an eight-direction atlas');
    const svg = decodeURIComponent(atlas.dataUrl.slice(atlas.dataUrl.indexOf(',') + 1));
    const hashes = [...svg.matchAll(/<g data-view="[^"]+"[^>]*data-mesh-hash="([a-f0-9]+)"/g)]
      .map((match) => match[1]!);
    assert.equal(hashes.length, 8, 'all canonical yaw views must be present');
    assert.equal(new Set(hashes).size, 1, 'one generated character must retain a single mesh identity across all yaw views');
    return hashes[0]!;
  };

  const first = sourceMeshHash(9120);
  const replay = sourceMeshHash(9120);
  const paraphraseReplay = sourceMeshHash(9120, paraphrase);
  const alternate = sourceMeshHash(9121);
  assert.equal(first, replay, 'same resolved profile and seed must reproduce the exact humanoid geometry');
  assert.equal(first, paraphraseReplay, 'wording-only changes with the same resolved geometry profile must not create arbitrary silhouette drift');
  assert.notEqual(first, alternate, 'a new variation seed must change the actual humanoid silhouette geometry');
});

test('character semantic traits honor explicit negation and preserve explicit alternatives', () => {
  const meshHashOf = (prompt: string): string => {
    const game = generateOfflineGame({ prompt, seed: 1642 });
    const atlas = game.bundledAssets?.find((asset) => asset.name.startsWith('Offline 8-Direction Character Atlas'));
    assert.ok(atlas, 'character prompt must produce the canonical eight-direction atlas');
    const svg = decodeURIComponent(atlas.dataUrl.split(',', 2)[1] ?? '');
    const match = svg.match(/data-mesh-hash="([a-f0-9]+)"/i);
    assert.ok(match, 'atlas must expose the source mesh fingerprint');
    return match[1]!;
  };

  const helmet = meshHashOf('Create a knight hero character wearing a helmet.');
  const noHelmet = meshHashOf('Create a knight hero character without a helmet.');
  assert.notEqual(helmet, noHelmet, 'an explicit helmet exclusion must remove the knight default headgear');

  const cloak = meshHashOf('Create a knight hero character wearing a cloak.');
  const noCloak = meshHashOf('Create a knight hero character without a cloak.');
  assert.notEqual(cloak, noCloak, 'an explicit cloak exclusion must remove the knight default cape');

  const armed = meshHashOf('Create an unarmored warrior character with a sword.');
  const unarmed = meshHashOf('Create an unarmored warrior character, unarmed and with no weapon.');
  assert.notEqual(armed, unarmed, 'unarmed prompts must not fall through to the default sword geometry');

  const noArmor = meshHashOf('Create a knight character without armor, wearing a crown and holding a staff.');
  const armored = meshHashOf('Create an armored knight character wearing a crown and holding a staff.');
  assert.notEqual(noArmor, armored, 'an explicit armor exclusion must override the knight body-build default');
  const unarmored = meshHashOf('Create an unarmored warrior character without headgear, wearing a cloak.');
  const armoredWarrior = meshHashOf('Create an armored warrior character without headgear, wearing a cloak.');
  assert.notEqual(unarmored, armoredWarrior, 'unarmored/unarmoured wording must not inherit a class armor default');
  const noWeapons = meshHashOf('Create a warrior character without weapons.');
  const swordOnly = meshHashOf('Create a warrior character with a sword.');
  assert.notEqual(noWeapons, swordOnly, 'plural weapon exclusions must not fall through to the default sword');
  const positiveArmorPrompt = 'Create a knight character without armor in the background, but the main hero is fully armored.';
  const positiveArmorPlan = buildOfflineGamePlan({ prompt: positiveArmorPrompt, seed: 1642 });
  assert.equal(
    inferOfflineHumanoidProfile(positiveArmorPrompt, positiveArmorPlan).bodyBuild,
    'armored',
    'a later explicit positive armor instruction must override a negated background reference',
  );
});

test('Visual Lexicon plan is carried into offline generator artifacts with prompt and runtime budgets', () => {
  const prompt = 'Underwater coral reef exploration game with a diver character and realistic water';
  const first = buildOfflineGamePlan({ prompt, seed: 4412, visualTier: 'potato' });
  const replay = buildOfflineGamePlan({ prompt, seed: 4412, visualTier: 'potato' });
  assert.equal(first.visualLexicon.presetId, 'underwater');
  assert.equal(first.visualLexicon.tier, 'potato');
  assert.ok(first.visualLexicon.positivePrompt.length <= 900);
  assert.ok(first.visualLexicon.runtimeCost <= first.visualLexicon.runtimeBudget);
  assert.deepEqual(first.visualLexicon, replay.visualLexicon);
  for (const group of VISUAL_LEXICON.conflicts) {
    assert.ok(group.filter((id) => first.visualLexicon.selectedTermIds.includes(id)).length <= 1);
    assert.ok(group.filter((id) => first.visualLexicon.runtimeTermIds.includes(id)).length <= 1);
  }
  const game = generateOfflineGame({ prompt, seed: 4412, visualTier: 'potato' });
  assert.match(game.engineeringPrompt, /Visual Lexicon v2/);
  assert.match(game.engineeringPrompt, /runtime terms are a plan/i);
});

test('primary genre wins over incidental secondary asset and mechanic mentions', () => {
  const shooterBrief = [
    '# Space Boss Shooter — QEngine Game Generation Brief',
    'Arcade shooter top-down with enemy patterns, power-ups and multi-phase boss.',
    'Use tile assets for the HUD inventory; a puzzle-like navigation panel is optional.',
  ].join(' ');
  const shooter = buildOfflineGamePlan({ prompt: shooterBrief, seed: 90210 });
  assert.equal(shooter.archetype, 'arena');
  assert.equal(shooter.genre, 'Arena Shooter');
  const generated = generateOfflineGame({ prompt: shooterBrief, seed: 90210 });
  assert.doesNotMatch(generated.controls.join(' '), /matching tiles/i);

  const puzzleBrief = 'Puzzle match-3 game with a space-shooter visual theme and gem projectiles.';
  const puzzle = buildOfflineGamePlan({ prompt: puzzleBrief, seed: 90210 });
  assert.equal(puzzle.archetype, 'puzzle');
  assert.equal(puzzle.genre, 'Puzzle');
  assert.equal(puzzle.shooter, false, 'visual shooter wording must not activate shooter controls for a puzzle genre');
  assert.equal(puzzle.bossShooter, false, 'visual boss/shooter wording must not activate a boss combat contract for a puzzle genre');
  const puzzleGame = generateOfflineGame({ prompt: puzzleBrief, seed: 90210 });
  assert.match(puzzleGame.controls.join(' '), /matching tiles/i);
  assert.doesNotMatch(puzzleGame.controls.join(' '), /hold.*fire|shoot/i);
});

test('negated genre mentions cannot become the primary offline archetype', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'Create a top-down space shooter, not a puzzle or platformer.',
    seed: 90211,
  });
  assert.equal(plan.archetype, 'arena');
  assert.equal(plan.genre, 'Arena Shooter');
});


test('Space Boss Shooter compiles to a manual-fire wave and multi-phase boss gameplay contract', () => {
  const prompt = [
    'Create a Space Boss Shooter.',
    'Top-down arcade combat with touch movement, player-fired laser projectiles, enemy formations, power-ups and a multi-phase boss.',
    'Use small tile assets only for the HUD inventory; do not create a puzzle or matching game.',
  ].join(' ');
  const plan = buildOfflineGamePlan({ prompt, seed: 90212 });
  assert.equal(plan.archetype, 'arena');
  assert.equal(plan.bossShooter, true);

  const game = generateOfflineGame({ prompt, seed: 90212 });
  assert.match(game.summary, /top-down boss shooter/i);
  assert.match(game.controls.join(' '), /hold the playfield to fire/i);
  assert.match(game.controls.join(' '), /multi-phase boss/i);
  assert.match(game.htmlGame, /BOSS INCOMING/);
  assert.match(game.htmlGame, /fireCooldown/);
  assert.match(game.htmlGame, /hostileShots/);
  assert.match(game.htmlGame, /boss\.phase/);
  assert.match(game.htmlGame, /boss\.maxHp/);
  assert.match(game.htmlGame, /if\(kills>=wave\*8&&!boss&&!bossSpawned\)/);
  assert.doesNotMatch(game.htmlGame, /kills\+=12/);
  assert.doesNotMatch(game.controls.join(' '), /matching tiles/i);

  const runtime = game.htmlGame.match(/<script>([\s\S]*?)<\/script>/i)?.[1];
  assert.ok(runtime, 'generated game must include its executable runtime');
  assert.doesNotThrow(() => new Script(runtime), 'generated shooter runtime must parse before it is delivered');
});


test('offline prompt preflight asks for a primary genre instead of silently defaulting to arena', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a fun and polished browser game with great visuals.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'missing-primary-genre');
  assert.ok(result.clarification?.options.includes('Top-down shooter'));
});

test('offline prompt preflight blocks unsupported racing genre before incidental supported mechanics', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a racing game with puzzle-like navigation tiles and a neon HUD.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'unsupported-primary-genre');
  assert.match(result.clarification?.question ?? '', /racing/i);
});

test('offline prompt preflight preserves a supported shooter with incidental tile asset wording', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a Space Boss Shooter, top-down combat with enemy waves. Use tile assets for the HUD inventory.');
  assert.equal(result.status, 'ready');
  assert.equal(result.genre, 'Arena Shooter');
});

test('offline prompt preflight does not confuse a horror-themed shooter with unsupported horror game genre', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a horror-themed top-down shooter with enemy waves.');
  assert.equal(result.status, 'ready');
  assert.equal(result.genre, 'Arena Shooter');
});


test('offline prompt preflight asks the user to choose when two primary genres are joined', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a shooter and puzzle game with two equally important gameplay loops.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'conflicting-primary-genres');
  assert.match(result.clarification?.question ?? '', /Top-down shooter.*Puzzle/i);
});

test('offline prompt preflight ignores secondary puzzle-like UI mentions in a shooter brief', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt(
    'Create a Space Boss Shooter with enemy patterns and a multi-phase boss. Use a puzzle-like navigation panel as optional HUD only.',
  );
  assert.equal(result.status, 'ready');
  assert.equal(result.genre, 'Arena Shooter');
});

test('offline prompt preflight still clarifies closely coordinated primary genre alternatives', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a shooter and puzzle game.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'conflicting-primary-genres');
});

test('offline prompt preflight treats platformer as unsupported instead of disguising endless runner', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a platformer game with wall jumps and moving platforms.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'unsupported-primary-genre');
  assert.match(result.clarification?.question ?? '', /platformer/i);
});


test('confirmed endless-runner alternative does not inherit unsupported platformer classification', () => {
  const game = generateOfflineGame({
    prompt: ['Create a platformer game with wall jumps and moving platforms.', 'Primary game genre: Endless runner. Treat this as the primary requested genre.'].join('\\n'),
    seed: 90421,
  });
  assert.equal(game.genre, 'Endless Runner');
  assert.match(game.controls.join(' '), /jump/i);
});


test('offline prompt preflight does not mistake an arena setting for an arena game genre', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const result = analyzeOfflineGamePrompt('Create a heroic knight exploring a forest arena with ancient ruins.');
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'missing-primary-genre');
});


test('user-confirmed primary genre overrides incidental earlier genre-like words in the original brief', () => {
  const game = generateOfflineGame({
    prompt: [
      'Create a racing game with puzzle-like navigation tiles and a neon HUD.',
      'Primary game genre: Top-down shooter. Treat this as the primary requested genre.',
    ].join('\\n'),
    seed: 90422,
  });
  assert.equal(game.genre, 'Arena Shooter');
  assert.match(game.controls.join(' '), /hold the playfield to fire/i);
  assert.match(game.htmlGame, /fireCooldown/);
});

test('offline prompt preflight honors a confirmed supported genre over superseded unsupported genres', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const prompt = [
    'Create a racing game with puzzle-like navigation tiles and a neon HUD.',
    'Primary game genre: Top-down shooter. Treat this as the primary requested genre.',
  ].join('\\n');
  const result = analyzeOfflineGamePrompt(prompt);
  assert.equal(result.status, 'ready');
  assert.equal(result.archetype, 'arena');
  assert.equal(result.genre, 'Arena Shooter');
});

test('offline prompt preflight validates the confirmed genre itself instead of silently accepting unsupported overrides', async () => {
  const { analyzeOfflineGamePrompt } = await import('./offlineGameGenerator.ts');
  const prompt = [
    'Create a racing game with a neon HUD.',
    'Primary game genre: Platformer. Treat this as the primary requested genre.',
  ].join('\\n');
  const result = analyzeOfflineGamePrompt(prompt);
  assert.equal(result.status, 'clarify');
  assert.equal(result.clarification?.reason, 'unsupported-primary-genre');
  assert.match(result.clarification?.question ?? '', /platformer/i);
});

test('offline Visual Lexicon excludes term-level negative constraints from prompt and runtime plans', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'Outdoor forest runner game, no volumetric fog and no ambient occlusion.',
    seed: 9272,
    visualTier: 'balanced',
  });
  assert.ok(!plan.visualLexicon.selectedTermIds.includes('volumetricFog'));
  assert.ok(!plan.visualLexicon.selectedTermIds.includes('ambientOcclusion'));
  assert.ok(!plan.visualLexicon.runtimeTermIds.includes('volumetricFog'));
  assert.ok(!plan.visualLexicon.runtimeTermIds.includes('ambientOcclusion'));
});
test('offline Visual Lexicon tier follows the engine quality profile unless explicitly overridden', () => {
  const prompt = 'A neon night city racing game with wet streets and a futuristic vehicle';
  assert.equal(buildOfflineGamePlan({ prompt, seed: 810, qualityPreset: 'low-entry-android' }).visualLexicon.tier, 'potato');
  assert.equal(buildOfflineGamePlan({ prompt, seed: 810, qualityPreset: 'mid-mobile' }).visualLexicon.tier, 'balanced');
  assert.equal(buildOfflineGamePlan({ prompt, seed: 810, qualityPreset: 'desktop-ultra' }).visualLexicon.tier, 'cinematic');
  assert.equal(buildOfflineGamePlan({
    prompt, seed: 810, qualityPreset: 'desktop-ultra', visualTier: 'potato',
  }).visualLexicon.tier, 'potato');
});


test('offline generation exposes a bounded versioned Visual Lexicon receipt', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'A rainy neon night city racing game with wet asphalt',
    seed: 722,
    qualityPreset: 'low-entry-android',
  });
  assert.equal(plan.visualLexicon.lexiconVersion, 2);
  assert.equal(plan.visualLexicon.tier, 'potato');
  assert.ok(plan.visualLexicon.promptCharCount <= 900);
  assert.ok(plan.visualLexicon.runtimeCost <= plan.visualLexicon.runtimeBudget);
  assert.deepEqual(
    Object.keys(plan.visualLexicon.implementationModes).sort(),
    ['baked', 'fake', 'promptOnly', 'real'].sort(),
  );
});


test('offline Visual Lexicon tag inference honors explicit visual exclusions', () => {
  const plan = buildOfflineGamePlan({
    prompt: 'A neon night city racing game, but no neon and no wet asphalt',
    seed: 812,
    qualityPreset: 'low-entry-android',
  });
  assert.ok(!plan.visualLexicon.negativePrompt.includes('flat neon colors'));
  assert.ok(!plan.visualLexicon.negativePrompt.includes('mirror-flat surface'));
});


test('offline preflight reports newly recognized but unsupported genres explicitly', () => {
  const prompts = [
    ['rhythm game', 'rhythm'],
    ['turn-based strategy game', 'turn-based strategy'],
    ['RTS game', 'real-time strategy'],
    ['card battler deckbuilder', 'card battler'],
    ['visual novel', 'visual novel'],
    ['MOBA game', 'MOBA'],
    ['battle royale game', 'battle royale'],
    ['party game', 'party game'],
    ['idle clicker game', 'idle game'],
    ['sandbox game', 'sandbox'],
    ['city builder game', 'city builder'],
    ['metroidvania game', 'metroidvania'],
    ['horror game', 'horror'],
    ['stealth game', 'stealth'],
  ] as const;
  for (const [prompt, expected] of prompts) {
    const result = analyzeOfflineGamePrompt(prompt);
    assert.equal(result.status, 'clarify', prompt);
    assert.equal(result.clarification?.reason, 'unsupported-primary-genre', prompt);
    assert.match(result.clarification?.question ?? '', new RegExp(expected, 'i'));
  }
});
