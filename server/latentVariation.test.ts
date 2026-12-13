import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import {
  assessVariation,
  fingerprintVariation,
  interpolateUniversalGameDNA,
  LATENT_VARIATION_SCHEMA,
  selectDistinctVariations,
  varyUniversalGameDNA,
} from './latentVariation.ts';

function fixture() {
  const dna = createEmptyUniversalGameDNA('game-1', 'Prototype', 'source-checksum');
  dna.experience.genres = [{ id: 'platformer', weight: 1 }];
  dna.experience.moods = [{ id: 'wonder', weight: 0.2 }];
  dna.experience.axes = [{ id: 'tension', value: -0.5, min: -1, max: 1 }];
  dna.experience.playerAgency = 0.4;
  dna.experience.challenge = 0.3;
  dna.art.style = [{ id: 'pixel', weight: 0.8 }];
  dna.camera = { view: 'side-view', projection: 'orthographic', fov: 70, smoothing: 0.2 };
  dna.identity.locks = [{ id: 'identity-name', path: 'identity.name', value: 'Prototype', strength: 'hard' }];
  return dna;
}

test('exposes a versioned latent variation contract', () => {
  assert.equal(LATENT_VARIATION_SCHEMA, 'qengine.latent-variation/v1');
});

test('interpolates compositional features deterministically and retains base identity', () => {
  const base = fixture();
  const target = fixture();
  target.experience.genres = [{ id: 'platformer', weight: 0.2 }, { id: 'puzzle', weight: 0.8 }];
  target.experience.moods = [{ id: 'wonder', weight: 1 }, { id: 'calm', weight: 0.6 }];
  target.experience.axes = [{ id: 'tension', value: 0.5, min: -1, max: 1 }, { id: 'agency', value: 0.6 }];
  target.experience.playerAgency = 0.8;
  target.experience.challenge = 0.9;
  target.camera.fov = 90;

  const midpoint = interpolateUniversalGameDNA(base, target, 0.5);
  assert.equal(midpoint.identity.name, 'Prototype');
  assert.deepEqual(midpoint.experience.genres, [
    { id: 'platformer', weight: 0.6 }, { id: 'puzzle', weight: 0.4 },
  ]);
  assert.equal(midpoint.experience.axes.find((axis) => axis.id === 'tension')?.value, 0);
  assert.equal(midpoint.experience.axes.find((axis) => axis.id === 'agency')?.value, 0.3);
  assert.ok(Math.abs((midpoint.experience.playerAgency ?? 0) - 0.6) < 1e-9);
  assert.equal(midpoint.camera.fov, 80);
  assert.equal(midpoint.identity.locks[0]?.value, 'Prototype');
});

test('seeded perturbation is reproducible, bounded and records its seed', () => {
  const base = fixture();
  const first = varyUniversalGameDNA(base, { seed: 42, strength: 0.25 });
  const second = varyUniversalGameDNA(base, { seed: 42, strength: 0.25 });
  assert.deepEqual(first, second);
  assert.equal(first.provenance.seed, 42);
  assert.notDeepEqual(first.experience.axes, base.experience.axes);
  assert.ok(first.experience.axes[0]!.value >= -1 && first.experience.axes[0]!.value <= 1);
  assert.ok(first.experience.genres[0]!.weight >= 0 && first.experience.genres[0]!.weight <= 1);
});

test('hard Concept Locks are preserved even when a path is selected for variation', () => {
  const base = fixture();
  base.identity.locks.push({
    id: 'locked-tension', path: 'experience.axes[0].value', value: -0.5, strength: 'hard',
  });
  const varied = varyUniversalGameDNA(base, { seed: 99, strength: 1 });
  assert.equal(varied.experience.axes[0]!.value, -0.5);
  assert.equal(assessVariation(base, varied).hardLocksPreserved, true);
});

test('variation can target a bounded subset of feature paths', () => {
  const base = fixture();
  const varied = varyUniversalGameDNA(base, { seed: 7, strength: 0.5, paths: ['experience.axes'] });
  assert.notEqual(varied.experience.axes[0]!.value, base.experience.axes[0]!.value);
  assert.deepEqual(varied.experience.genres, base.experience.genres);
  assert.deepEqual(varied.art.style, base.art.style);
});

test('variation assessment reports feature-space diversity, fidelity and validity', () => {
  const base = fixture();
  const varied = varyUniversalGameDNA(base, { seed: 123, strength: 0.2 });
  const assessment = assessVariation(base, varied);
  assert.equal(assessment.validDNA, true);
  assert.equal(assessment.hardLocksPreserved, true);
  assert.ok(assessment.changedFeatureCount > 0);
  assert.ok(assessment.diversityScore > 0);
  assert.ok(assessment.featureFidelityScore < 100);
  assert.deepEqual(assessment.diagnostics, []);
});


test('variation assessment includes every perturbed camera, experience, music and VFX feature', () => {
  const base = fixture();
  base.audioVisual.music = { mood: [{ id: 'calm', weight: 0.25 }] };
  base.audioVisual.vfx = [{ id: 'spark', weight: 0.4 }];
  const candidate = structuredClone(base);
  candidate.camera.fov = 82;
  candidate.camera.smoothing = 0.45;
  candidate.experience.playerAgency = 0.65;
  candidate.experience.challenge = 0.55;
  candidate.audioVisual.music!.mood![0]!.weight = 0.75;
  candidate.audioVisual.vfx![0]!.weight = 0.9;

  const assessment = assessVariation(base, candidate);
  assert.equal(assessment.validDNA, true);
  assert.equal(assessment.changedFeatureCount, 6);
  assert.ok(assessment.diversityScore > 0);
  assert.ok(assessment.featureFidelityScore < 100);
  assert.deepEqual(assessment.diagnostics, []);
});

test('variation fingerprints are deterministic and selection rejects exact duplicates', () => {
  const base = fixture();
  const first = varyUniversalGameDNA(base, { seed: 11, strength: 0.35 });
  const duplicate = structuredClone(first);
  const distinct = varyUniversalGameDNA(base, { seed: 29, strength: 0.8 });

  assert.equal(fingerprintVariation(first), fingerprintVariation(duplicate));
  const selection = selectDistinctVariations(base, [
    { id: 'candidate-a', dna: first },
    { id: 'candidate-a-copy', dna: duplicate },
    { id: 'candidate-b', dna: distinct },
  ], { minimumPairwiseDiversity: 0.1 });

  assert.deepEqual(selection.acceptedIds, ['candidate-a', 'candidate-b']);
  assert.equal(selection.decisions[1]?.reason, 'exact-duplicate');
  assert.equal(selection.decisions[1]?.duplicateOf, 'candidate-a');
  assert.equal(selection.decisions[0]?.lineage.parentSourceChecksum, base.provenance.sourceChecksum);
  assert.equal(selection.decisions[0]?.lineage.seed, 11);
});

test('variation selection rejects feature-space near duplicates and hard-lock violations', () => {
  const base = fixture();
  const first = varyUniversalGameDNA(base, { seed: 5, strength: 0.4 });
  const near = structuredClone(first);
  near.experience.axes[0]!.value += 0.0001;
  const distinct = structuredClone(first);
  distinct.experience.axes[0]!.value = 0.95;
  const violatesLock = structuredClone(first);
  violatesLock.identity.name = 'Changed identity';

  const selection = selectDistinctVariations(base, [
    { id: 'first', dna: first },
    { id: 'near', dna: near },
    { id: 'distinct', dna: distinct },
    { id: 'locked', dna: violatesLock },
  ], { minimumPairwiseDiversity: 0.1 });

  assert.equal(selection.decisions[0]?.accepted, true);
  assert.equal(selection.decisions[1]?.reason, 'near-duplicate');
  assert.equal(selection.decisions[1]?.duplicateOf, 'first');
  assert.equal(selection.decisions[2]?.accepted, true);
  assert.equal(selection.decisions[3]?.reason, 'hard-lock-violation');
});

test('variation selection validates candidate bounds and identifiers', () => {
  const base = fixture();
  const candidate = varyUniversalGameDNA(base, { seed: 1 });
  assert.throws(() => selectDistinctVariations(base, Array.from({ length: 101 }, (_, index) => ({ id: String(index), dna: candidate }))), /VARIATION_CANDIDATE_COUNT_OUT_OF_BOUNDS/);
  assert.throws(() => selectDistinctVariations(base, [{ id: 'same', dna: candidate }, { id: 'same', dna: candidate }]), /VARIATION_CANDIDATE_ID_DUPLICATE/);
  assert.throws(() => selectDistinctVariations(base, [{ id: 'one', dna: candidate }], { minimumPairwiseDiversity: 101 }), /VARIATION_DIVERSITY_THRESHOLD_OUT_OF_BOUNDS/);
});

test('rejects incompatible concepts and out-of-bounds controls', () => {
  const base = fixture();
  const other = fixture();
  other.identity.id = 'other-game';
  assert.throws(() => interpolateUniversalGameDNA(base, other, 0.5), /DNA_IDENTITY_MISMATCH/);
  assert.throws(() => interpolateUniversalGameDNA(base, fixture(), 1.1), /INTERPOLATION_PROGRESS_OUT_OF_BOUNDS/);
  assert.throws(() => varyUniversalGameDNA(base, { seed: -1 }), /VARIATION_SEED_OUT_OF_BOUNDS/);
  assert.throws(() => varyUniversalGameDNA(base, { seed: 1, strength: 2 }), /VARIATION_STRENGTH_OUT_OF_BOUNDS/);
});

test('interpolation preserves base array order so indexed Concept Locks stay attached', () => {
  const base = fixture();
  base.experience.axes = [
    { id: 'locked-axis', value: 0.25 },
    { id: 'tension', value: -0.5, min: -1, max: 1 },
  ];
  base.experience.genres = [
    { id: 'platformer', weight: 1 },
    { id: 'puzzle', weight: 0.2 },
  ];
  base.identity.locks.push({
    id: 'locked-axis-value', path: 'experience.axes[0].value', value: 0.25, strength: 'hard',
  });
  const target = fixture();
  target.experience.axes = [
    { id: 'tension', value: 0.5, min: -1, max: 1 },
    { id: 'locked-axis', value: -0.8 },
  ];
  target.experience.genres = [
    { id: 'puzzle', weight: 0.9 },
    { id: 'platformer', weight: 0.1 },
  ];
  const result = interpolateUniversalGameDNA(base, target, 0.75);
  assert.equal(result.experience.axes[0]?.id, 'locked-axis');
  assert.equal(result.experience.axes[0]?.value, 0.25);
  assert.deepEqual(result.experience.genres.map((tag) => tag.id), ['platformer', 'puzzle']);
});

test('interpolates compatible normalized embeddings in the same declared vector space', () => {
  const base = fixture();
  const target = fixture();
  base.provenance.semanticRepresentation = {
    provider: 'provider-a', model: 'embed-v1', dimensions: 2,
    vector: [1, 0], normalized: true, sourceChecksum: 'source-checksum',
  };
  target.provenance.semanticRepresentation = {
    provider: 'provider-a', model: 'embed-v1', dimensions: 2,
    vector: [0, 1], normalized: true, sourceChecksum: 'source-checksum',
  };
  const result = interpolateUniversalGameDNA(base, target, 0.5);
  const vector = result.provenance.semanticRepresentation?.vector ?? [];
  assert.ok(Math.abs(vector[0]! - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(vector[1]! - Math.SQRT1_2) < 1e-9);
  assert.equal(result.provenance.semanticRepresentation?.normalized, true);
});

test('rejects interpolation across incompatible embedding spaces', () => {
  const base = fixture();
  const target = fixture();
  base.provenance.semanticRepresentation = {
    provider: 'provider-a', model: 'embed-v1', dimensions: 2,
    vector: [1, 0], normalized: false, sourceChecksum: 'source-checksum',
  };
  target.provenance.semanticRepresentation = {
    provider: 'provider-b', model: 'embed-v2', dimensions: 2,
    vector: [0, 1], normalized: false, sourceChecksum: 'source-checksum',
  };
  assert.throws(() => interpolateUniversalGameDNA(base, target, 0.5), /SEMANTIC_EMBEDDING_SPACE_MISMATCH/);
});

test('interpolation endpoints preserve the base shape and do not add target-only axes at zero', () => {
  const base = fixture();
  base.experience.axes = [{ id: 'base-axis', value: 0.4 }, { id: 'locked-axis', value: -0.2 }];
  base.identity.locks.push({
    id: 'second-axis-lock', path: 'experience.axes[1].value', value: -0.2, strength: 'hard',
  });
  const target = fixture();
  target.experience.axes = [{ id: 'target-axis', value: 0.8 }, { id: 'locked-axis', value: 0.6 }];
  const start = interpolateUniversalGameDNA(base, target, 0);
  const finish = interpolateUniversalGameDNA(base, target, 1);
  assert.deepEqual(start.experience.axes.map((axis) => axis.id), ['base-axis', 'locked-axis']);
  assert.equal(finish.experience.axes[1]?.id, 'locked-axis');
  assert.equal(finish.experience.axes[1]?.value, -0.2);
});


test('indexed bracket paths select only the requested feature for seeded variation', () => {
  const base = fixture();
  base.experience.axes.push({ id: 'agency', value: 0.25, min: -1, max: 1 });
  const varied = varyUniversalGameDNA(base, { seed: 7, strength: 0.5, paths: ['experience.axes[0].value'] });
  assert.notEqual(varied.experience.axes[0]!.value, base.experience.axes[0]!.value);
  assert.equal(varied.experience.axes[1]!.value, base.experience.axes[1]!.value);
  assert.deepEqual(varied.experience.genres, base.experience.genres);
});

test('variation rejects malformed base DNA before accessing feature arrays', () => {
  const base = fixture();
  base.identity.name = '';
  assert.throws(() => varyUniversalGameDNA(base, { seed: 1 }), /DNA_INPUT_INVALID/);
});
