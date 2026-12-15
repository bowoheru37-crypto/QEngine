import { timingSafeEqual } from 'node:crypto';

export function isValidBearerToken(headerValue, expectedToken) {
  if (typeof headerValue !== 'string' || typeof expectedToken !== 'string' || expectedToken.length < 32) {
    return false;
  }

  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(headerValue);
  if (!match) return false;

  const supplied = Buffer.from(match[1], 'utf8');
  const expected = Buffer.from(expectedToken, 'utf8');
  try {
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  } finally {
    supplied.fill(0);
    expected.fill(0);
  }
}

export function isAllowedHost(headerHost, configuredHost) {
  if (typeof headerHost !== 'string' || !headerHost.trim()) return false;
  if (typeof configuredHost !== 'string' || !configuredHost.trim()) return false;

  const normalize = (value) => {
    const normalized = value.trim().toLowerCase();
    return normalized.endsWith('.') ? normalized.slice(0, -1) : normalized;
  };
  return normalize(headerHost) === normalize(configuredHost);
}

export function isValidOriginHeader(origin) {
  if (origin === undefined) return true;
  if (typeof origin !== 'string' || origin.length > 2048) return false;

  try {
    const parsed = new URL(origin);
    const normalizedOrigin = origin.endsWith('/') ? origin.slice(0, -1) : origin;
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.origin === normalizedOrigin;
  } catch {
    return false;
  }
}

export function readRequiredConfig(env = process.env) {
  const rawApiBaseUrl = (env.QENGINE_API_BASE_URL || '').trim();
  const apiBaseUrl = rawApiBaseUrl.endsWith('/') ? rawApiBaseUrl.slice(0, -1) : rawApiBaseUrl;
  const upstreamToken = (env.QENGINE_AGENT_API_KEY || '').trim();
  const mcpToken = (env.QENGINE_MCP_API_KEY || '').trim();
  const allowedHost = (env.MCP_ALLOWED_HOST || env.RENDER_EXTERNAL_HOSTNAME || '').trim().toLowerCase();

  if (!rawApiBaseUrl) throw new Error('QENGINE_API_BASE_URL is required.');
  const parsed = new URL(apiBaseUrl);
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('QENGINE_API_BASE_URL must use HTTPS except for local development.');
  }
  if (parsed.pathname !== '/' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('QENGINE_API_BASE_URL must be an origin without credentials, paths, query parameters, or fragments.');
  }
  if (upstreamToken.length < 32) throw new Error('QENGINE_AGENT_API_KEY must contain at least 32 characters.');
  if (mcpToken.length < 32) throw new Error('QENGINE_MCP_API_KEY must contain at least 32 characters.');
  if (!allowedHost) throw new Error('MCP_ALLOWED_HOST or RENDER_EXTERNAL_HOSTNAME is required.');

  const hostUrl = new URL(`http://${allowedHost}`);
  if (hostUrl.pathname !== '/' || hostUrl.username || hostUrl.password || hostUrl.search || hostUrl.hash) {
    throw new Error('MCP_ALLOWED_HOST must contain only the assigned hostname and optional port.');
  }

  const port = Number(env.PORT || 10000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  return { apiBaseUrl, upstreamToken, mcpToken, allowedHost, port };
}
