import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  enqueueCheckIn,
  acknowledgeCheckInResults,
  readCheckInQueue,
  replayQueue,
  requestBackgroundSync,
} from "@/lib/pwa/check-in-queue";
import type { PendingCheckIn } from "@/lib/pwa/check-in-queue";
import type { CheckInSyncResult } from "@/features/check-in/schema";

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
  online: boolean;
  queueCheckIn: (tenantId: string, appointmentId: string) => Promise<void>;
  pending: number;
  outcomes: PendingCheckIn[];
  syncError: string;
  isSyncing: boolean;
  retrySync: () => void;
  dismissOutcomes: () => void;
}

export function useOfflineCheckIn(
  onSynced?: (results: CheckInSyncResult[]) => void,
  tenantId?: string,
): OfflineCheckIn {
  const online = useOnlineStatus();
  const [queue, setQueue] = useState<PendingCheckIn[]>([]);
  const [syncError, setSyncError] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const syncing = useRef(false);
  const outcomes = queue.filter((entry) => entry.result);
  const pending = queue.length - outcomes.length;

  const refreshQueue = useCallback(() => {
    void readCheckInQueue(tenantId).then(setQueue).catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    refreshQueue();
  }, [refreshQueue]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    function handler(event: MessageEvent<{ type: string; results: CheckInSyncResult[] }>) {
      if (event.data?.type !== "check-in-synced") return;
      refreshQueue();
      const results = event.data.results.filter((result) => !tenantId || result.tenantId === tenantId);
      if (results.length) onSynced?.(results);
    }

    navigator.serviceWorker.addEventListener("message", handler);
    return () => navigator.serviceWorker.removeEventListener("message", handler);
  }, [onSynced, refreshQueue, tenantId]);

  const sync = useCallback(async () => {
    if (syncing.current || !navigator.onLine) return;
    syncing.current = true;
    setIsSyncing(true);
    try {
      const { results, error } = await replayQueue(tenantId);
      const waiting = results.find((result) => !result.success && result.retry);
      setSyncError(error ?? (waiting && !waiting.success ? waiting.error : ""));
      if (results.length) onSynced?.(results);
    } catch {
      setSyncError("Check-in sync couldn’t finish. Your check-ins are still saved on this device.");
    } finally {
      syncing.current = false;
      setIsSyncing(false);
      refreshQueue();
    }
  }, [onSynced, refreshQueue, tenantId]);

  const retrySync = useCallback(() => { void sync(); }, [sync]);

  useEffect(() => {
    if (!online || pending === 0) return;
    const timer = window.setTimeout(retrySync, 500);
    const retry = window.setInterval(retrySync, 15_000);
    window.addEventListener("focus", retrySync);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(retry);
      window.removeEventListener("focus", retrySync);
    };
  }, [online, pending, retrySync]);

  const queueCheckIn = useCallback(async (workspaceId: string, appointmentId: string) => {
    await enqueueCheckIn({ tenantId: workspaceId, appointmentId });
    refreshQueue();
    void requestBackgroundSync();
  }, [refreshQueue]);

  function dismissOutcomes() {
    const ids = outcomes.flatMap((entry) => entry.id === undefined ? [] : [entry.id]);
    if (!ids.length) return;
    setQueue((entries) => entries.filter((entry) => entry.id === undefined || !ids.includes(entry.id)));
    void acknowledgeCheckInResults(ids).catch(() => {}).finally(refreshQueue);
  }

  return { online, queueCheckIn, pending, outcomes, syncError, isSyncing, retrySync, dismissOutcomes };
}
