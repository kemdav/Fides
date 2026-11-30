import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { demoInquiries, demoWorkspaceSlug, inquiryStatuses } from "./inquiry-fixtures";
import type { Inquiry } from "./inquiry-fixtures";

const storageKey = "fides:bella-vita:demo-inquiries";
const emptySnapshot = "{}";
const editsSchema = z.record(z.string(), z.object({
  status: z.enum(inquiryStatuses).optional(),
  note: z.string().optional(),
}));
type InquiryEdit = z.infer<typeof editsSchema>[string];

let snapshot: string | undefined;
const listeners = new Set<() => void>();

function getSnapshot(): string {
  if (snapshot === undefined) {
    try {
      snapshot = window.sessionStorage.getItem(storageKey) ?? emptySnapshot;
    } catch {
      snapshot = emptySnapshot;
    }
  }
  return snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function parseEdits(raw: string): z.infer<typeof editsSchema> {
  try {
    const result = editsSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

export function useInquiries(workspace: string): readonly Inquiry[] {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => emptySnapshot);
  return useMemo(() => {
    if (workspace !== demoWorkspaceSlug) return [];
    const edits = parseEdits(raw);
    return demoInquiries.map((inquiry) => ({ ...inquiry, ...edits[inquiry.id] }));
  }, [raw, workspace]);
}

export function updateInquiry(id: string, patch: InquiryEdit): void {
  const edits = parseEdits(getSnapshot());
  snapshot = JSON.stringify({ ...edits, [id]: { ...edits[id], ...patch } });
  try {
    window.sessionStorage.setItem(storageKey, snapshot);
  } catch {
    // keep edits available across navigation when storage is unavailable
  }
  for (const listener of listeners) listener();
}

export function toggleInquiryResolution({ id, status }: Pick<Inquiry, "id" | "status">): void {
  updateInquiry(id, { status: status === "Resolved" ? "Read" : "Resolved" });
}

export function markInquiryRead(id: string): void {
  const inquiry = demoInquiries.find((item) => item.id === id);
  if (!inquiry) return;
  const status = parseEdits(getSnapshot())[id]?.status ?? inquiry.status;
  if (status === "Unread") updateInquiry(id, { status: "Read" });
}
