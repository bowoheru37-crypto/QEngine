import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';
import {
  isAllowedHost,
  isValidBearerToken,
  isValidOriginHeader,
  readRequiredConfig,
} from './security.mjs';

const config = readRequiredConfig();
const MAX_MCP_BODY_BYTES = 4 * 1024 * 1024;
const MAX_UPSTREAM_RESPONSE_BYTES = 2 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 120_000;

async function callQEngine(path, body, signal) {
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${config.upstreamToken}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });

  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > MAX_UPSTREAM_RESPONSE_BYTES) {
    throw new Error('QEngine response exceeded the allowed size.');
  }

  const raw = await response.text();
  if (Buffer.byteLength(raw, 'utf8') > MAX_UPSTREAM_RESPONSE_BYTES) {
    throw new Error('QEngine response exceeded the allowed size.');
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new Error(`QEngine returned a non-JSON response (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const message = typeof payload.error === 'string' ? payload.error : 'QEngine request failed.';
    throw new Error(`QEngine HTTP ${response.status}: ${message.slice(0, 300)}`);
  }
  return payload;
}

function createQEngineMcpHandler() {
  return createMcpHandler(() => {
    const server = new McpServer(
      { name: 'qengine', version: '1.0.0' },
      { capabilities: { tools: {} } },
    );

    server.registerTool(
      'qengine_health',
      {
        title: 'Check QEngine readiness',
        description: 'Check the live QEngine backend and its configured AI generation providers.',
        inputSchema: z.object({}),
      },
      async (_input, extra) => {
        try {
          const signal = AbortSignal.any([
            AbortSignal.timeout(15_000),
            ...(extra?.signal ? [extra.signal] : []),
          ]);
          const result = await callQEngine('/api/agent/health', undefined, signal);
          return {
            content: [{ type: 'text', text: JSON.stringify(result) }],
          };
        } catch {
          return {
            isError: true,
            content: [{ type: 'text', text: 'QEngine health check failed. Verify backend availability and server-side credentials.' }],
          };
        }
      },
    );

    server.registerTool(
      'qengine_generate_game',
      {
        title: 'Generate a playable QEngine game',
        description: 'Generate a self-contained HTML5 browser game through QEngine. Returns HTML source after static preflight validation; it does not claim runtime or physical-device testing.',
        inputSchema: z.object({
          prompt: z.string().trim().min(3).max(12_000).describe('Detailed game concept and gameplay requirements.'),
          targetPlatform: z.string().trim().min(2).max(80).optional().describe('Target browser/device environment.'),
          visualStyle: z.string().trim().min(2).max(120).optional().describe('Visual direction for the game.'),
        }),
      },
      async (input, extra) => {
        try {
          const signal = AbortSignal.any([
            AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
            ...(extra?.signal ? [extra.signal] : []),
          ]);
          const result = await callQEngine('/api/agent/generate', {
            prompt: input.prompt,
            targetPlatform: input.targetPlatform || 'Android mobile browser + desktop browser',
            visualStyle: input.visualStyle || 'Responsive, readable, mobile-first game art direction',
          }, signal);

          const serialized = JSON.stringify(result);
          if (Buffer.byteLength(serialized, 'utf8') > MAX_UPSTREAM_RESPONSE_BYTES) {
            throw new Error('Generated game is too large to return through MCP.');
          }
          return { content: [{ type: 'text', text: serialized }] };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown generation error.';
          return {
            isError: true,
            content: [{ type: 'text', text: message.slice(0, 500) }],
          };
        }
      },
    );

    return server;
  }, {
    responseMode: 'auto',
    maxRequestBodySize: MAX_MCP_BODY_BYTES,
    onerror(error) {
      // Deliberately omit prompts, tokens and upstream response bodies from logs.
      console.error('[qengine-mcp] MCP protocol error:', error.message);
    },
  });
}

const mcpHandler = createQEngineMcpHandler();

async function readRequestBody(req) {
  const declaredLength = Number(req.headers['content-length'] || 0);
  if (declaredLength > MAX_MCP_BODY_BYTES) throw Object.assign(new Error('Request body too large.'), { statusCode: 413 });

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_MCP_BODY_BYTES) throw Object.assign(new Error('Request body too large.'), { statusCode: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const httpServer = createServer(async (req, res) => {
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;

  if (req.method === 'GET' && pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'qengine-mcp' }));
    return;
  }

  if (pathname !== '/mcp') {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }

  if (!isAllowedHost(req.headers.host, config.allowedHost) || !isValidOriginHeader(req.headers.origin)) {
    res.writeHead(403, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Forbidden host or origin.' }));
    return;
  }

  if (!isValidBearerToken(req.headers.authorization, config.mcpToken)) {
    res.writeHead(401, {
      'content-type': 'application/json',
      'www-authenticate': 'Bearer',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify({ error: 'Unauthorized.' }));
    return;
  }

  if (!['POST', 'GET', 'DELETE'].includes(req.method || '')) {
    res.writeHead(405, { allow: 'GET, POST, DELETE' });
    res.end();
    return;
  }

  try {
    const body = ['GET', 'DELETE'].includes(req.method) ? undefined : await readRequestBody(req);
    const forwardedProtocol = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const isLocalHost = config.allowedHost.startsWith('localhost') || config.allowedHost.startsWith('127.0.0.1');
    const protocol = forwardedProtocol === 'https' || !isLocalHost ? 'https' : 'http';
    const request = new Request(`${protocol}://${config.allowedHost}${req.url || '/mcp'}`, {
      method: req.method,
      headers: req.headers,
      ...(body?.length ? { body } : {}),
    });
    const response = await mcpHandler.fetch(request, {
      authInfo: { token: config.mcpToken, clientId: 'qengine-chatgpt', scopes: [] },
    });

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (!['connection', 'transfer-encoding', 'keep-alive'].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    if (!response.body) {
      res.end();
      return;
    }
    Readable.fromWeb(response.body).pipe(res);
  } catch (error) {
    if (!res.headersSent) {
      const status = Number(error?.statusCode) || 400;
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ error: status === 413 ? 'Request body too large.' : 'Invalid MCP request.' }));
    } else {
      res.destroy();
    }
  }
});

httpServer.listen(config.port, '0.0.0.0', () => {
  console.log(`[qengine-mcp] listening on port ${config.port}`);
});

async function shutdown() {
  httpServer.close();
  await mcpHandler.close();
}

process.once('SIGTERM', () => { void shutdown(); });
process.once('SIGINT', () => { void shutdown(); });
