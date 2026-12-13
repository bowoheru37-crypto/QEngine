import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod/v4';

const MAX_MCP_BODY_BYTES = 4 * 1024 * 1024;
const MAX_UPSTREAM_RESPONSE_BYTES = 2 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 120_000;

async function callQEngine(config, fetchImpl, path, body, signal) {
  const response = await fetchImpl(`${config.apiBaseUrl}${path}`, {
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

export function createQEngineMcpHandler(config, fetchImpl = fetch) {
  if (!config?.apiBaseUrl || !config?.upstreamToken) {
    throw new Error('QEngine MCP upstream configuration is incomplete.');
  }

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
          const result = await callQEngine(config, fetchImpl, '/api/agent/health', undefined, signal);
          return { content: [{ type: 'text', text: JSON.stringify(result) }] };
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
          const result = await callQEngine(config, fetchImpl, '/api/agent/generate', {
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
