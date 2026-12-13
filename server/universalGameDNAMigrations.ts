import type { ConceptAnalysis } from './conceptIntelligence.ts';
import {
  createEmptyUniversalGameDNA,
  validateUniversalGameDNA,
  type UniversalGameDNA,
} from './universalGameDNA.ts';

export const LEGACY_CONCEPT_ANALYSIS_SCHEMA = '1.0' as const;
export interface ConceptAnalysisMigration {
  dna: UniversalGameDNA;
  warnings: string[];
}

/**
 * Compatibility bridge from the existing deterministic ConceptAnalysis contract.
 * It maps only explicit legacy signals; it never fabricates camera, mood, physics,
 * AI, audio, runtime capabilities, or a learned embedding.
 */
export function migrateConceptAnalysisToUniversalGameDNA(
  analysis: ConceptAnalysis
): ConceptAnalysisMigration {
  if (!analysis || analysis.schemaVersion !== LEGACY_CONCEPT_ANALYSIS_SCHEMA) {
    throw new TypeError('UNSUPPORTED_LEGACY_CONCEPT_SCHEMA');
  }
  if (!analysis.checksum || !analysis.normalizedPrompt) {
    throw new TypeError('LEGACY_CONCEPT_ANALYSIS_INCOMPLETE');
  }

  const dna = createEmptyUniversalGameDNA(
    `migrated-${analysis.checksum.slice(0, 16)}`,
    'Migrated game concept',
    analysis.checksum
  );
  dna.identity.summary = analysis.normalizedPrompt;
  dna.identity.pillars = [
    ...analysis.signals.genre.map((signal) => signal.id),
    ...analysis.signals.mechanics.map((signal) => signal.id),
  ];
  dna.experience.genres = analysis.signals.genre.map((signal) => ({ id: signal.id, weight: 1 }));
  dna.art.style = analysis.signals.visualStyle.map((signal) => ({ id: signal.id, weight: 1 }));
  dna.gameplay.mechanics = analysis.signals.mechanics.map((signal) => ({
    id: signal.id,
    type: signal.id,
    parameters: { legacyLabel: signal.label },
  }));
  if (analysis.signals.character.length > 0) {
    dna.characters = [{
      id: 'legacy-character',
      archetype: analysis.signals.character.map((signal) => signal.id).join('+'),
    }];
  }

  const dimensions = analysis.constraints.dimensions;
  dna.runtime.dimension = dimensions.length === 1 ? dimensions[0]! : dimensions.length > 1 ? 'mixed' : 'unspecified';
  const hasWebTarget = analysis.constraints.platforms.some((platform) => ['web', 'browser'].includes(platform.toLowerCase()));
  dna.runtime.platform = hasWebTarget ? 'web' : 'unspecified';
  if (analysis.constraints.targetFps !== null) {
    dna.runtime.performance = { targetFps: analysis.constraints.targetFps };
  }
  dna.provenance = {
    source: 'migration',
    sourceChecksum: analysis.checksum,
    analyzer: {
      id: 'qengine-concept-intelligence',
      version: analysis.schemaVersion,
      mode: 'heuristic',
    },
  };

  const warnings: string[] = [];
  if (analysis.sourceTruncated) warnings.push('Legacy prompt was truncated; review source fidelity before generation.');
  if (analysis.conflicts.length > 0) warnings.push('Legacy concept contains unresolved conflicts; no automatic resolution was applied.');
  if (analysis.ambiguities.length > 0) warnings.push('Legacy concept contains ambiguities; preserve them for user review.');
  if (analysis.constraints.platforms.some((platform) => !['web', 'browser'].includes(platform.toLowerCase()))) {
    warnings.push('Legacy platform metadata is retained only as migration context; select a supported QEngine runtime explicitly.');
  }
  if (dimensions.length > 1) warnings.push('Multiple legacy dimensions were mapped to mixed; confirm the intended output target.');
  if (analysis.signals.genre.length === 0) warnings.push('No genre signal was present; the migrated concept remains genre-neutral.');

  const validation = validateUniversalGameDNA(dna);
  if (!validation.valid) {
    throw new Error(`MIGRATED_DNA_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  }
  return { dna, warnings };
}
