import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import { analyzeGameplayWorld } from './gameplayIntelligence.ts';

function fixture() {
  const dna = createEmptyUniversalGameDNA('gameplay-1', 'Loop', 'checksum');
  dna.world = { setting: 'floating archipelago', themes: ['discovery'], spatialScale: 'region' };
  dna.gameplay = {
    coreLoop: ['explore', 'collect', 'upgrade', 'return'],
    goals: ['restore the lighthouse'],
    feedback: ['world reacts to player actions'],
    rewards: ['new traversal ability'],
    failureRecovery: ['return to last safe island'],
    mechanics: [
      { id: 'explore', type: 'exploration' },
      { id: 'collect', type: 'resource' },
      { id: 'upgrade', type: 'progression' },
    ],
    mechanicEdges: [
      { from: 'explore', to: 'collect', event: 'discovery' },
      { from: 'collect', to: 'upgrade', event: 'resource-earned' },
      { from: 'upgrade', to: 'explore', event: 'new-route' },
    ],
  };
  return dna;
}

test('accepts intentional gameplay feedback cycles and reports graph metrics', () => {
  const report = analyzeGameplayWorld(fixture());
  assert.equal(report.valid, true);
  assert.deepEqual(report.mechanics, { nodeCount: 3, edgeCount: 3, weakComponentCount: 1, hasCycle: true });
  assert.equal(report.coreLoop.completeness, 1);
  assert.equal(report.world.completeness, 1);
  assert.ok(report.diagnostics.some((item) => item.code === 'gameplay.graph.loop_present'));
});

test('rejects dangling mechanic references and warns about disconnected mechanics', () => {
  const dna = fixture();
  dna.gameplay.mechanics.push({ id: 'isolated', type: 'crafting' });
  dna.gameplay.mechanicEdges!.push({ from: 'missing', to: 'isolated' });
  const report = analyzeGameplayWorld(dna);
  assert.equal(report.valid, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'gameplay.edge.reference'));
  assert.ok(report.diagnostics.some((item) => item.code === 'gameplay.graph.disconnected'));
});

test('reports incomplete gameplay loop and unspecified world without inventing values', () => {
  const dna = createEmptyUniversalGameDNA('gameplay-2', 'Unspecified', 'checksum');
  const report = analyzeGameplayWorld(dna);
  assert.equal(report.valid, true);
  assert.equal(report.coreLoop.completeness, 0);
  assert.deepEqual(report.coreLoop.missingElements, ['coreLoop', 'goals', 'feedback', 'rewards', 'failureRecovery']);
  assert.equal(report.world.completeness, 0);
  assert.ok(report.diagnostics.some((item) => item.code === 'world.unspecified'));
});

test('validates AI planning budgets, bounded memory and provider fallback', () => {
  const dna = fixture();
  dna.ai = [
    { id: 'enemy-ai', actor: 'enemy', approach: 'behavior-tree', planningBudgetMs: 1500, memory: { scope: 'local', capacity: 0 } },
    { id: 'director-ai', actor: 'director', approach: 'provider-assisted', planningBudgetMs: 50 },
  ];
  const report = analyzeGameplayWorld(dna, { maxPlanningBudgetMs: 1000 });
  assert.equal(report.valid, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'ai.planning_budget.invalid'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ai.memory.capacity'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ai.provider.fallback_missing'));
});

test('negotiates provider-assisted and persistent-memory runtime capabilities', () => {
  const dna = fixture();
  dna.ai = [{
    id: 'assistant', actor: 'npc', approach: 'provider-assisted',
    memory: { scope: 'persistent', capacity: 64 }, fallback: 'Use a local utility-AI policy.',
  }];
  dna.runtime.capabilities = [
    { id: 'ai.provider-assisted', status: 'preferred', fallback: 'Use local behavior-tree policy.' },
    { id: 'ai.persistent-memory', status: 'required' },
  ];
  const partial = analyzeGameplayWorld(dna, { availableCapabilities: [] });
  assert.equal(partial.ai.runtime[0]?.status, 'unsupported');
  assert.ok(partial.diagnostics.some((item) => item.code === 'ai.runtime.unsupported'));
  const supported = analyzeGameplayWorld(dna, { availableCapabilities: ['ai.provider-assisted', 'ai.persistent-memory'] });
  assert.equal(supported.ai.runtime[0]?.status, 'supported');
});

test('uses an explicit preferred fallback for partial AI runtime support', () => {
  const dna = fixture();
  dna.ai = [{ id: 'director', actor: 'director', approach: 'provider-assisted', fallback: 'Local utility AI.' }];
  dna.runtime.capabilities = [{ id: 'ai.provider-assisted', status: 'preferred', fallback: 'Use local utility AI.' }];
  const report = analyzeGameplayWorld(dna, { availableCapabilities: [] });
  assert.equal(report.ai.runtime[0]?.status, 'partial');
  assert.equal(report.ai.runtime[0]?.fallbacks.length, 1);
});

test('enforces a bounded maximum planning budget and does not mutate DNA', () => {
  const dna = fixture();
  const before = JSON.stringify(dna);
  assert.throws(() => analyzeGameplayWorld(dna, { maxPlanningBudgetMs: 20_000 }), /AI_PLANNING_BUDGET_OUT_OF_BOUNDS/);
  analyzeGameplayWorld(dna);
  assert.equal(JSON.stringify(dna), before);
});


test('analyzes world simulation systems, tick policy and dependency graph', () => {
  const dna = fixture();
  dna.world.simulation = {
    mode: 'hybrid',
    timeModel: 'tick-based',
    tickRateHz: 60,
    determinism: 'strict',
    systems: [
      { id: 'day-night', kind: 'day-night', update: 'tick', enabled: true, priority: 1 },
      { id: 'weather', kind: 'weather', update: 'event', enabled: true, dependencies: ['day-night'] },
      { id: 'ambient-wildlife', kind: 'ecosystem', update: 'on-demand', enabled: false },
    ],
  };
  const report = analyzeGameplayWorld(dna);
  assert.equal(report.valid, true);
  assert.deepEqual(report.world.simulation, {
    mode: 'hybrid', systemCount: 3, enabledSystemCount: 2, dependencyCycleCount: 0,
  });
});

test('reports missing tick rate and rejects cyclic world-system dependencies', () => {
  const dna = fixture();
  dna.world.simulation = {
    mode: 'rule-based',
    timeModel: 'tick-based',
    systems: [
      { id: 'weather', kind: 'weather', update: 'tick', enabled: true, dependencies: ['ecosystem'] },
      { id: 'ecosystem', kind: 'ecosystem', update: 'tick', enabled: true, dependencies: ['weather'] },
    ],
  };
  const report = analyzeGameplayWorld(dna);
  assert.equal(report.valid, false);
  assert.equal(report.world.simulation.dependencyCycleCount, 1);
  assert.ok(report.diagnostics.some((item) => item.code === 'world.simulation.tick_rate.missing'));
  assert.ok(report.diagnostics.some((item) => item.code === 'world.simulation.dependency_cycle' && item.severity === 'error'));
});

test('rejects undeclared world-system dependencies and out-of-range tick rates', () => {
  const dna = fixture();
  dna.world.simulation = {
    mode: 'continuous',
    tickRateHz: 0,
    systems: [{ id: 'weather', kind: 'weather', update: 'event', enabled: true, dependencies: ['missing'] }],
  };
  const report = analyzeGameplayWorld(dna);
  assert.equal(report.valid, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'world.system.dependency.invalid'));
  assert.ok(report.diagnostics.some((item) => item.code === 'number.range' && item.path === 'world.simulation.tickRateHz'));
});
