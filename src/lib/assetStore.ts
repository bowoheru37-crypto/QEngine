import type { QEngineAssetRecord } from '../types/assets';
import { MAX_ASSET_FILE_BYTES, MAX_PROJECT_ASSET_BYTES, MAX_PROJECT_ASSET_COUNT } from './assetPipeline';

const DATABASE_NAME = 'qengine-assets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'asset-blobs';

interface StoredAssetRow {
  id: string;
  projectId: string;
  asset: QEngineAssetRecord;
  blob: Blob;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('ASSET_STORAGE_UNAVAILABLE'));
  if (databasePromise) return databasePromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        databasePromise = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error('ASSET_STORAGE_OPEN_FAILED'));
    request.onblocked = () => reject(new Error('ASSET_STORAGE_BLOCKED'));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  databasePromise = opening;
  return opening;
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('ASSET_STORAGE_REQUEST_FAILED'));
  });
}

export interface StoredAsset {
  asset: QEngineAssetRecord;
  blob: Blob;
}

export async function listStoredAssets(projectId: string): Promise<QEngineAssetRecord[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const rows = await requestValue(transaction.objectStore(STORE_NAME).index('projectId').getAll(projectId)) as StoredAssetRow[];
  return rows.map((row) => row.asset).sort((a, b) => a.importedAt.localeCompare(b.importedAt));
}

export async function getStoredAsset(projectId: string, assetId: string): Promise<StoredAsset | null> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const row = await requestValue(transaction.objectStore(STORE_NAME).get(assetId)) as StoredAssetRow | undefined;
  if (!row || row.projectId !== projectId) return null;
  return { asset: row.asset, blob: row.blob };
}

export async function saveStoredAsset(projectId: string, asset: QEngineAssetRecord, blob: Blob): Promise<void> {
  if (!projectId || !/^[a-zA-Z0-9_-]{1,80}$/.test(projectId)) throw new Error('ASSET_PROJECT_ID_INVALID');
  if (!asset.id || blob.size <= 0 || blob.size > MAX_ASSET_FILE_BYTES) throw new Error('ASSET_FILE_LIMIT');
  const database = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const existingRequest = store.index('projectId').getAll(projectId);
    let failure: Error | null = null;

    existingRequest.onsuccess = () => {
      const rows = existingRequest.result as StoredAssetRow[];
      if (rows.some((row) => row.id === asset.id)) {
        failure = new Error('ASSET_DUPLICATE_ID');
        transaction.abort();
        return;
      }
      if (rows.length >= MAX_PROJECT_ASSET_COUNT) {
        failure = new Error('ASSET_PROJECT_COUNT_LIMIT');
        transaction.abort();
        return;
      }
      const totalBytes = rows.reduce((sum, row) => sum + row.blob.size, 0) + blob.size;
      if (totalBytes > MAX_PROJECT_ASSET_BYTES) {
        failure = new Error('ASSET_PROJECT_SIZE_LIMIT');
        transaction.abort();
        return;
      }
      store.add({ id: asset.id, projectId, asset, blob } satisfies StoredAssetRow);
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(failure || transaction.error || new Error('ASSET_STORAGE_WRITE_FAILED'));
    transaction.onabort = () => reject(failure || transaction.error || new Error('ASSET_STORAGE_WRITE_ABORTED'));
    existingRequest.onerror = () => {
      failure = existingRequest.error || new Error('ASSET_STORAGE_READ_FAILED');
      transaction.abort();
    };
  });
}

export async function deleteStoredAsset(projectId: string, assetId: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(assetId);
    request.onsuccess = () => {
      const row = request.result as StoredAssetRow | undefined;
      if (row?.projectId === projectId) store.delete(assetId);
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('ASSET_STORAGE_DELETE_FAILED'));
    transaction.onabort = () => reject(transaction.error || new Error('ASSET_STORAGE_DELETE_ABORTED'));
  });
}

export async function getStoredAssetTotals(projectId: string): Promise<{ count: number; sizeBytes: number }> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const rows = await requestValue(transaction.objectStore(STORE_NAME).index('projectId').getAll(projectId)) as StoredAssetRow[];
  return {
    count: rows.length,
    sizeBytes: rows.reduce((sum, row) => sum + row.blob.size, 0),
  };
}

export async function clearStoredProjectAssets(projectId: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.index('projectId').getAllKeys(projectId);
    request.onsuccess = () => {
      for (const key of request.result) store.delete(key);
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('ASSET_STORAGE_CLEAR_FAILED'));
    transaction.onabort = () => reject(transaction.error || new Error('ASSET_STORAGE_CLEAR_ABORTED'));
  });
}
