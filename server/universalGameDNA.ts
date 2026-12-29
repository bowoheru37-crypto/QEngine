/**
 * Universal Game DNA: QEngine-owned, versioned, compositional game specification.
 *
 * This contract is deliberately independent of any specific genre, renderer, provider,
 * embedding model, or runtime. Optional capabilities stay explicit; this file validates
 * data contracts and does not claim to execute a game or provide learned semantics.
 */
export const UNIVERSAL_GAME_DNA_SCHEMA = 'qengine.universal-game-dna/v1' as const;
export const UNIVERSAL_GAME_DNA_VERSION = 1 as const;

export type JsonScalar = string | number | boolean | null;
export type JsonValue = JsonScalar | JsonValue[] | { [key: string]: JsonValue };
export type CameraProjection = 'perspective' | 'orthographic' | 'hybrid' | 'unspecified';
export type CameraView = 'first-person' | 'third-person' | 'top-down' | 'isometric' | 'side-view' | 'fixed' | 'free' | 'hybrid' | 'unspecified';
export type MovementMode = 'grounded' | 'airborne' | 'climbing' | 'swimming' | 'flying' | 'sliding' | 'crouching' | 'combat' | 'interaction' | 'custom';
export type RuntimeCapabilityStatus = 'required' | 'preferred' | 'optional' | 'unsupported';

export interface ConceptLock {
  id: string;
  path: string;
  value: JsonValue;
  strength: 'hard' | 'soft';
  reason?: string;
}
export interface WeightedTag { id: string; weight: number; }
export interface FeatureAxis { id: string; value: number; min?: number; max?: number; }
export interface SemanticRepresentation {
  provider: string;
  model: string;
  modelVersion?: string;
  dimensions: number;
  vector: number[];
  normalized: boolean;
  sourceChecksum: string;
}
export interface Provenance {
  source: 'user' | 'import' | 'agent' | 'template' | 'migration';
  sourceChecksum: string;
  createdAt?: string;
  analyzer: { id: string; version: string; mode: 'heuristic' | 'learned' | 'manual' };
  seed?: number;
  semanticRepresentation?: SemanticRepresentation;
}
export interface CameraProfile {
  view: CameraView;
  projection: CameraProjection;
  fov?: number;
  follow?: 'none' | 'target' | 'spring' | 'rail' | 'scripted';
  behaviors?: string[];
  smoothing?: number;
  lookAhead?: number;
  collisionAvoidance?: boolean;
  occlusionHandling?: boolean;
  shakeIntensity?: number;
  zoomRange?: [number, number];
}
export interface ArtDirection {
  style: WeightedTag[];
  rendering?: WeightedTag[];
  palette?: string[];
  lighting?: string[];
  materials?: string[];
  visualHierarchy?: string[];
  consistencyNotes?: string[];
  modelDimensions?: Array<{ id: string; role: string; dimension: '2D' | '2.5D' | '3D' | 'mixed' }>;
}
export type PresentationChannel = 'camera' | 'music' | 'ambience' | 'sound-effect' | 'voice' | 'vfx' | 'lighting';
export interface PresentationCue {
  channel: PresentationChannel;
  action: string;
  intensity?: number;
  durationMs?: number;
}
export interface CrossModalEvent {
  id: string;
  trigger: string;
  cues: PresentationCue[];
}
export interface AudioVisualProfile {
  music?: { mood?: WeightedTag[]; adaptiveLayers?: boolean; references?: string[] };
  ambience?: string[];
  soundEffects?: string[];
  voice?: { enabled: boolean; style?: string; localization?: string[] };
  spatialAudio?: 'none' | 'stereo' | 'positional' | 'binaural';
  vfx?: WeightedTag[];
  synchronizationEvents?: string[];
  /** Typed cross-modal cue contract; descriptive until a runtime adapter executes it. */
  events?: CrossModalEvent[];
}
export interface MovementProfile {
  modes: MovementMode[];
  parameters?: Record<string, number>;
  transitionRules?: Array<{ from: MovementMode; to: MovementMode; guard?: string; priority?: number; interruptible?: boolean }>;
}
export interface CharacterState {
  id: string;
  layer: 'locomotion' | 'action' | 'condition' | 'equipment' | 'custom';
  parentId?: string;
  initial?: boolean;
  tags?: string[];
}
export interface CharacterProfile {
  id: string;
  role?: string;
  archetype?: string;
  modelDimension?: '2D' | '2.5D' | '3D' | 'mixed';
  traits?: WeightedTag[];
  movement?: MovementProfile;
  states?: CharacterState[];
  stateTransitions?: Array<{ from: string; to: string; event: string; guard?: string; priority?: number }>;
  animation?: { rig?: string; style?: string; capabilities?: string[]; eventBindings?: Array<{ event: string; clip: string }> };
  physics?: PhysicsProfile;
}
export interface PhysicsProfile {
  mode: 'arcade' | 'kinematic' | 'rigid-body' | 'custom' | 'unspecified';
  gravity?: number;
  acceleration?: number;
  friction?: number;
  airControl?: number;
  mass?: number;
  collision?: 'AABB' | 'circle' | 'capsule' | 'mesh' | 'custom';
  determinism?: 'strict' | 'best-effort' | 'not-required';
  surfaceResponses?: Record<string, number>;
}
export interface MechanicNode {
  id: string;
  type: string;
  inputs?: string[];
  outputs?: string[];
  parameters?: Record<string, JsonValue>;
}
export interface MechanicEdge { from: string; to: string; event?: string; }
export interface WorldSimulationSystem {
  id: string;
  kind: 'weather' | 'day-night' | 'ecosystem' | 'economy' | 'quest' | 'hazard' | 'custom';
  update: 'event' | 'tick' | 'on-demand';
  enabled: boolean;
  priority?: number;
  dependencies?: string[];
  stateKeys?: string[];
}
export interface WorldSimulationProfile {
  mode: 'static' | 'rule-based' | 'event-driven' | 'continuous' | 'hybrid' | 'unspecified';
  timeModel?: 'real-time' | 'turn-based' | 'tick-based' | 'paused' | 'hybrid';
  tickRateHz?: number;
  determinism?: 'strict' | 'best-effort' | 'not-required';
  systems?: WorldSimulationSystem[];
}
export interface GameSceneProfile {
  id: string;
  name: string;
  purpose?: string;
  environment?: string;
  dimension?: '2D' | '2.5D' | '3D' | 'mixed';
  lighting?: string[];
  ambience?: string[];
  entryConditions?: string[];
  exitConditions?: string[];
  transitions?: string[];
}
export interface GameWorldProfile {
  setting?: string;
  themes?: string[];
  scenes?: GameSceneProfile[];
  spatialScale?: 'room' | 'level' | 'region' | 'open-world' | 'abstract';
  simulation?: WorldSimulationProfile;
}
export interface GameplayProfile {
  coreLoop?: string[];
  goals?: string[];
  feedback?: string[];
  rewards?: string[];
  failureRecovery?: string[];
  mechanics: MechanicNode[];
  mechanicEdges?: MechanicEdge[];
  progression?: { tracks?: string[]; unlockRules?: string[]; difficultyCurve?: FeatureAxis[] };
}
export interface AIProfile {
  id: string;
  actor: 'enemy' | 'npc' | 'companion' | 'wildlife' | 'director' | 'world' | 'custom';
  approach: 'fsm' | 'hfsm' | 'behavior-tree' | 'utility' | 'goap' | 'scripted' | 'provider-assisted';
  perception?: string[];
  memory?: { scope: 'none' | 'local' | 'session' | 'persistent'; capacity?: number };
  planningBudgetMs?: number;
  fallback?: string;
}
export interface InterfaceProfile {
  hud?: Array<{ id: string; purpose: string; priority: number; context?: string; adaptive?: boolean }>;
  surfaces?: Array<{ id: string; purpose: string; modal?: boolean }>;
  input?: Array<{ action: string; devices: Array<'keyboard' | 'pointer' | 'touch' | 'gamepad' | 'voice' | 'virtual'>; bindings?: string[] }>;
  output?: Array<{ channel: 'audio' | 'voice' | 'haptics' | 'visual'; action: string }>;
  accessibility?: {
    reducedMotion?: boolean; highContrast?: boolean; scalableText?: boolean;
    remappableInput?: boolean; captions?: boolean; colorIndependentSignals?: boolean;
    focusNavigation?: boolean; screenReaderLabels?: boolean;
  };
  layout?: {
    responsive?: boolean;
    safeAreaInsets?: boolean;
    minTapTargetPx?: number;
    breakpoints?: number[];
  };
}
export interface RuntimeTarget {
  platform: 'web' | 'pwa' | 'desktop' | 'mobile' | 'console' | 'unspecified';
  dimension: '2D' | '2.5D' | '3D' | 'mixed' | 'unspecified';
  renderer?: string;
  capabilities: Array<{ id: string; status: RuntimeCapabilityStatus; fallback?: string }>;
  performance?: { targetFps?: number; maxInitialBundleKb?: number; qualityPreset?: string };
}
export interface UniversalGameDNA {
  schema: typeof UNIVERSAL_GAME_DNA_SCHEMA;
  version: typeof UNIVERSAL_GAME_DNA_VERSION;
  identity: { id: string; name: string; summary?: string; pillars: string[]; locks: ConceptLock[] };
  experience: {
    genres: WeightedTag[];
    moods: WeightedTag[];
    axes: FeatureAxis[];
    pacing?: 'slow' | 'moderate' | 'fast' | 'variable';
    playerAgency?: number;
    challenge?: number;
  };
  world: GameWorldProfile;
  camera: CameraProfile;
  art: ArtDirection;
  audioVisual: AudioVisualProfile;
  characters: CharacterProfile[];
  gameplay: GameplayProfile;
  ai: AIProfile[];
  interface: InterfaceProfile;
  runtime: RuntimeTarget;
  provenance: Provenance;
}

export interface DNAValidationIssue { path: string; code: string; message: string; }
export interface DNAValidationResult { valid: boolean; issues: DNAValidationIssue[]; }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const uniqueIds = (items: unknown[]): boolean => {
  const ids = items.map((item) => isRecord(item) ? item.id : undefined);
  return ids.every(isNonEmptyString) && new Set(ids).size === ids.length;
};

/** Detect dependency cycles without recursion so imported graphs cannot exhaust the JS call stack. */
function hasDirectedCycle(nodes: string[], dependencies: Map<string, string[]>): boolean {
  // Kahn's algorithm: process nodes with no incoming dependency edges.
  // The queue uses a cursor rather than Array.shift() to keep this O(V + E).
  const indegree = new Map(nodes.map((node) => [node, 0]));
  for (const node of nodes) {
    for (const dependency of dependencies.get(node) ?? []) {
      if (indegree.has(dependency)) indegree.set(dependency, (indegree.get(dependency) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [node, degree] of indegree) if (degree === 0) queue.push(node);

  let processed = 0;
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const node = queue[cursor]!;
    processed += 1;
    for (const dependency of dependencies.get(node) ?? []) {
      const degree = indegree.get(dependency);
      if (degree === undefined) continue;
      const nextDegree = degree - 1;
      indegree.set(dependency, nextDegree);
      if (nextDegree === 0) queue.push(dependency);
    }
  }
  return processed !== nodes.length;
}

/** Validate canonical structure, numeric bounds, identity, references and graph integrity. */
export function validateUniversalGameDNA(value: unknown): DNAValidationResult {
  const issues: DNAValidationIssue[] = [];
  const add = (path: string, code: string, message: string) => issues.push({ path, code, message });
  if (!isRecord(value)) return { valid: false, issues: [{ path: '$', code: 'object.required', message: 'Game DNA must be an object.' }] };
  if (value.schema !== UNIVERSAL_GAME_DNA_SCHEMA) add('schema', 'schema.unsupported', 'Unsupported Game DNA schema.');
  if (value.version !== UNIVERSAL_GAME_DNA_VERSION) add('version', 'version.unsupported', 'Unsupported Game DNA version; migrate before use.');

  const identity = value.identity;
  if (!isRecord(identity)) add('identity', 'identity.required', 'Identity object is required.');
  else {
    for (const key of ['id', 'name'] as const) if (!isNonEmptyString(identity[key])) add(`identity.${key}`, 'string.required', 'A non-empty value is required.');
    if (!Array.isArray(identity.pillars) || identity.pillars.some((item) => !isNonEmptyString(item))) add('identity.pillars', 'array.strings', 'Pillars must be an array of non-empty strings.');
    if (!Array.isArray(identity.locks)) add('identity.locks', 'array.required', 'Concept locks must be an array.');
    else {
      if (!uniqueIds(identity.locks)) add('identity.locks', 'lock.ids.invalid', 'Concept lock ids must be unique and non-empty.');
      identity.locks.forEach((lock, index) => {
      if (!isRecord(lock) || !isNonEmptyString(lock.id) || !isNonEmptyString(lock.path) || !('value' in lock) || !['hard', 'soft'].includes(String(lock.strength))) {
        add(`identity.locks[${index}]`, 'lock.invalid', 'Each lock needs id, path, value and hard/soft strength.');
      }
      });
    }
  }

  const experience = value.experience;
  if (!isRecord(experience)) add('experience', 'experience.required', 'Experience profile is required.');
  else {
    for (const key of ['genres', 'moods'] as const) {
      if (!Array.isArray(experience[key])) add(`experience.${key}`, 'array.required', 'Expected an array.');
      else {
        const entries = experience[key] as unknown[];
        if (!uniqueIds(entries)) add(`experience.${key}`, 'tag.ids.invalid', 'Tag ids must be unique and non-empty.');
        entries.forEach((entry, index) => {
          if (!isRecord(entry) || !isNonEmptyString(entry.id)) {
            add(`experience.${key}[${index}]`, 'tag.invalid', 'Each tag requires a non-empty id.');
          }
          if (isRecord(entry) && (!isFiniteNumber(entry.weight) || entry.weight < 0 || entry.weight > 1)) {
            add(`experience.${key}[${index}].weight`, 'number.range', 'Weight must be a finite number between 0 and 1.');
          }
        });
      }
    }
    if (!Array.isArray(experience.axes)) add('experience.axes', 'array.required', 'Expected an array.');
    else {
      const axes = experience.axes as unknown[];
      if (!uniqueIds(axes)) add('experience.axes', 'axis.ids.invalid', 'Feature axis ids must be unique and non-empty.');
      axes.forEach((entry, index) => {
        if (!isRecord(entry) || !isNonEmptyString(entry.id) || !isFiniteNumber(entry.value)) {
          add(`experience.axes[${index}]`, 'axis.invalid', 'Each feature axis requires an id and finite value.');
          return;
        }
        if (entry.value < -1 || entry.value > 1) add(`experience.axes[${index}].value`, 'number.range', 'Axis value must be between -1 and 1.');
        if (entry.min !== undefined && !isFiniteNumber(entry.min)) add(`experience.axes[${index}].min`, 'number.finite', 'Axis minimum must be finite.');
        if (entry.max !== undefined && !isFiniteNumber(entry.max)) add(`experience.axes[${index}].max`, 'number.finite', 'Axis maximum must be finite.');
        const min = entry.min === undefined ? -1 : entry.min;
        const max = entry.max === undefined ? 1 : entry.max;
        if (isFiniteNumber(min) && isFiniteNumber(max) && min >= max) add(`experience.axes[${index}]`, 'axis.bounds.invalid', 'Axis minimum must be lower than its maximum.');
        else if (isFiniteNumber(min) && isFiniteNumber(max) && (entry.value < min || entry.value > max)) add(`experience.axes[${index}].value`, 'axis.value.out_of_bounds', 'Axis value must stay within its declared bounds.');
      });
    }
    for (const key of ['playerAgency', 'challenge'] as const) if (experience[key] !== undefined && (!isFiniteNumber(experience[key]) || experience[key] < 0 || experience[key] > 1)) add(`experience.${key}`, 'number.range', 'Expected a normalized value from 0 to 1.');
  }

  const camera = value.camera;
  if (!isRecord(camera)) add('camera', 'camera.required', 'Camera profile is required.');
  else {
    if (!['first-person', 'third-person', 'top-down', 'isometric', 'side-view', 'fixed', 'free', 'hybrid', 'unspecified'].includes(String(camera.view))) add('camera.view', 'camera.view.invalid', 'Unsupported camera view.');
    if (!['perspective', 'orthographic', 'hybrid', 'unspecified'].includes(String(camera.projection))) add('camera.projection', 'camera.projection.invalid', 'Unsupported camera projection.');
    if (camera.behaviors !== undefined && (!Array.isArray(camera.behaviors) || camera.behaviors.some((item) => !isNonEmptyString(item)))) add('camera.behaviors', 'camera.behaviors.invalid', 'Camera behaviors must be an array of non-empty strings.');
    if (camera.fov !== undefined && (!isFiniteNumber(camera.fov) || camera.fov <= 0 || camera.fov >= 180)) add('camera.fov', 'number.range', 'FOV must be greater than 0 and less than 180 degrees.');
    if (camera.zoomRange !== undefined && (!Array.isArray(camera.zoomRange) || camera.zoomRange.length !== 2 || !camera.zoomRange.every(isFiniteNumber) || camera.zoomRange[0] > camera.zoomRange[1])) add('camera.zoomRange', 'range.invalid', 'Zoom range must be an ordered pair of finite numbers.');
  }

  if (!isRecord(value.world)) add('world', 'world.required', 'World profile is required.');
  else {
    if (value.world.scenes !== undefined) {
      if (!Array.isArray(value.world.scenes) || value.world.scenes.length > 128) {
        add('world.scenes', 'world.scenes.limit', 'World scenes must be an array of at most 128 entries.');
      } else {
        const scenes = value.world.scenes as unknown[];
        if (!uniqueIds(scenes)) add('world.scenes', 'world.scenes.ids.invalid', 'Scene ids must be unique and non-empty.');
        const sceneIds = new Set(scenes.filter(isRecord).map((scene) => String(scene.id)));
        scenes.forEach((scene, index) => {
          const path = `world.scenes[${index}]`;
          if (!isRecord(scene) || !isNonEmptyString(scene.id) || !isNonEmptyString(scene.name)) {
            add(path, 'world.scene.invalid', 'Each scene requires a stable id and name.');
          } else {
            if (scene.dimension !== undefined && !['2D', '2.5D', '3D', 'mixed'].includes(String(scene.dimension))) {
              add(`${path}.dimension`, 'world.scene.dimension.invalid', 'Scene dimension must be 2D, 2.5D, 3D or mixed.');
            }
            if (scene.transitions !== undefined && (!Array.isArray(scene.transitions) || scene.transitions.some((target) => !isNonEmptyString(target)))) {
              add(`${path}.transitions`, 'world.scene.transitions.invalid', 'Scene transitions must be an array of scene ids.');
            } else if (Array.isArray(scene.transitions)) {
              scene.transitions.forEach((target) => {
                if (!sceneIds.has(String(target))) add(`${path}.transitions`, 'world.scene.transition.reference.invalid', 'Scene transitions must reference declared scenes.');
              });
            }
          }
        });
      }
    }
    if (value.world.simulation !== undefined) {
    const simulation = value.world.simulation;
    if (!isRecord(simulation) || !['static', 'rule-based', 'event-driven', 'continuous', 'hybrid', 'unspecified'].includes(String(simulation.mode))) {
      add('world.simulation.mode', 'world.simulation.mode.invalid', 'A supported world simulation mode is required.');
    } else {
      if (simulation.tickRateHz !== undefined && (!isFiniteNumber(simulation.tickRateHz) || simulation.tickRateHz <= 0 || simulation.tickRateHz > 1000)) add('world.simulation.tickRateHz', 'number.range', 'Tick rate must be in the range (0, 1000].');
      if (simulation.systems !== undefined && !Array.isArray(simulation.systems)) add('world.simulation.systems', 'array.required', 'World systems must be an array.');
      else if (Array.isArray(simulation.systems)) {
        const systems = simulation.systems as unknown[];
        if (!uniqueIds(systems)) add('world.simulation.systems', 'world.system.ids.invalid', 'World system ids must be unique and non-empty.');
        const systemIds = new Set(systems.filter(isRecord).map((system) => String(system.id)));
        const dependencyGraph = new Map<string, string[]>();
        systems.forEach((system, index) => {
          if (!isRecord(system) || !['weather', 'day-night', 'ecosystem', 'economy', 'quest', 'hazard', 'custom'].includes(String(system.kind)) || !['event', 'tick', 'on-demand'].includes(String(system.update)) || typeof system.enabled !== 'boolean') {
            add(`world.simulation.systems[${index}]`, 'world.system.invalid', 'World systems require a supported kind/update mode and enabled flag.');
          }
          if (isRecord(system)) {
            if (system.dependencies !== undefined && (!Array.isArray(system.dependencies) || system.dependencies.some((dependency) => !isNonEmptyString(dependency)))) {
              add(`world.simulation.systems[${index}].dependencies`, 'world.system.dependencies.invalid', 'Dependencies must be an array of non-empty system ids.');
            } else if (Array.isArray(system.dependencies)) {
              const dependencies = system.dependencies as string[];
              if (new Set(dependencies).size !== dependencies.length) add(`world.simulation.systems[${index}].dependencies`, 'world.system.dependency.duplicate', 'A system cannot declare the same dependency more than once.');
              dependencies.forEach((dependency) => {
                if (!systemIds.has(dependency)) add(`world.simulation.systems[${index}].dependencies`, 'world.system.dependency.invalid', 'System dependencies must reference declared systems.');
                if (dependency === system.id) add(`world.simulation.systems[${index}].dependencies`, 'world.system.dependency.self', 'A system cannot depend on itself.');
              });
              dependencyGraph.set(String(system.id), dependencies.filter((dependency) => systemIds.has(dependency)));
            }
          }
          if (isRecord(system) && system.priority !== undefined && (!isFiniteNumber(system.priority) || system.priority < 0)) add(`world.simulation.systems[${index}].priority`, 'number.range', 'System priority must be finite and non-negative.');
        });
        if (hasDirectedCycle([...systemIds], dependencyGraph)) add('world.simulation.systems', 'world.system.dependency.cycle', 'World system dependencies must form an acyclic graph.');
      }
    }
    }
  }
  if (!isRecord(value.art) || !Array.isArray(value.art.style)) add('art.style', 'art.required', 'Art direction must include a style array.');
  else {
    if (!uniqueIds(value.art.style)) add('art.style', 'art.style.ids.invalid', 'Art style ids must be unique and non-empty.');
    value.art.style.forEach((style, index) => {
      if (!isRecord(style) || !isNonEmptyString(style.id) || !isFiniteNumber(style.weight) || style.weight < 0 || style.weight > 1) {
        add(`art.style[${index}]`, 'art.style.invalid', 'Art styles require a unique id and a finite weight between 0 and 1.');
      }
    });
    if (value.art.modelDimensions !== undefined) {
      if (!Array.isArray(value.art.modelDimensions) || !uniqueIds(value.art.modelDimensions)) {
        add('art.modelDimensions', 'art.model_dimensions.invalid', 'Model dimension entries require unique ids.');
      } else {
        value.art.modelDimensions.forEach((model, index) => {
          if (!isRecord(model) || !isNonEmptyString(model.id) || !isNonEmptyString(model.role) ||
            !['2D', '2.5D', '3D', 'mixed'].includes(String(model.dimension))) {
            add(`art.modelDimensions[${index}]`, 'art.model_dimension.invalid', 'Each model dimension requires an id, role and supported dimension.');
          }
        });
      }
    }
    if (value.art.rendering !== undefined && (!Array.isArray(value.art.rendering) || !uniqueIds(value.art.rendering))) {
      add('art.rendering', 'art.rendering.invalid', 'Rendering tags must be an array with unique, non-empty ids.');
    }
  }
  if (!isRecord(value.audioVisual)) add('audioVisual', 'audioVisual.required', 'Audio-visual profile is required.');
  else if (value.audioVisual.events !== undefined) {
    if (!Array.isArray(value.audioVisual.events)) {
      add('audioVisual.events', 'audioVisual.events.required', 'Cross-modal events must be an array.');
    } else {
      const events = value.audioVisual.events as unknown[];
      if (events.length > 64) add('audioVisual.events', 'audioVisual.events.limit', 'At most 64 cross-modal events are allowed.');
      if (!uniqueIds(events)) add('audioVisual.events', 'audioVisual.event.ids.invalid', 'Cross-modal event ids must be unique and non-empty.');
      const channels = ['camera', 'music', 'ambience', 'sound-effect', 'voice', 'vfx', 'lighting'];
      events.forEach((event, eventIndex) => {
        const path = `audioVisual.events[${eventIndex}]`;
        if (!isRecord(event) || !isNonEmptyString(event.id) || !isNonEmptyString(event.trigger) || event.trigger.length > 160 || !Array.isArray(event.cues) || event.cues.length === 0 || event.cues.length > 16) {
          add(path, 'audioVisual.event.invalid', 'Each event requires an id, bounded trigger and 1–16 cues.');
          return;
        }
        event.cues.forEach((cue, cueIndex) => {
          const cuePath = `${path}.cues[${cueIndex}]`;
          if (!isRecord(cue) || !channels.includes(String(cue.channel)) || !isNonEmptyString(cue.action) || cue.action.length > 160) {
            add(cuePath, 'audioVisual.cue.invalid', 'Each cue requires a supported channel and bounded action.');
            return;
          }
          if (cue.intensity !== undefined && (!isFiniteNumber(cue.intensity) || cue.intensity < 0 || cue.intensity > 1)) {
            add(`${cuePath}.intensity`, 'number.range', 'Cue intensity must be between 0 and 1.');
          }
          if (cue.durationMs !== undefined && (!isFiniteNumber(cue.durationMs) || !Number.isInteger(cue.durationMs) || cue.durationMs < 0 || cue.durationMs > 60_000)) {
            add(`${cuePath}.durationMs`, 'number.range', 'Cue duration must be an integer between 0 and 60000 milliseconds.');
          }
        });
      });
    }
  }

  if (!Array.isArray(value.characters)) add('characters', 'array.required', 'Characters must be an array.');
  else value.characters.forEach((character, index) => {
    const path = `characters[${index}]`;
    if (!isRecord(character) || !isNonEmptyString(character.id)) add(path, 'character.invalid', 'Each character needs a stable id.');
    else {
      if (character.modelDimension !== undefined && !['2D', '2.5D', '3D', 'mixed'].includes(String(character.modelDimension))) add(`${path}.modelDimension`, 'character.model_dimension.invalid', 'Character model dimension must be 2D, 2.5D, 3D or mixed.');
      if (Array.isArray(character.states)) {
        if (!uniqueIds(character.states)) add(`${path}.states`, 'state.ids.invalid', 'State ids must be unique and non-empty.');
        const states = new Set(character.states.filter(isRecord).map((state) => String(state.id)));
        if (Array.isArray(character.stateTransitions)) character.stateTransitions.forEach((transition, transitionIndex) => {
          if (!isRecord(transition) || !states.has(String(transition.from)) || !states.has(String(transition.to))) add(`${path}.stateTransitions[${transitionIndex}]`, 'state.reference.invalid', 'Transitions must reference existing states.');
        });
      }
      if (isRecord(character.movement) && Array.isArray(character.movement.modes)) {
        const modes = character.movement.modes;
        if (new Set(modes).size !== modes.length || modes.some((mode) => !['grounded', 'airborne', 'climbing', 'swimming', 'flying', 'sliding', 'crouching', 'combat', 'interaction', 'custom'].includes(String(mode)))) add(`${path}.movement.modes`, 'movement.modes.invalid', 'Movement modes must be unique supported values.');
      }
      if (isRecord(character.physics)) for (const [key, number] of Object.entries(character.physics)) {
        if (['gravity', 'acceleration', 'friction', 'airControl', 'mass'].includes(key) && number !== undefined && !isFiniteNumber(number)) add(`${path}.physics.${key}`, 'number.finite', 'Physics values must be finite numbers.');
      }
    }
  });

  const gameplay = value.gameplay;
  if (!isRecord(gameplay) || !Array.isArray(gameplay.mechanics)) add('gameplay.mechanics', 'mechanics.required', 'Gameplay requires a mechanics array.');
  else {
    const mechanics = gameplay.mechanics as unknown[];
    if (!uniqueIds(mechanics)) add('gameplay.mechanics', 'mechanic.ids.invalid', 'Mechanic ids must be unique and non-empty.');
    const ids = new Set(mechanics.filter(isRecord).map((node) => String(node.id)));
    mechanics.forEach((node, index) => {
      if (!isRecord(node) || !isNonEmptyString(node.id) || !isNonEmptyString(node.type)) {
        add(`gameplay.mechanics[${index}]`, 'mechanic.node.invalid', 'Each mechanic requires a non-empty id and type.');
        return;
      }
      for (const key of ['inputs', 'outputs'] as const) {
        if (node[key] !== undefined && (!Array.isArray(node[key]) || node[key].some((port) => !isNonEmptyString(port)))) {
          add(`gameplay.mechanics[${index}].${key}`, 'mechanic.ports.invalid', 'Mechanic ports must be arrays of non-empty strings.');
        }
      }
    });
    if (gameplay.mechanicEdges !== undefined && !Array.isArray(gameplay.mechanicEdges)) {
      add('gameplay.mechanicEdges', 'mechanic.edges.invalid', 'Mechanic edges must be an array when supplied.');
    } else if (Array.isArray(gameplay.mechanicEdges)) {
      const edgeKeys = new Set<string>();
      gameplay.mechanicEdges.forEach((edge, index) => {
        if (!isRecord(edge) || !isNonEmptyString(edge.from) || !isNonEmptyString(edge.to) ||
          (edge.event !== undefined && !isNonEmptyString(edge.event))) {
          add(`gameplay.mechanicEdges[${index}]`, 'mechanic.edge.invalid', 'Each mechanic edge requires source and target ids and an optional non-empty event.');
          return;
        }
        if (!ids.has(edge.from) || !ids.has(edge.to)) add(`gameplay.mechanicEdges[${index}]`, 'mechanic.reference.invalid', 'Mechanic edges must reference existing nodes.');
        const edgeKey = JSON.stringify([edge.from, edge.to, edge.event ?? null]);
        if (edgeKeys.has(edgeKey)) add(`gameplay.mechanicEdges[${index}]`, 'mechanic.edge.duplicate', 'Duplicate mechanic edges are not allowed.');
        edgeKeys.add(edgeKey);
      });
    }
    // Deliberately do not reject cycles here: feedback loops are valid gameplay mechanics.
  }

  if (!Array.isArray(value.ai)) add('ai', 'array.required', 'AI profiles must be an array.');
  else {
    const aiProfiles = value.ai as unknown[];
    if (!uniqueIds(aiProfiles)) add('ai', 'ai.ids.invalid', 'AI profile ids must be unique and non-empty.');
    const actors = ['enemy', 'npc', 'companion', 'wildlife', 'director', 'world', 'custom'];
    const approaches = ['fsm', 'hfsm', 'behavior-tree', 'utility', 'goap', 'scripted', 'provider-assisted'];
    const memoryScopes = ['none', 'local', 'session', 'persistent'];
    aiProfiles.forEach((profile, index) => {
      const path = `ai[${index}]`;
      if (!isRecord(profile)) {
        add(path, 'ai.profile.invalid', 'Each AI profile must be an object.');
        return;
      }
      if (!isNonEmptyString(profile.id) || !actors.includes(String(profile.actor)) || !approaches.includes(String(profile.approach))) {
        add(path, 'ai.profile.invalid', 'Each AI profile requires an id, supported actor and supported approach.');
      }
      if (profile.perception !== undefined && (!Array.isArray(profile.perception) || profile.perception.some((item) => !isNonEmptyString(item)))) {
        add(`${path}.perception`, 'ai.perception.invalid', 'Perception must be an array of non-empty strings.');
      }
      if (profile.memory !== undefined) {
        if (!isRecord(profile.memory)) {
          add(`${path}.memory`, 'ai.memory.invalid', 'AI memory must be an object with a supported scope.');
        } else {
          if (!memoryScopes.includes(String(profile.memory.scope))) {
            add(`${path}.memory.scope`, 'ai.memory.scope.invalid', 'AI memory requires a supported scope.');
          }
          if (profile.memory.capacity !== undefined && (!Number.isInteger(profile.memory.capacity) || (profile.memory.capacity as number) < 0)) {
            add(`${path}.memory.capacity`, 'number.range', 'AI memory capacity must be a non-negative integer.');
          }
        }
      }
      if (profile.planningBudgetMs !== undefined && (!isFiniteNumber(profile.planningBudgetMs) || profile.planningBudgetMs < 0)) {
        add(`${path}.planningBudgetMs`, 'number.range', 'AI planning budget must be finite and non-negative.');
      }
      if (profile.fallback !== undefined && !isNonEmptyString(profile.fallback)) {
        add(`${path}.fallback`, 'ai.fallback.invalid', 'AI fallback must be a non-empty string when supplied.');
      }
    });
  }
  if (!isRecord(value.interface)) add('interface', 'interface.required', 'Interface profile is required.');
  else {
    if (value.interface.input !== undefined) {
      const devices = ['keyboard', 'pointer', 'touch', 'gamepad', 'voice', 'virtual'];
      if (!Array.isArray(value.interface.input)) add('interface.input', 'interface.input.invalid', 'Input bindings must be an array.');
      else value.interface.input.forEach((binding, index) => {
        if (!isRecord(binding) || !isNonEmptyString(binding.action) || !Array.isArray(binding.devices) ||
          binding.devices.length === 0 || binding.devices.some((device) => !devices.includes(String(device))) ||
          (binding.bindings !== undefined && (!Array.isArray(binding.bindings) || binding.bindings.some((item) => !isNonEmptyString(item))))) {
          add(`interface.input[${index}]`, 'interface.input.binding.invalid', 'Each input binding requires an action and supported devices.');
        }
      });
    }
    if (value.interface.output !== undefined) {
      const channels = ['audio', 'voice', 'haptics', 'visual'];
      if (!Array.isArray(value.interface.output)) add('interface.output', 'interface.output.invalid', 'Output channels must be an array.');
      else value.interface.output.forEach((output, index) => {
        if (!isRecord(output) || !channels.includes(String(output.channel)) || !isNonEmptyString(output.action)) {
          add(`interface.output[${index}]`, 'interface.output.channel.invalid', 'Each output channel requires a supported channel and action.');
        }
      });
    }
  }
  if (!isRecord(value.runtime)) add('runtime', 'runtime.required', 'Runtime target is required.');
  else {
    if (!['web', 'pwa', 'desktop', 'mobile', 'console', 'unspecified'].includes(String(value.runtime.platform))) add('runtime.platform', 'runtime.platform.invalid', 'Unsupported runtime platform.');
    if (!['2D', '2.5D', '3D', 'mixed', 'unspecified'].includes(String(value.runtime.dimension))) add('runtime.dimension', 'runtime.dimension.invalid', 'Unsupported runtime dimension.');
    if (!Array.isArray(value.runtime.capabilities)) add('runtime.capabilities', 'array.required', 'Runtime capabilities must be declared as an array.');
    else {
      const capabilities = value.runtime.capabilities as unknown[];
      if (!uniqueIds(capabilities)) add('runtime.capabilities', 'runtime.capabilities.ids.invalid', 'Runtime capability ids must be unique and non-empty.');
      capabilities.forEach((capability, index) => {
        if (!isRecord(capability) || !['required', 'preferred', 'optional', 'unsupported'].includes(String(capability.status))) add(`runtime.capabilities[${index}]`, 'runtime.capability.invalid', 'Each capability requires an id and supported status.');
        if (isRecord(capability) && capability.fallback !== undefined && !isNonEmptyString(capability.fallback)) add(`runtime.capabilities[${index}].fallback`, 'runtime.capability.fallback.invalid', 'Capability fallback must be a non-empty string when supplied.');
      });
    }
    if (isRecord(value.runtime.performance)) {
      if (value.runtime.performance.targetFps !== undefined && (!isFiniteNumber(value.runtime.performance.targetFps) || value.runtime.performance.targetFps <= 0 || value.runtime.performance.targetFps > 1000)) add('runtime.performance.targetFps', 'number.range', 'Target FPS must be in the range (0, 1000].');
      if (value.runtime.performance.maxInitialBundleKb !== undefined && (!isFiniteNumber(value.runtime.performance.maxInitialBundleKb) || value.runtime.performance.maxInitialBundleKb <= 0)) add('runtime.performance.maxInitialBundleKb', 'number.range', 'Initial bundle budget must be a positive finite number.');
    }
  }

  const provenance = value.provenance;
  if (!isRecord(provenance)) add('provenance', 'provenance.required', 'Provenance is required.');
  else {
    if (!['user', 'import', 'agent', 'template', 'migration'].includes(String(provenance.source))) add('provenance.source', 'source.invalid', 'Unsupported provenance source.');
    if (!isNonEmptyString(provenance.sourceChecksum)) add('provenance.sourceChecksum', 'checksum.required', 'Source checksum is required.');
    if (!isRecord(provenance.analyzer) || !isNonEmptyString(provenance.analyzer.id) || !isNonEmptyString(provenance.analyzer.version) || !['heuristic', 'learned', 'manual'].includes(String(provenance.analyzer.mode))) add('provenance.analyzer', 'analyzer.invalid', 'Analyzer id, version and honest mode are required.');
    const semantic = provenance.semanticRepresentation;
    if (semantic !== undefined) {
      if (!isRecord(semantic) || !isNonEmptyString(semantic.provider) || !isNonEmptyString(semantic.model) ||
        !Number.isInteger(semantic.dimensions) || (semantic.dimensions as number) <= 0 || (semantic.dimensions as number) > 8192 ||
        !Array.isArray(semantic.vector) || semantic.vector.length !== semantic.dimensions ||
        !semantic.vector.every(isFiniteNumber) || typeof semantic.normalized !== 'boolean' ||
        !isNonEmptyString(semantic.sourceChecksum)) {
        add('provenance.semanticRepresentation', 'embedding.invalid', 'Embedding metadata, normalization flag and bounded vector dimensions must agree.');
      }
    }
  }

  return { valid: issues.length === 0, issues };
}

const MAX_DNA_JSON_DEPTH = 64;
const MAX_DNA_JSON_NODES = 50_000;

/** Canonicalize untrusted JSON with explicit depth/node budgets and cycle detection. */
function canonicalizeJson(
  value: unknown,
  ancestors = new Set<object>(),
  depth = 0,
  budget = { nodes: 0 },
): JsonValue {
  if (depth > MAX_DNA_JSON_DEPTH) throw new TypeError('DNA_SERIALIZATION_DEPTH_LIMIT');
  budget.nodes += 1;
  if (budget.nodes > MAX_DNA_JSON_NODES) throw new TypeError('DNA_SERIALIZATION_NODE_LIMIT');

  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('DNA_SERIALIZATION_NON_FINITE_NUMBER');
    return value;
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) throw new TypeError('DNA_SERIALIZATION_CIRCULAR_REFERENCE');
    ancestors.add(value);
    try {
      const canonical: JsonValue[] = [];
      for (let index = 0; index < value.length; index += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, index)) {
          throw new TypeError('DNA_SERIALIZATION_SPARSE_ARRAY');
        }
        canonical.push(canonicalizeJson(value[index], ancestors, depth + 1, budget));
      }
      return canonical;
    } finally {
      ancestors.delete(value);
    }
  }
  if (isRecord(value)) {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError('DNA_SERIALIZATION_NON_PLAIN_OBJECT');
    if (ancestors.has(value)) throw new TypeError('DNA_SERIALIZATION_CIRCULAR_REFERENCE');
    ancestors.add(value);
    try {
      const canonical: Record<string, JsonValue> = {};
      for (const key of Object.keys(value).sort()) {
        const entry = value[key];
        if (entry === undefined) continue;
        canonical[key] = canonicalizeJson(entry, ancestors, depth + 1, budget);
      }
      return canonical;
    } finally {
      ancestors.delete(value);
    }
  }
  throw new TypeError('DNA_SERIALIZATION_NON_JSON_VALUE');
}

/** Serialize validated Game DNA with stable object-key ordering and authored array ordering. */
export function serializeUniversalGameDNA(value: unknown): string {
  const validation = validateUniversalGameDNA(value);
  if (!validation.valid) {
    throw new TypeError(`DNA_SERIALIZATION_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  }
  const serialized = JSON.stringify(canonicalizeJson(value));
  if (serialized === undefined) throw new TypeError('DNA_SERIALIZATION_FAILED');
  return serialized;
}

/** Minimal complete seed; it intentionally makes no assumptions about a game's genre. */
export function createEmptyUniversalGameDNA(id: string, name: string, sourceChecksum: string): UniversalGameDNA {
  if (!isNonEmptyString(id) || !isNonEmptyString(name) || !isNonEmptyString(sourceChecksum)) throw new TypeError('DNA_ID_NAME_AND_CHECKSUM_REQUIRED');
  return {
    schema: UNIVERSAL_GAME_DNA_SCHEMA, version: UNIVERSAL_GAME_DNA_VERSION,
    identity: { id, name, pillars: [], locks: [] },
    experience: { genres: [], moods: [], axes: [] },
    world: {}, camera: { view: 'unspecified', projection: 'unspecified' },
    art: { style: [] }, audioVisual: {}, characters: [],
    gameplay: { mechanics: [] }, ai: [], interface: {},
    runtime: { platform: 'unspecified', dimension: 'unspecified', capabilities: [] },
    provenance: { source: 'user', sourceChecksum, analyzer: { id: 'qengine-manual', version: '1', mode: 'manual' } },
  };
}

/**
 * Recursively freeze JSON-shaped data. A WeakSet makes repeated references safe;
 * serialization validation rejects cycles and non-JSON runtime objects beforehand.
 */
function deepFreezeJson<T>(value: T, seen: WeakSet<object>): T {
  if ((typeof value !== 'object' || value === null) && typeof value !== 'function') return value;
  const target = value as object;
  if (seen.has(target)) return value;
  seen.add(target);
  for (const key of Reflect.ownKeys(target)) {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (descriptor && 'value' in descriptor) deepFreezeJson(descriptor.value, seen);
  }
  return Object.freeze(value);
}

/** Validate and recursively freeze a canonical DNA document without cloning it. */
export function freezeUniversalGameDNA(dna: UniversalGameDNA): UniversalGameDNA {
  const validation = validateUniversalGameDNA(dna);
  if (!validation.valid) {
    throw new TypeError(`DNA_FREEZE_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  }
  // Reuse the canonical JSON guard to reject cycles, non-finite values and non-plain objects.
  canonicalizeJson(dna);
  return deepFreezeJson(dna, new WeakSet<object>());
}
