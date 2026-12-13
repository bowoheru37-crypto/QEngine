import { createHash } from 'node:crypto';
import { validateUniversalGameDNA, type UniversalGameDNA } from './universalGameDNA.ts';
import {
  analyzeConceptPrompt,
  CONCEPT_SCHEMA_VERSION,
  type ConceptAnalysis,
} from './conceptIntelligence.ts';

export const SEMANTIC_ANALYSIS_SCHEMA = 'qengine.semantic-analysis/v1' as const;
export const MAX_SEMANTIC_PROMPT_LENGTH = 12_000;
export const MAX_EMBEDDING_DIMENSIONS = 8_192;

export interface EmbeddingVector {
  provider: string;
  model: string;
  modelVersion?: string;
  dimensions: number;
  vector: number[];
  normalized: boolean;
  sourceChecksum: string;
}
export interface EmbeddingProviderAdapter {
  readonly providerId: string;
  embed(input: { text: string; sourceChecksum: string; signal?: AbortSignal }): Promise<EmbeddingVector>;
}
export interface ConceptAnalyzerAdapter {
  readonly analyzerId: string;
  readonly analyzerVersion: string;
  readonly mode: 'heuristic' | 'learned' | 'manual';
  analyze(prompt: string): ConceptAnalysis;
}
export interface SemanticAnalysisResult {
  schemaVersion: typeof SEMANTIC_ANALYSIS_SCHEMA;
  sourceChecksum: string;
  sourceLength: number;
  concept: ConceptAnalysis;
  analyzer: { id: string; version: string; mode: 'heuristic' | 'learned' | 'manual' };
  semanticMode: 'heuristic' | 'learned' | 'manual' | 'hybrid';
  embeddingStatus: 'not-configured' | 'available' | 'failed';
  embedding?: EmbeddingVector;
  warnings: string[];
}
export interface SemanticAnalysisOptions {
  analyzer?: ConceptAnalyzerAdapter;
  embeddingProvider?: EmbeddingProviderAdapter;
  embeddingPolicy?: 'optional' | 'required';
  signal?: AbortSignal;
}

const sha256 = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

export class DeterministicConceptAnalyzer implements ConceptAnalyzerAdapter {
  readonly analyzerId = 'qengine-concept-lexicon';
  readonly analyzerVersion = '1.0';
  readonly mode = 'heuristic' as const;
  analyze(prompt: string): ConceptAnalysis { return analyzeConceptPrompt(prompt); }
}

function validateEmbedding(value: EmbeddingVector, providerId: string, checksum: string): string[] {
  const errors: string[] = [];
  if (!value || value.provider !== providerId || !value.provider.trim()) errors.push('provider');
  if (!value || typeof value.model !== 'string' || !value.model.trim()) errors.push('model');
  if (!value || !Number.isInteger(value.dimensions) || value.dimensions < 1 || value.dimensions > MAX_EMBEDDING_DIMENSIONS) errors.push('dimensions');
  if (!value || !Array.isArray(value.vector) || value.vector.length !== value.dimensions || !value.vector.every((item) => typeof item === 'number' && Number.isFinite(item))) errors.push('vector');
  if (!value || value.sourceChecksum !== checksum) errors.push('sourceChecksum');
  if (!value || typeof value.normalized !== 'boolean') errors.push('normalized');
  return errors;
}

/**
 * Provider-neutral server-side semantic entry point.
 * The default path is deterministic and heuristic. Learned embeddings are opt-in,
 * supplied by an injected server adapter, and never fabricated by the fallback.
 */
export async function analyzeSemanticPrompt(
  rawPrompt: string,
  options: SemanticAnalysisOptions = {}
): Promise<SemanticAnalysisResult> {
  if (typeof rawPrompt !== 'string') throw new TypeError('PROMPT_MUST_BE_STRING');
  if (rawPrompt.length < 3 || rawPrompt.length > MAX_SEMANTIC_PROMPT_LENGTH) throw new RangeError('PROMPT_OUT_OF_BOUNDS');
  const normalized = rawPrompt.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (normalized.length < 3) throw new RangeError('PROMPT_OUT_OF_BOUNDS');
  if (options.signal?.aborted) throw new Error('SEMANTIC_ANALYSIS_ABORTED');

  const analyzer = options.analyzer ?? new DeterministicConceptAnalyzer();
  if (!analyzer.analyzerId.trim() || !analyzer.analyzerVersion.trim()) throw new TypeError('CONCEPT_ANALYZER_METADATA_REQUIRED');
  const checksum = sha256(rawPrompt);
  const concept = analyzer.analyze(rawPrompt);
  const warnings: string[] = [];
  if (concept.sourceTruncated) warnings.push('Concept analyzer truncated its own input; review the original source before generation.');
  if (concept.conflicts.length > 0) warnings.push('Conflicting requirements remain unresolved.');
  if (concept.ambiguities.length > 0) warnings.push('Ambiguous requirements remain unresolved.');

  if (!options.embeddingProvider) {
    if (options.embeddingPolicy === 'required') throw new Error('SEMANTIC_EMBEDDING_REQUIRED');
    return {
      schemaVersion: SEMANTIC_ANALYSIS_SCHEMA,
      sourceChecksum: checksum,
      sourceLength: rawPrompt.length,
      concept,
      analyzer: { id: analyzer.analyzerId, version: analyzer.analyzerVersion, mode: analyzer.mode },
      semanticMode: analyzer.mode,
      embeddingStatus: 'not-configured',
      warnings,
    };
  }

  try {
    const embedding = await options.embeddingProvider.embed({
      text: normalized,
      sourceChecksum: checksum,
      signal: options.signal,
    });
    if (options.signal?.aborted) throw new Error('SEMANTIC_ANALYSIS_ABORTED');
    const invalidFields = validateEmbedding(embedding, options.embeddingProvider.providerId, checksum);
    if (invalidFields.length > 0) throw new Error(`INVALID_EMBEDDING_RESPONSE:${invalidFields.join(',')}`);
    return {
      schemaVersion: SEMANTIC_ANALYSIS_SCHEMA,
      sourceChecksum: checksum,
      sourceLength: rawPrompt.length,
      concept,
      analyzer: { id: analyzer.analyzerId, version: analyzer.analyzerVersion, mode: analyzer.mode },
      semanticMode: 'hybrid',
      embeddingStatus: 'available',
      embedding,
      warnings,
    };
  } catch (error) {
    if (options.signal?.aborted || (error instanceof Error && error.message === 'SEMANTIC_ANALYSIS_ABORTED')) throw new Error('SEMANTIC_ANALYSIS_ABORTED');
    if (options.embeddingPolicy === 'required') throw new Error('SEMANTIC_EMBEDDING_FAILED');
    warnings.push('Optional embedding provider failed validation or execution; deterministic heuristic analysis was retained.');
    return {
      schemaVersion: SEMANTIC_ANALYSIS_SCHEMA,
      sourceChecksum: checksum,
      sourceLength: rawPrompt.length,
      concept,
      analyzer: { id: analyzer.analyzerId, version: analyzer.analyzerVersion, mode: analyzer.mode },
      semanticMode: analyzer.mode === 'learned' ? 'learned' : 'heuristic',
      embeddingStatus: 'failed',
      warnings,
    };
  }
}

export function validateSemanticAnalysisResult(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const result = value as Partial<SemanticAnalysisResult>;
  if (result.schemaVersion !== SEMANTIC_ANALYSIS_SCHEMA || typeof result.sourceChecksum !== 'string' || !/^[a-f0-9]{64}$/.test(result.sourceChecksum)) return false;
  if (!Number.isInteger(result.sourceLength) || (result.sourceLength as number) < 3 || (result.sourceLength as number) > MAX_SEMANTIC_PROMPT_LENGTH || !result.concept) return false;
  if (result.concept.schemaVersion !== CONCEPT_SCHEMA_VERSION || typeof result.concept.checksum !== 'string' || !/^[a-f0-9]{64}$/.test(result.concept.checksum)) return false;
  if (!Array.isArray(result.warnings) || result.warnings.some((warning) => typeof warning !== 'string')) return false;
  if (!['heuristic', 'learned', 'manual', 'hybrid'].includes(String(result.semanticMode))) return false;
  if (!result.analyzer || typeof result.analyzer.id !== 'string' || !result.analyzer.id || typeof result.analyzer.version !== 'string' || !result.analyzer.version || !['heuristic', 'learned', 'manual'].includes(result.analyzer.mode)) return false;
  if (!['not-configured', 'available', 'failed'].includes(String(result.embeddingStatus))) return false;
  if (result.embeddingStatus === 'available') {
    if (!result.embedding || validateEmbedding(result.embedding, result.embedding.provider, result.sourceChecksum).length > 0 || result.semanticMode !== 'hybrid') return false;
  } else if (result.embedding !== undefined || result.semanticMode === 'hybrid' || result.semanticMode !== result.analyzer.mode) return false;
  return true;
}


/** Bind analysis to the exact DNA source, rejecting stale/cross-prompt embeddings. */
export function applySemanticAnalysisToDNA(
  dna: UniversalGameDNA,
  result: SemanticAnalysisResult
): UniversalGameDNA {
  if (!validateSemanticAnalysisResult(result)) throw new TypeError('INVALID_SEMANTIC_ANALYSIS_RESULT');
  if (dna.provenance.sourceChecksum !== result.sourceChecksum) throw new Error('SEMANTIC_SOURCE_CHECKSUM_MISMATCH');
  const { semanticRepresentation: _previousEmbedding, ...provenanceWithoutEmbedding } = dna.provenance;
  const provenance: UniversalGameDNA['provenance'] = {
    ...provenanceWithoutEmbedding,
    analyzer: { ...result.analyzer },
    ...(result.embeddingStatus === 'available' && result.embedding
      ? { semanticRepresentation: { ...result.embedding, vector: [...result.embedding.vector] } }
      : {}),
  };
  const next: UniversalGameDNA = { ...dna, provenance };
  const validation = validateUniversalGameDNA(next);
  if (!validation.valid) throw new Error(`SEMANTIC_DNA_INVALID:${validation.issues.map((issue) => issue.path).join(',')}`);
  return next;
}
