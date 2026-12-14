import { createQEngineMcpHandler } from './mcp.mjs';
import {
  isAllowedHost,
  isValidBearerToken,
  isValidOriginHeader,
  readRequiredConfig,
} from './security.mjs';

const MCP_PATH = '/mcp';
const HEALTH_PATH = '/healthz';
const MAX_MCP_BODY_BYTES = 4 * 1024 * 1024;

function jsonResponse(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });
}

/**
 * Creates a Cloudflare Workers-compatible fetch handler around the canonical
 * MCP handler. MCP schemas, upstream calls, retries, and generation behavior
 * remain owned by mcp.mjs; this adapter only validates the edge request and
 * supplies the verified machine-auth context.
 *
 * The handler is cached per Worker env object so the server-only upstream token
 * is not repeatedly re-parsed and the stateless MCP handler can be reused by
 * the isolate. Cloudflare secret rotation creates a new deployment/isolate.
 */
export function createQEngineWorker(fetchImpl = globalThis.fetch) {
  const handlers = new WeakMap();

  return {
    async fetch(request, env) {
      const url = new URL(request.url);

      if (request.method === 'GET' && url.pathname === HEALTH_PATH) {
        return jsonResponse(200, { ok: true, service: 'qengine-mcp' });
      }

      if (url.pathname !== MCP_PATH) {
        return jsonResponse(404, { error: 'Not found.' });
      }

      if (!['GET', 'POST', 'DELETE'].includes(request.method)) {
        return new Response(null, {
          status: 405,
          headers: { allow: 'GET, POST, DELETE', 'cache-control': 'no-store' },
        });
      }

      if (!env || typeof env !== 'object') {
        return jsonResponse(503, { error: 'MCP service is not configured.' });
      }

      let config;
      try {
        config = readRequiredConfig(env);
      } catch {
        return jsonResponse(503, { error: 'MCP service is not configured.' });
      }

      if (
        !isAllowedHost(request.headers.get('host'), config.allowedHost) ||
        !isValidOriginHeader(request.headers.get('origin') ?? undefined)
      ) {
        return jsonResponse(403, { error: 'Forbidden host or origin.' });
      }

      if (!isValidBearerToken(request.headers.get('authorization'), config.mcpToken)) {
        return jsonResponse(401, { error: 'Unauthorized.' }, {
          'www-authenticate': 'Bearer',
        });
      }

      const declaredLength = request.headers.get('content-length');
      if (declaredLength !== null) {
        const length = Number(declaredLength);
        if (Number.isFinite(length) && length > MAX_MCP_BODY_BYTES) {
          return jsonResponse(413, { error: 'Request body too large.' });
        }
      }

      let handler = handlers.get(env);
      if (!handler) {
        try {
          handler = createQEngineMcpHandler(config, fetchImpl);
          handlers.set(env, handler);
        } catch {
          return jsonResponse(503, { error: 'MCP service is not configured.' });
        }
      }

      const headers = new Headers(request.headers);
      for (const header of ['authorization', 'host', 'connection', 'content-length', 'transfer-encoding']) {
        headers.delete(header);
      }

      try {
        const forwardedRequest = new Request(request, { headers });
        return await handler.fetch(forwardedRequest, {
          // The actual bearer was verified above. Do not forward it into the SDK.
          authInfo: { token: 'verified-bearer', clientId: 'qengine-chatgpt', scopes: [] },
        });
      } catch {
        return jsonResponse(400, { error: 'Invalid MCP request.' });
      }
    },
  };
}

export default createQEngineWorker();
