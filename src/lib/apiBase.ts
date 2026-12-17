/**
 * Helpers for routing `/api/*` requests across:
 * 1) Same-origin Express + Vite deployments (local, Cloud Run, Docker)
 * 2) GitHub Pages project deployments (`https://<user>.github.io/QEngine/`),
 *    optionally connected to an external Express/Cloud Run backend via
 *    `VITE_QENGINE_API_BASE_URL`.
 */

export function normalizeApiBaseUrl(raw?: string): string {
  const value = (
    raw ??
    ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_QENGINE_API_BASE_URL || '')
  )
    .trim()
    .replace(/^['"]|['"]$/g, '');

  if (!value) return '';

  try {
    const parsed = new URL(value);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]');
    if (!isHttps && !isLocalHttp) return '';
    if (parsed.username || parsed.password) return '';
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${cleanPath === '/' ? '' : cleanPath}`;
  } catch {
    return '';
  }
}

export function isGitHubPagesHost(hostname?: string, baseUrl?: string): boolean {
  const host = (
    hostname ??
    (typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '')
  )
    .trim()
    .toLowerCase();

  if (host.endsWith('.github.io')) return true;

  const base =
    baseUrl ??
    ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/');
  return base !== '/' && host !== 'localhost' && host !== '127.0.0.1';
}

export function hasExternalApiBackend(rawBaseUrl?: string): boolean {
  return Boolean(normalizeApiBaseUrl(rawBaseUrl));
}

export function isStaticPagesWithoutBackend(options?: {
  hostname?: string;
  baseUrl?: string;
  apiBaseUrl?: string;
}): boolean {
  return (
    isGitHubPagesHost(options?.hostname, options?.baseUrl) &&
    !hasExternalApiBackend(options?.apiBaseUrl)
  );
}

export function getApiUrl(path: string, rawBaseUrl?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = normalizeApiBaseUrl(rawBaseUrl);
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
