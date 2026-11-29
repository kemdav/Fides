/**
 * IndexedDB-backed queue for offline check-ins.
 *
 * When the device is offline, check-ins are stored here and replayed once
 * connectivity returns (via Background Sync or the `online` event).
 */

const DB_NAME = "fides-check-in";
const DB_VERSION = 1;
const STORE = "pending";

export interface PendingCheckIn {
  /** Auto-incremented key set by IndexedDB. */
  id?: number;
  tenantId: string;
  /** The appointment UUID (which doubles as the check-in code). */
  appointmentId: string;
  /** ISO timestamp of when the check-in was queued. */
  queuedAt: string;
}

export interface SyncResult {
  appointmentId: string;
  success: boolean;
  error?: string;
}

// ── helpers ──────────────────────────────────────────────────────────────────

function openDb(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// ── public API ───────────────────────────────────────────────────────────────

/** Queue a check-in for later sync. */
export async function enqueueCheckIn(entry: Omit<PendingCheckIn, "id">): Promise<void> {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(entry);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** Read all queued check-ins (non-destructive). */
export async function getAllPending(): Promise<PendingCheckIn[]> {
  const db = await openDb();
  return new Promise<PendingCheckIn[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as PendingCheckIn[]);
    request.onerror = () => reject(request.error);
  });
}

/** Remove a single queued entry by its auto-incremented key. */
export async function removePending(id: number): Promise<void> {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** Remove all entries (e.g. after a full sync). */
export async function clearAll(): Promise<void> {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** Number of entries still waiting to sync. */
export async function pendingCount(): Promise<number> {
  const db = await openDb();
  return new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Replay queued check-ins via the sync API route.
 * Returns results for each entry and removes successful ones.
 */
export async function replayQueue(): Promise<SyncResult[]> {
  const entries = await getAllPending();
  if (entries.length === 0) return [];

  const response = await fetch("/api/check-in/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entries }),
  });

  if (!response.ok) {
    throw new Error(`Sync failed with status ${String(response.status)}`);
  }

  const { results } = (await response.json()) as { results: SyncResult[] };

  // remove successfully synced entries
  for (const result of results) {
    if (result.success) {
      const entry = entries.find((e) => e.appointmentId === result.appointmentId);
      if (entry?.id !== undefined) {
        await removePending(entry.id);
      }
    }
  }

  return results;
}

/** Request a Background Sync registration (falls back to no-op). */
export async function requestBackgroundSync(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    if ("sync" in registration) {
      await (registration as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync.register("check-in-sync");
    }
  } catch {
    // background sync not supported — the online-event fallback will handle it
  }
}
