/**
 * Almacenamiento para el modo mock. Navegador: localStorage (JSON) + IndexedDB (blobs).
 * Node / tests: Map en memoria. Todo acceso envuelto en try/catch (modo privado, etc.).
 */
const memoryJson = new Map<string, string>();
const memoryBlobs = new Map<string, Uint8Array>();

const PREFIX = "gcv:mock:";

function ls(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const k = PREFIX + key;
  try {
    const raw = ls()?.getItem(k) ?? memoryJson.get(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  const k = PREFIX + key;
  const raw = JSON.stringify(value);
  try {
    const s = ls();
    if (s) s.setItem(k, raw);
    else memoryJson.set(k, raw);
  } catch {
    memoryJson.set(k, raw);
  }
}

const DB_NAME = "gcv-mock";
const STORE = "blobs";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putBlob(key: string, bytes: Uint8Array): Promise<void> {
  const db = await openDb();
  if (!db) {
    memoryBlobs.set(key, bytes);
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(bytes, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBlob(key: string): Promise<Uint8Array | null> {
  const db = await openDb();
  if (!db) return memoryBlobs.get(key) ?? null;
  return new Promise((resolve) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as Uint8Array | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
}

/** Sólo tests. */
export function __resetMockStore(): void {
  memoryJson.clear();
  memoryBlobs.clear();
}
