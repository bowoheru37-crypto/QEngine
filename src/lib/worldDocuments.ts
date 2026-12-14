export type QEngineSceneVector3 = readonly [number, number, number];

export interface QEngineSceneNodeV1 {
  id: string;
  name: string;
  type: 'node' | 'mesh' | 'camera' | 'light' | 'audio' | 'sprite' | 'terrain';
  parentId?: string;
  assetId?: string;
  position: QEngineSceneVector3;
  rotation: QEngineSceneVector3;
  scale: QEngineSceneVector3;
  visible: boolean;
}

export interface QEngineSceneDocumentV1 {
  schemaVersion: 'qengine.scene/v1';
  id: string;
  name: string;
  nodes: QEngineSceneNodeV1[];
  assetIds: string[];
}

export interface QEngineMapDocumentV1 {
  schemaVersion: 'qengine.map/v1';
  id: string;
  name: string;
  width: number;
  height: number;
  tileSize: number;
  layers: Array<{ id: string; name: string; visible: boolean; opacity: number; tiles: number[] }>;
  assetIds: string[];
}

export interface QEngineLevelDocumentV1 {
  schemaVersion: 'qengine.level/v1';
  id: string;
  name: string;
  entities: Array<{ id: string; type: string; x: number; y: number; rotation: number; assetId?: string }>;
  assetIds: string[];
}

export type QEngineWorldDocumentV1 = QEngineSceneDocumentV1 | QEngineMapDocumentV1 | QEngineLevelDocumentV1;

const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const NAME_LIMIT = 160;
const MAX_NODES = 20_000;
const MAX_ASSETS = 10_000;
// Bound aggregate tile allocations across every layer, not just each layer independently.
export const MAX_MAP_TOTAL_TILE_CELLS = 4_000_000;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

function assertId(value: unknown, code: string): asserts value is string {
  if (typeof value !== 'string' || !ID.test(value)) throw new Error(code);
}
function assertName(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > NAME_LIMIT) throw new Error('WORLD_NAME_INVALID');
}
function assertAssetIds(value: unknown): asserts value is string[] {
  if (!Array.isArray(value) || value.length > MAX_ASSETS || value.some((id) => typeof id !== 'string' || !ID.test(id))) {
    throw new Error('WORLD_ASSET_IDS_INVALID');
  }
  if (new Set(value).size !== value.length) throw new Error('WORLD_ASSET_IDS_DUPLICATE');
}
function assertVector(value: unknown, code: string): asserts value is QEngineSceneVector3 {
  if (!Array.isArray(value) || value.length !== 3 || value.some((part) => !finite(part) || Math.abs(part) > 1e9)) {
    throw new Error(code);
  }
}

export function validateSceneDocument(value: unknown): QEngineSceneDocumentV1 {
  if (!record(value) || value.schemaVersion !== 'qengine.scene/v1') throw new Error('SCENE_SCHEMA_INVALID');
  assertId(value.id, 'WORLD_ID_INVALID');
  assertName(value.name);
  assertAssetIds(value.assetIds);
  const referencedAssetIds = new Set(value.assetIds as string[]);
  if (!Array.isArray(value.nodes) || value.nodes.length > MAX_NODES) throw new Error('SCENE_NODES_INVALID');

  const ids = new Set<string>();
  const nodes = value.nodes.map((candidate) => {
    if (!record(candidate)) throw new Error('SCENE_NODE_INVALID');
    const node = candidate;
    assertId(node.id, 'SCENE_NODE_ID_INVALID');
    assertName(node.name);
    if (ids.has(node.id)) throw new Error('SCENE_NODE_DUPLICATE');
    ids.add(node.id);
    if (!['node', 'mesh', 'camera', 'light', 'audio', 'sprite', 'terrain'].includes(String(node.type))) {
      throw new Error('SCENE_NODE_TYPE_INVALID');
    }
    if (node.parentId !== undefined) assertId(node.parentId, 'SCENE_PARENT_INVALID');
    if (node.assetId !== undefined) {
      assertId(node.assetId, 'SCENE_ASSET_REFERENCE_INVALID');
      if (!referencedAssetIds.has(node.assetId)) throw new Error('SCENE_ASSET_MISSING');
    }
    assertVector(node.position, 'SCENE_POSITION_INVALID');
    assertVector(node.rotation, 'SCENE_ROTATION_INVALID');
    assertVector(node.scale, 'SCENE_SCALE_INVALID');
    if (node.visible !== undefined && typeof node.visible !== 'boolean') throw new Error('SCENE_VISIBILITY_INVALID');
    return {
      id: node.id, name: node.name, type: node.type,
      ...(node.parentId === undefined ? {} : { parentId: node.parentId }),
      ...(node.assetId === undefined ? {} : { assetId: node.assetId }),
      position: node.position, rotation: node.rotation, scale: node.scale,
      visible: node.visible === undefined ? true : node.visible,
    } as QEngineSceneNodeV1;
  });

  for (const node of nodes) {
    if (node.parentId && (!ids.has(node.parentId) || node.parentId === node.id)) throw new Error('SCENE_PARENT_MISSING');
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const settled = new Set<string>();
  for (const node of nodes) {
    const path = new Set<string>();
    let current: QEngineSceneNodeV1 | undefined = node;
    while (current?.parentId) {
      if (path.has(current.id) || settled.has(current.id)) {
        if (path.has(current.id)) throw new Error('SCENE_PARENT_CYCLE');
        break;
      }
      path.add(current.id);
      current = byId.get(current.parentId);
    }
    for (const id of path) settled.add(id);
  }
  return { schemaVersion: 'qengine.scene/v1', id: value.id, name: value.name, nodes, assetIds: [...value.assetIds] };
}

export function validateMapDocument(value: unknown): QEngineMapDocumentV1 {
  if (!record(value) || value.schemaVersion !== 'qengine.map/v1') throw new Error('MAP_SCHEMA_INVALID');
  assertId(value.id, 'WORLD_ID_INVALID');
  assertName(value.name);
  assertAssetIds(value.assetIds);
  if (!Number.isSafeInteger(value.width) || !Number.isSafeInteger(value.height)
    || (value.width as number) < 1 || (value.height as number) < 1
    || (value.width as number) * (value.height as number) > 4_000_000) throw new Error('MAP_DIMENSIONS_INVALID');
  if (!Number.isSafeInteger(value.tileSize) || (value.tileSize as number) < 1 || (value.tileSize as number) > 4096) {
    throw new Error('MAP_TILE_SIZE_INVALID');
  }
  if (!Array.isArray(value.layers) || value.layers.length > 256) throw new Error('MAP_LAYERS_INVALID');
  const ids = new Set<string>();
  let totalTileCells = 0;
  const layers = value.layers.map((candidate) => {
    if (!record(candidate)) throw new Error('MAP_LAYER_INVALID');
    assertId(candidate.id, 'MAP_LAYER_ID_INVALID');
    assertName(candidate.name);
    if (ids.has(candidate.id)) throw new Error('MAP_LAYER_DUPLICATE');
    ids.add(candidate.id);
    if (typeof candidate.visible !== 'boolean' || !finite(candidate.opacity) || candidate.opacity < 0 || candidate.opacity > 1) {
      throw new Error('MAP_LAYER_PROPERTIES_INVALID');
    }
    if (!Array.isArray(candidate.tiles) || candidate.tiles.length !== (value.width as number) * (value.height as number)) {
      throw new Error('MAP_TILES_INVALID');
    }
    totalTileCells += candidate.tiles.length;
    if (!Number.isSafeInteger(totalTileCells) || totalTileCells > MAX_MAP_TOTAL_TILE_CELLS) {
      throw new Error('MAP_TOTAL_TILE_LIMIT');
    }
    if (candidate.tiles.some((tile) => !Number.isSafeInteger(tile) || tile < -1 || tile > 0x7fffffff)) {
      throw new Error('MAP_TILES_INVALID');
    }
    return { id: candidate.id, name: candidate.name, visible: candidate.visible, opacity: candidate.opacity, tiles: [...candidate.tiles] };
  });
  return { schemaVersion: 'qengine.map/v1', id: value.id, name: value.name, width: value.width as number, height: value.height as number, tileSize: value.tileSize as number, layers, assetIds: [...value.assetIds] };
}

export function validateLevelDocument(value: unknown): QEngineLevelDocumentV1 {
  if (!record(value) || value.schemaVersion !== 'qengine.level/v1') throw new Error('LEVEL_SCHEMA_INVALID');
  assertId(value.id, 'WORLD_ID_INVALID');
  assertName(value.name);
  assertAssetIds(value.assetIds);
  const referencedAssetIds = new Set(value.assetIds as string[]);
  if (!Array.isArray(value.entities) || value.entities.length > MAX_NODES) throw new Error('LEVEL_ENTITIES_INVALID');
  const ids = new Set<string>();
  const entities = value.entities.map((candidate) => {
    if (!record(candidate)) throw new Error('LEVEL_ENTITY_INVALID');
    assertId(candidate.id, 'LEVEL_ENTITY_ID_INVALID');
    if (ids.has(candidate.id)) throw new Error('LEVEL_ENTITY_DUPLICATE');
    ids.add(candidate.id);
    if (typeof candidate.type !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_.:-]{0,63}$/.test(candidate.type)) throw new Error('LEVEL_ENTITY_TYPE_INVALID');
    for (const field of ['x', 'y', 'rotation']) if (!finite(candidate[field]) || Math.abs(candidate[field] as number) > 1e9) {
      throw new Error('LEVEL_ENTITY_TRANSFORM_INVALID');
    }
    if (candidate.assetId !== undefined) {
      assertId(candidate.assetId, 'LEVEL_ASSET_REFERENCE_INVALID');
      if (!referencedAssetIds.has(candidate.assetId)) throw new Error('LEVEL_ASSET_MISSING');
    }
    return { id: candidate.id, type: candidate.type, x: candidate.x as number, y: candidate.y as number, rotation: candidate.rotation as number, ...(candidate.assetId === undefined ? {} : { assetId: candidate.assetId }) };
  });
  return { schemaVersion: 'qengine.level/v1', id: value.id, name: value.name, entities, assetIds: [...value.assetIds] };
}

export function validateWorldDocument(value: unknown): QEngineWorldDocumentV1 {
  if (!record(value)) throw new Error('WORLD_DOCUMENT_INVALID');
  switch (value.schemaVersion) {
    case 'qengine.scene/v1': return validateSceneDocument(value);
    case 'qengine.map/v1': return validateMapDocument(value);
    case 'qengine.level/v1': return validateLevelDocument(value);
    default: throw new Error('WORLD_SCHEMA_UNSUPPORTED');
  }
}

/** Stable JSON representation for content hashing, diffs and reproducible project exports. */
export function serializeWorldDocument(value: unknown): string {
  return JSON.stringify(validateWorldDocument(value));
}
