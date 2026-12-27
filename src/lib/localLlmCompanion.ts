/**
 * Local GGUF language generation through a user-owned llama.cpp server.
 *
 * This adapter deliberately accepts loopback URLs only. It never downloads
 * weights, sends credentials, calls hosted providers, retries remotely or
 * substitutes a fake response when the model is unavailable.
 */

export const DEFAULT_LOCAL_LLM_URL = 'http://127.0.0.1:9931';

export type LocalLlmRole = 'system' | 'user' | 'assistant';

export interface LocalLlmMessage {
  role: LocalLlmRole;
  content: string;
}

export interface LocalLlmRequestOptions {
  baseUrl?: string;
  messages: readonly LocalLlmMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface LocalLlmHealthOptions {
  baseUrl?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export interface LocalLlmCompletion {
  text: string;
  model: string;
  finishReason: string | null;
}

const MAX_MESSAGES = 24;
const MAX_MESSAGE_CHARS = 12_000;
const MAX_TOTAL_INPUT_CHARS = 24_000;
const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_OUTPUT_CHARS = 48_000;
const MIN_TIMEOUT_MS = 100;
const MAX_TIMEOUT_MS = 180_000;

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1') return true;
  const octets = host.split('.');
  if (octets.length !== 4 || octets[0] !== '127') return false;
  return octets.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/** Normalize only local loopback origins; private-LAN and public URLs are rejected. */
export function normalizeLocalLlmBaseUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 512) {
    throw new TypeError('LOCAL_LLM_URL_INVALID');
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new TypeError('LOCAL_LLM_URL_INVALID');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new TypeError('LOCAL_LLM_URL_PROTOCOL_INVALID');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError('LOCAL_LLM_URL_COMPONENTS_INVALID');
  }
  if (!isLoopbackHost(url.hostname)) {
    throw new TypeError('LOCAL_LLM_LOOPBACK_ONLY');
  }
  if (url.pathname !== '/' && url.pathname !== '') {
    throw new TypeError('LOCAL_LLM_URL_PATH_UNSUPPORTED');
  }
  return url.origin;
}

function validateTimeout(timeoutMs: number): void {
  if (!Number.isInteger(timeoutMs) || timeoutMs < MIN_TIMEOUT_MS || timeoutMs > MAX_TIMEOUT_MS) {
    throw new RangeError('LOCAL_LLM_TIMEOUT_INVALID');
  }
}

function createAbortScope(parent: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  timedOut: () => boolean;
  dispose: () => void;
} {
  validateTimeout(timeoutMs);
  const controller = new AbortController();
  let timeoutElapsed = false;
  const abortFromParent = () => controller.abort();
  if (parent?.aborted) controller.abort();
  else parent?.addEventListener('abort', abortFromParent, { once: true });
  const timer = setTimeout(() => {
    timeoutElapsed = true;
    controller.abort();
  }, timeoutMs);
  return {
    signal: controller.signal,
    timedOut: () => timeoutElapsed,
    dispose: () => {
      clearTimeout(timer);
      parent?.removeEventListener('abort', abortFromParent);
    },
  };
}

function abortError(): DOMException {
  return new DOMException('Local language generation cancelled', 'AbortError');
}

async function readBoundedText(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
    throw new Error('LOCAL_LLM_RESPONSE_TOO_LARGE');
  }
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
      throw new Error('LOCAL_LLM_RESPONSE_TOO_LARGE');
    }
    return text;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      totalBytes += result.value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new Error('LOCAL_LLM_RESPONSE_TOO_LARGE');
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function validateMessages(messages: readonly LocalLlmMessage[]): LocalLlmMessage[] {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    throw new RangeError('LOCAL_LLM_MESSAGES_INVALID');
  }
  let total = 0;
  return messages.map((message) => {
    if (!message || !['system', 'user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string') {
      throw new TypeError('LOCAL_LLM_MESSAGE_INVALID');
    }
    const content = message.content.normalize('NFC').trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) {
      throw new RangeError('LOCAL_LLM_MESSAGE_LENGTH_INVALID');
    }
    total += content.length;
    if (total > MAX_TOTAL_INPUT_CHARS) {
      throw new RangeError('LOCAL_LLM_INPUT_TOO_LARGE');
    }
    return { role: message.role, content };
  });
}

function responseError(status: number, body: string): Error {
  let detail = body;
  try {
    const parsed = asRecord(JSON.parse(body));
    const nested = asRecord(parsed?.error);
    if (typeof nested?.message === 'string') detail = nested.message;
    else if (typeof parsed?.message === 'string') detail = parsed.message;
  } catch {
    // Return the bounded plain-text response below.
  }
  return new Error(`LOCAL_LLM_HTTP_${status}: ${detail.slice(0, 240)}`);
}

export async function checkLocalLlmCompanion(
  options: LocalLlmHealthOptions = {},
): Promise<boolean> {
  const base = normalizeLocalLlmBaseUrl(options.baseUrl ?? DEFAULT_LOCAL_LLM_URL);
  const timeoutMs = options.timeoutMs ?? 5_000;
  const scope = createAbortScope(options.signal, timeoutMs);
  try {
    const response = await (options.fetchImpl ?? fetch)(`${base}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: scope.signal,
    });
    if (!response.ok) return false;
    const body = await readBoundedText(response);
    const payload = asRecord(JSON.parse(body));
    return payload?.status === 'ok';
  } catch (error) {
    if (scope.timedOut()) throw new Error('LOCAL_LLM_HEALTH_TIMEOUT');
    if (options.signal?.aborted) throw abortError();
    throw error;
  } finally {
    scope.dispose();
  }
}

export async function generateLocalLlmCompletion(
  options: LocalLlmRequestOptions,
): Promise<LocalLlmCompletion> {
  const base = normalizeLocalLlmBaseUrl(options.baseUrl ?? DEFAULT_LOCAL_LLM_URL);
  const messages = validateMessages(options.messages);
  const temperature = options.temperature ?? 0.65;
  const maxTokens = options.maxTokens ?? 256;
  const timeoutMs = options.timeoutMs ?? 60_000;
  if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2) {
    throw new RangeError('LOCAL_LLM_TEMPERATURE_INVALID');
  }
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 1_024) {
    throw new RangeError('LOCAL_LLM_MAX_TOKENS_INVALID');
  }
  const model = options.model?.trim();
  if (model !== undefined && (!model || model.length > 128 || /[\u0000-\u001f]/.test(model))) {
    throw new TypeError('LOCAL_LLM_MODEL_INVALID');
  }

  const scope = createAbortScope(options.signal, timeoutMs);
  try {
    const response = await (options.fetchImpl ?? fetch)(`${base}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...(model ? { model } : {}),
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: scope.signal,
    });
    const responseText = await readBoundedText(response);
    if (!response.ok) throw responseError(response.status, responseText);

    let payload: JsonRecord | null;
    try {
      payload = asRecord(JSON.parse(responseText));
    } catch {
      throw new Error('LOCAL_LLM_RESPONSE_JSON_INVALID');
    }
    const choices = payload?.choices;
    const firstChoice = Array.isArray(choices) ? asRecord(choices[0]) : null;
    const message = asRecord(firstChoice?.message);
    const content = message?.content;
    if (typeof content !== 'string' || !content.trim() || content.length > MAX_OUTPUT_CHARS) {
      throw new Error('LOCAL_LLM_RESPONSE_CONTENT_INVALID');
    }
    return {
      text: content.trim(),
      model: typeof payload?.model === 'string' ? payload.model.slice(0, 128) : model ?? 'local model',
      finishReason: typeof firstChoice?.finish_reason === 'string'
        ? firstChoice.finish_reason.slice(0, 64)
        : null,
    };
  } catch (error) {
    if (scope.timedOut()) throw new Error('LOCAL_LLM_TIMEOUT');
    if (options.signal?.aborted) throw abortError();
    throw error;
  } finally {
    scope.dispose();
  }
}
