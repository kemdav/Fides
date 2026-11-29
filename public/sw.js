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
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

function removePending(id) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(id);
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
  const entries = await getAllPending();
  if (!entries.length) return;

  const response = await fetch("/api/check-in/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entries }),
  });

  if (!response.ok) {
    throw new Error("Sync request failed — will retry.");
  }

  const { results } = await response.json();

  // remove successfully synced entries
  for (const result of results) {
    if (result.success) {
      const entry = entries.find((e) => e.appointmentId === result.appointmentId);
      if (entry && entry.id !== undefined) {
        await removePending(entry.id);
      }
    }
  }

  // notify all clients so the UI can refresh
  const clients = await self.clients.matchAll({ type: "window" });
  for (const client of clients) {
    client.postMessage({ type: "check-in-synced", results });
  }
}
