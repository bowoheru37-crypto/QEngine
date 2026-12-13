import { GoogleGenAI } from '@google/genai';
import type { EmbeddingProviderAdapter, EmbeddingVector } from './semanticUnderstanding.ts';

export const GEMINI_EMBEDDING_DEFAULT_MODEL = 'gemini-embedding-001' as const;
export const GEMINI_EMBEDDING_DEFAULT_DIMENSIONS = 768;
export const GEMINI_EMBEDDING_MIN_DIMENSIONS = 1;
export const GEMINI_EMBEDDING_MAX_DIMENSIONS = 3072;

interface GeminiEmbedContentResponse {
  embeddings?: Array<{ values?: number[] }>;
}
interface GeminiEmbeddingClient {
  models: {
    embedContent(input: {
      model: string;
      contents: string;
      config: { outputDimensionality: number; abortSignal?: AbortSignal };
    }): Promise<GeminiEmbedContentResponse>;
  };
}
export interface GeminiEmbeddingProviderOptions {
  apiKey?: string;
  model?: string;
  outputDimensionality?: number;
  /** Injection point for deterministic tests; production uses the official SDK client. */
  client?: GeminiEmbeddingClient;
}

function normalizeEmbedding(values: number[]): number[] {
  if (!Array.isArray(values) || values.length === 0 || !values.every(Number.isFinite)) {
    throw new Error('GEMINI_EMBEDDING_RESPONSE_INVALID');
  }
  const magnitude = Math.hypot(...values);
  if (!Number.isFinite(magnitude) || magnitude <= Number.EPSILON) {
    throw new Error('GEMINI_EMBEDDING_RESPONSE_INVALID');
  }
  return values.map((value) => value / magnitude);
}

/**
 * Server-side Gemini text embedding adapter for the provider-neutral semantic contract.
 * The API key is read only from server configuration; it is never returned or logged.
 * A client can be injected for tests. No network request is made until embed() is called.
 */
export function createGeminiEmbeddingProvider(
  options: GeminiEmbeddingProviderOptions = {}
): EmbeddingProviderAdapter {
  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  const model = options.model ?? GEMINI_EMBEDDING_DEFAULT_MODEL;
  const outputDimensionality = options.outputDimensionality ?? GEMINI_EMBEDDING_DEFAULT_DIMENSIONS;

  if (!options.client && !apiKey) throw new Error('GEMINI_API_KEY_MISSING');
  if (!model.trim() || model.length > 128) throw new TypeError('GEMINI_EMBEDDING_MODEL_INVALID');
  if (!Number.isInteger(outputDimensionality) || outputDimensionality < GEMINI_EMBEDDING_MIN_DIMENSIONS || outputDimensionality > GEMINI_EMBEDDING_MAX_DIMENSIONS) {
    throw new RangeError('GEMINI_EMBEDDING_DIMENSIONS_OUT_OF_BOUNDS');
  }

  const client = options.client ?? new GoogleGenAI({ apiKey });
  return {
    providerId: 'gemini',
    async embed(input): Promise<EmbeddingVector> {
      if (input.signal?.aborted) throw new Error('SEMANTIC_ANALYSIS_ABORTED');
      if (typeof input.text !== 'string' || input.text.trim().length < 1) throw new TypeError('GEMINI_EMBEDDING_TEXT_REQUIRED');
      if (typeof input.sourceChecksum !== 'string' || !input.sourceChecksum.trim()) throw new TypeError('GEMINI_EMBEDDING_CHECKSUM_REQUIRED');

      try {
        const response = await client.models.embedContent({
          model,
          contents: input.text,
          config: {
            outputDimensionality,
            ...(input.signal ? { abortSignal: input.signal } : {}),
          },
        });
        if (input.signal?.aborted) throw new Error('SEMANTIC_ANALYSIS_ABORTED');
        const values = response.embeddings?.[0]?.values;
        if (!values) throw new Error('GEMINI_EMBEDDING_RESPONSE_INVALID');
        const vector = normalizeEmbedding(values);
        return {
          provider: 'gemini',
          model,
          dimensions: vector.length,
          vector,
          normalized: true,
          sourceChecksum: input.sourceChecksum,
        };
      } catch (error) {
        if (input.signal?.aborted || (error instanceof Error && error.message === 'SEMANTIC_ANALYSIS_ABORTED')) {
          throw new Error('SEMANTIC_ANALYSIS_ABORTED');
        }
        throw new Error('GEMINI_EMBEDDING_FAILED');
      }
    },
  };
}
