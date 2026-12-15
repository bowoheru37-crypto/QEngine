/**
 * QEngine Model Context Protocol bridge.
 *
 * Contract authority: docs/QENGINE_AGENT_API_OPENAPI.yaml.
 * This service is a stateless adapter; it must not duplicate generation,
 * refinement, project persistence, or artifact-validation logic owned by QEngine.
 */

import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';

const CONFIG = Object.freeze({
  MAX_MCP_BODY_BYTES: 4 * 1024 * 1024,
  MAX_UPSTREAM_RESPONSE_BYTES: 2 * 1024 * 1024,
  HEALTH_TIMEOUT_MS: 15_000,
  GENERATION_TIMEOUT_MS: 120_000,
  HEALTH_MAX_RETRIES: 2,
  RETRY_BASE_DELAY_MS: 250,
  ERROR_TEXT_LIMIT: 500,
});

const PATHS = Object.freeze({
  health: '/api/agent/health',
  generate: '/api/agent/generate',
});

const logger = {
  write(level, message, meta = {}) {
    const safeMeta = {};
    for (const [key, value] of Object.entries(meta)) {
      if (['operation', 'status', 'attempt', 'durationMs', 'errorCode'].includes(key) &&
          (typeof value === 'string' || Number.isFinite(value))) {
        safeMeta[key] = value;
      }
    }
    const entry = JSON.stringify({
      level,
      message,
      ...safeMeta,
      timestamp: new Date().toISOString(),
      service: 'qengine-mcp',
    });
    (level === 'error' ? console.error : level === 'warn' ? console.warn : console.info)(entry);
  },
};

class UpstreamError extends Error {
  constructor(message, { status = 0, code = 'UPSTREAM_ERROR', retryable = false } = {}) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function normalizeApiBaseUrl(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('QEngine MCP apiBaseUrl is required.');
  }
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('QEngine MCP apiBaseUrl must be a valid absolute URL.');
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new Error('QEngine MCP apiBaseUrl must use HTTPS outside local development.');
  }
  if (url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new Error('QEngine MCP apiBaseUrl must be an origin without credentials, path, query, or fragment.');
  }
  return url.origin;
}

function makeAbortError() {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function abortableDelay(ms, signal) {
  if (signal?.aborted) return Promise.reject(signal.reason || makeAbortError());
  return new Promise((resolve, reject) => {
    const timer = setTimeout(done, ms);
    function cleanup() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
    function done() {
      cleanup();
      resolve();
    }
    function onAbort() {
      cleanup();
      reject(signal.reason || makeAbortError());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Reads a Fetch response incrementally and enforces a hard byte ceiling before
 * decoding. This prevents response.text() from allocating an unbounded body.
 */
async function readBoundedText(response, maxBytes) {
  const header = response.headers.get('content-length');
  if (header !== null) {
    const declared = Number(header);
    if (Number.isFinite(declared) && declared > maxBytes) {
      await response.body?.cancel().catch(() => {});
      throw new UpstreamError('QEngine response exceeded the configured size limit.', {
        status: response.status,
        code: 'UPSTREAM_RESPONSE_TOO_LARGE',
      });
    }
  }

  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new UpstreamError('QEngine response exceeded the configured size limit.', {
          status: response.status,
          code: 'UPSTREAM_RESPONSE_TOO_LARGE',
        });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new UpstreamError('QEngine returned a response that is not valid UTF-8.', {
      status: response.status,
      code: 'UPSTREAM_INVALID_ENCODING',
    });
  }
}

function parseJson(raw, status) {
  try {
    return JSON.parse(raw);
  } catch {
    throw new UpstreamError(`QEngine returned invalid JSON (HTTP ${status}).`, {
      status,
      code: 'UPSTREAM_INVALID_JSON',
      retryable: status >= 500,
    });
  }
}

async function callQEngine(config, fetchImpl, path, body, signal, options = {}) {
  const method = body === undefined ? 'GET' : 'POST';
  const maxRetries = options.retrySafe && method === 'GET' ? CONFIG.HEALTH_MAX_RETRIES : 0;
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (signal?.aborted) throw signal.reason || makeAbortError();
    try {
      const response = await fetchImpl(`${config.apiBaseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${config.upstreamToken}`,
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          'User-Agent': 'QEngine-MCP/1.1.0',
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        redirect: 'error',
        signal,
      });

      const raw = await readBoundedText(response, CONFIG.MAX_UPSTREAM_RESPONSE_BYTES);
      const payload = raw.length ? parseJson(raw, response.status) : null;
      if (!response.ok) {
        const retryable = response.status === 408 || response.status === 425 ||
          response.status === 429 || response.status >= 500;
        throw new UpstreamError(`QEngine HTTP ${response.status}: ${response.status >= 500 ? 'upstream service unavailable' : 'request rejected'}.`, {
          status: response.status,
          code: `UPSTREAM_HTTP_${response.status}`,
          retryable,
        });
      }
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new UpstreamError('QEngine returned an unexpected JSON response shape.', {
          status: response.status,
          code: 'UPSTREAM_INVALID_SHAPE',
        });
      }
      return payload;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown upstream failure.');
      if (signal?.aborted || lastError.name === 'AbortError') throw lastError;
      const retryable = lastError instanceof UpstreamError
        ? lastError.code === 'UPSTREAM_RESPONSE_TOO_LARGE' ? false : lastError.retryable
        : true;
      if (!retryable || attempt >= maxRetries) throw lastError;
      await abortableDelay(CONFIG.RETRY_BASE_DELAY_MS * (2 ** attempt), signal);
    }
  }
  throw lastError || new Error('Unknown upstream failure.');
}

function toolError(operation, error) {
  const isAbort = error?.name === 'AbortError';
  const status = Number(error?.status) || undefined;
  logger.write('error', 'Upstream operation failed', {
    operation,
    ...(status ? { status } : {}),
    ...(typeof error?.code === 'string' ? { errorCode: error.code } : {}),
  });
  if (isAbort) {
    return { isError: true, content: [{ type: 'text', text: 'Permintaan QEngine dibatalkan atau melewati batas waktu.' }] };
  }
  const message = error instanceof UpstreamError
    ? error.message
    : 'QEngine tidak dapat memproses permintaan. Periksa ketersediaan layanan dan konfigurasi server.';
  return { isError: true, content: [{ type: 'text', text: message.slice(0, CONFIG.ERROR_TEXT_LIMIT) }] };
}

export function createQEngineMcpHandler(config, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') throw new Error('A Fetch-compatible implementation is required.');
  const normalizedConfig = {
    apiBaseUrl: normalizeApiBaseUrl(config?.apiBaseUrl),
    upstreamToken: typeof config?.upstreamToken === 'string' ? config.upstreamToken : '',
  };
  if (normalizedConfig.upstreamToken.length < 32) {
    throw new Error('QEngine MCP upstream token is required.');
  }

  return createMcpHandler(() => {
    const server = new McpServer(
      { name: 'qengine', version: '1.1.0' },
      { capabilities: { tools: {} } },
    );

    server.registerTool(
      'qengine_health',
      {
        title: 'Check QEngine readiness',
        description: 'Check the authenticated QEngine Agent API and configured AI provider readiness. Safe to call before generation.',
        inputSchema: z.object({}).strict(),
      },
      async (_input, extra) => {
        const startedAt = Date.now();
        try {
          const signal = AbortSignal.any([
            AbortSignal.timeout(CONFIG.HEALTH_TIMEOUT_MS),
            ...(extra?.signal ? [extra.signal] : []),
          ]);
          const result = await callQEngine(normalizedConfig, fetchImpl, PATHS.health, undefined, signal, { retrySafe: true });
          logger.write('info', 'Health check completed', { operation: 'health', durationMs: Date.now() - startedAt });
          return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
          };
        } catch (error) {
          return toolError('health', error);
        }
      },
    );

    server.registerTool(
      'qengine_generate_game',
      {
        title: 'Generate a playable QEngine browser game',
        description: 'Generate a self-contained HTML5 browser game through QEngine. Inputs follow the canonical Agent REST API contract. Returns the generated artifact and static-preflight result; this is not a physical-device runtime test.',
        inputSchema: z.object({
          prompt: z.string().trim().min(3).max(12_000)
            .describe('Detailed game concept, gameplay mechanics, controls, and win/loss conditions.'),
          targetPlatform: z.string().trim().min(2).max(80).optional()
            .describe('Target browser/device environment.'),
          visualStyle: z.string().trim().min(2).max(120).optional()
            .describe('Visual direction for the game.'),
        }).strict(),
      },
      async (input, extra) => {
        const startedAt = Date.now();
        try {
          const signal = AbortSignal.any([
            AbortSignal.timeout(CONFIG.GENERATION_TIMEOUT_MS),
            ...(extra?.signal ? [extra.signal] : []),
          ]);
          const payload = {
            prompt: input.prompt,
            targetPlatform: input.targetPlatform || 'Android mobile browser + desktop browser',
            visualStyle: input.visualStyle || 'Responsive, readable, mobile-first game art direction',
          };
          const result = await callQEngine(normalizedConfig, fetchImpl, PATHS.generate, payload, signal);
          const serialized = JSON.stringify(result);
          if (new TextEncoder().encode(serialized).byteLength > CONFIG.MAX_UPSTREAM_RESPONSE_BYTES) {
            throw new UpstreamError('Generated game is too large to return through MCP.', {
              code: 'UPSTREAM_RESPONSE_TOO_LARGE',
            });
          }
          logger.write('info', 'Game generation completed', { operation: 'generate', durationMs: Date.now() - startedAt });
          return { content: [{ type: 'text', text: serialized }] };
        } catch (error) {
          return toolError('generate', error);
        }
      },
    );

    return server;
  }, {
    responseMode: 'auto',
    maxRequestBodySize: CONFIG.MAX_MCP_BODY_BYTES,
    onerror(error) {
      // Never log request bodies, prompts, credentials, upstream text, or stacks.
      logger.write('error', 'MCP protocol error', {
        ...(typeof error?.code === 'string' ? { errorCode: error.code } : {}),
      });
    },
  });
}
