import { createHash } from 'node:crypto';
import {
  analyzeConceptPrompt,
  compileConceptToUniversalGameDNA,
  type ConceptAnalysis,
  type ConceptDimension,
  type ConceptIntent,
} from './conceptIntelligence.ts';

export const QENGINE_PLANNING_SCHEMA = 'qengine.mungil-adapter/v1' as const;
export const MAX_PLANNING_PROMPT_CHARS = 12_000;
const MAX_HINT_CHARS = 2_400;

export type PlanningDimension = ConceptDimension | 'unspecified';
export type PlanningEligibilityReason =
  | 'supported-dimension'
  | 'dimension-unspecified'
  | 'unsupported-2d5d'
  | 'unsupported-3d'
  | 'ambiguous-dimension'
  | 'unsupported-intent'
  | 'conflicting-constraints'
  | 'prompt-truncated';

export interface BrowserPlanningResult {
  schemaVersion: typeof QENGINE_PLANNING_SCHEMA;
  enabled: true;
  promptChecksum: string;
  promptLength: number;
  analysisChecksum: string;
  intent: ConceptIntent;
  dimension: PlanningDimension;
  eligible: boolean;
  eligibilityReason: PlanningEligibilityReason;
  genres: string[];
  mechanics: string[];
  visualStyles: string[];
  modelDimensions: string[];
  sceneDimensions: string[];
  objectives: string[];
  scenes: string[];
  audio: string[];
  camera: string[];
  physics: string[];
  ai: string[];
  hud: string[];
  ui: string[];
  io: string[];
  gameDNA: ReturnType<typeof compileConceptToUniversalGameDNA>['dna'];
  semanticCoverage: ReturnType<typeof compileConceptToUniversalGameDNA>['coverage'];
  gameDNAValid: boolean;
  platforms: string[];
  constraints: string[];
  targetFps: number | null;
  ambiguities: string[];
  conflicts: string[];
  missingInformation: string[];
  completenessScore: number;
  qualityScore: number;
  guidance: string;
}

function mapConceptAnalysis(analysis: ConceptAnalysis): Omit<
  BrowserPlanningResult,
  'schemaVersion' | 'enabled' | 'promptChecksum' | 'promptLength' | 'guidance'
> {
  const gameDimension = analysis.constraints.gameDimension;
  const dimension: PlanningDimension = gameDimension && gameDimension !== 'mixed' ? gameDimension : 'unspecified';
  const normalized = analysis.normalizedPrompt;
  const constraints: string[] = [];
  if (/\b(offline|tanpa internet|tanpa koneksi)\b/i.test(normalized)) constraints.push('offline');
  if (/\b(online only|wajib online|always online)\b/i.test(normalized)) constraints.push('online-only');
  if (analysis.constraints.targetFps !== null) constraints.push(`target-fps:${analysis.constraints.targetFps}`);

  let eligibilityReason: PlanningEligibilityReason;
  if (analysis.sourceTruncated) {
    eligibilityReason = 'prompt-truncated';
  } else if (gameDimension === 'mixed') {
    eligibilityReason = 'ambiguous-dimension';
  } else if (gameDimension === '2.5D') {
    eligibilityReason = 'unsupported-2d5d';
  } else if (gameDimension === '3D') {
    eligibilityReason = 'unsupported-3d';
  } else if (gameDimension === null) {
    eligibilityReason = 'dimension-unspecified';
  } else if (analysis.intent !== 'game' && analysis.intent !== 'hybrid') {
    eligibilityReason = 'unsupported-intent';
  } else if (analysis.conflicts.length > 0) {
    eligibilityReason = 'conflicting-constraints';
  } else {
    eligibilityReason = 'supported-dimension';
  }

  const eligible = eligibilityReason === 'supported-dimension';
  const genres = analysis.signals.genre.map((signal) => signal.id);
  const mechanics = analysis.signals.mechanics.map((signal) => signal.id);
  const visualStyles = analysis.signals.visualStyle.map((signal) => signal.id);
  const modelDimensions = analysis.constraints.modelDimensions;
  const sceneDimensions = analysis.constraints.sceneDimensions;
  const objectives = analysis.signals.objectives.map((signal) => signal.id);
  const scenes = analysis.signals.scenes.map((signal) => signal.id);
  const audio = analysis.signals.audio.map((signal) => signal.id);
  const camera = analysis.signals.camera.map((signal) => signal.id);
  const physics = analysis.signals.physics.map((signal) => signal.id);
  const ai = analysis.signals.ai.map((signal) => signal.id);
  const hud = analysis.signals.hud.map((signal) => signal.id);
  const ui = analysis.signals.ui.map((signal) => signal.id);
  const io = analysis.signals.io.map((signal) => signal.id);
  const compiled = compileConceptToUniversalGameDNA(analysis);

  return {
    analysisChecksum: analysis.checksum,
    intent: analysis.intent,
    dimension,
    eligible,
    eligibilityReason,
    genres,
    mechanics,
    visualStyles,
    modelDimensions, sceneDimensions,
    objectives, scenes, audio, camera, physics, ai, hud, ui, io,
    gameDNA: compiled.dna,
    semanticCoverage: compiled.coverage,
    gameDNAValid: compiled.validation.valid,
    platforms: analysis.constraints.platforms,
    constraints,
    targetFps: analysis.constraints.targetFps,
    ambiguities: analysis.ambiguities,
    conflicts: analysis.conflicts,
    missingInformation: analysis.missingInformation,
    completenessScore: analysis.completenessScore,
    qualityScore: analysis.qualityScore,
  };
}

function createGuidance(result: ReturnType<typeof mapConceptAnalysis>): string {
  if (!result.eligible) return '';
  return [
    'QENGINE INTERNAL CONCEPT ANALYSIS (advisory heuristic; the original user prompt remains authoritative):',
    `- Intent: ${result.intent}.`,
    `- Detected genre signals: ${result.genres.join(', ') || 'none'}.`,
    `- Detected gameplay mechanics: ${result.mechanics.join(', ') || 'none'}.`,
    `- Detected visual styles: ${result.visualStyles.join(', ') || 'none'}.`,
    `- Game dimension: ${result.gameDNA.runtime.dimension}; scene dimensions: ${result.sceneDimensions.join(', ') || 'unspecified'}; model dimensions: ${result.modelDimensions.join(', ') || 'unspecified'}.`,
    `- Camera: ${result.camera.join(', ') || 'unspecified'}; scenes: ${result.scenes.join(', ') || 'unspecified'}.`,
    `- Objectives: ${result.objectives.join(', ') || 'unspecified'}; mechanics: ${result.mechanics.join(', ') || 'unspecified'}.`,
    `- Audio: ${result.audio.join(', ') || 'unspecified'}; physics: ${result.physics.join(', ') || 'unspecified'}; AI/NPC: ${result.ai.join(', ') || 'unspecified'}.`,
    `- HUD: ${result.hud.join(', ') || 'unspecified'}; UI: ${result.ui.join(', ') || 'unspecified'}; input/output: ${result.io.join(', ') || 'unspecified'}.`,
    `- Canonical Game DNA validation: ${result.gameDNAValid ? 'valid' : 'invalid'}; observed signals: ${result.semanticCoverage.observed.length}; analyzer: ${result.semanticCoverage.analyzer}.`,
    `- Explicit platform mentions: ${result.platforms.join(', ') || 'none'}; do not override QEngine's selected target platform.`,
    `- Constraints: ${result.constraints.join(', ') || 'none detected'}.`,
    `- Heuristic completeness/quality: ${result.completenessScore}/100 and ${result.qualityScore}/100; these are signals, not validation scores.`,
    ...result.ambiguities.map((item) => `- Ambiguity: ${item}`),
    ...result.conflicts.map((item) => `- Conflict: ${item}`),
    ...result.missingInformation.map((item) => `- Missing information: ${item}`),
    `- Unresolved user decisions: ${result.semanticCoverage.unresolved.join('; ') || 'none detected'}.`,
    '- Do not invent missing requirements, silently resolve conflicts, or change the selected target platform/dimension.',
    '- This is planning metadata only: it does not represent executed tasks, generated assets, validated files, or a playable artifact.',
    '- QEngine remains responsible for generation, output validation, preview, refinement, and export.',
  ].join('\n').slice(0, MAX_HINT_CHARS);
}

export function createBrowserPlanningResult(rawPrompt: string): BrowserPlanningResult {
  if (typeof rawPrompt !== 'string') throw new TypeError('PROMPT_MUST_BE_STRING');
  if (rawPrompt.length < 3 || rawPrompt.length > MAX_PLANNING_PROMPT_CHARS) {
    throw new RangeError('PROMPT_OUT_OF_BOUNDS');
  }

  const normalized = rawPrompt.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (normalized.length < 3) throw new RangeError('PROMPT_OUT_OF_BOUNDS');

  const analysis = analyzeConceptPrompt(rawPrompt);
  const mapped = mapConceptAnalysis(analysis);
  const guidance = createGuidance(mapped);

  return {
    schemaVersion: QENGINE_PLANNING_SCHEMA,
    enabled: true,
    promptChecksum: createHash('sha256').update(rawPrompt, 'utf8').digest('hex'),
    promptLength: rawPrompt.length,
    ...mapped,
    guidance,
  };
}

/**
 * Returns advisory text only for supported browser-game concepts.
 * The feature flag defaults off; unsupported or malformed requests preserve QEngine's
 * canonical generator path without changing the prompt, target or response contract.
 */
export function getOptionalBrowserPlanningGuidance(
  rawPrompt: string,
  options: { enabled: boolean; includeGodot: boolean }
): string | null {
  if (!options.enabled || options.includeGodot) return null;
  try {
    const result = createBrowserPlanningResult(rawPrompt);
    return result.eligible && result.guidance ? result.guidance : null;
  } catch {
    return null;
  }
}
