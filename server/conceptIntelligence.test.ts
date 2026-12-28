import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeConceptPrompt, compileConceptToUniversalGameDNA, MAX_CONCEPT_PROMPT_LENGTH } from './conceptIntelligence.ts';

test('classifies a mixed game and character concept without inventing missing data', () => {
  const result = analyzeConceptPrompt('Buat game action RPG 3D offline untuk Android dengan karakter humanoid anime yang memakai armor dan skill dash.');
  assert.equal(result.intent, 'hybrid');
  assert.deepEqual(result.constraints.platforms, ['android']);
  assert.deepEqual(result.constraints.dimensions, ['3D']);
  assert.equal(result.constraints.offlineRequired, true);
  assert.ok(result.signals.genre.some((signal) => signal.id === 'action_rpg'));
  assert.ok(result.signals.character.some((signal) => signal.id === 'humanoid'));
  assert.ok(result.signals.visualStyle.some((signal) => signal.id === 'anime'));
  assert.ok(result.signals.mechanics.some((signal) => signal.id === 'movement'));
  assert.ok(result.checksum.length > 0);
  assert.ok(result.qualityScore <= result.completenessScore);
});

test('Android platform naming does not create a false humanoid-character signal', () => {
  const result = analyzeConceptPrompt('Build an action RPG for Android with offline support');
  assert.equal(result.intent, 'game');
  assert.equal(result.signals.character.some((signal) => signal.id === 'humanoid'), false);
});

test('does not mistake a webbed creature for a web deployment target', () => {
  const result = analyzeConceptPrompt('Design a webbed creature character');
  assert.equal(result.constraints.platforms.includes('web'), false);
});

test('classifies character-only prompts and reports absent visual direction', () => {
  const result = analyzeConceptPrompt('Design a humanoid guardian character with sword and royal armor');
  assert.equal(result.intent, 'character');
  assert.ok(result.missingInformation.includes('Visual style atau art direction karakter.'));
});

test('reports contradictory dimension and connectivity requirements', () => {
  const result = analyzeConceptPrompt('Create a 2D and 3D online only game that must run offline');
  assert.ok(result.conflicts.some((item) => item.includes('dimensi')));
  assert.ok(result.conflicts.some((item) => item.includes('offline')));
});

test('normalizes whitespace and bounds prompt size deterministically', () => {
  const prompt = `  Build   a pixel art platformer  `;
  const first = analyzeConceptPrompt(prompt);
  const second = analyzeConceptPrompt(prompt.replace(/\s+/g, ' '));
  assert.equal(first.normalizedPrompt, 'Build a pixel art platformer');
  assert.equal(first.checksum, second.checksum);
  const oversized = analyzeConceptPrompt('x'.repeat(MAX_CONCEPT_PROMPT_LENGTH + 20));
  assert.equal(oversized.normalizedPrompt.length, MAX_CONCEPT_PROMPT_LENGTH);
  assert.equal(oversized.sourcePrompt.length, MAX_CONCEPT_PROMPT_LENGTH);
  assert.equal(oversized.sourceTruncated, true);
});

test('negative prompt clauses do not create genre, style, platform, dimension or FPS requirements', () => {
  const result = analyzeConceptPrompt('Create a game, not horror, not anime, not Android, not 3D, without offline support, always online, not 60 fps; use adventure for web.');
  assert.equal(result.signals.genre.some((signal) => signal.id === 'horror'), false);
  assert.equal(result.signals.genre.some((signal) => signal.id === 'adventure'), true);
  assert.equal(result.signals.visualStyle.some((signal) => signal.id === 'anime'), false);
  assert.equal(result.constraints.platforms.includes('android'), false);
  assert.deepEqual(result.constraints.platforms, ['web']);
  assert.deepEqual(result.constraints.dimensions, []);
  assert.equal(result.constraints.offlineRequired, false);
  assert.equal(result.constraints.targetFps, null);
});

test('empty and unclassified prompts remain explicit instead of receiving fabricated intent', () => {
  const result = analyzeConceptPrompt('');
  assert.equal(result.intent, 'unknown');
  assert.ok(result.ambiguities.length > 0);
  assert.ok(result.qualityScore < 100);
});

test('recognizes Indonesian character concepts used by the Generator Studio default prompt', () => {
  const result = analyzeConceptPrompt('Pendekar Lentera Gadis Berjubah Merah dengan Kuncir Ponytail');
  assert.equal(result.intent, 'character');
  assert.ok(result.signals.character.some((signal) => signal.matchedTerms.includes('pendekar')));
  assert.ok(result.signals.character.some((signal) => signal.matchedTerms.includes('gadis')));
  assert.ok(result.signals.character.some((signal) => signal.matchedTerms.includes('berjubah')));
  assert.ok(result.signals.character.some((signal) => signal.matchedTerms.includes('kuncir')));
});

test('character genre descriptors do not incorrectly imply a game request', () => {
  const result = analyzeConceptPrompt('Create a horror humanoid guardian character in anime style for Android');
  assert.equal(result.intent, 'character');
  assert.ok(result.completenessScore >= 80);
});

test('Nintendo Switch is explicit while the generic word switch is not a platform signal', () => {
  const ambiguous = analyzeConceptPrompt('Create a platformer and switch to 3D');
  const explicit = analyzeConceptPrompt('Create a platformer for Nintendo Switch');
  assert.equal(ambiguous.constraints.platforms.includes('switch'), false);
  assert.deepEqual(explicit.constraints.platforms, ['switch']);
});

test('does not interpret frame-rate notation as a shooter genre', () => {
  const result = analyzeConceptPrompt('Create a 3D anime humanoid for Android at 60 fps, offline');
  assert.equal(result.constraints.targetFps, 60);
  assert.equal(result.signals.genre.some((signal) => signal.id === 'shooter'), false);
});


test('prompt limits count Unicode code points without splitting surrogate pairs', () => {
  const raw = '😀'.repeat(MAX_CONCEPT_PROMPT_LENGTH + 1);
  const result = analyzeConceptPrompt(raw);
  assert.equal(result.sourceTruncated, true);
  assert.equal(Array.from(result.sourcePrompt).length, MAX_CONCEPT_PROMPT_LENGTH);
  assert.equal(Array.from(result.normalizedPrompt).length, MAX_CONCEPT_PROMPT_LENGTH);
  assert.equal(result.sourcePrompt.includes('\uFFFD'), false);
  assert.equal(result.normalizedPrompt.includes('\uFFFD'), false);
});


test('understands multi-system game prompts and compiles evidence into canonical Game DNA', () => {
  const prompt = 'Create a 3D isometric action RPG for Android with an open world forest and dungeon scenes. Use a cinematic camera, gravity and collision physics, NPC companion AI with behavior tree, adaptive music, ambient sound, spatial audio, health bar and minimap HUD, main menu and inventory UI, keyboard and touch controls, dash and stealth mechanics, survive and defeat the boss.';
  const analysis = analyzeConceptPrompt(prompt);
  assert.deepEqual(analysis.constraints.dimensions, ['3D']);
  assert.ok(analysis.signals.genre.some((item) => item.id === 'action_rpg'));
  assert.ok(analysis.signals.scenes.some((item) => item.id === 'forest'));
  assert.ok(analysis.signals.scenes.some((item) => item.id === 'dungeon'));
  assert.ok(analysis.signals.audio.some((item) => item.id === 'music'));
  assert.ok(analysis.signals.audio.some((item) => item.id === 'ambience'));
  assert.ok(analysis.signals.audio.some((item) => item.id === 'spatial'));
  assert.ok(analysis.signals.camera.some((item) => item.id === 'isometric'));
  assert.ok(analysis.signals.physics.some((item) => item.id === 'platform_physics'));
  assert.ok(analysis.signals.ai.some((item) => item.id === 'npc'));
  assert.ok(analysis.signals.ai.some((item) => item.id === 'behavior_tree'));
  assert.ok(analysis.signals.hud.some((item) => item.id === 'health'));
  assert.ok(analysis.signals.hud.some((item) => item.id === 'minimap'));
  assert.ok(analysis.signals.ui.some((item) => item.id === 'menu'));
  assert.ok(analysis.signals.ui.some((item) => item.id === 'inventory'));
  assert.ok(analysis.signals.io.some((item) => item.id === 'keyboard'));
  assert.ok(analysis.signals.io.some((item) => item.id === 'touch'));
  const compiled = compileConceptToUniversalGameDNA(analysis);
  assert.equal(compiled.validation.valid, true, JSON.stringify(compiled.validation.issues));
  assert.equal(compiled.dna.runtime.dimension, '3D');
  assert.equal(compiled.dna.runtime.platform, 'mobile');
  assert.equal(compiled.dna.camera.view, 'isometric');
  assert.ok(compiled.dna.world.scenes?.some((scene) => scene.id === 'forest'));
  assert.ok(compiled.dna.ai.some((agent) => agent.actor === 'companion'));
  assert.ok(compiled.dna.audioVisual.spatialAudio === 'positional');
  assert.ok(compiled.dna.interface.hud?.some((item) => item.id === 'health'));
  assert.ok(compiled.dna.interface.surfaces?.some((item) => item.id === 'menu'));
  assert.ok(compiled.dna.interface.input?.some((item) => item.action === 'touch'));
  assert.equal(compiled.coverage.analyzer, 'heuristic');
  assert.ok(compiled.coverage.observed.includes('dimension:3D'));
});

test('negated scene, audio, camera, AI and input terms do not become requirements', () => {
  const analysis = analyzeConceptPrompt('Create an adventure game without horror, without music, no NPC, no third-person camera, no gamepad, use top-down view and touch controls.');
  assert.equal(analysis.signals.audio.some((item) => item.id === 'music'), false);
  assert.equal(analysis.signals.ai.some((item) => item.id === 'npc'), false);
  assert.equal(analysis.signals.camera.some((item) => item.id === 'third_person'), false);
  assert.equal(analysis.signals.io.some((item) => item.id === 'gamepad'), false);
  assert.equal(analysis.signals.camera.some((item) => item.id === 'top_down'), true);
  assert.equal(analysis.signals.io.some((item) => item.id === 'touch'), true);
});


test('recognizes a broad compositional genre vocabulary without collapsing hybrid genres', () => {
  const analysis = analyzeConceptPrompt('Build a hybrid horror survival metroidvania roguelike rhythm puzzle racing sports fighting stealth sandbox city builder RTS turn-based strategy card battler visual novel MOBA battle royale party and idle game.');
  const ids = new Set(analysis.signals.genre.map((item) => item.id));
  for (const id of [
    'horror', 'survival', 'metroidvania', 'roguelike', 'rhythm', 'puzzle',
    'racing', 'sports', 'fighting', 'stealth', 'sandbox', 'city_builder',
    'rts', 'turn_based_strategy', 'card_battler', 'visual_novel', 'moba',
    'battle_royale', 'party', 'idle',
  ]) assert.ok(ids.has(id), `Missing genre signal: ${id}`);
});

 
test('keeps camera perspective separate from camera motion and maps physics intent precisely', () => {
  const analysis = analyzeConceptPrompt('Create a 3D third-person action game with a follow camera, camera shake and rigid-body physics.');
  const compiled = compileConceptToUniversalGameDNA(analysis);
  assert.equal(compiled.dna.camera.view, 'third-person');
  assert.equal(compiled.dna.camera.follow, 'target');
  assert.ok(compiled.dna.camera.behaviors?.includes('camera_shake'));
  assert.equal(compiled.dna.characters[0]?.physics?.mode, 'rigid-body');
  assert.equal(compiled.validation.valid, true);
});

 
test('separates 2D game dimension from 3D scene and character-model dimensions', () => {
  const analysis = analyzeConceptPrompt('Create a 2D game with 3D character models and a 3D forest scene.');
  assert.deepEqual(analysis.constraints.dimensions, ['2D', '3D']);
  assert.equal(analysis.constraints.gameDimension, '2D');
  assert.deepEqual(analysis.constraints.modelDimensions, ['3D']);
  assert.deepEqual(analysis.constraints.sceneDimensions, ['3D']);
  assert.equal(analysis.conflicts.some((item) => item.includes('dimensi game')), false);
  const compiled = compileConceptToUniversalGameDNA(analysis);
  assert.equal(compiled.validation.valid, true, JSON.stringify(compiled.validation.issues));
  assert.equal(compiled.dna.runtime.dimension, '2D');
  assert.equal(compiled.dna.characters[0]?.modelDimension, '3D');
  assert.equal(compiled.dna.art.modelDimensions?.[0]?.dimension, '3D');
  assert.equal(compiled.dna.world.scenes?.[0]?.dimension, '3D');
});
