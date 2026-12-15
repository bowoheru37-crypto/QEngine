import {
  parseProjectGraph,
  serializeProjectGraph,
  validateProjectGraph,
  type QEngineProjectGraphV1,
} from './projectGraph';

const DATABASE_NAME = 'qengine-project-graphs';
const DATABASE_VERSION = 1;
const STORE_NAME = 'project-graphs';

interface StoredProjectGraph {
  projectId: string;
  revision: number;
  checksum: string;
  serialized: string;
}

function assertProjectId(projectId: string): void {
  if (typeof projectId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(projectId)) {
    throw new Error('PROJECT_GRAPH_ID_INVALID');
  }
}

function storageError(error: unknown, fallback: string): Error {
  const name = error && typeof error === 'object' && 'name' in error
    ? String((error as { name?: unknown }).name)
    : '';
  if (name === 'QuotaExceededError') return new Error('PROJECT_GRAPH_STORAGE_QUOTA');
  if (name === 'AbortError') return new Error('PROJECT_GRAPH_STORAGE_ABORTED');
  if (error instanceof Error) return error;
  return new Error(fallback);
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('PROJECT_GRAPH_STORAGE_UNAVAILABLE'));
  if (databasePromise) return databasePromise;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'projectId' });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      databasePromise = null;
      reject(storageError(request.error, 'PROJECT_GRAPH_STORAGE_OPEN_FAILED'));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error('PROJECT_GRAPH_STORAGE_BLOCKED'));
    };
  });
  databasePromise = opening;
  return opening;
}

async function checksum(serialized: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('PROJECT_GRAPH_CRYPTO_UNAVAILABLE');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Read the persisted graph and verify both its envelope and content checksum.
 * Binary asset payloads remain in the project-scoped asset store.
 */
export async function getStoredProjectGraph(projectId: string): Promise<QEngineProjectGraphV1 | null> {
  assertProjectId(projectId);
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const request = transaction.objectStore(STORE_NAME).get(projectId) as IDBRequest<StoredProjectGraph | undefined>;
  const rowPromise = new Promise<StoredProjectGraph | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(storageError(request.error, 'PROJECT_GRAPH_STORAGE_READ_FAILED'));
  });
  const transactionPromise = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(storageError(transaction.error, 'PROJECT_GRAPH_STORAGE_ABORTED'));
    transaction.onerror = () => {
      // The abort event carries the final transaction error.
    };
  });
  const [row] = await Promise.all([rowPromise, transactionPromise]);
  if (!row) return null;
  if (row.projectId !== projectId || !Number.isSafeInteger(row.revision) || row.revision < 1
    || typeof row.serialized !== 'string' || typeof row.checksum !== 'string') {
    throw new Error('PROJECT_GRAPH_STORAGE_CORRUPT');
  }
  if (await checksum(row.serialized) !== row.checksum) throw new Error('PROJECT_GRAPH_CHECKSUM_MISMATCH');
  const graph = parseProjectGraph(row.serialized);
  if (graph.projectId !== projectId || graph.revision !== row.revision) {
    throw new Error('PROJECT_GRAPH_STORAGE_CORRUPT');
  }
  return graph;
}

/**
 * Compare-and-swap persistence prevents stale tabs from silently overwriting a
 * newer graph. Pass expectedRevision=0 when creating a graph for the first time.
 */
export async function saveStoredProjectGraph(
  input: unknown,
  options: { expectedRevision: number },
): Promise<QEngineProjectGraphV1> {
  const graph = validateProjectGraph(input);
  if (!options || !Number.isSafeInteger(options.expectedRevision) || options.expectedRevision < 0) {
    throw new Error('PROJECT_GRAPH_REVISION_INVALID');
  }
  const serialized = serializeProjectGraph({
    ...graph,
    revision: options.expectedRevision + 1,
  });
  const nextGraph = parseProjectGraph(serialized);
  const row: StoredProjectGraph = {
    projectId: nextGraph.projectId,
    revision: nextGraph.revision,
    checksum: await checksum(serialized),
    serialized,
  };
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(nextGraph.projectId) as IDBRequest<StoredProjectGraph | undefined>;
    let failure: Error | null = null;
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(failure || storageError(transaction.error, 'PROJECT_GRAPH_STORAGE_ABORTED'));
    transaction.onerror = () => {
      if (!failure) failure = storageError(transaction.error, 'PROJECT_GRAPH_STORAGE_WRITE_FAILED');
    };
    request.onerror = () => {
      failure = storageError(request.error, 'PROJECT_GRAPH_STORAGE_READ_FAILED');
      transaction.abort();
    };
    request.onsuccess = () => {
      const currentRevision = request.result?.revision ?? 0;
      if (currentRevision !== options.expectedRevision) {
        failure = new Error('PROJECT_GRAPH_REVISION_CONFLICT');
        transaction.abort();
        return;
      }
      store.put(row);
    };
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('qengine-project-graph-updated', { detail: { projectId: nextGraph.projectId } }));
  }
  return nextGraph;
}

/** Delete only the revision the caller has actually read. */
export async function deleteStoredProjectGraph(
  projectId: string,
  options: { expectedRevision: number },
): Promise<void> {
  assertProjectId(projectId);
  if (!options || !Number.isSafeInteger(options.expectedRevision) || options.expectedRevision < 1) {
    throw new Error('PROJECT_GRAPH_REVISION_INVALID');
  }
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(projectId) as IDBRequest<StoredProjectGraph | undefined>;
    let failure: Error | null = null;
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(failure || storageError(transaction.error, 'PROJECT_GRAPH_STORAGE_ABORTED'));
    transaction.onerror = () => {
      if (!failure) failure = storageError(transaction.error, 'PROJECT_GRAPH_STORAGE_DELETE_FAILED');
    };
    request.onerror = () => {
      failure = storageError(request.error, 'PROJECT_GRAPH_STORAGE_READ_FAILED');
      transaction.abort();
    };
    request.onsuccess = () => {
      if (!request.result || request.result.revision !== options.expectedRevision) {
        failure = new Error('PROJECT_GRAPH_REVISION_CONFLICT');
        transaction.abort();
        return;
      }
      store.delete(projectId);
    };
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('qengine-project-graph-updated', { detail: { projectId } }));
  }
}
