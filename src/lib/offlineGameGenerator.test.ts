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
  assert.deepEqual(game.bundledAssets, []);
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
  const scripts = [...game.htmlGame.matchAll(/<script>([\s\S]*?)<\\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Script(scripts[0]![1]!));
});

test('invalid prompt and seed values are rejected', () => {
  assert.throws(() => buildOfflineGamePlan({ prompt: '  ', seed: 1 }), /OFFLINE_GAME_PROMPT/);
  assert.throws(() => buildOfflineGamePlan({ prompt: 'puzzle', seed: -1 }), /OFFLINE_GAME_SEED/);
});
