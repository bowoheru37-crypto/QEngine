import type {
  CharacterProfile,
  CharacterState,
  MovementMode,
  PhysicsProfile,
  RuntimeTarget,
  UniversalGameDNA,
} from './universalGameDNA.ts';

export const CHARACTER_INTELLIGENCE_SCHEMA = 'qengine.character-intelligence/v1' as const;
export type CharacterDiagnosticSeverity = 'info' | 'warning' | 'error';
export interface CharacterDiagnostic {
  severity: CharacterDiagnosticSeverity;
  code: string;
  path: string;
  message: string;
}
export interface CharacterRuntimeAssessment {
  status: 'not-evaluated' | 'supported' | 'partial' | 'unsupported';
  requiredCapabilities: string[];
  missingCapabilities: string[];
  fallbacks: Array<{ capability: string; description: string }>;
}
export interface CharacterIntelligenceReport {
  schemaVersion: typeof CHARACTER_INTELLIGENCE_SCHEMA;
  valid: boolean;
  stateGraph: { stateCount: number; transitionCount: number; reachableStateCount: number; layers: string[] };
  movement: { modeCount: number; transitionCount: number };
  animation: { bindingCount: number; uniqueEvents: number };
  physics: { valid: boolean; runtime: CharacterRuntimeAssessment };
  diagnostics: CharacterDiagnostic[];
}

const add = (diagnostics: CharacterDiagnostic[], severity: CharacterDiagnosticSeverity, code: string, path: string, message: string) =>
  diagnostics.push({ severity, code, path, message });

function stateLayer(state: CharacterState): string { return state.layer; }

function validateStateGraph(character: CharacterProfile, diagnostics: CharacterDiagnostic[]) {
  const states = character.states ?? [];
  const transitions = character.stateTransitions ?? [];
  const byId = new Map(states.map((state) => [state.id, state]));
  const layers = [...new Set(states.map(stateLayer))].sort();
  const parentById = new Map(states.filter((state) => state.parentId).map((state) => [state.id, state.parentId!]));

  for (const state of states) {
    if (!['locomotion', 'action', 'condition', 'equipment', 'custom'].includes(state.layer)) {
      add(diagnostics, 'error', 'state.layer.invalid', 'states.' + state.id + '.layer', 'Unsupported state layer.');
    }
    if (state.parentId) {
      const parent = byId.get(state.parentId);
      if (!parent) add(diagnostics, 'error', 'state.parent.missing', 'states.' + state.id + '.parentId', 'Parent state does not exist.');
      else if (parent.layer !== state.layer) add(diagnostics, 'error', 'state.parent.layer_mismatch', 'states.' + state.id + '.parentId', 'Hierarchical parent and child must belong to the same orthogonal layer.');
    }
    const visited = new Set<string>([state.id]);
    let parentId = parentById.get(state.id);
    while (parentId) {
      if (visited.has(parentId)) {
        add(diagnostics, 'error', 'state.parent.cycle', 'states.' + state.id + '.parentId', 'Hierarchical state parent chain contains a cycle.');
        break;
      }
      visited.add(parentId);
      parentId = parentById.get(parentId);
    }
  }

  const edgesByLayer = new Map<string, Map<string, string[]>>();
  for (const transition of transitions) {
    const from = byId.get(transition.from);
    const to = byId.get(transition.to);
    if (!from || !to) {
      add(diagnostics, 'error', 'state.transition.reference', 'stateTransitions', 'Every transition must reference existing states.');
      continue;
    }
    if (from.layer !== to.layer) {
      add(diagnostics, 'error', 'state.transition.cross_layer', 'stateTransitions', 'Transitions cannot cross orthogonal state layers.');
      continue;
    }
    if (!transition.event.trim()) add(diagnostics, 'error', 'state.transition.event_required', 'stateTransitions', 'Every transition requires a non-empty event.');
    if (transition.priority !== undefined && (!Number.isFinite(transition.priority) || transition.priority < 0)) {
      add(diagnostics, 'error', 'state.transition.priority', 'stateTransitions', 'Transition priority must be a finite non-negative number.');
    }
    const layerEdges = edgesByLayer.get(from.layer) ?? new Map<string, string[]>();
    const next = layerEdges.get(from.id) ?? [];
    next.push(to.id);
    layerEdges.set(from.id, next);
    edgesByLayer.set(from.layer, layerEdges);
  }

  let reachableStateCount = 0;
  for (const layer of layers) {
    const layerStates = states.filter((state) => state.layer === layer);
    const initialStates = layerStates.filter((state) => state.initial === true);
    if (initialStates.length !== 1) {
      add(diagnostics, initialStates.length > 1 ? 'error' : 'warning',
        initialStates.length > 1 ? 'state.initial.duplicate' : 'state.initial.missing',
        'states.' + layer, 'Each populated state layer should declare exactly one initial state.');
    }
    if (initialStates.length === 1) {
      const visited = new Set<string>();
      const queue = [initialStates[0]!.id];
      const edges = edgesByLayer.get(layer) ?? new Map<string, string[]>();
      while (queue.length) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);
        for (const next of edges.get(current) ?? []) if (!visited.has(next)) queue.push(next);
      }
      reachableStateCount += visited.size;
      for (const state of layerStates) if (!visited.has(state.id)) {
        add(diagnostics, 'warning', 'state.unreachable', 'states.' + state.id, 'State is not reachable from its layer initial state.');
      }
    }
  }
  return { stateCount: states.length, transitionCount: transitions.length, reachableStateCount, layers };
}

function validateMovement(character: CharacterProfile, diagnostics: CharacterDiagnostic[]) {
  const movement = character.movement;
  if (!movement) return { modeCount: 0, transitionCount: 0 };
  const modes = new Set<MovementMode>(movement.modes);
  for (const [index, rule] of (movement.transitionRules ?? []).entries()) {
    if (!modes.has(rule.from) || !modes.has(rule.to)) {
      add(diagnostics, 'error', 'movement.transition.reference', 'movement.transitionRules[' + index + ']', 'Movement transition must reference declared movement modes.');
    }
    if (rule.priority !== undefined && (!Number.isFinite(rule.priority) || rule.priority < 0)) {
      add(diagnostics, 'error', 'movement.transition.priority', 'movement.transitionRules[' + index + '].priority', 'Movement transition priority must be finite and non-negative.');
    }
  }
  return { modeCount: movement.modes.length, transitionCount: movement.transitionRules?.length ?? 0 };
}

function validateAnimation(character: CharacterProfile, diagnostics: CharacterDiagnostic[]) {
  const bindings = character.animation?.eventBindings ?? [];
  const events = new Set<string>();
  for (const [index, binding] of bindings.entries()) {
    if (!binding.event.trim() || !binding.clip.trim()) {
      add(diagnostics, 'error', 'animation.binding.invalid', 'animation.eventBindings[' + index + ']', 'Animation bindings require non-empty event and clip identifiers.');
    }
    if (events.has(binding.event)) add(diagnostics, 'warning', 'animation.event.duplicate', 'animation.eventBindings[' + index + '].event', 'Multiple clips are bound to the same event; define explicit blend/priority behavior if intentional.');
    events.add(binding.event);
  }
  return { bindingCount: bindings.length, uniqueEvents: events.size };
}

function validatePhysicsProfile(profile: PhysicsProfile | undefined, diagnostics: CharacterDiagnostic[]) {
  if (!profile) return true;
  const nonNegative = ['gravity', 'acceleration'] as const;
  for (const key of nonNegative) {
    const value = profile[key];
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      add(diagnostics, 'error', 'physics.range', 'physics.' + key, 'Value must be a finite non-negative number.');
    }
  }
  for (const key of ['friction', 'airControl'] as const) {
    const value = profile[key];
    if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 1)) {
      add(diagnostics, 'error', 'physics.normalized_range', 'physics.' + key, 'Value must be normalized to [0, 1].');
    }
  }
  if (profile.mass !== undefined && (!Number.isFinite(profile.mass) || profile.mass <= 0)) {
    add(diagnostics, 'error', 'physics.mass', 'physics.mass', 'Mass must be a finite positive number.');
  }
  for (const [surface, response] of Object.entries(profile.surfaceResponses ?? {})) {
    if (!Number.isFinite(response) || response < 0 || response > 4) {
      add(diagnostics, 'error', 'physics.surface_response', 'physics.surfaceResponses.' + surface, 'Surface response must be finite and within [0, 4].');
    }
  }
  return !diagnostics.some((item) => item.severity === 'error' && item.path.startsWith('physics.'));
}

function assessRuntimePhysics(
  profile: PhysicsProfile | undefined,
  runtime: RuntimeTarget,
  availableCapabilities?: string[]
): CharacterRuntimeAssessment {
  if (!profile || availableCapabilities === undefined) {
    return { status: 'not-evaluated', requiredCapabilities: [], missingCapabilities: [], fallbacks: [] };
  }
  const required = new Set<string>();
  if (profile.mode !== 'unspecified') required.add('physics.' + profile.mode);
  if (profile.collision) required.add('collision.' + profile.collision.toLowerCase());
  if (profile.determinism === 'strict') required.add('physics.deterministic');
  const available = new Set(availableCapabilities);
  const missing = [...required].filter((capability) => !available.has(capability));
  const fallbacks: CharacterRuntimeAssessment['fallbacks'] = [];
  const unhandledMissing = missing.filter((capability) => {
    const declaration = runtime.capabilities.find((item) => item.id === capability);
    const fallbackAllowed = Boolean(declaration?.fallback) &&
      (declaration?.status === 'preferred' || declaration?.status === 'optional') &&
      !(capability === 'physics.deterministic' && profile.determinism === 'strict');
    if (fallbackAllowed) fallbacks.push({ capability, description: declaration!.fallback! });
    return !fallbackAllowed;
  });
  const explicitlyUnsupported = [...required].some((capability) =>
    runtime.capabilities.some((item) => item.id === capability && item.status === 'unsupported')
  );
  return {
    status: explicitlyUnsupported || unhandledMissing.length > 0
      ? 'unsupported'
      : missing.length > 0 ? 'partial' : 'supported',
    requiredCapabilities: [...required].sort(),
    missingCapabilities: missing.sort(),
    fallbacks,
  };
}

/** Validate one character's orthogonal state layers, movement, animation and physics contract. */
export function analyzeCharacterProfile(
  character: CharacterProfile,
  runtime: RuntimeTarget,
  availableCapabilities?: string[]
): CharacterIntelligenceReport {
  const diagnostics: CharacterDiagnostic[] = [];
  if (!character.id.trim()) add(diagnostics, 'error', 'character.id.required', 'id', 'Character id is required.');
  const stateGraph = validateStateGraph(character, diagnostics);
  const movement = validateMovement(character, diagnostics);
  const animation = validateAnimation(character, diagnostics);
  const physicsValid = validatePhysicsProfile(character.physics, diagnostics);
  const runtimeAssessment = assessRuntimePhysics(character.physics, runtime, availableCapabilities);
  if (runtimeAssessment.status === 'unsupported') add(diagnostics, 'error', 'physics.runtime.unsupported', 'physics', 'Selected physics profile requires runtime capabilities that are unavailable.');
  if (runtimeAssessment.status === 'partial') add(diagnostics, 'warning', 'physics.runtime.partial', 'physics', 'Some physics capabilities are unavailable; use an explicit fallback or revise the profile.');
  return {
    schemaVersion: CHARACTER_INTELLIGENCE_SCHEMA,
    valid: physicsValid && !diagnostics.some((item) => item.severity === 'error'),
    stateGraph,
    movement,
    animation,
    physics: { valid: physicsValid, runtime: runtimeAssessment },
    diagnostics,
  };
}

export function analyzeCharactersForRuntime(
  dna: UniversalGameDNA,
  availableCapabilities?: string[]
): CharacterIntelligenceReport[] {
  return dna.characters.map((character) => analyzeCharacterProfile(character, dna.runtime, availableCapabilities));
}
