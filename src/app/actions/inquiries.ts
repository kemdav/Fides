"use server";

import type { z } from "zod";
import type { InquiryAlertItem, InquiryItem } from "@/features/inquiries/inbox-model";
import {
  listInquiriesInput,
  markInquiryNotificationsReadInput,
  markInquiryReadInput,
  saveInquiryNoteInput,
  updateInquiryStatusInput,
  workspaceInquiryScopeInput,
} from "@/features/inquiries/inbox-schema";
import {
  loadInquiries,
  loadWorkspaceInquiryNotifications,
  loadWorkspaceUnreadCount,
  markInquiryAsRead,
  markWorkspaceInquiryNotificationsRead,
  saveInquiryNote,
  setInquiryStatus,
} from "@/features/inquiries/inbox-service";
import { logError } from "@/lib/log";
import { fail, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

async function runAction<S extends z.ZodType, T>(
  name: string,
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<ActionResult<T>>
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Check your input and try again.");
  }
  try {
    return await work(parsed.data);
  } catch (error) {
    logError(`inquiries.${name}`, error);
    return fail("INTERNAL", "Could not update storefront inquiries. Please try again.");
  }
}

export async function listInquiriesAction(input: unknown): Promise<ActionResult<InquiryItem[]>> {
  return runAction("list", listInquiriesInput, input, async ({ tenantId }) =>
    loadInquiries(await createClient(), tenantId)
  );
}

export async function unreadInquiryCountAction(input: unknown): Promise<ActionResult<number>> {
  return runAction("unread-count", workspaceInquiryScopeInput, input, async ({ slug }) =>
    loadWorkspaceUnreadCount(await createClient(), slug)
  );
}

export async function markInquiryReadAction(input: unknown): Promise<ActionResult<InquiryItem | null>> {
  return runAction("mark-read", markInquiryReadInput, input, async ({ tenantId, inquiryId }) =>
    markInquiryAsRead(await createClient(), tenantId, inquiryId)
  );
}

export async function updateInquiryStatusAction(input: unknown): Promise<ActionResult<InquiryItem>> {
  return runAction("update-status", updateInquiryStatusInput, input, async ({ tenantId, inquiryId, status }) =>
    setInquiryStatus(await createClient(), tenantId, inquiryId, status)
  );
}

export async function saveInquiryNoteAction(input: unknown): Promise<ActionResult<InquiryItem>> {
  return runAction("save-note", saveInquiryNoteInput, input, async ({ tenantId, inquiryId, note }) =>
    saveInquiryNote(await createClient(), tenantId, inquiryId, note)
  );
}

export async function listInquiryNotificationsAction(
  input: unknown
): Promise<ActionResult<InquiryAlertItem[]>> {
  return runAction("notifications-list", workspaceInquiryScopeInput, input, async ({ slug }) =>
    loadWorkspaceInquiryNotifications(await createClient(), slug)
  );
}

export async function markInquiryNotificationsReadAction(
  input: unknown
): Promise<ActionResult<true>> {
  return runAction("notifications-read", markInquiryNotificationsReadInput, input, async ({ slug, notificationIds }) =>
    markWorkspaceInquiryNotificationsRead(await createClient(), slug, notificationIds)
  );
}
