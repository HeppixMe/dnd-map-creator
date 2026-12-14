// Autosave storage. IndexedDB holds hundreds of MB, unlike localStorage (about 5 MB), so big maps survive a reload.
// Falls back to localStorage where IndexedDB is unavailable (some private modes).
const DB = 'dnd-map-creator', STORE = 'kv', KEY = 'autosave', LEGACY = 'dnd-map-creator:autosave';
const META = 'maps', DATA = 'mapdata';   // saved-map library: small metadata (list view) and the heavy map text are kept apart

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no indexedDB')); return; }
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => { const d = r.result; for (const n of [STORE, META, DATA]) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>, store = STORE): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((res, rej) => {
      const tx = db.transaction(store, mode), rq = fn(tx.objectStore(store));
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

// ---------- library of named maps, stored on this device ----------
export interface MapMeta { id: string; name: string; updated: number; thumb: string; bytes: number; sprites: number; lines: number; labels: number }

/** Saves (or overwrites) a map: metadata and map text in one transaction, so a failed write never leaves half a map. */
export async function putMap(meta: MapMeta, text: string): Promise<void> {
  const db = await open();
  try {
    await new Promise<void>((res, rej) => {
      const tx = db.transaction([META, DATA], 'readwrite');
      tx.objectStore(META).put(meta, meta.id); tx.objectStore(DATA).put(text, meta.id);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}
/** All saved maps, newest first (without the map text). */
export async function listMaps(): Promise<MapMeta[]> {
  const all = await idb<MapMeta[]>('readonly', s => s.getAll() as IDBRequest<MapMeta[]>, META);
  return all.sort((a, b) => b.updated - a.updated);
}
export async function getMapMeta(id: string): Promise<MapMeta | undefined> { return idb<MapMeta | undefined>('readonly', s => s.get(id) as IDBRequest<MapMeta | undefined>, META); }
export async function getMapText(id: string): Promise<string | null> { return (await idb<string | undefined>('readonly', s => s.get(id) as IDBRequest<string | undefined>, DATA)) ?? null; }
export async function renameMap(id: string, name: string): Promise<void> { const m = await getMapMeta(id); if (m) { m.name = name; m.updated = Date.now(); await idb('readwrite', s => s.put(m, id), META); } }
export async function deleteMap(id: string): Promise<void> {
  const db = await open();
  try {
    await new Promise<void>((res, rej) => {
      const tx = db.transaction([META, DATA], 'readwrite'); tx.objectStore(META).delete(id); tx.objectStore(DATA).delete(id);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}
