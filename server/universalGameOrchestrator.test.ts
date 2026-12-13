import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import {
  MAX_UNIVERSAL_GAME_PROMPT_CHARS,
  orchestrateUniversalGame,
  UNIVERSAL_GAME_ORCHESTRATION_SCHEMA,
} from './universalGameOrchestrator.ts';

function readyFixture() {
  const dna = createEmptyUniversalGameDNA('orchestrated-game', 'Island Repair', 'source-checksum');
  dna.identity.pillars = ['exploration', 'restoration'];
  dna.identity.locks = [{ id: 'name-lock', path: 'identity.name', value: 'Island Repair', strength: 'hard' }];
  dna.experience.genres = [{ id: 'adventure', weight: 1 }];
  dna.experience.moods = [{ id: 'wonder', weight: 1 }];
  dna.experience.axes = [{ id: 'exploration', value: 0.7, min: -1, max: 1 }];
  dna.world = { setting: 'floating islands', themes: ['discovery'], spatialScale: 'region' };
  dna.camera = { view: 'side-view', projection: 'orthographic', follow: 'target', smoothing: 0.5 };
  dna.art = { style: [{ id: 'hand-painted', weight: 1 }] };
  dna.gameplay = {
    coreLoop: ['explore', 'repair', 'unlock'],
    goals: ['restore the beacon'],
    feedback: ['island lights return'],
    rewards: ['new routes'],
    failureRecovery: ['return to last safe island'],
    mechanics: [{ id: 'exploration', type: 'exploration' }],
  };
  dna.interface = {
    hud: [{ id: 'objective', purpose: 'current objective', priority: 1 }],
    surfaces: [{ id: 'pause', purpose: 'pause menu', modal: true }],
    input: [{ action: 'move', devices: ['keyboard'], bindings: ['ArrowKeys'] }],
    accessibility: {
      reducedMotion: true, scalableText: true, remappableInput: true,
      colorIndependentSignals: true, focusNavigation: true, screenReaderLabels: true,
    },
    layout: { responsive: true, breakpoints: [360, 768], minTapTargetPx: 44 },
  };
  dna.runtime = { platform: 'pwa', dimension: '2D', capabilities: [] };
  return dna;
}

test('composes P1-P7 analysis into a deterministic ready-to-generate brief', () => {
  const dna = readyFixture();
  const first = orchestrateUniversalGame(dna);
  const second = orchestrateUniversalGame(dna);
  assert.equal(first.schemaVersion, UNIVERSAL_GAME_ORCHESTRATION_SCHEMA);
  assert.equal(first.status, 'ready');
  assert.equal(first.canGenerate, true);
  assert.equal(first.requiresHumanReview, false);
  assert.ok(first.generationPrompt);
  assert.equal(first.generationPrompt, second.generationPrompt);
  assert.ok(first.generationPrompt!.includes('Preserve every hard Concept Lock exactly.'));
  assert.ok(first.generationPrompt!.includes('"name":"Island Repair"'));
  assert.ok(first.gates.every((gate) => gate.status === 'pass'));
});

test('blocks unsupported runtime targets and mismatched hard Concept Locks', () => {
  const unsupported = readyFixture();
  unsupported.runtime.platform = 'desktop';
  const runtimePlan = orchestrateUniversalGame(unsupported);
  assert.equal(runtimePlan.status, 'blocked');
  assert.equal(runtimePlan.canGenerate, false);
  assert.ok(runtimePlan.diagnostics.some((item) => item.code === 'runtime.target.unsupported'));

  const lockMismatch = readyFixture();
  lockMismatch.identity.name = 'Changed name';
  const lockPlan = orchestrateUniversalGame(lockMismatch);
  assert.equal(lockPlan.status, 'blocked');
  assert.ok(lockPlan.diagnostics.some((item) => item.code === 'concept-lock.mismatch'));
});

test('returns a reviewable plan when analysis is heuristic or runtime capabilities are unevaluated', () => {
  const dna = readyFixture();
  dna.provenance.analyzer = { id: 'legacy-concept-analyzer', version: '1', mode: 'heuristic' };
  dna.characters = [{
    id: 'hero',
    physics: { mode: 'kinematic', collision: 'capsule' },
  }];
  const plan = orchestrateUniversalGame(dna);
  assert.equal(plan.status, 'needs-review');
  assert.equal(plan.canGenerate, true);
  assert.equal(plan.requiresHumanReview, true);
  assert.ok(plan.diagnostics.some((item) => item.code === 'semantic.heuristic_only'));
  assert.ok(plan.diagnostics.some((item) => item.code === 'runtime.capabilities.not_evaluated'));
});

test('blocks invalid DNA and never fabricates a generation prompt', () => {
  const dna = readyFixture();
  dna.version = 999 as never;
  const plan = orchestrateUniversalGame(dna);
  assert.equal(plan.status, 'blocked');
  assert.equal(plan.generationPrompt, null);
  assert.ok(plan.gates.some((gate) => gate.id === 'universal-game-dna' && gate.status === 'blocked'));
});

test('bounds canonical generation brief size and does not mutate source DNA', () => {
  const dna = readyFixture();
  dna.art.consistencyNotes = ['x'.repeat(MAX_UNIVERSAL_GAME_PROMPT_CHARS + 1)];
  const before = JSON.stringify(dna);
  const plan = orchestrateUniversalGame(dna);
  assert.equal(plan.status, 'blocked');
  assert.equal(plan.generationPrompt, null);
  assert.ok(plan.diagnostics.some((item) => item.code === 'orchestration.prompt.too_large'));
  assert.equal(JSON.stringify(dna), before);
});

test('returns a reviewable plan for unspecified creative details without inventing them', () => {
  const dna = createEmptyUniversalGameDNA('unspecified', 'Unspecified', 'checksum');
  dna.runtime.platform = 'web';
  const plan = orchestrateUniversalGame(dna);
  assert.equal(plan.canGenerate, true);
  assert.equal(plan.status, 'needs-review');
  assert.ok(plan.generationPrompt);
  assert.ok(plan.diagnostics.some((item) => item.code === 'gameplay.loop.incomplete'));
});


test('compares structured hard locks independent of JSON object key order', () => {
  const dna = readyFixture();
  dna.identity.locks = [{
    id: 'axis-lock',
    path: 'experience.axes[0]',
    value: { max: 1, min: -1, value: 0.7, id: 'exploration' },
    strength: 'hard',
  }];
  const plan = orchestrateUniversalGame(dna);
  assert.notEqual(plan.status, 'blocked');
  assert.ok(!plan.diagnostics.some((item) => item.code === 'concept-lock.mismatch'));
});
