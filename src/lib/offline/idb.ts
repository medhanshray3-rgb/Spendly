/*
 * Small IndexedDB wrapper for Spendly's offline data.
 *
 * Stores:
 *   snapshots  the latest dashboard, transactions, budgets, categories and preferences
 *   queue      changes that still have to reach Supabase
 *   split      cached Smart Split groups and expenses
 *
 * Financial data is kept here, not in the browser Cache Storage.
 */

const DB_NAME = "spendly-offline"
const DB_VERSION = 1

export type OfflineStore = "snapshots" | "queue" | "split"

let dbPromise: Promise<IDBDatabase> | null = null

function indexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined"
}

export function openOfflineDb(): Promise<IDBDatabase> {
  if (!indexedDbAvailable()) {
    return Promise.reject(new Error("This browser does not support offline storage."))
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains("snapshots")) {
          db.createObjectStore("snapshots", { keyPath: "userId" })
        }
        if (!db.objectStoreNames.contains("queue")) {
          const store = db.createObjectStore("queue", { keyPath: "id" })
          store.createIndex("by_user", "userId", { unique: false })
        }
        if (!db.objectStoreNames.contains("split")) {
          db.createObjectStore("split", { keyPath: "key" })
        }
      }
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }
      request.onerror = () => {
        dbPromise = null
        reject(request.error ?? new Error("Could not open offline storage."))
      }
      request.onblocked = () => {
        dbPromise = null
        reject(new Error("Offline storage is blocked by another Spendly tab."))
      }
    })
  }
  return dbPromise
}

function runRequest<T>(
  store: OfflineStore,
  mode: IDBTransactionMode,
  action: (objectStore: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode)
        const request = action(transaction.objectStore(store))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () =>
          reject(request.error ?? new Error("Offline storage request failed."))
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Offline storage was cancelled."))
      })
  )
}

export function getRecord<T>(
  store: OfflineStore,
  key: IDBValidKey
): Promise<T | undefined> {
  return runRequest<T | undefined>(store, "readonly", (objectStore) =>
    objectStore.get(key)
  )
}

export function putRecord<T>(store: OfflineStore, value: T): Promise<IDBValidKey> {
  return runRequest<IDBValidKey>(store, "readwrite", (objectStore) =>
    objectStore.put(value)
  )
}

export function deleteRecord(
  store: OfflineStore,
  key: IDBValidKey
): Promise<undefined> {
  return runRequest<undefined>(store, "readwrite", (objectStore) =>
    objectStore.delete(key)
  )
}

export function getAllRecords<T>(store: OfflineStore): Promise<T[]> {
  return runRequest<T[]>(store, "readonly", (objectStore) =>
    objectStore.getAll()
  )
}

/**
 * Remove every local snapshot, pending change and cached group.
 * Called on explicit sign out. App shell files stay in Cache Storage so the
 * installed app can still open to the sign-in screen while offline.
 */
export async function clearOfflineData(): Promise<void> {
  if (!indexedDbAvailable()) return
  if (dbPromise) {
    try {
      ;(await dbPromise).close()
    } catch {
      // The database may already be closed.
    }
    dbPromise = null
  }
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => resolve()
    request.onblocked = () => resolve()
  })
}
