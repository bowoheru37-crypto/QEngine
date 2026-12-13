import { validateUniversalGameDNA, type UniversalGameDNA } from './universalGameDNA.ts';
import { evaluateDesignCoherence } from './designIntelligence.ts';
import { analyzeCharactersForRuntime } from './characterIntelligence.ts';
import { analyzeGameplayWorld } from './gameplayIntelligence.ts';
import { analyzeInterfaceProfile } from './interfaceIntelligence.ts';

export const UNIVERSAL_GAME_ORCHESTRATION_SCHEMA = 'qengine.universal-game-orchestration/v1' as const;
export const MAX_UNIVERSAL_GAME_PROMPT_CHARS = 10_000;
export type OrchestrationStatus = 'ready' | 'needs-review' | 'blocked';
export type QualityGateStatus = 'pass' | 'warning' | 'blocked' | 'not-evaluated';
export interface OrchestrationDiagnostic {
  severity: 'info' | 'warning' | 'error';
  code: string;
  path: string;
  message: string;
}
export interface QualityGate {
  id: string;
  status: QualityGateStatus;
  diagnostics: OrchestrationDiagnostic[];
}
export interface UniversalGameOrchestrationPlan {
  schemaVersion: typeof UNIVERSAL_GAME_ORCHESTRATION_SCHEMA;
  status: OrchestrationStatus;
  canGenerate: boolean;
  requiresHumanReview: boolean;
  sourceChecksum: string | null;
  promptLength: number;
  generationPrompt: string | null;
  gates: QualityGate[];
  diagnostics: OrchestrationDiagnostic[];
  reports: {
    design: ReturnType<typeof evaluateDesignCoherence> | null;
    characters: ReturnType<typeof analyzeCharactersForRuntime> | null;
    gameplay: ReturnType<typeof analyzeGameplayWorld> | null;
    interface: ReturnType<typeof analyzeInterfaceProfile> | null;
  };
}
export interface UniversalGameOrchestrationOptions {
  availableCapabilities?: string[];
  maxPlanningBudgetMs?: number;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalize(item)]));
  }
  return value;
}
function readPath(root: unknown, path: string): unknown {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  if (!parts.length || parts.some((part) => ['__proto__', 'prototype', 'constructor'].includes(part))) return undefined;
  let current: unknown = root;
  for (const part of parts) {
    if (Array.isArray(current) && /^\d+$/.test(part)) current = current[Number(part)];
    else if (current && typeof current === 'object' && Object.hasOwn(current, part)) current = (current as Record<string, unknown>)[part];
    else return undefined;
  }
  return current;
}
function gateStatus(valid: boolean, diagnostics: OrchestrationDiagnostic[]): QualityGateStatus {
  if (!valid || diagnostics.some((item) => item.severity === 'error')) return 'blocked';
  if (diagnostics.some((item) => item.severity === 'warning')) return 'warning';
  return 'pass';
}
function createGate(id: string, status: QualityGateStatus, diagnostics: OrchestrationDiagnostic[] = []): QualityGate {
  return { id, status, diagnostics };
}
function emptyReports(): UniversalGameOrchestrationPlan['reports'] {
  return { design: null, characters: null, gameplay: null, interface: null };
}
function blockedPlan(
  sourceChecksum: string | null,
  diagnostics: OrchestrationDiagnostic[],
  gates: QualityGate[]
): UniversalGameOrchestrationPlan {
  return {
    schemaVersion: UNIVERSAL_GAME_ORCHESTRATION_SCHEMA,
    status: 'blocked',
    canGenerate: false,
    requiresHumanReview: true,
    sourceChecksum,
    promptLength: 0,
    generationPrompt: null,
    gates,
    diagnostics,
    reports: emptyReports(),
  };
}
function asDiagnostic(severity: 'info' | 'warning' | 'error', code: string, path: string, message: string): OrchestrationDiagnostic {
  return { severity, code, path, message };
}

/**
 * Compose all deterministic QEngine intelligence reports into one auditable
 * generation handoff. This does not call an AI provider or claim a playable artifact.
 */
export function orchestrateUniversalGame(
  value: unknown,
  options: UniversalGameOrchestrationOptions = {}
): UniversalGameOrchestrationPlan {
  const validation = validateUniversalGameDNA(value);
  const sourceChecksum = value && typeof value === 'object' && 'provenance' in value
    ? ((value as { provenance?: { sourceChecksum?: unknown } }).provenance?.sourceChecksum as string | undefined) ?? null
    : null;
  if (!validation.valid) {
    const diagnostics = validation.issues.map((issue) => asDiagnostic('error', issue.code, issue.path, issue.message));
    return blockedPlan(sourceChecksum, diagnostics, [createGate('universal-game-dna', 'blocked', diagnostics)]);
  }

  const dna = value as UniversalGameDNA;
  const diagnostics: OrchestrationDiagnostic[] = [];
  const gates: QualityGate[] = [];
  gates.push(createGate('universal-game-dna', 'pass'));

  const lockDiagnostics: OrchestrationDiagnostic[] = [];
  for (const lock of dna.identity.locks.filter((entry) => entry.strength === 'hard')) {
    const actual = readPath(dna, lock.path);
    if (actual === undefined || JSON.stringify(canonicalize(actual)) !== JSON.stringify(canonicalize(lock.value))) {
      lockDiagnostics.push(asDiagnostic('error', 'concept-lock.mismatch', 'identity.locks.' + lock.id, 'Hard Concept Lock does not match the current DNA value at ' + lock.path + '.'));
    }
  }
  gates.push(createGate('hard-concept-locks', lockDiagnostics.length ? 'blocked' : 'pass', lockDiagnostics));
  diagnostics.push(...lockDiagnostics);

  const runtimeDiagnostics: OrchestrationDiagnostic[] = [];
  if (dna.runtime.platform !== 'web' && dna.runtime.platform !== 'pwa') {
    runtimeDiagnostics.push(asDiagnostic('error', 'runtime.target.unsupported', 'runtime.platform', 'Universal browser generation requires runtime platform web or pwa; native and unspecified targets are not accepted by this web workflow.'));
  }
  gates.push(createGate('browser-runtime-target', runtimeDiagnostics.length ? 'blocked' : 'pass', runtimeDiagnostics));
  diagnostics.push(...runtimeDiagnostics);

  if (lockDiagnostics.length || runtimeDiagnostics.length) {
    return blockedPlan(sourceChecksum, diagnostics, gates);
  }

  const reports = emptyReports();
  const analysisFailures: OrchestrationDiagnostic[] = [];
  try { reports.design = evaluateDesignCoherence(dna); }
  catch { analysisFailures.push(asDiagnostic('error', 'orchestration.design.failed', 'art', 'Design coherence analysis failed safely.')); }
  try { reports.characters = analyzeCharactersForRuntime(dna, options.availableCapabilities); }
  catch { analysisFailures.push(asDiagnostic('error', 'orchestration.character.failed', 'characters', 'Character analysis failed safely.')); }
  try { reports.gameplay = analyzeGameplayWorld(dna, { availableCapabilities: options.availableCapabilities, maxPlanningBudgetMs: options.maxPlanningBudgetMs }); }
  catch { analysisFailures.push(asDiagnostic('error', 'orchestration.gameplay.failed', 'gameplay', 'Gameplay/world analysis failed safely.')); }
  try { reports.interface = analyzeInterfaceProfile(dna); }
  catch { analysisFailures.push(asDiagnostic('error', 'orchestration.interface.failed', 'interface', 'Interface/accessibility analysis failed safely.')); }
  if (analysisFailures.length) {
    diagnostics.push(...analysisFailures);
    gates.push(createGate('intelligence-analysis', 'blocked', analysisFailures));
    return {
      ...blockedPlan(sourceChecksum, diagnostics, gates),
      reports,
    };
  }

  const designDiagnostics = reports.design!.diagnostics.map((item) => asDiagnostic(item.severity, item.code, item.path, item.message));
  const characterDiagnostics = reports.characters!.flatMap((report, index) =>
    report.diagnostics.map((item) => asDiagnostic(item.severity, item.code, 'characters[' + index + '].' + item.path, item.message))
  );
  const gameplayDiagnostics = reports.gameplay!.diagnostics.map((item) => asDiagnostic(item.severity, item.code, item.path, item.message));
  const interfaceDiagnostics = reports.interface!.diagnostics.map((item) => asDiagnostic(item.severity, item.code, item.path, item.message));

  gates.push(createGate('design-coherence', gateStatus(reports.design!.validDNA, designDiagnostics), designDiagnostics));
  gates.push(createGate('character-movement-physics', gateStatus(reports.characters!.every((report) => report.valid), characterDiagnostics), characterDiagnostics));
  gates.push(createGate('gameplay-world-ai', gateStatus(reports.gameplay!.valid, gameplayDiagnostics), gameplayDiagnostics));
  gates.push(createGate('interface-input-accessibility', gateStatus(reports.interface!.valid, interfaceDiagnostics), interfaceDiagnostics));
  diagnostics.push(...designDiagnostics, ...characterDiagnostics, ...gameplayDiagnostics, ...interfaceDiagnostics);

  const semanticDiagnostics: OrchestrationDiagnostic[] = [];
  if (dna.provenance.semanticRepresentation && dna.provenance.semanticRepresentation.sourceChecksum !== dna.provenance.sourceChecksum) {
    semanticDiagnostics.push(asDiagnostic('error', 'semantic.provenance.source_mismatch', 'provenance.semanticRepresentation.sourceChecksum', 'Semantic representation is not bound to this DNA source.'));
  } else if (dna.provenance.analyzer.mode === 'heuristic') {
    semanticDiagnostics.push(asDiagnostic('warning', 'semantic.heuristic_only', 'provenance.analyzer.mode', 'Concept analysis is heuristic-only; treat semantic hints as advisory, not learned understanding.'));
  } else if (dna.provenance.analyzer.mode === 'learned' && !dna.provenance.semanticRepresentation) {
    semanticDiagnostics.push(asDiagnostic('warning', 'semantic.embedding_missing', 'provenance.semanticRepresentation', 'Learned analyzer provenance has no attached semantic representation.'));
  }
  gates.push(createGate('semantic-provenance', gateStatus(!semanticDiagnostics.some((item) => item.severity === 'error'), semanticDiagnostics), semanticDiagnostics));
  diagnostics.push(...semanticDiagnostics);

  const hasUnevaluatedRuntime = [
    ...reports.characters!.map((report) => report.physics.runtime.status),
    ...reports.gameplay!.ai.runtime.map((report) => report.status),
  ].some((status) => status === 'not-evaluated');
  const runtimeCapabilityDiagnostics = hasUnevaluatedRuntime
    ? [asDiagnostic('warning', 'runtime.capabilities.not_evaluated', 'runtime.capabilities', 'Runtime capabilities were not independently supplied for evaluation; declared capabilities are not proof of runtime support.')]
    : [];
  gates.push(createGate('runtime-capabilities', hasUnevaluatedRuntime ? 'warning' : 'pass', runtimeCapabilityDiagnostics));
  diagnostics.push(...runtimeCapabilityDiagnostics);

  const blocked = gates.some((gate) => gate.status === 'blocked');
  let generationPrompt: string | null = null;
  let promptLength = 0;
  if (!blocked) {
    const canonicalDNA = JSON.stringify(canonicalize(clone(dna)));
    generationPrompt = [
      'QENGINE UNIVERSAL GAME GENERATION BRIEF',
      'Create a self-contained browser-playable HTML5 game from the versioned specification below.',
      'Preserve every hard Concept Lock exactly. Treat soft locks as preferences. Do not invent unspecified requirements; use conservative, explicit defaults only where the runtime requires them.',
      'Keep keyboard and touch interaction accessible, responsive and performant. Do not introduce external asset/network dependencies unless separately authorized.',
      'The structured DNA is authoritative for game identity, experience, world, camera, art/audio, characters, mechanics, AI, interface, runtime and provenance.',
      '',
      'UNIVERSAL GAME DNA JSON:',
      canonicalDNA,
    ].join('\n');
    promptLength = generationPrompt.length;
    if (promptLength > MAX_UNIVERSAL_GAME_PROMPT_CHARS) {
      const sizeDiagnostic = asDiagnostic('error', 'orchestration.prompt.too_large', 'generationPrompt', 'Canonical generation brief exceeds the configured safe prompt size.');
      diagnostics.push(sizeDiagnostic);
      gates.push(createGate('generation-brief-size', 'blocked', [sizeDiagnostic]));
      generationPrompt = null;
    } else {
      gates.push(createGate('generation-brief-size', 'pass'));
    }
  }

  const finalBlocked = gates.some((gate) => gate.status === 'blocked');
  const requiresHumanReview = gates.some((gate) => gate.status === 'warning' || gate.status === 'not-evaluated');
  return {
    schemaVersion: UNIVERSAL_GAME_ORCHESTRATION_SCHEMA,
    status: finalBlocked ? 'blocked' : requiresHumanReview ? 'needs-review' : 'ready',
    canGenerate: !finalBlocked,
    requiresHumanReview,
    sourceChecksum,
    promptLength,
    generationPrompt: finalBlocked ? null : generationPrompt,
    gates,
    diagnostics,
    reports,
  };
}
