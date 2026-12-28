import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractJsonObjectString,
  validateAiAssistPayload,
  validateGeneratedGamePayload,
  validateRefinedGamePayload,
  resolveRefinementValidationPrompt,
} from './aiSchemaValidator.ts';

test('extractJsonObjectString strips markdown fences and surrounding explanation prose', () => {
  const fenced = [
    'Here is your structured game payload:',
    '```json',
    '{"title":"Orbit \\"Nova\\"","dimension":"3D","htmlGame":"<!doctype html><html><body></body></html>"}',
    '```',
    'Hope you enjoy!',
  ].join('\n');

  const extracted = extractJsonObjectString(fenced);
  assert.equal(
    extracted,
    '{"title":"Orbit \\"Nova\\"","dimension":"3D","htmlGame":"<!doctype html><html><body></body></html>"}',
  );
});

test('extractJsonObjectString rejects empty or non-JSON responses cleanly', () => {
  assert.throws(() => extractJsonObjectString('   '), /AI_OUTPUT_INVALID_JSON/);
  assert.throws(() => extractJsonObjectString('No structured payload returned'), /AI_OUTPUT_INVALID_JSON/);
  assert.throws(() => extractJsonObjectString('{"unclosed": true'), /AI_OUTPUT_INVALID_JSON/);
});

test('validateGeneratedGamePayload enforces HTML structure, clamps fields, and enforces Godot fields when requested', () => {
  const validBrowser = JSON.stringify({
    title: '  Solar Drift  ',
    dimension: '3D',
    genre: '3D Endless Runner',
    summary: 'Dodge asteroids in deep orbit.',
    controls: ['WASD', 'Touch joystick', '', 42],
    announcerLine: 'Launch initiated!',
    assetManifest: ['Procedural Starfield', 'Web Audio Thrust'],
    htmlGame: '<!doctype html><html><head></head><body><canvas></canvas></body></html>',
    engineeringPrompt: 'Single-file WebGL runner',
  });

  const normalized = validateGeneratedGamePayload(validBrowser, { includeGodot: false });
  assert.equal(normalized.title, 'Solar Drift');
  assert.equal(normalized.dimension, '3D');
  assert.deepEqual(normalized.controls, ['WASD', 'Touch joystick']);
  assert.equal(normalized.godotMainScene, '');

  assert.throws(
    () =>
      validateGeneratedGamePayload(
        JSON.stringify({ title: 'Broken', htmlGame: 'not html at all' }),
        { includeGodot: false },
      ),
    /GENERATED_HTML_INVALID/,
  );

  assert.throws(
    () => validateGeneratedGamePayload(validBrowser, { includeGodot: true }),
    /GENERATED_GODOT_INVALID/,
  );
});

test('validateRefinedGamePayload requires htmlGame and applies safe title/summary fallbacks', () => {
  const raw = '```json\n{"changeNotes":"Added double jump","htmlGame":"<!doctype html><html><body><canvas></canvas></body></html>"}\n```';
  const refined = validateRefinedGamePayload(raw, {
    includeGodot: false,
    fallbackTitle: 'Pixel Hopper',
    fallbackSummary: 'Jump over spikes.',
  });
  assert.equal(refined.title, 'Pixel Hopper');
  assert.equal(refined.summary, 'Jump over spikes.');
  assert.equal(refined.changeNotes, 'Added double jump');
});



test('refinement keeps the original genre contract unless the user explicitly switches genre', () => {
  const original = 'Create a Space Boss Shooter with waves and a multi-phase boss.';
  assert.equal(
    resolveRefinementValidationPrompt(original, 'Add a puzzle-like radar panel and tile-based HUD icons.'),
    original,
  );
  assert.equal(
    resolveRefinementValidationPrompt(original, 'Change the game genre to a puzzle game.'),
    'Change the game genre to a puzzle game.',
  );
  assert.equal(
    resolveRefinementValidationPrompt(original, 'Ubah genre menjadi puzzle.'),
    'Ubah genre menjadi puzzle.',
  );
  assert.equal(
    resolveRefinementValidationPrompt(original, 'Ubah game ini menjadi game balapan.'),
    'Ubah game ini menjadi game balapan.',
  );
});

test('validateRefinedGamePayload preserves the existing shooter genre and combat contract', () => {
  const shooterIntent = {
    includeGodot: false,
    prompt: 'Create a Space Boss Shooter with manual firing, enemy waves and a multi-phase boss.',
    genre: 'Arena Shooter',
    controls: ['Hold Space to fire', 'Move with WASD'],
  };
  const downgraded = JSON.stringify({
    title: 'Cosmic Tiles',
    summary: 'Match colored tiles.',
    changeNotes: 'Changed the gameplay loop.',
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>const board = [];</script></body></html>',
  });
  assert.throws(
    () => validateRefinedGamePayload(downgraded, { ...shooterIntent, genre: 'Puzzle' }),
    /GENERATED_GAMEPLAY_GENRE_MISMATCH/,
  );
  assert.throws(
    () => validateRefinedGamePayload(downgraded, shooterIntent),
    /GENERATED_SHOOTER_PROJECTILE_SYSTEM_MISSING/,
  );
});

test('validateRefinedGamePayload accepts a refined shooter that retains firing, projectiles, waves and boss phases', () => {
  const raw = JSON.stringify({
    title: 'Cosmic Vanguard',
    summary: 'Defeat enemy waves and the multi-phase boss.',
    changeNotes: 'Improved the boss encounter.',
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>let fireCooldown=0;const shots=[];shots.push({x:1,y:2});const wave=1;const boss={phase:1,maxHp:30};</script></body></html>',
  });
  const refined = validateRefinedGamePayload(raw, {
    includeGodot: false,
    prompt: 'Create a Space Boss Shooter with manual firing, enemy waves and a multi-phase boss.',
    genre: 'Arena Shooter',
    controls: ['Hold Space to fire', 'Move with WASD'],
  });
  assert.equal(refined.title, 'Cosmic Vanguard');
});

test('validateAiAssistPayload validates required scene/hook/brief schema and rejects incomplete hallucinations', () => {
  const ok = validateAiAssistPayload(
    JSON.stringify({
      recommendedDimension: '2D',
      prototypeHook: 'Tap to parry lasers at 60fps.',
      sceneNodes: ['Main (Node2D)', 'Player (CharacterBody2D)'],
      assetMetadata: ['Rim shader'],
      engineeringBrief: 'Build a compact responsive arcade parry loop.',
    }),
  );
  assert.equal(ok.recommendedDimension, '2D');
  assert.equal(ok.sceneNodes.length, 2);

  assert.throws(
    () =>
      validateAiAssistPayload(
        JSON.stringify({
          recommendedDimension: '2D',
          prototypeHook: 'Missing nodes',
          sceneNodes: [],
          engineeringBrief: 'Missing nodes should fail schema validation.',
        }),
      ),
    /AI_OUTPUT_SCHEMA_INVALID/,
  );
});


test('validateGeneratedGamePayload rejects a puzzle runtime for an explicit shooter brief', () => {
  const raw = JSON.stringify({
    title: 'Cosmic Tiles',
    dimension: '2D',
    genre: 'Puzzle',
    summary: 'Match colored tiles.',
    controls: ['Tap adjacent tiles to clear them'],
    htmlGame: '<!doctype html><html><body><script>const board = [];</script></body></html>',
    engineeringPrompt: 'Tile matching puzzle.',
  });
  assert.throws(
    () => validateGeneratedGamePayload(raw, { includeGodot: false, prompt: 'Create a Space Boss Shooter with waves and a multi-phase boss.' }),
    /GENERATED_GAMEPLAY_GENRE_MISMATCH/,
  );
});

test('validateGeneratedGamePayload requires manual firing and projectile runtime for shooter prompts', () => {
  const base = {
    title: 'Space Shooter',
    dimension: '2D',
    genre: 'Arcade Shooter',
    summary: 'Defeat enemy waves.',
    controls: ['Move with WASD'],
    htmlGame: '<!doctype html><html><body><script>const projectiles = [];</script></body></html>',
    engineeringPrompt: 'Top-down shooter.',
  };
  assert.throws(
    () => validateGeneratedGamePayload(JSON.stringify(base), { includeGodot: false, prompt: 'Create a shooter game.' }),
    /GENERATED_SHOOTER_CONTROLS_MISSING/,
  );
  assert.throws(
    () => validateGeneratedGamePayload(JSON.stringify({ ...base, controls: ['Move with WASD and hold Space to fire'], htmlGame: '<!doctype html><html><body><script>const enemies = [];</script></body></html>' }), { includeGodot: false, prompt: 'Create a shooter game.' }),
    /GENERATED_SHOOTER_PROJECTILE_SYSTEM_MISSING/,
  );
});

test('validateGeneratedGamePayload requires boss phases and waves for a boss-shooter prompt', () => {
  const raw = JSON.stringify({
    title: 'Space Boss Shooter',
    dimension: '2D',
    genre: 'Top-down Shooter',
    summary: 'Shoot enemies and defeat the boss.',
    controls: ['Move with WASD and hold Space to fire'],
    htmlGame: '<!doctype html><html><body><script>const projectiles=[]; const boss={hp:100}; const wave=1;</script></body></html>',
    engineeringPrompt: 'Boss shooter.',
  });
  assert.throws(
    () => validateGeneratedGamePayload(raw, { includeGodot: false, prompt: 'Create a Space Boss Shooter with three boss phases.' }),
    /GENERATED_BOSS_SHOOTER_CONTRACT_MISSING/,
  );
});

test('validateGeneratedGamePayload accepts a shooter runtime that exposes projectiles, waves and boss phases', () => {
  const raw = JSON.stringify({
    title: 'Space Boss Shooter',
    dimension: '2D',
    genre: 'Top-down Shooter',
    summary: 'Clear enemy waves and defeat a three-phase boss.',
    controls: ['Move with WASD and hold Space to fire'],
    htmlGame: '<!doctype html><html><body><script>const projectiles=[]; const wave=1; const boss={phase:1};</script></body></html>',
    engineeringPrompt: 'Manual-fire shooter with multi-phase boss.',
  });
  const game = validateGeneratedGamePayload(raw, { includeGodot: false, prompt: 'Create a Space Boss Shooter with waves and a multi-phase boss.' });
  assert.equal(game.genre, 'Top-down Shooter');
});


test('validateGeneratedGamePayload enforces explicit primary genres beyond shooter', () => {
  const base = {
    title: 'Fortress Lines',
    dimension: '2D',
    genre: 'Puzzle',
    summary: 'Place defensive towers along an enemy path and survive escalating waves.',
    controls: ['Tap to place towers', 'Select tower to upgrade'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>const towers=[]; const enemyWaves=[]; const enemyPath=[]; function placeTower(){} function spawnWave(){}</script></body></html>',
  };
  assert.throws(
    () => validateGeneratedGamePayload(JSON.stringify(base), { includeGodot: false, prompt: 'Create a tower defense game.' }),
    /GENERATED_GAMEPLAY_GENRE_MISMATCH/,
  );
  const valid = validateGeneratedGamePayload(JSON.stringify({ ...base, genre: 'Tower Defense' }), {
    includeGodot: false,
    prompt: 'Create a tower defense game.',
  });
  assert.equal(valid.genre, 'Tower Defense');
});

test('horror theme does not override an explicitly requested shooter primary genre', () => {
  const payload = {
    title: 'Night Watch',
    dimension: '2D',
    genre: 'Top-down Shooter',
    summary: 'A horror-themed shooter with manual firing and projectile combat.',
    controls: ['WASD to move', 'Hold Space to fire'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>const projectiles=[]; function fire(){ projectiles.push({x:0,y:0}); }</script></body></html>',
  };
  const valid = validateGeneratedGamePayload(JSON.stringify(payload), {
    includeGodot: false,
    prompt: 'Create a horror-themed shooter game.',
  });
  assert.equal(valid.genre, 'Top-down Shooter');
});

test('genre fidelity keeps a racing game primary when puzzle is only a UI theme', () => {
  const payload = {
    title: 'Neon Circuit',
    dimension: '2D',
    genre: 'Kart Racing',
    summary: 'A racing game with puzzle-inspired dashboard icons.',
    controls: ['Steer', 'Accelerate', 'Brake'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>const track=[]; let lap=0; function steer(){} function accelerate(){}</script></body></html>',
  };
  const valid = validateGeneratedGamePayload(JSON.stringify(payload), {
    includeGodot: false,
    prompt: 'Create a racing game with puzzle-inspired dashboard icons.',
  });
  assert.equal(valid.genre, 'Kart Racing');
});


test('rejects a genre label that lacks the requested puzzle gameplay loop', () => {
  const payload = {
    title: 'Puzzle Board',
    dimension: '2D',
    genre: 'Puzzle',
    summary: 'A generic arcade game with a player and score counter.',
    controls: ['Move with arrows'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>let player={x:0,y:0}; let score=0; function update(){}</script></body></html>',
  };
  assert.throws(
    () => validateGeneratedGamePayload(JSON.stringify(payload), { includeGodot: false, prompt: 'Create a puzzle game.' }),
    /GENERATED_GAMEPLAY_MECHANICS_MISSING/,
  );
});

test('requires genre-appropriate controls for racing gameplay', () => {
  const payload = {
    title: 'Neon Circuit',
    dimension: '2D',
    genre: 'Kart Racing',
    summary: 'Race around a track, complete laps and avoid collisions.',
    controls: ['Press Enter to start'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>const track=[]; let lap=0; function steer(){} function accelerate(){}</script></body></html>',
  };
  assert.throws(
    () => validateGeneratedGamePayload(JSON.stringify(payload), { includeGodot: false, prompt: 'Create a racing game.' }),
    /GENERATED_GAMEPLAY_CONTROLS_MISSING/,
  );
});

test('shooter mechanics mentioned as a secondary feature do not override a horror game primary genre', () => {
  const payload = {
    title: 'Dark Passage',
    dimension: '2D',
    genre: 'Horror Adventure',
    summary: 'Explore dark rooms, manage fear and avoid a pursuing enemy with a flashlight.',
    controls: ['Move', 'Hide', 'Interact'],
    htmlGame: '<!doctype html><html><body><canvas></canvas><script>let fear=100; const flashlight={}; function chaseEnemy(){} function hide(){}</script></body></html>',
  };
  const valid = validateGeneratedGamePayload(JSON.stringify(payload), {
    includeGodot: false,
    prompt: 'Create a horror game with shooter mechanics mentioned only as an optional secondary feature.',
  });
  assert.equal(valid.genre, 'Horror Adventure');
});


test('validates RPG roguelike sandbox and co-op genre mechanics', () => {
  const cases = [
    {
      prompt: 'Create an action RPG game.',
      genre: 'Action RPG',
      summary: 'Complete quests, manage inventory and equipment, fight enemies and level up.',
      controls: ['Move', 'Attack', 'Interact'],
      htmlGame: '<!doctype html><html><body><canvas></canvas><script>const quests=[]; const inventory=[]; let health=100; function attack(){} function levelUp(){}</script></body></html>',
    },
    {
      prompt: 'Create a roguelike game.',
      genre: 'Roguelike',
      summary: 'Each run uses a procedurally generated dungeon with random relics and permanent death.',
      controls: ['Move', 'Attack', 'Select relic'],
      htmlGame: '<!doctype html><html><body><canvas></canvas><script>function generateDungeon(){} const randomRelics=[]; let permadeath=true; let run=1;</script></body></html>',
    },
    {
      prompt: 'Create a sandbox game.',
      genre: 'Sandbox',
      summary: 'Build and craft in an explorable world using gathered resources and blocks.',
      controls: ['Place block', 'Build', 'Interact'],
      htmlGame: '<!doctype html><html><body><canvas></canvas><script>const world=[]; const blocks=[]; const resources=[]; function craft(){} function build(){}</script></body></html>',
    },
    {
      prompt: 'Create a co-op game.',
      genre: 'Co-op',
      summary: 'Two players share objectives and can assist or revive each other.',
      controls: ['Move', 'Interact', 'Assist teammate'],
      htmlGame: '<!doctype html><html><body><canvas></canvas><script>const players=[{},{}]; const sharedObjectives=[]; function revive(){} function assist(){}</script></body></html>',
    },
  ];
  for (const payload of cases) {
    const valid = validateGeneratedGamePayload(JSON.stringify(payload), { includeGodot: false, prompt: payload.prompt });
    assert.equal(valid.genre, payload.genre);
  }
});
