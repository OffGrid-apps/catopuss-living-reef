const DB_NAME = "catopuss-living-reef";
const DB_VERSION = 1;
const STORE = "state";
const RECORD_KEY = "habitat";
const FALLBACK_KEY = "catopuss.livingReef.v1";

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB could not open."));
    request.onblocked = () => reject(new Error("IndexedDB is blocked by another tab."));
  });
}

async function withStore(mode, operation) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const store = transaction.objectStore(STORE);
      let result;
      try {
        result = operation(store);
      } catch (error) {
        reject(error);
        return;
      }
      transaction.oncomplete = () => resolve(result?.result);
      transaction.onerror = () => reject(transaction.error ?? new Error("Local storage transaction failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Local storage transaction was aborted."));
    });
  } finally {
    db.close();
  }
}

export async function loadSavedState() {
  try {
    const value = await withStore("readonly", (store) => store.get(RECORD_KEY));
    return { value: value ?? null, backend: "indexeddb", warning: null };
  } catch (error) {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      return {
        value: raw ? JSON.parse(raw) : null,
        backend: "localstorage",
        warning: `IndexedDB unavailable; using limited fallback storage. ${error.message}`
      };
    } catch (fallbackError) {
      return {
        value: null,
        backend: "memory",
        warning: `Local saves are unavailable. ${fallbackError.message}`
      };
    }
  }
}

export async function saveState(snapshot) {
  try {
    await withStore("readwrite", (store) => store.put(snapshot, RECORD_KEY));
    return { backend: "indexeddb", warning: null };
  } catch (error) {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
      return {
        backend: "localstorage",
        warning: `Saved with limited fallback storage. ${error.message}`
      };
    } catch (fallbackError) {
      const quota = fallbackError?.name === "QuotaExceededError";
      throw new Error(quota ? "Local storage is full. The current session remains active but could not be saved." : "Local habitat state could not be saved.");
    }
  }
}

export async function clearSavedState() {
  try {
    await withStore("readwrite", (store) => store.delete(RECORD_KEY));
  } catch {
    // Fall through to localStorage cleanup.
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // The application will still reset in memory.
  }
}
