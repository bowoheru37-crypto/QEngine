const PROJECT_ID_PATTERN = /^project_[a-f0-9]{32}$/;
const LEGACY_PROJECT_ID_PATTERN = /^game_[a-f0-9]{16}$/;

/**
 * Creates an opaque local namespace for a project that has not been saved to Cloud.
 * This ID is not an authorization credential; ownership is enforced separately.
 */
export function createAssetProjectId(): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('ASSET_PROJECT_ID_CRYPTO_UNAVAILABLE');
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return `project_${hex}`;
}

export function isAssetProjectId(value: unknown): value is string {
  return typeof value === 'string'
    && (PROJECT_ID_PATTERN.test(value) || LEGACY_PROJECT_ID_PATTERN.test(value));
}

/**
 * Stable legacy namespace derived from the canonical Cloud game ID.
 * FNV-1a is only a compact namespace mapping, never an integrity or security control.
 */
export function getAssetProjectId(gameId: string | undefined, explicitProjectId?: string): string | null {
  if (isAssetProjectId(explicitProjectId)) return explicitProjectId;
  if (typeof gameId !== 'string' || !gameId.trim() || gameId.length > 512) return null;
  const bytes = new TextEncoder().encode(gameId.trim());
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = (hash * prime) & mask;
  }
  return `game_${hash.toString(16).padStart(16, '0')}`;
}

/** Resolves a saved project ID or creates a durable ID for an unsaved local project. */
export function ensureAssetProjectId(projectId?: string, gameId?: string): string {
  return getAssetProjectId(gameId, projectId) || createAssetProjectId();
}
