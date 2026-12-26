import fs from 'node:fs';
import path from 'node:path';
import { getFrontierRefinementPasses } from './frontierRefinement.ts';

export type NodeEnvMode = 'development' | 'production' | 'test';
export type AiProviderMode = 'auto' | 'gemini' | 'openai';
export type UserAuthMode = 'auto' | 'true' | 'false';

export interface ValidatedServerEnv {
  nodeEnv: NodeEnvMode;
  port: number;
  trustProxyHops: number;
  aiProvider: AiProviderMode;
  aiRefinePasses: 0 | 1;
  geminiFreeTierConfirmed: boolean;
  allowSharedGeminiFreeTier: boolean;
  mungilPlanningEnabled: boolean;
  userAuthMode: UserAuthMode;
  redisRestUrl: string;
  redisRestToken: string;
  requireSharedRateLimit: boolean;
  referenceUrlAllowedHosts: string[];
  corsAllowedOrigins: string[];
  corsAllowGitHubPages: boolean;
  warnings: string[];
}

export interface SafeEnvironmentSummary {
  nodeEnv: NodeEnvMode;
  port: number;
  trustProxyHops: number;
  aiProvider: AiProviderMode;
  aiRefinePasses: 0 | 1;
  mungilPlanningEnabled: boolean;
  sharedRateLimitConfigured: boolean;
  requireSharedRateLimit: boolean;
  corsCustomOriginsCount: number;
  corsAllowGitHubPages: boolean;
  referenceUrlHostsCount: number;
  firebaseDatabaseConfigured: boolean;
  agentBridgeConfigured: boolean;
  warningsCount: number;
}

function normalizeHost(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/\.+$/, '');
  if (!cleaned) return null;
  if (cleaned.includes('*') || cleaned.includes('://') || cleaned.includes('/')) {
    return null;
  }
  if (!/^[a-z0-9.-]+$/.test(cleaned)) return null;
  return cleaned;
}

function normalizeStrictOrigin(raw: string): string | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (cleaned === '*') return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseNodeEnv(raw: string | undefined): NodeEnvMode {
  const normalized = (raw || 'development').trim().toLowerCase();
  if (normalized === 'production') return 'production';
  if (normalized === 'test') return 'test';
  return 'development';
}

function parseAiProvider(raw: string | undefined): AiProviderMode {
  const normalized = (raw || 'auto').trim().toLowerCase();
  if (normalized === 'auto' || normalized === 'gemini' || normalized === 'openai') {
    return normalized;
  }
  throw new Error('AI_PROVIDER must be one of: auto, gemini, openai.');
}

function parseUserAuthMode(raw: string | undefined): UserAuthMode {
  const normalized = (raw || 'auto').trim().toLowerCase();
  if (normalized === '' || normalized === 'auto') return 'auto';
  if (normalized === 'true' || normalized === '1') return 'true';
  if (normalized === 'false' || normalized === '0') return 'false';
  throw new Error('QENGINE_REQUIRE_USER_AUTH must be one of: auto, true, false.');
}

/**
 * Minimal zero-dependency `.env` parser supporting comments, blank lines,
 * optional `export ` prefix, and matching single/double quotes.
 */
export function parseDotEnvContent(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const withoutExport = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = withoutExport.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = withoutExport.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function loadDotEnvIntoProcessEnv(): void {
  if (parseNodeEnv(process.env.NODE_ENV) === 'test') return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const parsed = parseDotEnvContent(fs.readFileSync(envPath, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (!value) continue;
      // Platform/runtime secrets already in process.env always win over local .env.
      if (process.env[key] === undefined || process.env[key] === '') {
        process.env[key] = value;
      }
    }
  } catch {
    // Ignore unreadable local .env without leaking contents.
  }
}

/**
 * Parses and validates the server runtime environment without logging or returning secrets.
 * Throws descriptive errors for fatal misconfigurations.
 */
export function loadAndValidateServerEnv(
  env: Record<string, string | undefined> = process.env
): ValidatedServerEnv {
  if (env === process.env) {
    loadDotEnvIntoProcessEnv();
  }
  const warnings: string[] = [];
  const nodeEnv = parseNodeEnv(env.NODE_ENV);

  const rawPort = env.PORT ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const rawHops = env.TRUST_PROXY_HOPS ?? '0';
  const trustProxyHops = Number(rawHops);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 10) {
    throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 10.');
  }

  const aiProvider = parseAiProvider(env.AI_PROVIDER);
  const aiRefinePasses = getFrontierRefinementPasses(env.QENGINE_AI_REFINE_PASSES);
  const userAuthMode = parseUserAuthMode(env.QENGINE_REQUIRE_USER_AUTH);

  const geminiFreeTierConfirmed = env.GEMINI_API_FREE_TIER_CONFIRMED === 'true';
  const allowSharedGeminiFreeTier = env.AI_ALLOW_SHARED_GEMINI_FREE_TIER === 'true';
  const mungilPlanningEnabled = env.QENGINE_MUNGIL_PLANNING_ENABLED === 'true';
  const corsAllowGitHubPages = env.CORS_ALLOW_GITHUB_PAGES === 'true';
  const requireSharedRateLimit = env.REQUIRE_SHARED_RATE_LIMIT === 'true';

  const rawRedisUrl = (env.UPSTASH_REDIS_REST_URL || '').trim();
  const redisRestUrl = rawRedisUrl.endsWith('/') ? rawRedisUrl.slice(0, -1) : rawRedisUrl;
  const redisRestToken = (env.UPSTASH_REDIS_REST_TOKEN || '').trim();

  if (Boolean(redisRestUrl) !== Boolean(redisRestToken)) {
    throw new Error('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured together.');
  }
  if (redisRestUrl) {
    let parsedRedisUrl: URL;
    try {
      parsedRedisUrl = new URL(redisRestUrl);
    } catch {
      throw new Error('UPSTASH_REDIS_REST_URL must be a valid URL.');
    }
    if (nodeEnv === 'production' && parsedRedisUrl.protocol !== 'https:') {
      throw new Error('UPSTASH_REDIS_REST_URL must use https:// in production.');
    }
  }
  if (nodeEnv === 'production' && requireSharedRateLimit && !redisRestUrl) {
    throw new Error('Shared rate limiting is required but Upstash Redis is not configured.');
  }

  const referenceUrlAllowedHosts: string[] = [];
  for (const item of (env.REFERENCE_URL_ALLOWED_HOSTS || '').split(',')) {
    if (!item.trim()) continue;
    const normalized = normalizeHost(item);
    if (!normalized) {
      warnings.push('Ignored malformed or wildcard entry in REFERENCE_URL_ALLOWED_HOSTS.');
      continue;
    }
    if (!referenceUrlAllowedHosts.includes(normalized)) {
      referenceUrlAllowedHosts.push(normalized);
    }
  }

  const corsAllowedOrigins: string[] = [];
  for (const item of (env.CORS_ALLOWED_ORIGINS || '').split(',')) {
    if (!item.trim()) continue;
    const normalized = normalizeStrictOrigin(item);
    if (!normalized) {
      warnings.push('Ignored invalid or wildcard entry in CORS_ALLOWED_ORIGINS.');
      continue;
    }
    if (!corsAllowedOrigins.includes(normalized)) {
      corsAllowedOrigins.push(normalized);
    }
  }

  const agentKey = (env.QENGINE_AGENT_API_KEY || '').trim();
  if (agentKey && agentKey.length < 32) {
    warnings.push('QENGINE_AGENT_API_KEY is shorter than 32 characters and will be rejected.');
  }

  const apiKeyPepper = (env.QENGINE_API_KEY_PEPPER || '').trim();
  if (apiKeyPepper && apiKeyPepper.length < 16) {
    warnings.push('QENGINE_API_KEY_PEPPER is shorter than 16 characters; using ephemeral process pepper instead.');
  }

  const sessionSecret = (env.QENGINE_SESSION_SECRET || '').trim();
  if (sessionSecret && sessionSecret.length < 16) {
    warnings.push('QENGINE_SESSION_SECRET is shorter than 16 characters; using ephemeral process secret instead.');
  }

  if (nodeEnv === 'production' && !redisRestUrl && !requireSharedRateLimit) {
    warnings.push('Running in production without Upstash Redis shared rate limiting (per-instance memory limiter only).');
  }

  if (nodeEnv === 'production' && !sessionSecret) {
    warnings.push('QENGINE_SESSION_SECRET is unset; session cookies use an ephemeral per-process secret.');
  }

  if (env.AI_ALLOW_PAID_PROVIDER === 'true' || env.OPENAI_API_KEY?.trim()) {
    warnings.push('Paid AI providers remain hard-disabled by QEngine zero-fee policy.');
  }

  if (env.GEMINI_API_KEY?.trim() && (!geminiFreeTierConfirmed || !allowSharedGeminiFreeTier)) {
    warnings.push('GEMINI_API_KEY is present, but online Gemini calls stay paused until Free Tier flags are explicitly true.');
  }

  return {
    nodeEnv,
    port,
    trustProxyHops,
    aiProvider,
    aiRefinePasses,
    geminiFreeTierConfirmed,
    allowSharedGeminiFreeTier,
    mungilPlanningEnabled,
    userAuthMode,
    redisRestUrl,
    redisRestToken,
    requireSharedRateLimit,
    referenceUrlAllowedHosts,
    corsAllowedOrigins,
    corsAllowGitHubPages,
    warnings,
  };
}

/**
 * Returns a non-sensitive diagnostic snapshot safe for `/api/health`.
 * Never includes credentials, tokens, hostnames, or raw environment strings.
 */
export function getEnvironmentSummary(
  config: ValidatedServerEnv,
  env: Record<string, string | undefined> = process.env
): SafeEnvironmentSummary {
  return {
    nodeEnv: config.nodeEnv,
    port: config.port,
    trustProxyHops: config.trustProxyHops,
    aiProvider: config.aiProvider,
    aiRefinePasses: config.aiRefinePasses,
    mungilPlanningEnabled: config.mungilPlanningEnabled,
    sharedRateLimitConfigured: Boolean(config.redisRestUrl && config.redisRestToken),
    requireSharedRateLimit: config.requireSharedRateLimit,
    corsCustomOriginsCount: config.corsAllowedOrigins.length,
    corsAllowGitHubPages: config.corsAllowGitHubPages,
    referenceUrlHostsCount: config.referenceUrlAllowedHosts.length,
    firebaseDatabaseConfigured: Boolean(env.VITE_FIREBASE_DATABASE_ID?.trim()),
    agentBridgeConfigured: Boolean(env.QENGINE_AGENT_API_KEY && env.QENGINE_AGENT_API_KEY.trim().length >= 32),
    warningsCount: config.warnings.length,
  };
}
