"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";

export interface ToastMessage {
  id: string;
  type: "error" | "success" | "warning" | "info";
  title: string;
  description?: string;
}

export function ToastRegion({ toasts, onDismiss }: {
  toasts: readonly ToastMessage[];
  onDismiss: (id: string) => void;
}): JSX.Element {
  return (
    <div
      role="region"
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border p-4 text-sm shadow-lg transition-all animate-in fade-in slide-in-from-bottom-2 ${
            toast.type === "error"
              ? "bg-danger-dark/90 border-danger-dark text-danger-bg"
              : "bg-ink/90 border-body text-mist"
          }`}
        >
          <div className="flex-1">
            <h4 className="font-semibold">{toast.title}</h4>
            {toast.description && (
              <p className="mt-1 text-xs opacity-90">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-xs opacity-60 hover:opacity-100 cursor-pointer p-1"
            aria-label="Close notification"
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
