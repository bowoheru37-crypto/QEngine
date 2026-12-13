import {
  validateUniversalGameDNA,
  type UniversalGameDNA,
} from './universalGameDNA.ts';
import { composeDesignIntent, evaluateDesignCoherence } from './designIntelligence.ts';
import { analyzeCharactersForRuntime } from './characterIntelligence.ts';
import { analyzeGameplayWorld } from './gameplayIntelligence.ts';
import { analyzeInterfaceProfile } from './interfaceIntelligence.ts';

export const MUNGIL_WORKFLOW_SCHEMA = 'qengine.mungil-generation-workflow/v1' as const;
export const PROVIDER_CONTEXT_SCHEMA = 'qengine.provider-generation-context/v1' as const;

export type WorkflowGateStatus = 'passed' | 'warning' | 'failed' | 'not-evaluated';
export type WorkflowStatus = 'blocked' | 'ready-with-warnings' | 'ready';
export interface WorkflowQualityGate {
  id: string;
  required: boolean;
  status: WorkflowGateStatus;
  summary: string;
  details: string[];
}
export interface WorkflowTask {
  id: string;
  dependsOn: string[];
  status: 'completed' | 'blocked' | 'awaiting-provider' | 'not-started';
  description: string;
}
export interface ProviderGenerationContext {
  schemaVersion: typeof PROVIDER_CONTEXT_SCHEMA;
  sourceChecksum: string;
  identity: UniversalGameDNA['identity'];
  experience: UniversalGameDNA['experience'];
  world: UniversalGameDNA['world'];
  runtime: UniversalGameDNA['runtime'];
  design: ReturnType<typeof composeDesignIntent>;
  characters: ReturnType<typeof analyzeCharactersForRuntime>;
  gameplay: ReturnType<typeof analyzeGameplayWorld>;
  interface: ReturnType<typeof analyzeInterfaceProfile>;
  qualityGates: WorkflowQualityGate[];
}
export interface MungilWorkflowOptions {
  availableCapabilities?: string[];
  maxPlanningBudgetMs?: number;
}
export interface MungilGenerationWorkflow {
  schemaVersion: typeof MUNGIL_WORKFLOW_SCHEMA;
  sourceChecksum: string;
  status: WorkflowStatus;
  qualityGates: WorkflowQualityGate[];
  tasks: WorkflowTask[];
  providerContext: ProviderGenerationContext | null;
  artifact: {
    status: 'not-generated';
    target: 'web-html';
    reason: string;
  };
}

function gate(
  id: string,
  required: boolean,
  status: WorkflowGateStatus,
  summary: string,
  details: string[] = []
): WorkflowQualityGate {
  return { id, required, status, summary, details };
}
function gateFromDiagnostics(
  id: string,
  required: boolean,
  diagnostics: Array<{ severity: string; code: string; path: string; message: string }>,
  summary: string
): WorkflowQualityGate {
  const errors = diagnostics.filter((item) => item.severity === 'error');
  const warnings = diagnostics.filter((item) => item.severity === 'warning');
  const status: WorkflowGateStatus = errors.length ? 'failed' : warnings.length ? 'warning' : 'passed';
  return gate(id, required, status, summary, [...errors, ...warnings].map((item) => `${item.path}: ${item.message}`));
}
function evaluateRuntimeCapabilities(dna: UniversalGameDNA, available?: string[]): WorkflowQualityGate {
  if (available === undefined) return gate(
    'runtime-capabilities', false, 'not-evaluated',
    'Runtime capabilities were not supplied; provider/runtime negotiation remains pending.'
  );
  const declared = dna.runtime.capabilities;
  const availableSet = new Set(available);
  const required = declared.filter((item) => item.status === 'required');
  const missingRequired = required.filter((item) => !availableSet.has(item.id));
  const unsupported = declared.filter((item) => item.status === 'unsupported');
  const preferredMissing = declared.filter((item) => item.status === 'preferred' && !availableSet.has(item.id));
  const noFallback = preferredMissing.filter((item) => !item.fallback?.trim());
  const details = [
    ...missingRequired.map((item) => `Required capability unavailable: ${item.id}.`),
    ...unsupported.map((item) => `Capability is declared unsupported by this target: ${item.id}.`),
    ...preferredMissing.map((item) => `Preferred capability unavailable: ${item.id}.`),
    ...noFallback.map((item) => `Preferred capability has no declared fallback: ${item.id}.`),
  ];
  if (missingRequired.length) return gate(
    'runtime-capabilities', true, 'failed',
    'One or more required runtime capabilities are unavailable.', details
  );
  if (preferredMissing.length || unsupported.length) return gate(
    'runtime-capabilities', false, 'warning',
    'Preferred runtime capabilities are unavailable; inspect explicit fallbacks.', details
  );
  return gate('runtime-capabilities', true, 'passed', 'All declared required capabilities are available.');
}

/**
 * Deterministic orchestration and quality-gate planner for browser-first generation.
 * It assembles a provider-neutral context; it does not call an LLM, generate HTML,
 * publish an artifact, configure hosting, or claim a playable game exists.
 */
export function runMungilGenerationWorkflow(
  dna: UniversalGameDNA,
  options: MungilWorkflowOptions = {}
): MungilGenerationWorkflow {
  const validation = validateUniversalGameDNA(dna);
  const sourceChecksum = dna?.provenance?.sourceChecksum ?? '';
  const schemaGate = gate(
    'dna-schema',
    true,
    validation.valid ? 'passed' : 'failed',
    validation.valid ? 'Universal Game DNA schema and cross-references are valid.' : 'Universal Game DNA validation failed.',
    validation.issues.map((issue) => `${issue.path}: ${issue.message}`)
  );
  const webRuntime = dna?.runtime?.platform === 'web' || dna?.runtime?.platform === 'pwa';
  const runtimeGate = gate(
    'web-runtime',
    true,
    webRuntime ? 'passed' : 'failed',
    webRuntime ? 'Target runtime is supported by the current browser-first program.' : 'This workflow currently accepts web or PWA targets only.',
    webRuntime ? [] : [`Received runtime target: ${String(dna?.runtime?.platform ?? 'missing')}.`]
  );

  if (!validation.valid || !webRuntime) {
    const qualityGates = [schemaGate, runtimeGate];
    return {
      schemaVersion: MUNGIL_WORKFLOW_SCHEMA,
      sourceChecksum,
      status: 'blocked',
      qualityGates,
      tasks: [
        { id: 'validate-dna', dependsOn: [], status: 'blocked', description: 'Resolve schema and required browser-runtime gates.' },
        { id: 'compose-design', dependsOn: ['validate-dna'], status: 'blocked', description: 'Not run because preflight gates failed.' },
        { id: 'assemble-provider-context', dependsOn: ['compose-design'], status: 'blocked', description: 'Not run because preflight gates failed.' },
        { id: 'generate-web-artifact', dependsOn: ['assemble-provider-context'], status: 'blocked', description: 'No provider generation is attempted.' },
      ],
      providerContext: null,
      artifact: { status: 'not-generated', target: 'web-html', reason: 'Preflight quality gates failed.' },
    };
  }

  const design = composeDesignIntent(dna);
  const designReport = evaluateDesignCoherence(dna);
  const characters = analyzeCharactersForRuntime(dna, options.availableCapabilities);
  const gameplay = analyzeGameplayWorld(dna, {
    availableCapabilities: options.availableCapabilities,
    maxPlanningBudgetMs: options.maxPlanningBudgetMs,
  });
  const interfaceReport = analyzeInterfaceProfile(dna);

  const designGate = gateFromDiagnostics('design-coherence', true, designReport.diagnostics, 'Design composition and coherence diagnostics completed.');
  const characterDiagnostics = characters.flatMap((report) => report.diagnostics);
  const characterGate = characters.length === 0
    ? gate('character-profiles', false, 'warning', 'No character profiles are declared; character runtime analysis is deferred.')
    : gateFromDiagnostics('character-profiles', false, characterDiagnostics, 'Character state, movement, animation and physics profiles were analyzed.');
  const gameplayGate = gateFromDiagnostics('gameplay-world', true, gameplay.diagnostics, 'Mechanic graph, core loop, AI and world metadata were analyzed.');
  const gameplayCompleteness = gameplay.coreLoop.completeness;
  if (gameplay.valid && gameplayCompleteness < 1) {
    gameplayGate.status = gameplayGate.status === 'failed' ? 'failed' : 'warning';
    gameplayGate.details.push(`Core-loop completeness: ${Math.round(gameplayCompleteness * 100)}%.`);
  }
  const interfaceGate = gateFromDiagnostics('interface-accessibility', true, interfaceReport.diagnostics, 'HUD, UI surfaces, input mappings and accessibility declarations were analyzed.');
  if (interfaceReport.metrics.responsiveReady === false || interfaceReport.metrics.accessibilityCoverage < 1) {
    if (interfaceGate.status === 'passed') interfaceGate.status = 'warning';
    interfaceGate.details.push('Responsive layout or one or more accessibility capabilities are not fully declared.');
  }
  const capabilityGate = evaluateRuntimeCapabilities(dna, options.availableCapabilities);
  const qualityGates = [schemaGate, runtimeGate, designGate, characterGate, gameplayGate, interfaceGate, capabilityGate];
  const blocked = qualityGates.some((item) => item.required && item.status === 'failed');
  const hasWarnings = qualityGates.some((item) => item.status === 'warning' || item.status === 'not-evaluated' || (item.status === 'failed' && !item.required));
  const status: WorkflowStatus = blocked ? 'blocked' : hasWarnings ? 'ready-with-warnings' : 'ready';

  const tasks: WorkflowTask[] = [
    { id: 'validate-dna', dependsOn: [], status: 'completed', description: 'Validate schema, provenance, bounds and graph references.' },
    { id: 'compose-design', dependsOn: ['validate-dna'], status: 'completed', description: 'Compose genre/mood, camera, world, art and audio-visual intent.' },
    { id: 'analyze-characters', dependsOn: ['validate-dna'], status: 'completed', description: 'Analyze character state, movement, animation and physics contracts.' },
    { id: 'analyze-gameplay-world', dependsOn: ['validate-dna'], status: 'completed', description: 'Analyze mechanics, core loop, AI and world-system contracts.' },
    { id: 'analyze-interface', dependsOn: ['validate-dna'], status: 'completed', description: 'Analyze HUD, surfaces, input, responsive layout and accessibility.' },
    { id: 'assemble-provider-context', dependsOn: ['compose-design', 'analyze-characters', 'analyze-gameplay-world', 'analyze-interface'], status: blocked ? 'blocked' : 'completed', description: 'Assemble a source-bound, provider-neutral generation context.' },
    { id: 'generate-web-artifact', dependsOn: ['assemble-provider-context'], status: blocked ? 'blocked' : 'awaiting-provider', description: 'A generation provider must produce the HTML artifact; no provider is called by this planner.' },
    { id: 'validate-web-artifact', dependsOn: ['generate-web-artifact'], status: 'not-started', description: 'Run the existing HTML artifact sanitizer after an artifact is generated.' },
  ];
  const providerContext: ProviderGenerationContext = {
    schemaVersion: PROVIDER_CONTEXT_SCHEMA,
    sourceChecksum,
    identity: dna.identity,
    experience: dna.experience,
    world: dna.world,
    runtime: dna.runtime,
    design,
    characters,
    gameplay,
    interface: interfaceReport,
    qualityGates,
  };
  return {
    schemaVersion: MUNGIL_WORKFLOW_SCHEMA,
    sourceChecksum,
    status,
    qualityGates,
    tasks,
    providerContext,
    artifact: {
      status: 'not-generated',
      target: 'web-html',
      reason: 'This deterministic orchestration step prepares provider context only; generation and artifact sanitization are subsequent provider-backed steps.',
    },
  };
}
