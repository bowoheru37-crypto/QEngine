import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeConceptPrompt } from './conceptIntelligence.ts';
import { migrateConceptAnalysisToUniversalGameDNA } from './universalGameDNAMigrations.ts';
import { validateUniversalGameDNA } from './universalGameDNA.ts';

test('migrates explicit legacy concept signals into a valid universal DNA document', () => {
  const legacy = analyzeConceptPrompt('Buat game action RPG 2D untuk browser dengan combat dan eksplorasi, gaya pixel art.');
  const result = migrateConceptAnalysisToUniversalGameDNA(legacy);
  assert.equal(validateUniversalGameDNA(result.dna).valid, true);
  assert.equal(result.dna.provenance.source, 'migration');
  assert.equal(result.dna.provenance.analyzer.mode, 'heuristic');
  assert.equal(result.dna.runtime.platform, 'web');
  assert.equal(result.dna.runtime.dimension, '2D');
  assert.ok(result.dna.experience.genres.some((tag) => tag.id === 'action_rpg'));
  assert.ok(result.dna.art.style.some((tag) => tag.id === 'pixel_art'));
  assert.ok(result.dna.gameplay.mechanics.some((mechanic) => mechanic.id === 'combat'));
});

test('preserves uncertainty and does not invent a genre or runtime target', () => {
  const legacy = analyzeConceptPrompt('A mysterious interactive experience with no specific genre.');
  const result = migrateConceptAnalysisToUniversalGameDNA(legacy);
  assert.deepEqual(result.dna.experience.genres, []);
  assert.equal(result.dna.runtime.platform, 'unspecified');
  assert.equal(result.dna.runtime.dimension, 'unspecified');
  assert.ok(result.warnings.some((warning) => warning.includes('genre-neutral')));
});

test('reports unresolved legacy conflicts instead of silently resolving them', () => {
  const legacy = analyzeConceptPrompt('Buat game 2D dan 3D offline dan online only dengan combat.');
  const result = migrateConceptAnalysisToUniversalGameDNA(legacy);
  assert.equal(result.dna.runtime.dimension, 'mixed');
  assert.ok(result.warnings.some((warning) => warning.includes('unresolved conflicts')));
  assert.ok(result.warnings.some((warning) => warning.includes('Multiple legacy dimensions')));
});

test('rejects unsupported legacy contract versions and incomplete data', () => {
  const legacy = analyzeConceptPrompt('Buat game platformer 2D dengan dash.');
  assert.throws(() => migrateConceptAnalysisToUniversalGameDNA({ ...legacy, schemaVersion: '0.1' } as never), /UNSUPPORTED_LEGACY_CONCEPT_SCHEMA/);
  assert.throws(() => migrateConceptAnalysisToUniversalGameDNA({ ...legacy, checksum: '' }), /LEGACY_CONCEPT_ANALYSIS_INCOMPLETE/);
});
