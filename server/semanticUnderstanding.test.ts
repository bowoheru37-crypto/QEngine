import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSemanticPrompt,
  applySemanticAnalysisToDNA,
  DeterministicConceptAnalyzer,
  SEMANTIC_ANALYSIS_SCHEMA,
  validateSemanticAnalysisResult,
  type EmbeddingProviderAdapter,
} from './semanticUnderstanding.ts';
import { createEmptyUniversalGameDNA, validateUniversalGameDNA } from './universalGameDNA.ts';

const prompt = 'Buat game platformer 2D dengan dash dan eksplorasi.';

function embeddingProvider(overrides: Record<string, unknown> = {}): EmbeddingProviderAdapter {
  return {
    providerId: 'test-embeddings',
    async embed(input) {
      return {
        provider: 'test-embeddings',
        model: 'fixture-model',
        dimensions: 3,
        vector: [0.1, 0.2, 0.3],
        normalized: false,
        sourceChecksum: input.sourceChecksum,
        ...overrides,
      };
    },
  };
}

test('offline semantic analysis is deterministic and explicitly heuristic', async () => {
  const first = await analyzeSemanticPrompt(prompt);
  const second = await analyzeSemanticPrompt(prompt);
  assert.deepEqual(first, second);
  assert.equal(first.schemaVersion, SEMANTIC_ANALYSIS_SCHEMA);
  assert.equal(first.semanticMode, 'heuristic');
  assert.equal(first.embeddingStatus, 'not-configured');
  assert.equal(first.analyzer.mode, 'heuristic');
  assert.equal(first.embedding, undefined);
  assert.equal(validateSemanticAnalysisResult(first), true);
});

test('optional embedding adapter receives normalized text and returns hybrid provenance', async () => {
  let received = '';
  const provider: EmbeddingProviderAdapter = {
    providerId: 'test-embeddings',
    async embed(input) {
      received = input.text;
      return {
        provider: this.providerId, model: 'fixture-model', dimensions: 2,
        vector: [Math.SQRT1_2, Math.SQRT1_2], normalized: true, sourceChecksum: input.sourceChecksum,
      };
    },
  };
  const result = await analyzeSemanticPrompt('  ｐｌａｔｆｏｒｍｅｒ   ２Ｄ dash  ', { embeddingProvider: provider });
  assert.equal(received, 'platformer 2D dash');
  assert.equal(result.semanticMode, 'hybrid');
  assert.equal(result.embeddingStatus, 'available');
  assert.equal(result.embedding?.dimensions, 2);
  assert.equal(result.analyzer.mode, 'heuristic');
  assert.equal(validateSemanticAnalysisResult(result), true);
});

test('normalized embedding claims are checked against the actual vector magnitude', async () => {
  const invalid = await analyzeSemanticPrompt(prompt, {
    embeddingProvider: embeddingProvider({ vector: [0.25, 0.75], normalized: true }),
  });
  assert.equal(invalid.embeddingStatus, 'failed');
  assert.equal(invalid.semanticMode, 'heuristic');
  assert.equal(invalid.embedding, undefined);
  assert.ok(invalid.warnings.some((warning) => warning.includes('heuristic analysis was retained')));

  const zero = await analyzeSemanticPrompt(prompt, {
    embeddingProvider: embeddingProvider({ vector: [0, 0, 0], normalized: false }),
  });
  assert.equal(zero.embeddingStatus, 'failed');
});

test('invalid optional embeddings fall back to heuristic analysis with a warning', async () => {
  const result = await analyzeSemanticPrompt(prompt, {
    embeddingProvider: embeddingProvider({ dimensions: 4, vector: [1, 2, Number.NaN] }),
  });
  assert.equal(result.embeddingStatus, 'failed');
  assert.equal(result.semanticMode, 'heuristic');
  assert.equal(result.embedding, undefined);
  assert.ok(result.warnings.some((warning) => warning.includes('heuristic analysis was retained')));
  assert.equal(validateSemanticAnalysisResult(result), true);
});

test('required embeddings fail closed when unavailable or invalid', async () => {
  await assert.rejects(
    analyzeSemanticPrompt(prompt, { embeddingPolicy: 'required' }),
    /SEMANTIC_EMBEDDING_REQUIRED/
  );
  await assert.rejects(
    analyzeSemanticPrompt(prompt, { embeddingProvider: embeddingProvider({ sourceChecksum: 'wrong' }), embeddingPolicy: 'required' }),
    /SEMANTIC_EMBEDDING_FAILED/
  );
});

test('embedding metadata must match provider, checksum and vector dimensions', async () => {
  const result = await analyzeSemanticPrompt(prompt, {
    embeddingProvider: embeddingProvider({ provider: 'other-provider', sourceChecksum: 'wrong', vector: [0.1] }),
  });
  assert.equal(result.embeddingStatus, 'failed');
  assert.equal(validateSemanticAnalysisResult(result), true);
});

test('custom learned analyzers retain their explicit provenance without claiming embeddings', async () => {
  const base = new DeterministicConceptAnalyzer();
  const analyzer = {
    analyzerId: 'server-llm-analyzer',
    analyzerVersion: '2026-12',
    mode: 'learned' as const,
    analyze: (input: string) => base.analyze(input),
  };
  const result = await analyzeSemanticPrompt(prompt, { analyzer });
  assert.equal(result.semanticMode, 'learned');
  assert.equal(result.embeddingStatus, 'not-configured');
  assert.equal(result.analyzer.id, 'server-llm-analyzer');
  assert.equal(validateSemanticAnalysisResult(result), true);
});

test('prompt bounds and cancellation are enforced before provider work', async () => {
  await assert.rejects(analyzeSemanticPrompt('x'), /PROMPT_OUT_OF_BOUNDS/);
  await assert.rejects(analyzeSemanticPrompt('x'.repeat(12_001)), /PROMPT_OUT_OF_BOUNDS/);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(analyzeSemanticPrompt(prompt, { signal: controller.signal }), /SEMANTIC_ANALYSIS_ABORTED/);
});

test('semantic result validator rejects inconsistent embedding status', async () => {
  const result = await analyzeSemanticPrompt(prompt);
  assert.equal(validateSemanticAnalysisResult({ ...result, semanticMode: 'hybrid' }), false);
  assert.equal(validateSemanticAnalysisResult({ ...result, sourceChecksum: 'not-a-checksum' }), false);
});


test('binds a semantic embedding to matching DNA provenance and rejects stale sources', async () => {
  const provider = embeddingProvider();
  const result = await analyzeSemanticPrompt(prompt, { embeddingProvider: provider });
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', result.sourceChecksum);
  const enriched = applySemanticAnalysisToDNA(dna, result);
  assert.equal(validateUniversalGameDNA(enriched).valid, true);
  assert.equal(enriched.provenance.semanticRepresentation?.sourceChecksum, result.sourceChecksum);
  assert.equal(enriched.provenance.analyzer.id, 'qengine-concept-lexicon');
  assert.throws(
    () => applySemanticAnalysisToDNA(createEmptyUniversalGameDNA('game-2', 'Other', 'wrong'), result),
    /SEMANTIC_SOURCE_CHECKSUM_MISMATCH/
  );
});

test('heuristic fallback removes any stale embedding from DNA provenance', async () => {
  const result = await analyzeSemanticPrompt(prompt);
  const dna = createEmptyUniversalGameDNA('game-1', 'Test', result.sourceChecksum);
  dna.provenance.semanticRepresentation = {
    provider: 'old-provider', model: 'old-model', dimensions: 1,
    vector: [1], normalized: true, sourceChecksum: result.sourceChecksum,
  };
  const enriched = applySemanticAnalysisToDNA(dna, result);
  assert.equal(enriched.provenance.semanticRepresentation, undefined);
  assert.equal(validateUniversalGameDNA(enriched).valid, true);
});


test('semantic analysis covers Indonesian and English prompts without changing heuristic provenance', async () => {
  const indonesian = await analyzeSemanticPrompt('Buat game platformer 2D untuk Android dengan eksplorasi dan lompatan.');
  const english = await analyzeSemanticPrompt('Create a 2D platformer for web with exploration and jumping.');
  assert.equal(indonesian.concept.intent, 'game');
  assert.ok(indonesian.concept.signals.genre.some((signal) => signal.id === 'platformer'));
  assert.deepEqual(indonesian.concept.constraints.platforms, ['android']);
  assert.equal(english.concept.intent, 'game');
  assert.ok(english.concept.signals.genre.some((signal) => signal.id === 'platformer'));
  assert.deepEqual(english.concept.constraints.platforms, ['web']);
  assert.equal(indonesian.semanticMode, 'heuristic');
  assert.equal(english.semanticMode, 'heuristic');
  assert.equal(indonesian.embedding, undefined);
  assert.equal(english.embedding, undefined);
});

test('semantic analysis preserves explicit ambiguity and contradictory constraints', async () => {
  const ambiguous = await analyzeSemanticPrompt('An abstract concept without a known object');
  const conflicting = await analyzeSemanticPrompt('Create a 2D and 3D online only game that must run offline');
  assert.ok(ambiguous.concept.ambiguities.length > 0);
  assert.ok(ambiguous.warnings.some((warning) => warning.includes('Ambiguous')));
  assert.ok(conflicting.concept.conflicts.length > 0);
  assert.ok(conflicting.warnings.some((warning) => warning.includes('Conflicting')));
});

test('empty and whitespace-only prompts are rejected before semantic analysis', async () => {
  await assert.rejects(analyzeSemanticPrompt(''), /PROMPT_OUT_OF_BOUNDS/);
  await assert.rejects(analyzeSemanticPrompt('   '), /PROMPT_OUT_OF_BOUNDS/);
});

test('thrown provider failures retain safe heuristic output or fail closed when required', async () => {
  const failingProvider: EmbeddingProviderAdapter = {
    providerId: 'offline-fixture',
    async embed() { throw new Error('provider unavailable'); },
  };
  const optional = await analyzeSemanticPrompt(prompt, { embeddingProvider: failingProvider });
  assert.equal(optional.embeddingStatus, 'failed');
  assert.equal(optional.semanticMode, 'heuristic');
  assert.ok(optional.warnings.some((warning) => warning.includes('heuristic analysis was retained')));
  await assert.rejects(
    analyzeSemanticPrompt(prompt, { embeddingProvider: failingProvider, embeddingPolicy: 'required' }),
    /SEMANTIC_EMBEDDING_FAILED/
  );
});


test('semantic result validation rejects tampered source spans and evidence confidence', async () => {
  const result = await analyzeSemanticPrompt(prompt);
  assert.ok(result.concept.signals.genre.some((signal) => signal.id === 'platformer'));

  const tamperedSpan = structuredClone(result);
  tamperedSpan.concept.signals.genre.find((signal) => signal.id === 'platformer')!.sourceSpans[0]!.start += 1;
  assert.equal(validateSemanticAnalysisResult(tamperedSpan), false);

  const tamperedConfidence = structuredClone(result);
  tamperedConfidence.concept.signals.genre.find((signal) => signal.id === 'platformer')!.evidenceConfidence.scope = 'semantic-confidence' as never;
  assert.equal(validateSemanticAnalysisResult(tamperedConfidence), false);

  const tamperedBoundary = structuredClone(result);
  tamperedBoundary.concept.signals.genre.find((signal) => signal.id === 'platformer')!.sourceSpans[0]!.text = 'platform';
  assert.equal(validateSemanticAnalysisResult(tamperedBoundary), false);
});
