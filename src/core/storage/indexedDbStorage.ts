import type { BookDocument, LibraryAsset, UIPreferences } from '../model/types';

const DB_NAME = 'bookstudio-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_LIBRARY = 'library';
const PREFS_KEY = 'bookstudio-ui-preferences-v2';
const LEGACY_PREFS_KEY = 'bookstudio-ui-preferences';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponible'));
      return;
    }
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
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erreur ouverture IndexedDB'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = action(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erreur transaction IndexedDB'));
  });
}

const memoryFallbackProjects = new Map<string, BookDocument>();
const memoryFallbackLibrary = new Map<string, LibraryAsset>();

export async function listProjects(): Promise<BookDocument[]> {
  try {
    const items = await withStore<BookDocument[]>(STORE_PROJECTS, 'readonly', (s) => s.getAll());
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return Array.from(memoryFallbackProjects.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getProject(id: string): Promise<BookDocument | undefined> {
  try {
    return await withStore<BookDocument | undefined>(STORE_PROJECTS, 'readonly', (s) => s.get(id));
  } catch {
    return memoryFallbackProjects.get(id);
  }
}

export async function saveProject(doc: BookDocument): Promise<void> {
  const toSave: BookDocument = {
    ...doc,
    updatedAt: new Date().toISOString(),
  };
  try {
    await withStore(STORE_PROJECTS, 'readwrite', (s) => s.put(toSave));
  } catch {
    memoryFallbackProjects.set(toSave.id, structuredClone(toSave));
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await withStore(STORE_PROJECTS, 'readwrite', (s) => s.delete(id));
  } catch {
    memoryFallbackProjects.delete(id);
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
