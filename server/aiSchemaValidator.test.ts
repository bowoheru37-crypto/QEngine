import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractJsonObjectString,
  validateAiAssistPayload,
  validateGeneratedGamePayload,
  validateRefinedGamePayload,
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
