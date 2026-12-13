import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createQEngineMcpHandler } from './mcp.mjs';
import {
  isAllowedHost,
  isValidBearerToken,
  isValidOriginHeader,
  readRequiredConfig,
} from './security.mjs';

const config = readRequiredConfig();
const MAX_MCP_BODY_BYTES = 4 * 1024 * 1024;

const mcpHandler = createQEngineMcpHandler(config);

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
    const forwardedHeaders = new Headers(req.headers);
    for (const header of ['authorization', 'host', 'connection', 'content-length', 'transfer-encoding']) {
      forwardedHeaders.delete(header);
    }
    const request = new Request(`${protocol}://${config.allowedHost}${req.url || '/mcp'}`, {
      method: req.method,
      headers: forwardedHeaders,
      ...(body?.length ? { body } : {}),
    });
    const response = await mcpHandler.fetch(request, {
      // The real bearer is verified above; never pass it deeper into the SDK.
      authInfo: { token: 'verified-bearer', clientId: 'qengine-chatgpt', scopes: [] },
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
