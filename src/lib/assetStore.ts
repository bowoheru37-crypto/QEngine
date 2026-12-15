import type { QEngineAssetRecord } from '../types/assets';
import {
  MAX_ASSET_FILE_BYTES,
  MAX_PROJECT_ASSET_BYTES,
  MAX_PROJECT_ASSET_COUNT,
  validateAssetManifest,
} from './assetManifest';

const DATABASE_NAME = 'qengine-project-assets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'project-assets';
const PROJECT_INDEX = 'by-project';

interface StoredAssetRow {
  projectId: string;
  assetId: string;
  asset: QEngineAssetRecord;
  blob: Blob;
}

export interface StoredAsset {
  asset: QEngineAssetRecord;
  blob: Blob;
}

export interface StoredAssetTotals {
  count: number;
  sizeBytes: number;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function assertProjectId(projectId: string): void {
  if (typeof projectId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(projectId)) {
    throw new Error('ASSET_PROJECT_ID_INVALID');
  }
}

function storageError(error: unknown, fallback: string): Error {
  const name = error && typeof error === 'object' && 'name' in error
    ? String((error as { name?: unknown }).name)
    : '';

  if (name === 'QuotaExceededError') return new Error('ASSET_STORAGE_QUOTA_EXCEEDED');
  if (name === 'ConstraintError') return new Error('ASSET_DUPLICATE_ID');
  if (name === 'AbortError') return new Error('ASSET_STORAGE_ABORTED');
  if (error instanceof Error) return error;
  return new Error(fallback);
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('ASSET_STORAGE_UNAVAILABLE'));
  }
  if (databasePromise) return databasePromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    let settled = false;

    request.onupgradeneeded = () => {
      const database = request.result;
      let store: IDBObjectStore;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        store = database.createObjectStore(STORE_NAME, {
          keyPath: ['projectId', 'assetId'],
        });
      } else {
        store = request.transaction!.objectStore(STORE_NAME);
      }

      if (!store.indexNames.contains(PROJECT_INDEX)) {
        store.createIndex(PROJECT_INDEX, 'projectId', { unique: false });
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };
      databasePromise = Promise.resolve(database);
      resolve(database);
    };

    request.onerror = () => {
      settled = true;
      databasePromise = null;
      reject(storageError(request.error, 'ASSET_STORAGE_OPEN_FAILED'));
    };

    request.onblocked = () => {
      settled = true;
      databasePromise = null;
      reject(new Error('ASSET_STORAGE_BLOCKED'));
    };
  });

  databasePromise = opening;
  return opening;
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(storageError(request.error, 'ASSET_STORAGE_REQUEST_FAILED'));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(storageError(transaction.error, 'ASSET_STORAGE_TRANSACTION_ABORTED'));
    transaction.onerror = () => {
      // The abort event carries the final transaction error.
    };
  });
}

function assertStoredRow(row: StoredAssetRow | undefined, projectId: string, assetId: string): StoredAsset {
  if (!row || row.projectId !== projectId || row.assetId !== assetId
    || !row.asset || !row.blob
    || row.asset.id !== assetId
    || !Number.isSafeInteger(row.asset.sizeBytes)
    || row.asset.sizeBytes !== row.blob.size) {
    throw new Error('ASSET_STORAGE_RECORD_CORRUPT');
  }
  return { asset: row.asset, blob: row.blob };
}

function validateAssetForStorage(
  projectId: string,
  asset: QEngineAssetRecord,
  blob: Blob,
): QEngineAssetRecord {
  assertProjectId(projectId);
  if (!blob || typeof blob.size !== 'number' || blob.size <= 0 || blob.size > MAX_ASSET_FILE_BYTES) {
    throw new Error('ASSET_FILE_LIMIT');
  }
  if (blob.size !== asset.sizeBytes) throw new Error('ASSET_SIZE_MISMATCH');
  if (blob.type && blob.type !== asset.mimeType) throw new Error('ASSET_MIME_MISMATCH');

  const manifest = validateAssetManifest({
    schemaVersion: 'qengine.assets/v1',
    projectId,
    updatedAt: new Date().toISOString(),
    assets: [asset],
    references: [],
  });
  return manifest.assets[0];
}

async function sha256Hex(blob: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('ASSET_STORAGE_CRYPTO_UNAVAILABLE');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Persist an asset and its metadata atomically.
 *
 * The compound [projectId, assetId] key prevents IDs in separate projects
 * from colliding. Count and byte limits are checked inside the readwrite
 * transaction, so concurrent tabs cannot reserve the same remaining capacity.
 * Content deduplication is checked in this same transaction to prevent
 * simultaneous tabs from persisting identical bytes under different IDs.
 */
export async function saveStoredAsset(
  projectId: string,
  asset: QEngineAssetRecord,
  blob: Blob,
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  const validatedAsset = validateAssetForStorage(projectId, asset, blob);
  if (options.signal?.aborted) throw new Error('ASSET_STORAGE_ABORTED');

  const actualChecksum = await sha256Hex(blob);
  if (actualChecksum !== validatedAsset.sha256) throw new Error('ASSET_CHECKSUM_MISMATCH');
  if (options.signal?.aborted) throw new Error('ASSET_STORAGE_ABORTED');

  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const projectIndex = store.index(PROJECT_INDEX);
    let failure: Error | null = null;

    const cleanup = () => options.signal?.removeEventListener('abort', abortTransaction);
    const abortTransaction = () => {
      failure = new Error('ASSET_STORAGE_ABORTED');
      try {
        transaction.abort();
      } catch {
        // The transaction may already have completed or aborted.
      }
    };

    transaction.oncomplete = () => {
      cleanup();
      resolve();
    };
    transaction.onerror = () => {
      if (!failure) failure = storageError(transaction.error, 'ASSET_STORAGE_WRITE_FAILED');
    };
    transaction.onabort = () => {
      cleanup();
      reject(failure || storageError(transaction.error, 'ASSET_STORAGE_WRITE_ABORTED'));
    };

    if (options.signal) {
      options.signal.addEventListener('abort', abortTransaction, { once: true });
      // Abort may happen after the earlier preflight check but just before
      // the listener is attached. AbortSignal does not replay past events.
      if (options.signal.aborted) {
        abortTransaction();
        return;
      }
    }

    const cursorRequest = projectIndex.openCursor(IDBKeyRange.only(projectId));
    let count = 0;
    let totalBytes = 0;

    cursorRequest.onerror = () => {
      failure = storageError(cursorRequest.error, 'ASSET_STORAGE_READ_FAILED');
      try {
        transaction.abort();
      } catch {
        // The transaction may already have aborted.
      }
    };

    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (cursor) {
        const row = cursor.value as StoredAssetRow;
        const rowSize = row?.blob?.size;
        if (!Number.isSafeInteger(rowSize) || rowSize <= 0 || row.asset?.sizeBytes !== rowSize) {
          failure = new Error('ASSET_STORAGE_RECORD_CORRUPT');
          transaction.abort();
          return;
        }
        if (row.asset.sha256 === validatedAsset.sha256) {
          failure = new Error('ASSET_DUPLICATE_CHECKSUM');
          transaction.abort();
          return;
        }
        count += 1;
        totalBytes += rowSize;
        if (!Number.isSafeInteger(totalBytes) || totalBytes > MAX_PROJECT_ASSET_BYTES) {
          failure = new Error('ASSET_PROJECT_SIZE_LIMIT');
          transaction.abort();
          return;
        }
        cursor.continue();
        return;
      }

      if (count >= MAX_PROJECT_ASSET_COUNT) {
        failure = new Error('ASSET_PROJECT_COUNT_LIMIT');
        transaction.abort();
        return;
      }
      if (totalBytes + blob.size > MAX_PROJECT_ASSET_BYTES) {
        failure = new Error('ASSET_PROJECT_SIZE_LIMIT');
        transaction.abort();
        return;
      }

      store.add({
        projectId,
        assetId: validatedAsset.id,
        asset: validatedAsset,
        blob,
      } satisfies StoredAssetRow);
    };

  });
}


export interface StoredAssetInput {
  asset: QEngineAssetRecord;
  blob: Blob;
}

/**
 * Atomically persists a bounded batch after validating every record and checksum.
 * The single IndexedDB transaction prevents partially imported project bundles.
 */
export async function saveStoredAssets(
  projectId: string,
  entries: readonly StoredAssetInput[],
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  assertProjectId(projectId);
  if (!Array.isArray(entries)) throw new Error('ASSET_STORAGE_RECORD_INVALID');
  if (entries.length === 0) return;
  if (entries.length > MAX_PROJECT_ASSET_COUNT) throw new Error('ASSET_PROJECT_COUNT_LIMIT');

  const ids = new Set<string>();
  const checksums = new Set<string>();
  const validated: StoredAssetInput[] = [];
  let incomingBytes = 0;

  for (const entry of entries) {
    if (options.signal?.aborted) throw new Error('ASSET_STORAGE_ABORTED');
    if (!entry || !entry.asset || !(entry.blob instanceof Blob)) {
      throw new Error('ASSET_STORAGE_RECORD_INVALID');
    }
    const asset = validateAssetForStorage(projectId, entry.asset, entry.blob);
    if (ids.has(asset.id)) throw new Error('ASSET_DUPLICATE_ID');
    ids.add(asset.id);
    if (checksums.has(asset.sha256)) throw new Error('ASSET_DUPLICATE_CHECKSUM');
    checksums.add(asset.sha256);
    incomingBytes += entry.blob.size;
    if (!Number.isSafeInteger(incomingBytes) || incomingBytes > MAX_PROJECT_ASSET_BYTES) {
      throw new Error('ASSET_PROJECT_SIZE_LIMIT');
    }
    const actualChecksum = await sha256Hex(entry.blob);
    if (actualChecksum !== asset.sha256) throw new Error('ASSET_CHECKSUM_MISMATCH');
    validated.push({ asset, blob: entry.blob });
  }

  if (options.signal?.aborted) throw new Error('ASSET_STORAGE_ABORTED');
  const database = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const projectIndex = store.index(PROJECT_INDEX);
    const existingIds = new Set<string>();
    const incomingChecksums = new Set(validated.map(({ asset }) => asset.sha256));
    let count = 0;
    let totalBytes = 0;
    let failure: Error | null = null;
    let settled = false;

    const cleanup = () => options.signal?.removeEventListener('abort', abortTransaction);
    const failTransaction = (error: Error) => {
      if (!failure) failure = error;
      try {
        transaction.abort();
      } catch {
        // The transaction may already have completed or aborted.
      }
    };
    const abortTransaction = () => failTransaction(new Error('ASSET_STORAGE_ABORTED'));

    transaction.oncomplete = () => {
      settled = true;
      cleanup();
      resolve();
    };
    transaction.onerror = () => {
      if (!failure) failure = storageError(transaction.error, 'ASSET_STORAGE_BATCH_WRITE_FAILED');
    };
    transaction.onabort = () => {
      settled = true;
      cleanup();
      reject(failure || storageError(transaction.error, 'ASSET_STORAGE_BATCH_ABORTED'));
    };

    if (options.signal) {
      options.signal.addEventListener('abort', abortTransaction, { once: true });
      if (options.signal.aborted) {
        abortTransaction();
        return;
      }
    }

    const cursorRequest = projectIndex.openCursor(IDBKeyRange.only(projectId));
    cursorRequest.onerror = () => failTransaction(storageError(cursorRequest.error, 'ASSET_STORAGE_READ_FAILED'));
    cursorRequest.onsuccess = () => {
      if (settled || failure) return;
      const cursor = cursorRequest.result;
      if (cursor) {
        const row = cursor.value as StoredAssetRow;
        const rowSize = row?.blob?.size;
        if (!Number.isSafeInteger(rowSize) || rowSize <= 0 || row.asset?.sizeBytes !== rowSize
          || typeof row.assetId !== 'string') {
          failTransaction(new Error('ASSET_STORAGE_RECORD_CORRUPT'));
          return;
        }
        existingIds.add(row.assetId);
        if (incomingChecksums.has(row.asset.sha256)) {
          failTransaction(new Error('ASSET_DUPLICATE_CHECKSUM'));
          return;
        }
        count += 1;
        totalBytes += rowSize;
        if (!Number.isSafeInteger(totalBytes) || totalBytes > MAX_PROJECT_ASSET_BYTES) {
          failTransaction(new Error('ASSET_PROJECT_SIZE_LIMIT'));
          return;
        }
        cursor.continue();
        return;
      }

      if (count + validated.length > MAX_PROJECT_ASSET_COUNT) {
        failTransaction(new Error('ASSET_PROJECT_COUNT_LIMIT'));
        return;
      }
      if (totalBytes + incomingBytes > MAX_PROJECT_ASSET_BYTES) {
        failTransaction(new Error('ASSET_PROJECT_SIZE_LIMIT'));
        return;
      }
      if (validated.some(({ asset }) => existingIds.has(asset.id))) {
        failTransaction(new Error('ASSET_DUPLICATE_ID'));
        return;
      }

      for (const entry of validated) {
        store.add({
          projectId,
          assetId: entry.asset.id,
          asset: entry.asset,
          blob: entry.blob,
        } satisfies StoredAssetRow);
      }
    };
  });
}

export async function getStoredAsset(projectId: string, assetId: string): Promise<StoredAsset | null> {
  assertProjectId(projectId);
  if (typeof assetId !== 'string' || !/^asset_[a-z0-9-]{8,80}$/i.test(assetId)) {
    throw new Error('ASSET_ID_INVALID');
  }

  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const request = transaction.objectStore(STORE_NAME).get([projectId, assetId]) as IDBRequest<StoredAssetRow | undefined>;
  const [row] = await Promise.all([requestValue(request), transactionComplete(transaction)]);
  if (!row) return null;

  const stored = assertStoredRow(row, projectId, assetId);
  const actualChecksum = await sha256Hex(stored.blob);
  if (actualChecksum !== stored.asset.sha256) {
    throw new Error('ASSET_CHECKSUM_MISMATCH');
  }
  return stored;
}

export async function listStoredAssets(projectId: string): Promise<QEngineAssetRecord[]> {
  assertProjectId(projectId);
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const request = transaction.objectStore(STORE_NAME)
    .index(PROJECT_INDEX)
    .getAll(IDBKeyRange.only(projectId)) as IDBRequest<StoredAssetRow[]>;
  const [rows] = await Promise.all([requestValue(request), transactionComplete(transaction)]);
  return rows
    .map((row) => assertStoredRow(row, projectId, row.assetId).asset)
    .sort((a, b) => a.importedAt.localeCompare(b.importedAt));
}

export async function getStoredAssetTotals(projectId: string): Promise<StoredAssetTotals> {
  const assets = await listStoredAssets(projectId);
  return {
    count: assets.length,
    sizeBytes: assets.reduce((sum, asset) => sum + asset.sizeBytes, 0),
  };
}

export async function deleteStoredAsset(projectId: string, assetId: string): Promise<void> {
  assertProjectId(projectId);
  if (typeof assetId !== 'string' || !/^asset_[a-z0-9-]{8,80}$/i.test(assetId)) {
    throw new Error('ASSET_ID_INVALID');
  }
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  transaction.objectStore(STORE_NAME).delete([projectId, assetId]);
  await transactionComplete(transaction);
}

export async function clearStoredProjectAssets(projectId: string): Promise<void> {
  assertProjectId(projectId);
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  const store = transaction.objectStore(STORE_NAME);
  const request = store.index(PROJECT_INDEX).openKeyCursor(IDBKeyRange.only(projectId));

  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    store.delete(cursor.primaryKey);
    cursor.continue();
  };
  request.onerror = () => {
    try {
      transaction.abort();
    } catch {
      // The transaction may already have aborted.
    }
  };

  await transactionComplete(transaction);
}

/** Browser quota estimates are advisory only; writes still handle QuotaExceededError. */
export async function getAssetStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  const storage = globalThis.navigator?.storage;
  if (!storage?.estimate) return null;
  try {
    const estimate = await storage.estimate();
    if (typeof estimate.usage !== 'number' || typeof estimate.quota !== 'number') return null;
    return { usage: estimate.usage, quota: estimate.quota };
  } catch {
    return null;
  }
}
