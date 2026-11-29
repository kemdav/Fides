import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  enqueueCheckIn,
  pendingCount,
  replayQueue,
  requestBackgroundSync,
  type SyncResult,
} from "@/lib/pwa/check-in-queue";

// ── online / offline reactive state ──────────────────────────────────────────

function subscribe(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine;
}

function getServerSnapshot(): boolean {
  return true; // assume online during SSR
}

/** Reactive `navigator.onLine` — updates on `online`/`offline` events. */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ── offline check-in hook ────────────────────────────────────────────────────

interface OfflineCheckIn {
  /** True when the device is online. */
  online: boolean;
  /** Queue a check-in for later sync (called when offline). */
  queueCheckIn: (tenantId: string, appointmentId: string) => Promise<void>;
  /** Number of pending (un-synced) check-ins. */
  pending: number;
  /** Manually trigger a sync (used as `online` event fallback). */
  sync: () => Promise<SyncResult[]>;
}

export function useOfflineCheckIn(onSynced?: (results: SyncResult[]) => void): OfflineCheckIn {
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);

  // refresh the pending count on mount and after any queue change
  const refreshCount = useCallback(() => {
    pendingCount().then(setPending).catch(() => setPending(0));
  }, []);

  useEffect(() => {
    refreshCount();
  }, [refreshCount]);

  // listen for SW messages about completed syncs
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    function handler(event: MessageEvent) {
      if (event.data?.type === "check-in-synced") {
        refreshCount();
        onSynced?.(event.data.results as SyncResult[]);
      }
    }

    navigator.serviceWorker.addEventListener("message", handler);
    return () => navigator.serviceWorker.removeEventListener("message", handler);
  }, [onSynced, refreshCount]);

  // auto-sync when coming back online
  useEffect(() => {
    if (!online) return;
    // small delay to let the network settle
    const timer = setTimeout(() => {
      replayQueue()
        .then((results) => {
          refreshCount();
          if (results.length > 0) onSynced?.(results);
        })
        .catch(() => { /* will retry via background sync */ });
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally run only on online change
  }, [online]);

  const queueCheckIn = useCallback(
    async (tenantId: string, appointmentId: string) => {
      await enqueueCheckIn({
        tenantId,
        appointmentId,
        queuedAt: new Date().toISOString(),
      });
      await requestBackgroundSync();
      refreshCount();
    },
    [refreshCount],
  );

  const sync = useCallback(async () => {
    const results = await replayQueue();
    refreshCount();
    return results;
  }, [refreshCount]);

  return { online, queueCheckIn, pending, sync };
}
