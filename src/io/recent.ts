// Recent documents. Desktop: paths kept by the Electron main process (also the Windows jump
// list). Browser: File System Access handles kept in IndexedDB, so a drawing can be reopened
// after the browser grants access again; files opened by drag and drop have no handle and
// are not listed.

export interface RecentItem {
  key: string;
  name: string;
  /** Full path (desktop) for display; the browser only knows the name. */
  path?: string;
  time: number;
  /** False when the file is known to be gone (desktop). */
  exists: boolean;
}

/** Handle as stored in IndexedDB (Chromium's FileSystemFileHandle). */
export interface StoredHandle {
  name: string;
  kind?: string;
  getFile(): Promise<File>;
  isSameEntry?(other: unknown): Promise<boolean>;
  queryPermission?(o: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
}

const MAX = 20;
const desktop = () => window.craftcadDesktop;

// ---------------------------------------------------------------------------
// Browser storage (IndexedDB)

interface Row { key: string; name: string; time: number; handle: StoredHandle }

function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('craftcad', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('recent')) r.result.createObjectStore('recent', { keyPath: 'key' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction('recent', mode);
    const req = fn(t.objectStore('recent'));
    t.oncomplete = () => { d.close(); ok(req ? req.result : undefined); };
    t.onerror = () => { d.close(); fail(t.error); };
  });
}

const rows = async (): Promise<Row[]> => ((await tx<Row[]>('readonly', (s) => s.getAll())) ?? []).sort((a, b) => b.time - a.time);

// ---------------------------------------------------------------------------

export async function recentList(): Promise<RecentItem[]> {
  try {
    const d = desktop();
    if (d) {
      return (await d.recentList()).map((x) => ({ key: x.path, name: x.path.split(/[\\/]/).pop() ?? x.path, path: x.path, time: x.time, exists: x.exists }));
    }
    if (typeof indexedDB === 'undefined') return [];
    return (await rows()).map((r) => ({ key: r.key, name: r.name, time: r.time, exists: true }));
  } catch {
    return [];
  }
}

/** Adds a drawing (a desktop path or a browser file handle) at the top of the list. */
export async function addRecent(ref: { path?: string; handle?: StoredHandle }): Promise<void> {
  try {
    const d = desktop();
    if (d && ref.path) { await d.recentAdd(ref.path); return; }
    const h = ref.handle;
    if (!h || typeof indexedDB === 'undefined' || h.kind !== 'file') return;
    const all = await rows();
    const dupes: string[] = [];
    for (const r of all) {
      if (r.name === h.name && (await r.handle.isSameEntry?.(h).catch(() => false))) dupes.push(r.key);
    }
    const old = all.filter((r) => !dupes.includes(r.key)).slice(MAX - 1).map((r) => r.key);
    await tx('readwrite', (s) => {
      for (const k of [...dupes, ...old]) s.delete(k);
      s.put({ key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: h.name, time: Date.now(), handle: h } satisfies Row);
    });
  } catch {
    // The list is a convenience; never block opening or saving.
  }
}

export async function removeRecent(key: string): Promise<void> {
  try {
    const d = desktop();
    if (d) await d.recentRemove(key);
    else await tx('readwrite', (s) => { s.delete(key); });
  } catch { /* ignore */ }
}

export async function clearRecent(): Promise<void> {
  try {
    const d = desktop();
    if (d) await d.recentClear();
    else await tx('readwrite', (s) => { s.clear(); });
  } catch { /* ignore */ }
}

/**
 * Reads a recent drawing. Desktop: by path. Browser: asks for access to the stored handle
 * again (the browser shows its own prompt). Null if it is gone or access was refused.
 */
export async function openRecent(it: RecentItem): Promise<{ file: File; path?: string; handle?: StoredHandle } | null> {
  const d = desktop();
  if (d) {
    const f = await d.openPath(it.key);
    return f ? { file: new File([f.bytes as BlobPart], f.name), path: f.path } : null;
  }
  const r = (await rows()).find((x) => x.key === it.key);
  if (!r) return null;
  const h = r.handle;
  let perm = (await h.queryPermission?.({ mode: 'readwrite' })) ?? 'granted';
  if (perm !== 'granted') perm = (await h.requestPermission?.({ mode: 'readwrite' })) ?? 'denied';
  if (perm !== 'granted') return null;
  try {
    return { file: await h.getFile(), handle: h };
  } catch {
    return null;
  }
}
