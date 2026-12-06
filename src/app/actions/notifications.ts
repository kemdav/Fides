"use server";

import type { z } from "zod";
import type { InquiryDetails } from "@/features/user-notifications/model";
import { inboxInput, preferencesInput, recordInput, scopeInput } from "@/features/user-notifications/schema";
import type { InboxInput, PreferencesInput, RecordInput, ScopeInput } from "@/features/user-notifications/schema";
import { loadInbox, loadSettings, markRead, openInquiry, saveSettings } from "@/features/user-notifications/service";
import type { InboxPage, NotificationSettings } from "@/features/user-notifications/service";
import { fail } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";
import { firstIssue } from "@/lib/validations/fields";

type Db = Awaited<ReturnType<typeof createClient>>;

async function checked<S extends z.ZodType, T>(
  scope: string,
  schema: S,
  raw: unknown,
  work: (db: Db, input: z.output<S>) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", firstIssue(parsed.error));
  return safely<ActionResult<T>>(scope, fail("INTERNAL", "Notifications could not be loaded. Please try again."), async () =>
    work(await createClient(), parsed.data),
  );
}

export async function loadInboxAction(input: InboxInput): Promise<ActionResult<InboxPage>> {
  return checked("notifications.load", inboxInput, input, (db, { limit, ...scope }) => loadInbox(db, scope, limit));
}

export async function markNotificationReadAction(input: RecordInput): Promise<ActionResult> {
  return checked("notifications.read", recordInput, input, (db, { id, ...scope }) => markRead(db, scope, id));
}

export async function markAllNotificationsReadAction(input: ScopeInput): Promise<ActionResult> {
  return checked("notifications.read-all", scopeInput, input, (db, scope) => markRead(db, scope, null));
}

export async function loadNotificationSettingsAction(input: ScopeInput): Promise<ActionResult<NotificationSettings>> {
  return checked("notifications.settings", scopeInput, input, loadSettings);
}

export async function saveNotificationSettingsAction(input: PreferencesInput): Promise<ActionResult> {
  return checked("notifications.save-settings", preferencesInput, input, saveSettings);
}

export async function openInquiryNoticeAction(input: RecordInput): Promise<ActionResult<InquiryDetails>> {
  return checked("notifications.inquiry", recordInput, input, openInquiry);
}
