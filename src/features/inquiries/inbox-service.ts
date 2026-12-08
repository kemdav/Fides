import "server-only";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { isMailConfigured, sendMail } from "@/lib/mail/mailer";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { fail, ok, type ActionResult } from "@/lib/result";
import { isSitePublic } from "@/lib/storefront/visibility";
import type { createClient } from "@/lib/supabase/server";
import {
  buildInquiryAlertEmail,
  notificationRowToAlert,
  rowToInquiry,
  statusToDb,
  type InquiryAlertItem,
  type InquiryItem,
} from "./inbox-model";
import {
  countUnreadTenantInquiries,
  insertInquiryNotifications,
  insertStorefrontInquiry,
  listTenantInquiries,
  listUserInquiryNotifications,
  markInquiryNotificationReadForInquiry,
  markTenantInquiryRead,
  markUserInquiryNotificationsRead,
  readStorefrontInquiryTarget,
  readTenantIdBySlug,
  saveTenantInquiryNote,
  updateTenantInquiryStatus,
} from "./inbox-queries";
import type { StorefrontInquiryInput } from "./inbox-schema";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

export type InquiryAccess = {
  supabase: ServerSupabase;
  tenantId: string;
  userId: string;
};

/** owners, admins, and receptionists handle customer inquiries; service staff and outsiders do not */
export async function resolveInquiryAccess(
  supabase: ServerSupabase,
  tenantId: string,
  options?: { allowSuspended?: boolean }
): Promise<InquiryAccess | null> {
  const access = await resolveTenantAccess(supabase, tenantId, options);
  const role = workspaceRoleFromLabel(access?.role);
  if (!access || !canManageBookings(role)) return null;
  return { supabase, tenantId: access.tenantId, userId: access.userId };
}

export async function submitStorefrontInquiry(
  supabase: ServerSupabase,
  input: StorefrontInquiryInput
): Promise<ActionResult<{ inquiryId: string | null; slug: string }>> {
  const target = await readStorefrontInquiryTarget(supabase, input.tenantSlug);
  if (!target) return fail("NOT_FOUND", "Business not found.");
  if (target.status === "suspended") return fail("FORBIDDEN", SUSPENDED_MESSAGE);
  if (target.status !== "active") return fail("NOT_FOUND", "Business not found.");

  if (!isSitePublic(target.status, target.isPublished)) {
    const teamAccess = await resolveTenantAccess(supabase, target.id);
    if (!teamAccess) {
      return fail("FORBIDDEN", "This storefront is currently offline and not accepting inquiries.");
    }
  }

  const inserted = await insertStorefrontInquiry(supabase, target.id, input);

  // best-effort merchant alerts: never fail a saved customer inquiry if notifications or smtp fail
  if (inserted.id) {
    try {
      await insertInquiryNotifications(target.id, {
        inquiryId: inserted.id,
        senderName: input.name,
        topic: input.topic,
      });
    } catch (error) {
      logError("inquiries.in-app-alert", error);
    }
  }

  if (target.alertEmail && z.email().safeParse(target.alertEmail).success && isMailConfigured()) {
    try {
      const alertEmail = buildInquiryAlertEmail({
        businessName: target.businessName,
        tenantSlug: target.slug,
        siteUrl: publicEnv.siteUrl,
        inquiryId: inserted.id,
        senderName: input.name,
        senderEmail: input.email,
        senderPhone: input.phone || null,
        topic: input.topic,
        message: input.message,
        receivedAt: inserted.createdAt,
        accentColor: target.accentColor,
      });
      await sendMail({
        to: { name: target.businessName, address: target.alertEmail },
        subject: alertEmail.subject,
        html: alertEmail.html,
        text: alertEmail.text,
        replyTo: alertEmail.replyTo,
      });
    } catch (error) {
      logError("inquiries.alert-email", error);
    }
  }

  return ok({ inquiryId: inserted.id, slug: target.slug });
}

export async function loadInquiries(
  supabase: ServerSupabase,
  tenantId: string,
  options?: { allowSuspended?: boolean }
): Promise<ActionResult<InquiryItem[]>> {
  const access = await resolveInquiryAccess(supabase, tenantId, options);
  if (!access) return fail("FORBIDDEN", "You do not have permission to view storefront inquiries.");
  const rows = await listTenantInquiries(access.supabase, access.tenantId);
  return ok(rows.map(rowToInquiry));
}

export async function loadWorkspaceUnreadCount(
  supabase: ServerSupabase,
  slug: string
): Promise<ActionResult<number>> {
  const tenantId = await readTenantIdBySlug(supabase, slug);
  if (!tenantId) return ok(0);
  const access = await resolveInquiryAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return ok(0);
  const count = await countUnreadTenantInquiries(access.supabase, access.tenantId);
  return ok(count);
}

export async function loadWorkspaceInquiryNotifications(
  supabase: ServerSupabase,
  slug: string
): Promise<ActionResult<InquiryAlertItem[]>> {
  const tenantId = await readTenantIdBySlug(supabase, slug);
  if (!tenantId) return ok([]);
  const access = await resolveInquiryAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return ok([]);
  const rows = await listUserInquiryNotifications(access.supabase, access.tenantId, access.userId);
  return ok(rows.map(notificationRowToAlert).filter((item): item is InquiryAlertItem => item !== null));
}

export async function markWorkspaceInquiryNotificationsRead(
  supabase: ServerSupabase,
  slug: string,
  notificationIds?: readonly string[]
): Promise<ActionResult<true>> {
  const tenantId = await readTenantIdBySlug(supabase, slug);
  if (!tenantId) return ok(true);
  const access = await resolveInquiryAccess(supabase, tenantId, { allowSuspended: true });
  if (!access) return fail("FORBIDDEN", "You do not have permission to update inquiry notifications.");
  await markUserInquiryNotificationsRead(access.supabase, access.tenantId, access.userId, notificationIds);
  return ok(true);
}

export async function markInquiryAsRead(
  supabase: ServerSupabase,
  tenantId: string,
  inquiryId: string
): Promise<ActionResult<InquiryItem | null>> {
  const access = await resolveInquiryAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "You do not have permission to update storefront inquiries.");
  const updated = await markTenantInquiryRead(access.supabase, access.tenantId, inquiryId);
  try {
    await markInquiryNotificationReadForInquiry(access.supabase, access.tenantId, access.userId, inquiryId);
  } catch (error) {
    logError("inquiries.notification-sync", error);
  }
  return ok(updated ? rowToInquiry(updated) : null);
}

export async function setInquiryStatus(
  supabase: ServerSupabase,
  tenantId: string,
  inquiryId: string,
  status: "Read" | "Resolved"
): Promise<ActionResult<InquiryItem>> {
  const access = await resolveInquiryAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "You do not have permission to update storefront inquiries.");
  const dbStatus = statusToDb(status);
  if (dbStatus === "unread") return fail("VALIDATION", "Invalid inquiry status.");
  const updated = await updateTenantInquiryStatus(access.supabase, access.tenantId, inquiryId, dbStatus);
  if (!updated) return fail("NOT_FOUND", "This inquiry is no longer available.");
  return ok(rowToInquiry(updated));
}

export async function saveInquiryNote(
  supabase: ServerSupabase,
  tenantId: string,
  inquiryId: string,
  note: string
): Promise<ActionResult<InquiryItem>> {
  const access = await resolveInquiryAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "You do not have permission to update storefront inquiries.");
  const updated = await saveTenantInquiryNote(access.supabase, access.tenantId, inquiryId, note);
  if (!updated) return fail("NOT_FOUND", "This inquiry is no longer available.");
  return ok(rowToInquiry(updated));
}
