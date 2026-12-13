// Autosave storage. IndexedDB holds hundreds of MB, unlike localStorage (about 5 MB), so big maps survive a reload.
// Falls back to localStorage where IndexedDB is unavailable (some private modes).
const DB = 'dnd-map-creator', STORE = 'kv', KEY = 'autosave', LEGACY = 'dnd-map-creator:autosave';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no indexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((res, rej) => {
      const tx = db.transaction(STORE, mode), rq = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(rq.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}

/** Stores the serialized map. Throws if neither IndexedDB nor localStorage accepts it. */
export async function saveAutosave(text: string): Promise<void> {
  try { await idb('readwrite', s => s.put(text, KEY)); try { localStorage.removeItem(LEGACY); } catch { /* ignore */ } return; } catch { /* fall through */ }
  localStorage.setItem(LEGACY, text);
}

/** Returns the last autosave (also migrating one left by older versions in localStorage), or null. */
export async function loadAutosave(): Promise<string | null> {
  try { const v = await idb<string | undefined>('readonly', s => s.get(KEY) as IDBRequest<string | undefined>); if (typeof v === 'string') return v; } catch { /* fall through */ }
  try { return localStorage.getItem(LEGACY); } catch { return null; }
}
