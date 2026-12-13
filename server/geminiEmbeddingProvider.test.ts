import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createGeminiEmbeddingProvider,
  GEMINI_EMBEDDING_DEFAULT_MODEL,
} from './geminiEmbeddingProvider.ts';
import { analyzeSemanticPrompt } from './semanticUnderstanding.ts';

function fakeClient(
  handler: (input: { model: string; contents: string; config: { outputDimensionality: number; abortSignal?: AbortSignal } }) => Promise<{ embeddings?: Array<{ values?: number[] }> }>
) {
  const calls: Array<{ model: string; contents: string; config: { outputDimensionality: number; abortSignal?: AbortSignal } }> = [];
  return {
    calls,
    client: {
      models: {
        async embedContent(input: { model: string; contents: string; config: { outputDimensionality: number; abortSignal?: AbortSignal } }) {
          calls.push(input);
          return handler(input);
        },
      },
    },
  };
}

test('creates a Gemini embedding adapter without making a network request', () => {
  const fake = fakeClient(async () => ({ embeddings: [{ values: [3, 4] }] }));
  const provider = createGeminiEmbeddingProvider({ client: fake.client });
  assert.equal(provider.providerId, 'gemini');
  assert.equal(fake.calls.length, 0);
});

test('calls official SDK contract, normalizes output and binds the source checksum', async () => {
  const fake = fakeClient(async () => ({ embeddings: [{ values: [3, 4] }] }));
  const provider = createGeminiEmbeddingProvider({
    apiKey: 'test-key',
    client: fake.client,
    outputDimensionality: 768,
  });
  const embedding = await provider.embed({ text: 'A game concept', sourceChecksum: 'sha256:source' });
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0]!.model, GEMINI_EMBEDDING_DEFAULT_MODEL);
  assert.equal(fake.calls[0]!.contents, 'A game concept');
  assert.equal(fake.calls[0]!.config.outputDimensionality, 768);
  assert.deepEqual(embedding.vector, [0.6, 0.8]);
  assert.equal(embedding.dimensions, 2);
  assert.equal(embedding.normalized, true);
  assert.equal(embedding.sourceChecksum, 'sha256:source');
});

test('integrates with the provider-neutral semantic analyzer as a learned embedding source', async () => {
  const fake = fakeClient(async () => ({ embeddings: [{ values: [1, 2, 2] }] }));
  const provider = createGeminiEmbeddingProvider({ client: fake.client });
  const result = await analyzeSemanticPrompt('Create a 2D platformer for web', {
    embeddingProvider: provider,
    embeddingPolicy: 'required',
  });
  assert.equal(result.semanticMode, 'hybrid');
  assert.equal(result.embeddingStatus, 'available');
  assert.equal(result.embedding?.provider, 'gemini');
  assert.equal(result.embedding?.dimensions, 3);
  assert.ok(result.embedding?.normalized);
});

test('fails closed for missing credentials, invalid dimensions, empty input and malformed vectors', async () => {
  assert.throws(() => createGeminiEmbeddingProvider({ apiKey: '' }), /GEMINI_API_KEY_MISSING/);
  assert.throws(() => createGeminiEmbeddingProvider({ client: fakeClient(async () => ({})).client, outputDimensionality: 0 }), /GEMINI_EMBEDDING_DIMENSIONS_OUT_OF_BOUNDS/);
  assert.throws(() => createGeminiEmbeddingProvider({ client: fakeClient(async () => ({})).client, outputDimensionality: 3073 }), /GEMINI_EMBEDDING_DIMENSIONS_OUT_OF_BOUNDS/);
  assert.doesNotThrow(() => createGeminiEmbeddingProvider({ client: fakeClient(async () => ({})).client, outputDimensionality: 10 }));
  const empty = createGeminiEmbeddingProvider({ client: fakeClient(async () => ({ embeddings: [{ values: [0, 0] }] })).client });
  await assert.rejects(empty.embed({ text: 'valid input', sourceChecksum: 'checksum' }), /GEMINI_EMBEDDING_FAILED/);
  const absent = createGeminiEmbeddingProvider({ client: fakeClient(async () => ({})).client });
  await assert.rejects(absent.embed({ text: 'valid input', sourceChecksum: 'checksum' }), /GEMINI_EMBEDDING_FAILED/);
});

test('propagates cancellation before making an SDK request', async () => {
  const fake = fakeClient(async () => ({ embeddings: [{ values: [1, 0] }] }));
  const provider = createGeminiEmbeddingProvider({ client: fake.client });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    provider.embed({ text: 'A concept', sourceChecksum: 'checksum', signal: controller.signal }),
    /SEMANTIC_ANALYSIS_ABORTED/
  );
  assert.equal(fake.calls.length, 0);
});

test('does not disclose provider error details or API key material', async () => {
  const fake = fakeClient(async () => { throw new Error('remote provider error includes sensitive detail'); });
  const provider = createGeminiEmbeddingProvider({ apiKey: 'do-not-return-this', client: fake.client });
  await assert.rejects(
    provider.embed({ text: 'A concept', sourceChecksum: 'checksum' }),
    (error: unknown) => error instanceof Error && error.message === 'GEMINI_EMBEDDING_FAILED' && !error.message.includes('do-not-return-this')
  );
});
