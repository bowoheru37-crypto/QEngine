import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAssetPromptContract,
  inferQEngineAssetRole,
  inferQEngineCameraView,
} from './assetPromptContracts.ts';

test('asset prompt contracts infer distinct gameplay roles from prompts', () => {
  assert.equal(inferQEngineAssetRole('seamless terrain transition tileset'), 'tileset');
  assert.equal(inferQEngineAssetRole('fantasy hero character turnaround'), 'character');
  assert.equal(inferQEngineAssetRole('inventory HUD health bar'), 'hud');
  assert.equal(inferQEngineAssetRole('side scrolling parallax background layer'), 'parallax');
  assert.equal(inferQEngineAssetRole('isolated sword prop'), 'prop');
});

test('camera inference preserves the requested direction and projection', () => {
  assert.equal(inferQEngineCameraView('strict right profile view'), 'right');
  assert.equal(inferQEngineCameraView('high-angle view'), 'high-angle');
  assert.equal(inferQEngineCameraView('isometric game scene'), 'isometric');
});

test('character contract includes construction methods, consistency and honest camera constraints', () => {
  const contract = buildAssetPromptContract('character', 'front-right');
  assert.match(contract.positive, /Loomis/);
  assert.match(contract.positive, /Asaro/);
  assert.match(contract.positive, /45 degrees/);
  assert.ok(contract.qualityChecks.some((item) => item.includes('best-effort')));
  assert.match(contract.negative, /extra limbs/);
});

test('sprite, tileset and HUD contracts enforce their distinct production rules', () => {
  assert.match(buildAssetPromptContract('sprite', 'front').positive, /equal-size cells/);
  assert.match(buildAssetPromptContract('tileset', 'top-down').qualityChecks.join(' '), /2x2 repeat/);
  assert.match(buildAssetPromptContract('hud', 'front').qualityChecks.join(' '), /32 pixels/);
});
