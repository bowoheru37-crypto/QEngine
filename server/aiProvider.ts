export type GenerationProvider = 'gemini' | 'openai';

type JsonSchema = Record<string, unknown>;

function toJsonSchema(source: Record<string, unknown>): JsonSchema {
  const sourceType = String(source.type || '').toUpperCase();
  if (sourceType === 'OBJECT') {
    const rawProperties = (source.properties || {}) as Record<string, Record<string, unknown>>;
    const properties = Object.fromEntries(
      Object.entries(rawProperties).map(([key, value]) => [key, toJsonSchema(value)])
    );
    return {
      type: 'object',
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    };
  }
  if (sourceType === 'ARRAY') {
    return {
      type: 'array',
      items: toJsonSchema((source.items || { type: 'STRING' }) as Record<string, unknown>),
    };
  }
  if (sourceType === 'STRING') return { type: 'string' };
  if (sourceType === 'NUMBER') return { type: 'number' };
  if (sourceType === 'INTEGER') return { type: 'integer' };
  if (sourceType === 'BOOLEAN') return { type: 'boolean' };
  return { type: 'string' };
}

export function isOpenAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

/** Paid provider calls are disabled unless the operator explicitly opts in. */
export function isPaidAiProviderAllowed(): boolean {
  return process.env.AI_ALLOW_PAID_PROVIDER === 'true';
}

/**
 * This is an operator attestation, not a remote billing verification. Set it
 * only after confirming the Gemini project is eligible for Free Tier and has
 * no linked billing account. Google does not expose project billing tier via
 * the inference API key.
 */
export function isGeminiFreeTierConfirmed(): boolean {
  return process.env.GEMINI_API_FREE_TIER_CONFIRMED === 'true';
}

/**
 * The current server key is shared across requests, not user BYOK. Keep that
 * path disabled unless the owner explicitly accepts shared Free Tier quota
 * consumption. Per-user Gemini BYOK remains a separate, unimplemented gate.
 */
export function isSharedGeminiFreeTierAllowed(): boolean {
  return process.env.AI_ALLOW_SHARED_GEMINI_FREE_TIER === 'true';
}

export function isGeminiAllowed(): boolean {
  const freeTierSharedKeyAllowed =
    isGeminiFreeTierConfirmed() && isSharedGeminiFreeTierAllowed();
  return Boolean(process.env.GEMINI_API_KEY?.trim()) &&
    (freeTierSharedKeyAllowed || isPaidAiProviderAllowed());
}

export function isOpenAIAllowed(): boolean {
  return isOpenAIConfigured() && isPaidAiProviderAllowed();
}

export function getGenerationProviderMode(): 'auto' | GenerationProvider {
  const value = (process.env.AI_PROVIDER || 'auto').trim().toLowerCase();
  if (value === 'openai' || value === 'gemini' || value === 'auto') return value;
  throw new Error('AI_PROVIDER_INVALID');
}

export function getGenerationProviderStatus() {
  return {
    mode: getGenerationProviderMode(),
    costPolicy: isPaidAiProviderAllowed() ? 'paid-explicit-opt-in' : 'free-only',
    paidProviderAllowed: isPaidAiProviderAllowed(),
    openaiConfigured: isOpenAIConfigured(),
    openaiAllowed: isOpenAIAllowed(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiFreeTierConfirmed: isGeminiFreeTierConfirmed(),
    sharedGeminiFreeTierAllowed: isSharedGeminiFreeTierAllowed(),
    geminiAllowed: isGeminiAllowed(),
    openaiModel: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
  };
}

export async function generateOpenAIStructuredJson(options: {
  systemInstruction: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  signal?: AbortSignal;
  schemaName?: string;
}): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error('OPENAI_API_KEY_MISSING');
  if (!isPaidAiProviderAllowed()) throw new Error('AI_PROVIDER_NOT_CONFIGURED');

  const schema = toJsonSchema(options.responseSchema);
  const configuredMaxTokens = Number(process.env.OPENAI_MAX_OUTPUT_TOKENS || 24000);
  const maxOutputTokens = Number.isInteger(configuredMaxTokens) && configuredMaxTokens >= 1024 && configuredMaxTokens <= 64000
    ? configuredMaxTokens
    : 24000;
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
      instructions: options.systemInstruction,
      input: options.prompt,
      text: {
        format: {
          type: 'json_schema',
          name: (options.schemaName || 'qengine_game_output').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
          strict: true,
          schema,
        },
      },
      max_output_tokens: maxOutputTokens,
    }),
    signal: options.signal,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const safeBody = body.replace(/(sk-[A-Za-z0-9_-]{12,})/g, '[redacted]').slice(0, 500);
    throw new Error(`OPENAI_API_ERROR_${response.status}: ${safeBody}`);
  }

  const payload = await response.json() as {
    status?: string;
    output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
    error?: { message?: string };
  };
  if (payload.status && payload.status !== 'completed') {
    throw new Error(`OPENAI_RESPONSE_${payload.status.toUpperCase()}`);
  }
  const text = (payload.output || [])
    .filter((item) => item.type === 'message')
    .flatMap((item) => item.content || [])
    .filter((item) => item.type === 'output_text' && typeof item.text === 'string')
    .map((item) => item.text || '')
    .join('')
    .trim();
  if (!text) throw new Error(payload.error?.message || 'OPENAI_EMPTY_RESPONSE');
  JSON.parse(text);
  return text;
}
