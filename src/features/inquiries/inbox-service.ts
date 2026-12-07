import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { fail, ok, type ActionResult } from "@/lib/result";
import type { createClient } from "@/lib/supabase/server";
import { rowToInquiry, statusToDb, type InquiryItem } from "./inbox-model";
import {
  countUnreadTenantInquiries,
  listTenantInquiries,
  markTenantInquiryRead,
  readTenantIdBySlug,
  saveTenantInquiryNote,
  updateTenantInquiryStatus,
} from "./inbox-queries";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

export type InquiryAccess = {
  supabase: SupabaseClient;
  tenantId: string;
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
  return { supabase, tenantId: access.tenantId };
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

export async function markInquiryAsRead(
  supabase: ServerSupabase,
  tenantId: string,
  inquiryId: string
): Promise<ActionResult<InquiryItem | null>> {
  const access = await resolveInquiryAccess(supabase, tenantId);
  if (!access) return fail("FORBIDDEN", "You do not have permission to update storefront inquiries.");
  const updated = await markTenantInquiryRead(access.supabase, access.tenantId, inquiryId);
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
