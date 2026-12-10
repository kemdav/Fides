"use client";

import { useEffect } from "react";
import { logError } from "@/lib/log";

/**
 * Registers the PWA service worker (`/sw.js`).
 *
 * Registration is intentionally limited to production builds so the cached app
 * shell never interferes with local development.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        logError("pwa.service-worker.registration-failed", error);
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
