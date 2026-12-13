import { validateUniversalGameDNA, type UniversalGameDNA, type WorldSimulationSystem } from './universalGameDNA.ts';

export const GAMEPLAY_INTELLIGENCE_SCHEMA = 'qengine.gameplay-intelligence/v1' as const;
export type GameplayDiagnosticSeverity = 'info' | 'warning' | 'error';
export interface GameplayDiagnostic {
  severity: GameplayDiagnosticSeverity;
  code: string;
  path: string;
  message: string;
}
export interface AIRuntimeAssessment {
  profileId: string;
  status: 'not-evaluated' | 'supported' | 'partial' | 'unsupported';
  requiredCapabilities: string[];
  missingCapabilities: string[];
  fallbacks: Array<{ capability: string; description: string }>;
}
export interface GameplayWorldReport {
  schemaVersion: typeof GAMEPLAY_INTELLIGENCE_SCHEMA;
  valid: boolean;
  mechanics: { nodeCount: number; edgeCount: number; weakComponentCount: number; hasCycle: boolean };
  coreLoop: { completeness: number; missingElements: string[] };
  world: { completeness: number; declaredElements: string[]; simulation: { mode: string | null; systemCount: number; enabledSystemCount: number; dependencyCycleCount: number } };
  ai: { profileCount: number; runtime: AIRuntimeAssessment[] };
  diagnostics: GameplayDiagnostic[];
}

export interface GameplayAnalysisOptions {
  availableCapabilities?: string[];
  maxPlanningBudgetMs?: number;
}

function add(diagnostics: GameplayDiagnostic[], severity: GameplayDiagnosticSeverity, code: string, path: string, message: string): void {
  diagnostics.push({ severity, code, path, message });
}

function graphMetrics(dna: UniversalGameDNA, diagnostics: GameplayDiagnostic[]) {
  const nodes = dna.gameplay.mechanics;
  const ids = new Set(nodes.map((node) => node.id));
  const adjacency = new Map(nodes.map((node) => [node.id, [] as string[]]));
  const parent = new Map(nodes.map((node) => [node.id, node.id]));
  const find = (id: string): string => {
    const current = parent.get(id)!;
    if (current === id) return id;
    const root = find(current);
    parent.set(id, root);
    return root;
  };
  const union = (left: string, right: string) => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parent.set(a, b);
  };
  const seenEdges = new Set<string>();
  let edgeCount = 0;
  for (const [index, edge] of (dna.gameplay.mechanicEdges ?? []).entries()) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) {
      add(diagnostics, 'error', 'gameplay.edge.reference', 'gameplay.mechanicEdges[' + index + ']', 'Mechanic edges must reference declared nodes.');
      continue;
    }
    const key = [edge.from, edge.to, edge.event ?? ''].join('\u0000');
    if (seenEdges.has(key)) {
      add(diagnostics, 'warning', 'gameplay.edge.duplicate', 'gameplay.mechanicEdges[' + index + ']', 'Duplicate mechanic edge; retain one canonical edge or distinguish its event.');
      continue;
    }
    seenEdges.add(key);
    edgeCount += 1;
    adjacency.get(edge.from)!.push(edge.to);
    union(edge.from, edge.to);
  }

  const colors = new Map<string, 0 | 1 | 2>();
  let hasCycle = false;
  const visit = (id: string) => {
    colors.set(id, 1);
    for (const next of adjacency.get(id) ?? []) {
      const color = colors.get(next) ?? 0;
      if (color === 1) hasCycle = true;
      else if (color === 0) visit(next);
    }
    colors.set(id, 2);
  };
  for (const node of nodes) if (!colors.has(node.id)) visit(node.id);
  const components = new Set(nodes.map((node) => find(node.id)));
  if (components.size > 1) add(diagnostics, 'warning', 'gameplay.graph.disconnected', 'gameplay.mechanics', 'Mechanic graph contains disconnected components; verify that isolated mechanics are intentional.');
  if (nodes.length > 0 && edgeCount === 0) add(diagnostics, 'info', 'gameplay.graph.unlinked', 'gameplay.mechanicEdges', 'No mechanic relationships are declared; the mechanics remain independent.');
  if (hasCycle) add(diagnostics, 'info', 'gameplay.graph.loop_present', 'gameplay.mechanicEdges', 'A directed mechanic loop is present; cycles are permitted for gameplay feedback loops.');
  return { nodeCount: nodes.length, edgeCount, weakComponentCount: components.size, hasCycle };
}

function analyzeCoreLoop(dna: UniversalGameDNA, diagnostics: GameplayDiagnostic[]) {
  const checks: Array<[string, boolean]> = [
    ['coreLoop', (dna.gameplay.coreLoop?.length ?? 0) > 0],
    ['goals', (dna.gameplay.goals?.length ?? 0) > 0],
    ['feedback', (dna.gameplay.feedback?.length ?? 0) > 0],
    ['rewards', (dna.gameplay.rewards?.length ?? 0) > 0],
    ['failureRecovery', (dna.gameplay.failureRecovery?.length ?? 0) > 0],
  ];
  const missingElements = checks.filter(([, present]) => !present).map(([name]) => name);
  if (missingElements.length > 0) add(
    diagnostics,
    missingElements.length === checks.length ? 'info' : 'warning',
    'gameplay.loop.incomplete',
    'gameplay',
    'Core loop is incomplete; unspecified goals, feedback, rewards and recovery must not be invented.'
  );
  return { completeness: Number(((checks.length - missingElements.length) / checks.length).toFixed(4)), missingElements };
}

function countWorldDependencyCycles(systems: WorldSimulationSystem[]): number {
  const ids = new Set(systems.map((system) => system.id));
  const adjacency = new Map(systems.map((system) => [
    system.id,
    (system.dependencies ?? []).filter((dependency) => ids.has(dependency)),
  ]));
  const colors = new Map<string, 0 | 1 | 2>();
  let cycles = 0;
  const visit = (id: string) => {
    colors.set(id, 1);
    for (const next of adjacency.get(id) ?? []) {
      const color = colors.get(next) ?? 0;
      if (color === 1) cycles += 1;
      else if (color === 0) visit(next);
    }
    colors.set(id, 2);
  };
  for (const id of ids) if ((colors.get(id) ?? 0) === 0) visit(id);
  return cycles;
}

function analyzeWorld(dna: UniversalGameDNA, diagnostics: GameplayDiagnostic[]) {
  const declaredElements: string[] = [];
  if (dna.world.setting?.trim()) declaredElements.push('setting');
  if (dna.world.themes?.length) declaredElements.push('themes');
  if (dna.world.spatialScale) declaredElements.push('spatialScale');
  if (declaredElements.length === 0) add(diagnostics, 'info', 'world.unspecified', 'world', 'World profile remains intentionally unspecified.');

  const simulation = dna.world.simulation;
  const systems = simulation?.systems ?? [];
  const enabledSystems = systems.filter((system) => system.enabled);
  const dependencyCycleCount = countWorldDependencyCycles(systems);
  if (systems.length > 0 && simulation?.mode === 'unspecified') add(diagnostics, 'warning', 'world.simulation.mode.unspecified', 'world.simulation.mode', 'World systems are declared but simulation mode remains unspecified.');
  if (simulation?.timeModel === 'tick-based' && simulation.tickRateHz === undefined && enabledSystems.some((system) => system.update === 'tick')) {
    add(diagnostics, 'warning', 'world.simulation.tick_rate.missing', 'world.simulation.tickRateHz', 'Tick-driven world systems require an explicit tick rate.');
  }
  if (simulation?.mode === 'static' && enabledSystems.some((system) => system.update !== 'on-demand')) {
    add(diagnostics, 'warning', 'world.simulation.static_updates', 'world.simulation.systems', 'Static simulation declares event/tick-updated systems.');
  }
  if (dependencyCycleCount > 0) add(diagnostics, 'error', 'world.simulation.dependency_cycle', 'world.simulation.systems', 'World-system dependencies must form an acyclic graph.');
  return {
    completeness: Number((declaredElements.length / 3).toFixed(4)),
    declaredElements,
    simulation: {
      mode: simulation?.mode ?? null,
      systemCount: systems.length,
      enabledSystemCount: enabledSystems.length,
      dependencyCycleCount,
    },
  };
}

function assessAIRuntime(
  dna: UniversalGameDNA,
  profile: UniversalGameDNA['ai'][number],
  availableCapabilities?: string[]
): AIRuntimeAssessment {
  const required = new Set<string>();
  if (profile.approach === 'provider-assisted') required.add('ai.provider-assisted');
  if (profile.memory?.scope === 'persistent') required.add('ai.persistent-memory');
  if (availableCapabilities === undefined) {
    return { profileId: profile.id, status: 'not-evaluated', requiredCapabilities: [...required].sort(), missingCapabilities: [], fallbacks: [] };
  }
  const available = new Set(availableCapabilities);
  const missing = [...required].filter((capability) => !available.has(capability));
  const fallbacks: AIRuntimeAssessment['fallbacks'] = [];
  const unhandled = missing.filter((capability) => {
    const declaration = dna.runtime.capabilities.find((item) => item.id === capability);
    const allowed = Boolean(declaration?.fallback) && (declaration?.status === 'preferred' || declaration?.status === 'optional');
    if (allowed) fallbacks.push({ capability, description: declaration!.fallback! });
    return !allowed;
  });
  const unsupported = [...required].some((capability) =>
    dna.runtime.capabilities.some((item) => item.id === capability && item.status === 'unsupported')
  );
  return {
    profileId: profile.id,
    status: unsupported || unhandled.length > 0 ? 'unsupported' : missing.length > 0 ? 'partial' : 'supported',
    requiredCapabilities: [...required].sort(),
    missingCapabilities: missing.sort(),
    fallbacks,
  };
}

/** Analyze mechanics graphs, core-loop completeness, world metadata and bounded AI contracts. */
export function analyzeGameplayWorld(
  dna: UniversalGameDNA,
  options: GameplayAnalysisOptions = {}
): GameplayWorldReport {
  const diagnostics: GameplayDiagnostic[] = [];
  const validation = validateUniversalGameDNA(dna);
  for (const issue of validation.issues) add(diagnostics, 'error', issue.code, issue.path, issue.message);
  const maxBudget = options.maxPlanningBudgetMs ?? 1000;
  if (!Number.isFinite(maxBudget) || maxBudget <= 0 || maxBudget > 10_000) throw new RangeError('AI_PLANNING_BUDGET_OUT_OF_BOUNDS');

  const mechanics = graphMetrics(dna, diagnostics);
  const coreLoop = analyzeCoreLoop(dna, diagnostics);
  const world = analyzeWorld(dna, diagnostics);
  const aiRuntime = dna.ai.map((profile, index) => {
    const path = 'ai[' + index + ']';
    if (profile.planningBudgetMs !== undefined &&
      (!Number.isFinite(profile.planningBudgetMs) || profile.planningBudgetMs <= 0 || profile.planningBudgetMs > maxBudget)) {
      add(diagnostics, 'error', 'ai.planning_budget.invalid', path + '.planningBudgetMs', 'AI planning budget must be positive and within the configured per-decision ceiling.');
    }
    if (profile.memory?.capacity !== undefined &&
      (!Number.isInteger(profile.memory.capacity) || profile.memory.capacity <= 0)) {
      add(diagnostics, 'error', 'ai.memory.capacity', path + '.memory.capacity', 'AI memory capacity must be a positive integer.');
    }
    if (profile.memory?.scope === 'persistent' && profile.memory.capacity === undefined) {
      add(diagnostics, 'warning', 'ai.memory.unbounded', path + '.memory', 'Persistent AI memory needs an explicit bounded capacity.');
    }
    if (profile.approach === 'provider-assisted' && !profile.fallback?.trim()) {
      add(diagnostics, 'warning', 'ai.provider.fallback_missing', path + '.fallback', 'Provider-assisted AI should declare a deterministic local fallback and must not run in a critical frame-time loop.');
    }
    return assessAIRuntime(dna, profile, options.availableCapabilities);
  });
  for (const result of aiRuntime) {
    if (result.status === 'unsupported') add(diagnostics, 'error', 'ai.runtime.unsupported', 'ai.' + result.profileId, 'AI profile requires runtime capabilities that are unavailable.');
    if (result.status === 'partial') add(diagnostics, 'warning', 'ai.runtime.partial', 'ai.' + result.profileId, 'AI profile uses an explicitly declared runtime fallback.');
  }
  return {
    schemaVersion: GAMEPLAY_INTELLIGENCE_SCHEMA,
    valid: validation.valid && !diagnostics.some((item) => item.severity === 'error'),
    mechanics,
    coreLoop,
    world,
    ai: { profileCount: dna.ai.length, runtime: aiRuntime },
    diagnostics,
  };
}
