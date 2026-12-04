/**
 * IndexedDB-backed queue for offline check-ins.
 *
 * When the device is offline, check-ins are stored here and replayed once
 * connectivity returns (via Background Sync or the `online` event).
 */

import { checkInSyncBatchSize, checkInSyncEntrySchema } from "@/features/check-in/schema";
import type { CheckInSyncEntry, CheckInSyncResult } from "@/features/check-in/schema";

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
  result?: CheckInSyncResult;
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
    request.onblocked = () => reject(new Error("The check-in queue is unavailable."));
  });
}

// ── public API ───────────────────────────────────────────────────────────────

/** Queue a check-in for later sync. */
export async function enqueueCheckIn(entry: CheckInSyncEntry): Promise<void> {
  const checkIn = checkInSyncEntrySchema.parse(entry);
  const record = { ...checkIn, queuedAt: new Date().toISOString() };
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const request = store.getAll();
    tx.addEventListener("complete", () => db.close());
    tx.addEventListener("abort", () => db.close());
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
    request.onsuccess = () => {
      try {
        const entries = request.result as PendingCheckIn[];
        if (!entries.some((item) => !item.result && item.tenantId === record.tenantId && item.appointmentId === record.appointmentId)) {
          store.add(record);
        }
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
  });
}

/** Read all queued check-ins (non-destructive). */
export async function getAllPending(): Promise<PendingCheckIn[]> {
  const db = await openDb();
  return new Promise<PendingCheckIn[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    tx.addEventListener("complete", () => db.close());
    tx.addEventListener("abort", () => db.close());
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as PendingCheckIn[]);
    request.onerror = () => reject(request.error);
  });
}

async function saveSyncResult(id: number, result: CheckInSyncResult): Promise<void> {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const request = store.get(id);
    tx.addEventListener("complete", () => db.close());
    tx.addEventListener("abort", () => db.close());
    request.onsuccess = () => {
      const entry = request.result as PendingCheckIn | undefined;
      if (entry && !entry.result) store.put({ ...entry, result });
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

/** Clear only the sync results the operator has seen. */
export async function acknowledgeCheckInResults(ids: number[]): Promise<void> {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.addEventListener("complete", () => db.close());
    tx.addEventListener("abort", () => db.close());
    const store = tx.objectStore(STORE);
    for (const id of ids) store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

export async function readCheckInQueue(tenantId?: string): Promise<PendingCheckIn[]> {
  const entries = await getAllPending();
  return tenantId ? entries.filter((entry) => entry.tenantId === tenantId) : entries;
}

/**
 * Replay queued check-ins via the sync API route.
 * Keeps outcomes locally until the operator acknowledges them.
 */
export async function replayQueue(tenantId?: string): Promise<{ results: CheckInSyncResult[]; error?: string }> {
  const entries = (await readCheckInQueue(tenantId)).filter((entry) => !entry.result);
  const synced: CheckInSyncResult[] = [];
  for (let start = 0; start < entries.length; start += checkInSyncBatchSize) {
    const batch = entries.slice(start, start + checkInSyncBatchSize);
    const response = await fetch("/api/check-in/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries: batch }),
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(15_000) : undefined,
    }).catch(() => null);
    if (!response?.ok) {
      const error = response?.status === 401
        ? "Your session expired. Sign in again to sync your queued check-ins."
        : "Couldn’t reach the check-in service. Your check-ins are still saved on this device.";
      return { results: synced, error };
    }

    const { results } = (await response.json()) as { results: CheckInSyncResult[] };
    for (const [index, result] of results.entries()) {
      const entry = batch[index];
      if (entry?.tenantId !== result.tenantId || entry.appointmentId !== result.appointmentId) continue;
      if ((result.success || result.retry === false) && entry.id !== undefined) {
        await saveSyncResult(entry.id, result);
      }
      synced.push(result);
    }
  }

  return { results: synced };
}

/** Request a Background Sync registration (falls back to no-op). */
export async function requestBackgroundSync(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.active && "sync" in registration) {
      await (registration as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync.register("check-in-sync");
    }
  } catch {
    // background sync not supported — the online-event fallback will handle it
  }
}
