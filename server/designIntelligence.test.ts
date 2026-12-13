import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import {
  composeDesignIntent,
  composeDesignPromptExports,
  DESIGN_INTELLIGENCE_SCHEMA,
  DESIGN_PROMPT_EXPORT_SCHEMA,
  evaluateDesignCoherence,
} from './designIntelligence.ts';

test('composes arbitrary hybrid genre and mood mixtures without a genre grammar registry', () => {
  const dna = createEmptyUniversalGameDNA('design-1', 'Hybrid concept', 'source-checksum');
  dna.experience.genres = [
    { id: 'metroidvania', weight: 0.4 },
    { id: 'cozy-farming-sim', weight: 0.35 },
    { id: 'rhythm-combat', weight: 0.25 },
  ];
  dna.experience.moods = [
    { id: 'melancholic-wonder', weight: 0.7 },
    { id: 'playful', weight: 0.3 },
  ];
  const design = composeDesignIntent(dna);
  assert.equal(design.schemaVersion, DESIGN_INTELLIGENCE_SCHEMA);
  assert.ok(Math.abs(design.genreMix.reduce((sum, tag) => sum + tag.weight, 0) - 1) < 1e-9);
  assert.ok(Math.abs(design.moodMix.reduce((sum, tag) => sum + tag.weight, 0) - 1) < 1e-9);
  assert.deepEqual(design.genreMix.map((tag) => tag.id), ['metroidvania', 'cozy-farming-sim', 'rhythm-combat']);
  assert.equal(evaluateDesignCoherence(dna).validDNA, true);
});

test('supports all camera perspectives as data without forcing a single projection', () => {
  const views = ['first-person', 'third-person', 'top-down', 'isometric', 'side-view', 'fixed', 'free', 'hybrid', 'unspecified'] as const;
  for (const view of views) {
    const dna = createEmptyUniversalGameDNA('camera-' + view, 'Camera', 'checksum');
    dna.camera = { view, projection: view === 'isometric' ? 'orthographic' : 'perspective', fov: view === 'isometric' ? undefined : 75 };
    assert.equal(composeDesignIntent(dna).camera.view, view);
  }
});

test('preserves free-form art direction and audio-visual metadata', () => {
  const dna = createEmptyUniversalGameDNA('design-2', 'Art and audio', 'checksum');
  dna.art = {
    style: [{ id: 'hand-painted-3d', weight: 0.8 }, { id: 'low-poly', weight: 0.2 }],
    rendering: [{ id: 'physically-based', weight: 1 }],
    palette: ['deep-teal', 'warm-amber'],
    lighting: ['volumetric-fog', 'rim-light'],
    materials: ['worn-wood', 'translucent-glass'],
  };
  dna.audioVisual = {
    music: { mood: [{ id: 'wonder', weight: 1 }], adaptiveLayers: true },
    ambience: ['rain-on-leaves'],
    soundEffects: ['soft-impact'],
    voice: { enabled: false },
    spatialAudio: 'positional',
    vfx: [{ id: 'bioluminescent-particles', weight: 0.7 }],
  };
  const design = composeDesignIntent(dna);
  assert.deepEqual(design.art.palette, ['deep-teal', 'warm-amber']);
  assert.deepEqual(design.audioVisual.ambience, ['rain-on-leaves']);
  assert.equal(evaluateDesignCoherence(dna).metrics.artDirectionCompleteness, 1);
});

test('reports exact-tag audio mood alignment as a diagnostic metric, not semantic truth', () => {
  const dna = createEmptyUniversalGameDNA('design-3', 'Mood match', 'checksum');
  dna.experience.moods = [{ id: 'wonder', weight: 0.8 }, { id: 'calm', weight: 0.2 }];
  dna.audioVisual.music = { mood: [{ id: 'wonder', weight: 1 }] };
  const matched = evaluateDesignCoherence(dna);
  assert.ok(Math.abs((matched.metrics.audioMoodOverlap ?? 0) - (2 / 3)) < 1e-9);
  dna.audioVisual.music.mood = [{ id: 'dread', weight: 1 }];
  const mismatched = evaluateDesignCoherence(dna);
  assert.equal(mismatched.metrics.audioMoodOverlap, 0);
  assert.ok(mismatched.diagnostics.some((item) => item.code === 'design.audio_mood_unlinked'));
});

test('provides non-blocking diagnostics for unspecified genre and art direction', () => {
  const dna = createEmptyUniversalGameDNA('design-4', 'Exploration', 'checksum');
  const report = evaluateDesignCoherence(dna);
  assert.equal(report.validDNA, true);
  assert.ok(report.diagnostics.some((item) => item.code === 'design.genre_unspecified' && item.severity === 'info'));
  assert.ok(report.diagnostics.some((item) => item.code === 'design.art_style_unspecified' && item.severity === 'info'));
});

test('warns when orthographic cameras include an FOV and perspective cameras omit one', () => {
  const orthographic = createEmptyUniversalGameDNA('design-5', 'Ortho', 'checksum');
  orthographic.camera = { view: 'isometric', projection: 'orthographic', fov: 70 };
  assert.ok(evaluateDesignCoherence(orthographic).diagnostics.some((item) => item.code === 'design.orthographic_fov_ignored'));
  const perspective = createEmptyUniversalGameDNA('design-6', 'Perspective', 'checksum');
  perspective.camera = { view: 'first-person', projection: 'perspective' };
  assert.ok(evaluateDesignCoherence(perspective).diagnostics.some((item) => item.code === 'design.perspective_fov_defaulted'));
});

test('rejects invalid DNA rather than silently composing a malformed design brief', () => {
  const dna = createEmptyUniversalGameDNA('design-7', 'Invalid', 'checksum');
  dna.experience.genres = [{ id: 'invalid', weight: 2 }];
  assert.throws(() => composeDesignIntent(dna), /DESIGN_DNA_INVALID/);
  assert.equal(evaluateDesignCoherence(dna).validDNA, false);
});


test('coherence evaluator returns diagnostics instead of throwing for malformed DNA', () => {
  const dna = createEmptyUniversalGameDNA('design-8', 'Malformed', 'checksum');
  const malformed = { ...dna, camera: undefined } as never;
  const report = evaluateDesignCoherence(malformed);
  assert.equal(report.validDNA, false);
  assert.ok(report.diagnostics.some((item) => item.path === 'camera'));
});


test('exports deterministic image and audio prompts strictly from authored Game DNA fields', () => {
  const dna = createEmptyUniversalGameDNA('design-prompts-1', 'Lantern Isles', 'source-checksum');
  dna.identity.summary = 'A quiet exploration game about restoring floating islands.';
  dna.identity.pillars = ['gentle exploration', 'environmental puzzles'];
  dna.experience.genres = [{ id: 'adventure', weight: 1 }];
  dna.experience.moods = [{ id: 'wonder', weight: 0.75 }, { id: 'calm', weight: 0.25 }];
  dna.world.setting = 'floating archipelago at dusk';
  dna.camera = { view: 'third-person', projection: 'perspective', fov: 65 };
  dna.art.style = [{ id: 'hand-painted', weight: 0.8 }, { id: 'low-poly', weight: 0.2 }];
  dna.art.palette = ['deep-teal', 'warm-amber'];
  dna.characters = [{ id: 'keeper', role: 'island guardian', archetype: 'gentle guide', traits: [{ id: 'patient', weight: 1 }] }];
  dna.audioVisual = {
    music: { mood: [{ id: 'wonder', weight: 1 }], adaptiveLayers: true },
    ambience: ['wind through tall grass'],
    soundEffects: ['soft lantern chime'],
    spatialAudio: 'positional',
    synchronizationEvents: ['lantern-lit'],
  };
  const first = composeDesignPromptExports(dna);
  const second = composeDesignPromptExports(dna);
  assert.deepEqual(first, second);
  assert.equal(first.schemaVersion, DESIGN_PROMPT_EXPORT_SCHEMA);
  assert.equal(first.image.status, 'prepared');
  assert.match(first.image.prompt ?? '', /hand-painted/);
  assert.ok((first.image.prompt ?? '').includes('\n'), 'prompt fields must be separated by real newlines');
  assert.match(first.image.prompt ?? '', /floating archipelago at dusk/);
  assert.match(first.audio.prompt ?? '', /soft lantern chime/);
  assert.match(first.audio.prompt ?? '', /wonder/);
  assert.ok(first.image.sourcePaths.includes('art.style'));
  assert.ok(first.audio.sourcePaths.includes('audioVisual.soundEffects'));
  assert.equal(first.artifactGenerated, false);
  assert.equal(first.image.providerCapability, 'not-evaluated');
  assert.equal(first.audio.providerCapability, 'not-evaluated');
  assert.ok(first.image.warnings.some((warning) => warning.includes('no provider was called')));
});

test('does not invent image or audio prompts when source material is unspecified', () => {
  const dna = createEmptyUniversalGameDNA('design-prompts-2', 'Untitled', 'checksum');
  const exports = composeDesignPromptExports(dna);
  assert.equal(exports.image.status, 'insufficient-source-material');
  assert.equal(exports.image.prompt, null);
  assert.equal(exports.audio.status, 'insufficient-source-material');
  assert.equal(exports.audio.prompt, null);
  assert.equal(exports.artifactGenerated, false);
});

test('discloses target capabilities explicitly marked unsupported without hiding the authored prompt', () => {
  const dna = createEmptyUniversalGameDNA('design-prompts-3', 'Unsupported target', 'checksum');
  dna.art.style = [{ id: 'pixel-art', weight: 1 }];
  dna.audioVisual.ambience = ['rainfall'];
  dna.runtime.capabilities = [
    { id: 'render.shader-effects', status: 'unsupported' },
    { id: 'audio.spatial', status: 'unsupported' },
  ];
  const exports = composeDesignPromptExports(dna);
  assert.equal(exports.image.status, 'prepared');
  assert.equal(exports.image.targetCapabilityStatus, 'declared-unsupported');
  assert.deepEqual(exports.image.unsupportedTargetCapabilities, ['render.shader-effects']);
  assert.deepEqual(exports.audio.unsupportedTargetCapabilities, ['audio.spatial']);
  assert.ok(exports.audio.warnings.some((warning) => warning.includes('audio.spatial')));
});

test('rejects invalid DNA when preparing asset prompt exports', () => {
  const dna = createEmptyUniversalGameDNA('design-prompts-4', 'Invalid', 'checksum');
  dna.art.style = [{ id: 'invalid', weight: 1.5 }];
  assert.throws(() => composeDesignPromptExports(dna), /DESIGN_DNA_INVALID/);
});
