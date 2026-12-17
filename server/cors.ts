/**
 * Strict Origin-validated CORS helpers for cross-origin frontends (such as
 * GitHub Pages at https://bowoheru37-crypto.github.io/QEngine/) calling the
 * Express / Cloud Run API backend with Bearer tokens and X-QEngine-User-Key.
 * Never emits wildcard `*`.
 */

const DEFAULT_TRUSTED_ORIGINS = ['https://bowoheru37-crypto.github.io'];

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export interface CorsConfigOptions {
  allowedOriginsEnv?: string;
  allowAllGitHubPages?: boolean;
  includeLocalDevOrigins?: boolean;
}

export function resolveCorsAllowedOrigin(
  requestOrigin: string | undefined,
  options: CorsConfigOptions = {}
): string | null {
  if (!requestOrigin) return null;
  const candidate = normalizeOrigin(requestOrigin);
  if (!candidate) return null;

  const allowlist = new Set<string>(DEFAULT_TRUSTED_ORIGINS);
  const rawEnv = options.allowedOriginsEnv ?? process.env.CORS_ALLOWED_ORIGINS ?? '';
  for (const item of rawEnv.split(',')) {
    const normalized = item ? normalizeOrigin(item) : null;
    if (normalized) allowlist.add(normalized);
  }

  if (options.includeLocalDevOrigins ?? process.env.NODE_ENV !== 'production') {
    allowlist.add('http://localhost:3000');
    allowlist.add('http://127.0.0.1:3000');
    allowlist.add('http://localhost:4173');
    allowlist.add('http://127.0.0.1:4173');
  }

  if (allowlist.has(candidate)) {
    return candidate;
  }

  const allowGitHubPagesSubdomains =
    options.allowAllGitHubPages ?? process.env.CORS_ALLOW_GITHUB_PAGES === 'true';
  if (allowGitHubPagesSubdomains) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' && /^[a-z0-9-]+\.github\.io$/i.test(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      return null;
    }
  }

  return null;
}
