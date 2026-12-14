import type { QEngineAssetManifestV1, QEngineAssetReference } from '../types/assets';
import { validateAssetManifest } from './assetManifest';
import { validateWorldDocument } from './worldDocuments';

const OWNER_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_LEGACY_ENTRIES = 200;

function referenceKey(reference: QEngineAssetReference): string {
  return [reference.assetId, reference.ownerType, reference.ownerId, reference.role].join('\u0000');
}

/**
 * Returns whether this project graph already contains a reconciled legacy game
 * reference. An existing graph with only scene/map/level documents must still
 * accept the original game's legacy manifest on its first migration pass.
 */
export function hasMigratedLegacyGameAssetReferences(manifestInput: unknown): boolean {
  const manifest = validateAssetManifest(manifestInput);
  return manifest.references.some((reference) =>
    reference.ownerType === 'game' && reference.role === 'legacy-manifest',
  );
}

function sortedReferences(references: readonly QEngineAssetReference[]): QEngineAssetReference[] {
  const unique = new Map<string, QEngineAssetReference>();
  for (const reference of references) unique.set(referenceKey(reference), reference);
  // Use locale-independent UTF-16 code-unit ordering so manifests serialize identically
  // across browsers, Node runtimes, and CI machines with different locale settings.
  return [...unique.values()].sort((a, b) => {
    const left = referenceKey(a);
    const right = referenceKey(b);
    return left < right ? -1 : left > right ? 1 : 0;
  });
}

/**
 * Converts validated scene/map/level documents into typed asset references.
 * Every referenced ID must already exist in the project's verified asset manifest;
 * this function never invents or silently repairs asset records.
 */
export function collectWorldAssetReferences(
  documents: readonly unknown[],
  manifestInput: unknown,
): QEngineAssetReference[] {
  const manifest = validateAssetManifest(manifestInput);
  const assetIds = new Set(manifest.assets.map((asset) => asset.id));
  const owners = new Set<string>();
  const references: QEngineAssetReference[] = [];

  for (const candidate of documents) {
    const document = validateWorldDocument(candidate);
    const ownerType = document.schemaVersion === 'qengine.scene/v1'
      ? 'scene'
      : document.schemaVersion === 'qengine.map/v1'
        ? 'map'
        : 'level';
    const ownerKey = ownerType + '\u0000' + document.id;
    if (owners.has(ownerKey)) throw new Error('PROJECT_WORLD_OWNER_DUPLICATE');
    owners.add(ownerKey);

    const documentAssetIds = new Set(document.assetIds);
    for (const assetId of documentAssetIds) {
      if (!assetIds.has(assetId)) throw new Error('PROJECT_WORLD_ASSET_MISSING');
    }

    const rolesByAsset = new Map<string, Set<string>>();
    const addRole = (assetId: string, role: string) => {
      const roles = rolesByAsset.get(assetId) ?? new Set<string>();
      roles.add(role);
      rolesByAsset.set(assetId, roles);
    };

    if (document.schemaVersion === 'qengine.scene/v1') {
      for (const node of document.nodes) {
        if (node.assetId) addRole(node.assetId, 'node:' + node.type);
      }
    } else if (document.schemaVersion === 'qengine.level/v1') {
      for (const entity of document.entities) {
        if (entity.assetId) addRole(entity.assetId, 'entity:' + entity.type);
      }
    }

    for (const assetId of documentAssetIds) {
      const roles = rolesByAsset.get(assetId);
      if (!roles || roles.size === 0) {
        addRole(assetId, ownerType === 'scene' ? 'scene-resource' : ownerType === 'map' ? 'map-resource' : 'level-resource');
      }
      for (const role of rolesByAsset.get(assetId) ?? []) {
        references.push({ assetId, ownerType, ownerId: document.id, role });
      }
    }
  }

  return sortedReferences(references);
}

/**
 * Rebuilds world-owned references from canonical documents while retaining
 * game-owned references. Stale scene/map/level references are removed.
 */
export function reconcileProjectWorldReferences(
  manifestInput: unknown,
  documents: readonly unknown[],
): QEngineAssetManifestV1 {
  const manifest = validateAssetManifest(manifestInput);
  const gameReferences = manifest.references.filter((reference) => reference.ownerType === 'game');
  return validateAssetManifest({
    ...manifest,
    references: sortedReferences([...gameReferences, ...collectWorldAssetReferences(documents, manifest)]),
  });
}

/**
 * Migrates legacy GeneratedGame.assetManifest entries only when a filename
 * resolves to exactly one already-verified asset record. Missing or ambiguous
 * names remain visible in legacyEntries for explicit user repair.
 */
export function migrateLegacyGameAssetReferences(
  manifestInput: unknown,
  gameId: string,
  legacyEntries?: readonly string[],
  updatedAt = new Date().toISOString(),
): QEngineAssetManifestV1 {
  const manifest = validateAssetManifest(manifestInput);
  if (!OWNER_ID.test(gameId)) throw new Error('ASSET_REFERENCE_INVALID');

  const entries = legacyEntries ?? manifest.legacyEntries ?? [];
  if (!Array.isArray(entries) || entries.length > MAX_LEGACY_ENTRIES
    || entries.some((entry) => typeof entry !== 'string' || entry.length > 240
      || /[\u0000-\u001f\u007f]/.test(entry))) {
    throw new Error('ASSET_LEGACY_ENTRIES_INVALID');
  }

  const assetsByName = new Map<string, typeof manifest.assets>();
  for (const asset of manifest.assets) {
    const key = asset.name.trim().toLowerCase();
    const matches = assetsByName.get(key) ?? [];
    matches.push(asset);
    assetsByName.set(key, matches);
  }

  const references = [...manifest.references];
  const unresolved: string[] = [];
  const seenUnresolved = new Set<string>();
  for (const rawEntry of entries) {
    const entry = rawEntry.trim();
    if (!entry) {
      if (!seenUnresolved.has(rawEntry)) {
        unresolved.push(rawEntry);
        seenUnresolved.add(rawEntry);
      }
      continue;
    }
    const matches = assetsByName.get(entry.toLowerCase()) ?? [];
    if (matches.length !== 1) {
      if (!seenUnresolved.has(rawEntry)) {
        unresolved.push(rawEntry);
        seenUnresolved.add(rawEntry);
      }
      continue;
    }
    references.push({
      assetId: matches[0].id,
      ownerType: 'game',
      ownerId: gameId,
      role: 'legacy-manifest',
    });
  }

  return validateAssetManifest({
    ...manifest,
    updatedAt,
    references: sortedReferences(references),
    ...(unresolved.length > 0 ? { legacyEntries: unresolved } : { legacyEntries: undefined }),
  });
}

/**
 * Explicitly repairs one unresolved legacy filename after a user selects the
 * verified project asset it should reference. The graph remains revision-safe
 * at the persistence boundary; this helper only produces a validated manifest.
 */
export function resolveLegacyGameAssetReference(
  manifestInput: unknown,
  gameId: string,
  legacyEntry: string,
  assetId: string,
  updatedAt = new Date().toISOString(),
): QEngineAssetManifestV1 {
  const manifest = validateAssetManifest(manifestInput);
  if (!OWNER_ID.test(gameId)) throw new Error('ASSET_REFERENCE_INVALID');
  const currentLegacyEntries = manifest.legacyEntries;
  if (typeof legacyEntry !== 'string' || !currentLegacyEntries?.includes(legacyEntry)) {
    throw new Error('ASSET_LEGACY_ENTRY_NOT_FOUND');
  }
  if (!manifest.assets.some((asset) => asset.id === assetId)) {
    throw new Error('ASSET_REFERENCE_INVALID');
  }

  const unresolved = [...currentLegacyEntries];
  unresolved.splice(unresolved.indexOf(legacyEntry), 1);
  const reference: QEngineAssetReference = {
    assetId,
    ownerType: 'game',
    ownerId: gameId,
    role: 'legacy-manifest',
  };
  return validateAssetManifest({
    ...manifest,
    updatedAt,
    references: sortedReferences([...manifest.references, reference]),
    ...(unresolved.length > 0 ? { legacyEntries: unresolved } : { legacyEntries: undefined }),
  });
}
