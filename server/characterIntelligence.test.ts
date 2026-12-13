import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import { analyzeCharacterProfile, analyzeCharactersForRuntime } from './characterIntelligence.ts';
import type { CharacterProfile, RuntimeTarget } from './universalGameDNA.ts';

function characterFixture(): CharacterProfile {
  return {
    id: 'hero',
    movement: {
      modes: ['grounded', 'airborne', 'climbing'],
      transitionRules: [
        { from: 'grounded', to: 'airborne', guard: 'jumpPressed', priority: 10 },
        { from: 'airborne', to: 'grounded', guard: 'landed', priority: 5 },
      ],
    },
    states: [
      { id: 'idle', layer: 'locomotion', initial: true },
      { id: 'moving', layer: 'locomotion', parentId: 'idle' },
      { id: 'jumping', layer: 'locomotion' },
      { id: 'ready', layer: 'action', initial: true },
      { id: 'attacking', layer: 'action' },
      { id: 'healthy', layer: 'condition', initial: true },
    ],
    stateTransitions: [
      { from: 'idle', to: 'moving', event: 'move' },
      { from: 'moving', to: 'jumping', event: 'jump' },
      { from: 'ready', to: 'attacking', event: 'attack' },
    ],
    animation: {
      rig: 'humanoid',
      style: 'stylized',
      capabilities: ['skeletal-animation'],
      eventBindings: [
        { event: 'move', clip: 'run' },
        { event: 'jump', clip: 'jump' },
        { event: 'attack', clip: 'attack' },
      ],
    },
    physics: {
      mode: 'kinematic',
      gravity: 9.8,
      acceleration: 24,
      friction: 0.8,
      airControl: 0.35,
      mass: 1,
      collision: 'capsule',
      determinism: 'strict',
    },
  };
}

const runtime: RuntimeTarget = {
  platform: 'web',
  dimension: '3D',
  capabilities: [
    { id: 'physics.kinematic', status: 'required' as const },
    { id: 'collision.capsule', status: 'required' as const },
    { id: 'physics.deterministic', status: 'preferred' as const, fallback: 'Use best-effort deterministic fixed-step simulation.' },
  ],
};

test('validates orthogonal hierarchical state layers and movement transitions', () => {
  const report = analyzeCharacterProfile(characterFixture(), runtime);
  assert.equal(report.valid, true);
  assert.equal(report.stateGraph.stateCount, 6);
  assert.equal(report.stateGraph.reachableStateCount, 6);
  assert.deepEqual(report.stateGraph.layers, ['action', 'condition', 'locomotion']);
  assert.equal(report.movement.transitionCount, 2);
});

test('detects state hierarchy cycles, cross-layer transitions and unreachable states', () => {
  const character = characterFixture();
  character.states![0] = { id: 'idle', layer: 'locomotion', initial: true, parentId: 'moving' };
  character.states![1] = { id: 'moving', layer: 'locomotion', parentId: 'idle' };
  character.stateTransitions!.push({ from: 'idle', to: 'attacking', event: 'invalid-cross-layer' });
  character.states!.push({ id: 'orphan', layer: 'locomotion' });
  const report = analyzeCharacterProfile(character, runtime);
  assert.ok(report.diagnostics.some((item) => item.code === 'state.parent.cycle'));
  assert.ok(report.diagnostics.some((item) => item.code === 'state.transition.cross_layer'));
  assert.ok(report.diagnostics.some((item) => item.code === 'state.unreachable'));
  assert.equal(report.valid, false);
});

test('reports missing initial state as a warning without inventing a start state', () => {
  const character = characterFixture();
  character.states = [{ id: 'falling', layer: 'locomotion' }];
  character.stateTransitions = [];
  const report = analyzeCharacterProfile(character, runtime);
  assert.ok(report.diagnostics.some((item) => item.code === 'state.initial.missing'));
  assert.equal(report.stateGraph.reachableStateCount, 0);
  assert.equal(report.valid, true);
});

test('validates movement transition references and animation bindings', () => {
  const character = characterFixture();
  character.movement!.transitionRules!.push({ from: 'flying', to: 'grounded' });
  character.animation!.eventBindings!.push({ event: '', clip: 'broken' });
  const report = analyzeCharacterProfile(character, runtime);
  assert.ok(report.diagnostics.some((item) => item.code === 'movement.transition.reference'));
  assert.ok(report.diagnostics.some((item) => item.code === 'animation.binding.invalid'));
});

test('checks physics bounds and rejects missing required runtime capabilities', () => {
  const character = characterFixture();
  character.physics!.friction = 1.5;
  character.physics!.mass = 0;
  const report = analyzeCharacterProfile(character, runtime, ['physics.kinematic']);
  assert.equal(report.physics.valid, false);
  assert.equal(report.physics.runtime.status, 'unsupported');
  assert.ok(report.diagnostics.some((item) => item.code === 'physics.normalized_range'));
  assert.ok(report.diagnostics.some((item) => item.code === 'physics.runtime.unsupported'));
});

test('distinguishes supported, partial and not-yet-evaluated physics runtime states', () => {
  const character = characterFixture();
  const supported = analyzeCharacterProfile(character, runtime, [
    'physics.kinematic', 'collision.capsule', 'physics.deterministic',
  ]);
  assert.equal(supported.physics.runtime.status, 'supported');
  character.physics!.determinism = 'best-effort';
  const partialRuntime = {
    ...runtime,
    capabilities: [
      { id: 'physics.kinematic', status: 'required' as const },
      { id: 'collision.capsule', status: 'preferred' as const, fallback: 'Use a conservative AABB fallback.' },
    ],
  };
  const partial = analyzeCharacterProfile(character, partialRuntime, ['physics.kinematic']);
  assert.equal(partial.physics.runtime.status, 'partial');
  assert.equal(partial.physics.runtime.fallbacks.length, 1);
  const unknown = analyzeCharacterProfile(character, runtime);
  assert.equal(unknown.physics.runtime.status, 'not-evaluated');
});

test('analyzes every character in canonical DNA without mutating the source', () => {
  const dna = createEmptyUniversalGameDNA('characters', 'Characters', 'checksum');
  dna.characters = [characterFixture()];
  const before = JSON.stringify(dna);
  const reports = analyzeCharactersForRuntime(dna, ['physics.kinematic', 'collision.capsule', 'physics.deterministic']);
  assert.equal(reports.length, 1);
  assert.equal(reports[0]!.valid, true);
  assert.equal(JSON.stringify(dna), before);
});
