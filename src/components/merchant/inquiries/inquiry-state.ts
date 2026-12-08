"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import {
  markInquiryReadAction,
  saveInquiryNoteAction,
  unreadInquiryCountAction,
  updateInquiryStatusAction,
} from "@/app/actions/inquiries";
import { markInquiryNotificationSeen } from "../merchant-sidebar-notifications";
import type { Inquiry } from "./inquiry-fixtures";

type WorkspaceStore = {
  tenantId: string | null;
  hydrated: boolean;
  items: readonly Inquiry[];
  unreadHint: number | null;
  error: string | null;
};

const EMPTY_ITEMS: readonly Inquiry[] = [];
const stores = new Map<string, WorkspaceStore>();
const inflightCount = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function emit(): void {
  version += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion(): number {
  return version;
}

function getBucket(workspace: string): WorkspaceStore {
  return (
    stores.get(workspace) ?? {
      tenantId: null,
      hydrated: false,
      items: EMPTY_ITEMS,
      unreadHint: null,
      error: null,
    }
  );
}

function setBucket(workspace: string, next: WorkspaceStore): void {
  stores.set(workspace, next);
  emit();
}

function unreadPlaceholders(count: number): readonly Inquiry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `unread-${index}`,
    sender: "",
    subject: "",
    message: "",
    receivedAt: "",
    status: "Unread",
    note: "",
  }));
}

export function hydrateWorkspaceInquiries(workspace: string, tenantId: string, items: readonly Inquiry[]): void {
  setBucket(workspace, {
    tenantId,
    hydrated: true,
    items,
    unreadHint: null,
    error: null,
  });
}

export function clearInquiryError(workspace: string): void {
  const current = stores.get(workspace);
  if (!current?.error) return;
  setBucket(workspace, { ...current, error: null });
}

export function useInquiryError(workspace: string): string | null {
  const snapshot = useSyncExternalStore(subscribe, getVersion, () => 0);
  return useMemo(() => {
    void snapshot;
    return stores.get(workspace)?.error ?? null;
  }, [snapshot, workspace]);
}

export function useInquiries(workspace: string, initialItems?: readonly Inquiry[]): readonly Inquiry[] {
  const snapshot = useSyncExternalStore(subscribe, getVersion, () => 0);

  useEffect(() => {
    if (!workspace || initialItems !== undefined) return;
    const existing = stores.get(workspace);
    if (existing?.hydrated || existing?.unreadHint !== null || inflightCount.has(workspace)) return;

    inflightCount.add(workspace);
    void unreadInquiryCountAction({ slug: workspace })
      .then((result) => {
        if (!result.ok) return;
        const latest = getBucket(workspace);
        if (latest.hydrated) return;
        setBucket(workspace, { ...latest, unreadHint: result.value });
      })
      .catch(() => {
        // leave badge hidden if network lookup fails
      })
      .finally(() => {
        inflightCount.delete(workspace);
      });
  }, [workspace, initialItems]);

  return useMemo(() => {
    void snapshot;
    if (!workspace) return EMPTY_ITEMS;
    const bucket = stores.get(workspace);
    if (bucket?.hydrated) return bucket.items;
    if (initialItems !== undefined) return initialItems;
    if (bucket?.unreadHint && bucket.unreadHint > 0) return unreadPlaceholders(bucket.unreadHint);
    return EMPTY_ITEMS;
  }, [snapshot, workspace, initialItems]);
}

function replaceItem(items: readonly Inquiry[], updated: Inquiry): readonly Inquiry[] {
  return items.map((item) => (item.id === updated.id ? updated : item));
}

export async function markInquiryRead(workspace: string, tenantId: string, id: string): Promise<void> {
  const bucket = getBucket(workspace);
  const target = bucket.items.find((item) => item.id === id);
  if (!target || target.status !== "Unread") return;

  const previous = bucket.items;
  setBucket(workspace, {
    ...bucket,
    error: null,
    items: replaceItem(previous, { ...target, status: "Read" }),
  });
  markInquiryNotificationSeen(workspace, id);

  try {
    const result = await markInquiryReadAction({ tenantId, inquiryId: id });
    if (!result.ok) {
      setBucket(workspace, { ...getBucket(workspace), items: previous, error: result.error });
      return;
    }
    if (result.value) {
      const latest = getBucket(workspace);
      setBucket(workspace, { ...latest, items: replaceItem(latest.items, result.value), error: null });
    }
  } catch {
    setBucket(workspace, {
      ...getBucket(workspace),
      items: previous,
      error: "Could not mark this inquiry as read. Please try again.",
    });
  }
}

export async function toggleInquiryResolution(
  workspace: string,
  tenantId: string,
  inquiry: Pick<Inquiry, "id" | "status">
): Promise<void> {
  const bucket = getBucket(workspace);
  const target = bucket.items.find((item) => item.id === inquiry.id);
  if (!target) return;

  const nextStatus = inquiry.status === "Resolved" ? "Read" : "Resolved";
  const previous = bucket.items;
  setBucket(workspace, {
    ...bucket,
    error: null,
    items: replaceItem(previous, { ...target, status: nextStatus }),
  });

  try {
    const result = await updateInquiryStatusAction({ tenantId, inquiryId: inquiry.id, status: nextStatus });
    if (!result.ok) {
      setBucket(workspace, { ...getBucket(workspace), items: previous, error: result.error });
      return;
    }
    const latest = getBucket(workspace);
    setBucket(workspace, { ...latest, items: replaceItem(latest.items, result.value), error: null });
  } catch {
    setBucket(workspace, {
      ...getBucket(workspace),
      items: previous,
      error: "Could not update inquiry status. Please try again.",
    });
  }
}

export async function saveInquiryNote(
  workspace: string,
  tenantId: string,
  id: string,
  note: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const bucket = getBucket(workspace);
  const target = bucket.items.find((item) => item.id === id);
  if (!target) return { ok: false, error: "This inquiry is no longer available." };

  const previous = bucket.items;
  setBucket(workspace, {
    ...bucket,
    error: null,
    items: replaceItem(previous, { ...target, note }),
  });

  try {
    const result = await saveInquiryNoteAction({ tenantId, inquiryId: id, note });
    if (!result.ok) {
      setBucket(workspace, { ...getBucket(workspace), items: previous, error: result.error });
      return { ok: false, error: result.error };
    }
    const latest = getBucket(workspace);
    setBucket(workspace, { ...latest, items: replaceItem(latest.items, result.value), error: null });
    return { ok: true };
  } catch {
    const message = "Could not save the internal note. Please try again.";
    setBucket(workspace, { ...getBucket(workspace), items: previous, error: message });
    return { ok: false, error: message };
  }
}
