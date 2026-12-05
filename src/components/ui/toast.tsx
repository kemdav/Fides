"use client";

import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { ToastRegion } from "./toast-region";
import type { ToastMessage } from "./toast-region";

export type { ToastMessage } from "./toast-region";

/**
 * Global Toast Listener Component.
 *
 * Automatically monitors URL query parameters specifically for toast events:
 * - `?toast=access_denied&toast_message=...`
 * - `?toast=success&toast_message=...`
 *
 * Page alerts (like ?error= and ?message=) are handled directly by page components.
 * Dedupes events with a ref and auto-dismisses after 4 seconds.
 */
export function ToastListener() {
  const searchParams = useSearchParams();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    const toastType = searchParams.get("toast");
    const toastMsg = searchParams.get("toast_message");

    // Only trigger when an explicit ?toast= parameter is provided
    if (toastType) {
      const key = `${toastType}:${toastMsg || ""}`;
      if (handledRef.current === key) {
        return;
      }
      handledRef.current = key;

      const isDenied = toastType === "access_denied";
      const newId = Math.random().toString(36).substring(2, 9);
      const newToast: ToastMessage = {
        id: newId,
        type: isDenied ? "error" : toastType === "success" ? "success" : "info",
        title: isDenied
          ? "Access denied"
          : toastType === "success"
            ? "Success"
            : "Notification",
        description:
          toastMsg ||
          (isDenied
            ? "You do not have permission to view this page."
            : undefined),
      };

      setToasts((prev) => [...prev, newToast]);

      // Auto-dismiss after 4 seconds
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newId));
      }, 4000);

      // Clean URL parameters without reloading
      const url = new URL(window.location.href);
      url.searchParams.delete("toast");
      url.searchParams.delete("toast_message");
      window.history.replaceState(
        {},
        "",
        url.pathname + (url.search ? url.search : ""),
      );

      return () => clearTimeout(timer);
    }
    return undefined;
  }, [searchParams]);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;
  return <ToastRegion toasts={toasts} onDismiss={removeToast} />;
}
