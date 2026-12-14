/**
 * Stable browser-local project namespace derived from the canonical game ID.
 * FNV-1a is used only to create a compact IndexedDB namespace; it is not an
 * authentication token, integrity check, or security boundary.
 */
export function getAssetProjectId(gameId: string | undefined): string | null {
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
