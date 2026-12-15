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

async function closeHandler(handler) {
  try {
    await handler?.close?.();
  } catch {
    // Cleanup must not replace the protocol response or expose runtime details.
  }
}

/**
 * Keep the MCP handler alive for the full lifetime of a streaming response,
 * then close it on completion, error, or client cancellation.
 */
function closeAfterResponseBody(response, handler) {
  if (!response.body) {
    return closeHandler(handler).then(() => response);
  }

  const reader = response.body.getReader();
  let closed = false;
  const closeOnce = async () => {
    if (closed) return;
    closed = true;
    await closeHandler(handler);
  };

  const body = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          reader.releaseLock();
          controller.close();
          await closeOnce();
          return;
        }
        controller.enqueue(value);
      } catch (error) {
        try { reader.releaseLock(); } catch {}
        controller.error(error);
        await closeOnce();
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        try { reader.releaseLock(); } catch {}
        await closeOnce();
      }
    },
  });

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * Creates a Cloudflare Workers-compatible fetch handler around the canonical
 * MCP handler. MCP schemas, upstream calls, retries, and generation behavior
 * remain owned by mcp.mjs; this adapter only validates the edge request and
 * supplies the verified machine-auth context.
 *
 * A fresh stateless handler is created per HTTP request and closed when its
 * response stream completes or is cancelled. This avoids sharing protocol
 * server state between requests and prevents leaked sessions in long-lived
 * Worker isolates.
 */
export function createQEngineWorker(
  fetchImpl = globalThis.fetch,
  createHandler = createQEngineMcpHandler,
) {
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

      let handler;
      try {
        handler = createHandler(config, fetchImpl);
        const headers = new Headers(request.headers);
        for (const header of ['authorization', 'host', 'connection', 'content-length', 'transfer-encoding']) {
          headers.delete(header);
        }

        const forwardedRequest = new Request(request, { headers });
        const response = await handler.fetch(forwardedRequest, {
          // The actual bearer was verified above. Do not forward it into the SDK.
          authInfo: { token: 'verified-bearer', clientId: 'qengine-chatgpt', scopes: [] },
        });
        return closeAfterResponseBody(response, handler);
      } catch {
        await closeHandler(handler);
        return jsonResponse(400, { error: 'Invalid MCP request.' });
      }
    },
  };
}

export default createQEngineWorker();
