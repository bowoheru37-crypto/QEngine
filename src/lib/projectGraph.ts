import type { QEngineAssetManifestV1 } from '../types/assets';
import type { QEngineWorldDocumentV1 } from './worldDocuments';
import { validateAssetManifest } from './assetManifest';
import { reconcileProjectWorldReferences } from './projectAssetReferences';
import { validateWorldDocument } from './worldDocuments';

export const QENGINE_PROJECT_GRAPH_SCHEMA = 'qengine.project-graph/v1' as const;
export const MAX_PROJECT_GRAPH_DOCUMENTS = 500;
export const MAX_PROJECT_GRAPH_BYTES = 5 * 1024 * 1024;

export interface QEngineProjectGraphV1 {
  schemaVersion: typeof QENGINE_PROJECT_GRAPH_SCHEMA;
  projectId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
  documents: QEngineWorldDocumentV1[];
  assetManifest: QEngineAssetManifestV1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value));
}

function stableCompare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Validate the complete project graph and close every world-document asset reference. */
export function validateProjectGraph(value: unknown): QEngineProjectGraphV1 {
  let rawJson: string;
  try {
    rawJson = JSON.stringify(value);
  } catch {
    throw new Error('PROJECT_GRAPH_JSON_INVALID');
  }
  if (typeof rawJson !== 'string') throw new Error('PROJECT_GRAPH_JSON_INVALID');
  if (new TextEncoder().encode(rawJson).byteLength > MAX_PROJECT_GRAPH_BYTES) {
    throw new Error('PROJECT_GRAPH_SIZE_LIMIT');
  }
  if (!isRecord(value) || value.schemaVersion !== QENGINE_PROJECT_GRAPH_SCHEMA) {
    throw new Error('PROJECT_GRAPH_SCHEMA_INVALID');
  }
  const allowed = ['schemaVersion', 'projectId', 'name', 'createdAt', 'updatedAt', 'revision', 'documents', 'assetManifest'];
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new Error('PROJECT_GRAPH_UNKNOWN_FIELD');
  if (typeof value.projectId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value.projectId)) {
    throw new Error('PROJECT_GRAPH_ID_INVALID');
  }
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > 160) {
    throw new Error('PROJECT_GRAPH_NAME_INVALID');
  }
  if (!validTimestamp(value.createdAt) || !validTimestamp(value.updatedAt)
    || Date.parse(value.updatedAt) < Date.parse(value.createdAt)) {
    throw new Error('PROJECT_GRAPH_TIMESTAMP_INVALID');
  }
  if (!Number.isSafeInteger(value.revision) || Number(value.revision) < 0) {
    throw new Error('PROJECT_GRAPH_REVISION_INVALID');
  }
  if (!Array.isArray(value.documents) || value.documents.length > MAX_PROJECT_GRAPH_DOCUMENTS) {
    throw new Error('PROJECT_GRAPH_DOCUMENT_LIMIT');
  }

  const manifest = validateAssetManifest(value.assetManifest);
  if (manifest.projectId !== value.projectId) throw new Error('PROJECT_GRAPH_PROJECT_MISMATCH');

  const documents = value.documents.map(validateWorldDocument);
  const documentKeys = new Set<string>();
  for (const document of documents) {
    const key = document.schemaVersion + '\u0000' + document.id;
    if (documentKeys.has(key)) throw new Error('PROJECT_GRAPH_DOCUMENT_DUPLICATE');
    documentKeys.add(key);
  }

  const reconciledManifest = reconcileProjectWorldReferences(manifest, documents);
  const normalizedDocuments = [...documents].sort((a, b) =>
    stableCompare(a.schemaVersion, b.schemaVersion) || stableCompare(a.id, b.id),
  );
  const normalizedManifest: QEngineAssetManifestV1 = {
    ...reconciledManifest,
    assets: [...reconciledManifest.assets]
      .map((asset) => ({ ...asset, dependencies: [...asset.dependencies].sort(stableCompare) }))
      .sort((a, b) => stableCompare(a.id, b.id)),
    references: [...reconciledManifest.references].sort((a, b) => {
      const left = [a.assetId, a.ownerType, a.ownerId, a.role].join('\u0000');
      const right = [b.assetId, b.ownerType, b.ownerId, b.role].join('\u0000');
      return stableCompare(left, right);
    }),
    ...(reconciledManifest.legacyEntries ? { legacyEntries: [...reconciledManifest.legacyEntries] } : {}),
  };

  return {
    schemaVersion: QENGINE_PROJECT_GRAPH_SCHEMA,
    projectId: value.projectId,
    name: value.name.trim(),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    revision: Number(value.revision),
    documents: normalizedDocuments,
    assetManifest: normalizedManifest,
  };
}

/** Stable UTF-8 JSON envelope suitable for hashing, persistence and project transfer. */
export function serializeProjectGraph(value: unknown): string {
  const serialized = JSON.stringify(validateProjectGraph(value));
  if (new TextEncoder().encode(serialized).byteLength > MAX_PROJECT_GRAPH_BYTES) {
    throw new Error('PROJECT_GRAPH_SIZE_LIMIT');
  }
  return serialized;
}

/** Parse untrusted graph JSON without accepting unknown schema versions or fields. */
export function parseProjectGraph(serialized: string): QEngineProjectGraphV1 {
  if (typeof serialized !== 'string' || new TextEncoder().encode(serialized).byteLength > MAX_PROJECT_GRAPH_BYTES) {
    throw new Error('PROJECT_GRAPH_SIZE_LIMIT');
  }
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error('PROJECT_GRAPH_JSON_INVALID');
  }
  return validateProjectGraph(value);
}
