/// <reference lib="webworker" />
/*
 * Fides service worker — structural scaffold + offline check-in sync.
 *
 * Provides a minimal offline app shell, clearly signals that cached views may
 * be stale (SRS 3.2.5 / 3.3.3), and replays queued check-ins via Background
 * Sync when connectivity returns.
 *
 * Booking mutations other than check-in still require connectivity and are
 * never served from the cache; only same-origin GET navigations are handled.
 */
const CACHE_NAME = "fides-static-v2";
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [OFFLINE_URL];

// ── IndexedDB helpers (duplicated from lib — SW can't import TS modules) ─────

const DB_NAME = "fides-check-in";
const DB_VERSION = 1;
const STORE = "pending";
const SYNC_BATCH_SIZE = 50;

function openDb() {
  return new Promise((resolve, reject) => {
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

function getAllPending() {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        tx.addEventListener("complete", () => db.close());
        tx.addEventListener("abort", () => db.close());
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

function saveSyncResult(id, result) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.addEventListener("complete", () => db.close());
        tx.addEventListener("abort", () => db.close());
        const store = tx.objectStore(STORE);
        const request = store.get(id);
        request.onsuccess = () => {
          const entry = request.result;
          if (entry && !entry.result) store.put({ ...entry, result });
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      })
  );
}

// ── Install / Activate ───────────────────────────────────────────────────────

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
  );
  self.clients.claim();
});

// ── Fetch (navigation only) ─────────────────────────────────────────────────

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only handle same-origin GET requests.
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: network-first, falling back to the offline shell.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached ?? Response.error();
      })
    );
  }
});

// ── Background Sync ─────────────────────────────────────────────────────────

self.addEventListener("sync", (event) => {
  if (event.tag === "check-in-sync") {
    event.waitUntil(replayCheckIns());
  }
});

async function replayCheckIns() {
  const entries = (await getAllPending()).filter((entry) => !entry.result);
  let retry = false;
  for (let start = 0; start < entries.length; start += SYNC_BATCH_SIZE) {
    const batch = entries.slice(start, start + SYNC_BATCH_SIZE);
    const response = await fetch("/api/check-in/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries: batch }),
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(15_000) : undefined,
    });
    if (!response.ok) throw new Error("Check-in sync request failed.");

    const { results } = await response.json();
    const matched = [];
    for (const [index, result] of results.entries()) {
      const entry = batch[index];
      if (entry?.tenantId !== result.tenantId || entry.appointmentId !== result.appointmentId) continue;
      if ((result.success || result.retry === false) && entry.id !== undefined) {
        await saveSyncResult(entry.id, result);
      }
      if (!result.success && result.retry) retry = true;
      matched.push(result);
    }

    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage({ type: "check-in-synced", results: matched });
    }
  }
  if (retry) throw new Error("Some check-ins are still waiting to sync.");
}
