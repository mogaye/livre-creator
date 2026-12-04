import type { BookDocument, LibraryAsset, UIPreferences } from '../model/types';
import type { ActiveSessionMeta, DraftBackupPayload } from './draftRecovery';

const DB_NAME = 'bookstudio-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_LIBRARY = 'library';
const PREFS_KEY = 'bookstudio-ui-preferences-v2';
const LEGACY_PREFS_KEY = 'bookstudio-ui-preferences';
const ACTIVE_DRAFT_KEY = 'bookstudio-active-draft-v1';
const ACTIVE_SESSION_KEY = 'bookstudio-active-session-v1';
const PROJECTS_FALLBACK_KEY = 'bookstudio-projects-fallback-v1';

const IDB_TIMEOUT_MS = 2500;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponible'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Délai d’ouverture IndexedDB dépassé'));
    }, IDB_TIMEOUT_MS);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_LIBRARY)) {
          db.createObjectStore(STORE_LIBRARY, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        if (settled) {
          req.result.close();
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(req.result);
      };
      req.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(req.error ?? new Error('Erreur ouverture IndexedDB'));
      };
      req.onblocked = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error('IndexedDB bloqué'));
      };
    } catch (err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err instanceof Error ? err : new Error('Erreur IndexedDB'));
    }
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // ignore
      }
      reject(new Error('Délai transaction IndexedDB dépassé'));
    }, IDB_TIMEOUT_MS);

    const finishResolve = (val: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err instanceof Error ? err : new Error('Erreur transaction IndexedDB'));
    };

    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = action(store);
      req.onsuccess = () => finishResolve(req.result);
      req.onerror = () => finishReject(req.error ?? new Error('Erreur requête IndexedDB'));
      tx.oncomplete = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
      };
      tx.onabort = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        finishReject(tx.error ?? new Error('Transaction IndexedDB annulée'));
      };
      tx.onerror = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        finishReject(tx.error ?? new Error('Erreur transaction IndexedDB'));
      };
    } catch (err) {
      try {
        db.close();
      } catch {
        // ignore
      }
      finishReject(err);
    }
  });
}

const memoryFallbackProjects = new Map<string, BookDocument>();
const memoryFallbackLibrary = new Map<string, LibraryAsset>();

function readFallbackProjectsMap(): Record<string, BookDocument> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PROJECTS_FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BookDocument>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeFallbackProjectsMap(map: Record<string, BookDocument>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROJECTS_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // quota full
  }
}

export async function listProjects(): Promise<BookDocument[]> {
  try {
    const items = await withStore<BookDocument[]>(STORE_PROJECTS, 'readonly', (s) => s.getAll());
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    const lsMap = readFallbackProjectsMap();
    const combined = new Map<string, BookDocument>(Object.entries(lsMap));
    for (const [k, v] of memoryFallbackProjects.entries()) {
      combined.set(k, v);
    }
    return Array.from(combined.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getProject(id: string): Promise<BookDocument | undefined> {
  try {
    return await withStore<BookDocument | undefined>(STORE_PROJECTS, 'readonly', (s) => s.get(id));
  } catch {
    return memoryFallbackProjects.get(id) ?? readFallbackProjectsMap()[id];
  }
}

export async function saveProject(doc: BookDocument): Promise<BookDocument> {
  const toSave: BookDocument = {
    ...doc,
    updatedAt: doc.updatedAt || new Date().toISOString(),
  };
  try {
    await withStore(STORE_PROJECTS, 'readwrite', (s) => s.put(toSave));
  } catch {
    const cloned = structuredClone(toSave);
    memoryFallbackProjects.set(toSave.id, cloned);
    const map = readFallbackProjectsMap();
    map[toSave.id] = cloned;
    writeFallbackProjectsMap(map);
  }
  return toSave;
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await withStore(STORE_PROJECTS, 'readwrite', (s) => s.delete(id));
  } catch {
    memoryFallbackProjects.delete(id);
    const map = readFallbackProjectsMap();
    delete map[id];
    writeFallbackProjectsMap(map);
  }
}

export async function listLibraryAssets(): Promise<LibraryAsset[]> {
  try {
    const items = await withStore<LibraryAsset[]>(STORE_LIBRARY, 'readonly', (s) => s.getAll());
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return Array.from(memoryFallbackLibrary.values());
  }
}

export async function saveLibraryAsset(asset: LibraryAsset): Promise<void> {
  try {
    await withStore(STORE_LIBRARY, 'readwrite', (s) => s.put(asset));
  } catch {
    memoryFallbackLibrary.set(asset.id, structuredClone(asset));
  }
}

export async function deleteLibraryAsset(id: string): Promise<void> {
  try {
    await withStore(STORE_LIBRARY, 'readwrite', (s) => s.delete(id));
  } catch {
    memoryFallbackLibrary.delete(id);
  }
}

export async function estimateStorageBytes(): Promise<{ usedBytes: number; quotaBytes: number }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 500 * 1024 * 1024,
      };
    }
  } catch {
    // ignore
  }
  const projects = await listProjects();
  const approx = new Blob([JSON.stringify(projects)]).size;
  return { usedBytes: approx, quotaBytes: 500 * 1024 * 1024 };
}

export function saveDraftBackupSync(payload: DraftBackupPayload): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function loadDraftBackup(): DraftBackupPayload | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACTIVE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftBackupPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.doc?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraftBackup(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(ACTIVE_DRAFT_KEY);
  } catch {
    // ignore
  }
}

export function saveActiveSessionMeta(meta: ActiveSessionMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function loadActiveSessionMeta(): ActiveSessionMeta | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSessionMeta;
    if (!parsed || typeof parsed !== 'object' || !parsed.projectId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveSessionMeta(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadPreferences(defaults: UIPreferences): UIPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      return { ...defaults, ...JSON.parse(raw) };
    }
    const legacyRaw = localStorage.getItem(LEGACY_PREFS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<UIPreferences>;
      return { ...defaults, ...legacy, showMargins: defaults.showMargins };
    }
    return defaults;
  } catch {
    return defaults;
  }
}

export function savePreferences(prefs: UIPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
