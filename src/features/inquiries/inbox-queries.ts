import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database.types";
import {
  INQUIRY_ALERTS_LIMIT,
  INQUIRY_LIST_LIMIT,
  INQUIRY_NOTIFICATION_TYPE,
  type DbInquiryStatus,
  type InquiryDbRow,
  type InquiryNotificationDbRow,
} from "./inbox-model";
import type { StorefrontInquiryInput } from "./inbox-schema";

type TypedClient = SupabaseClient<Database>;

const INQUIRY_COLUMNS = "id, name, email, phone, topic, message, created_at, status, internal_note";

export type StorefrontInquiryTarget = {
  id: string;
  slug: string;
  status: string;
  businessName: string;
  accentColor: string | null;
  isPublished: boolean;
  alertEmail: string | null;
};

const inquiryRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  topic: z.string(),
  message: z.string(),
  created_at: z.string(),
  status: z.string(),
  internal_note: z.string().default(""),
});

function failed(what: string, error: { code?: string }): Error {
  return new Error(`inquiries.${what}: ${error.code ?? "failed"}`);
}

export async function readTenantIdBySlug(supabase: TypedClient, slug: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw failed("tenant", error);
  return data?.id ?? null;
}

export async function readStorefrontInquiryTarget(
  supabase: TypedClient,
  slug: string
): Promise<StorefrontInquiryTarget | null> {
  const admin = getAdminClient();
  const reader = admin ?? supabase;

  const { data: tenant, error: tenantError } = await reader
    .from("tenants")
    .select("id, name, slug, status, accent_color")
    .eq("slug", slug)
    .maybeSingle();
  if (tenantError) throw failed("target-tenant", tenantError);
  if (!tenant) return null;

  const { data: settings, error: settingsError } = await reader
    .from("tenant_settings")
    .select("display_name, is_published, business_email")
    .eq("tenant_id", tenant.id)
    .maybeSingle();
  if (settingsError) throw failed("target-settings", settingsError);

  let alertEmail = settings?.business_email?.trim() || null;
  if (!alertEmail && admin) {
    const { data: app } = await admin
      .from("account_applications")
      .select("email")
      .eq("tenant_id", tenant.id)
      .maybeSingle();
    alertEmail = app?.email?.trim() || null;
  }

  return {
    id: tenant.id,
    slug: tenant.slug,
    status: tenant.status,
    businessName: settings?.display_name?.trim() || tenant.name,
    accentColor: tenant.accent_color,
    isPublished: settings?.is_published === true,
    alertEmail,
  };
}

export async function insertStorefrontInquiry(
  supabase: TypedClient,
  tenantId: string,
  input: StorefrontInquiryInput
): Promise<{ id: string | null; createdAt: string }> {
  const row = {
    tenant_id: tenantId,
    name: input.name,
    email: input.email,
    phone: input.phone || null,
    topic: input.topic,
    message: input.message,
  };

  // admin client can return the inserted id even though anon select is revoked on inquiries
  const admin = getAdminClient();
  if (admin) {
    const { data, error } = await admin
      .from("inquiries")
      .insert(row)
      .select("id, created_at")
      .single();
    if (error) throw failed("insert", error);
    return { id: data.id, createdAt: data.created_at };
  }

  const { error } = await supabase.from("inquiries").insert(row);
  if (error) throw failed("insert", error);
  return { id: null, createdAt: new Date().toISOString() };
}

export async function insertInquiryNotifications(
  tenantId: string,
  details: { inquiryId: string; senderName: string; topic: string }
): Promise<number> {
  const admin = getAdminClient();
  if (!admin) return 0;

  const { data: members, error: membersError } = await admin
    .from("tenant_memberships")
    .select("profile_id")
    .eq("tenant_id", tenantId)
    .in("role", ["owner", "admin", "receptionist"]);
  if (membersError) throw failed("notify-recipients", membersError);

  const recipientIds = [...new Set((members ?? []).map((member) => member.profile_id))];
  if (recipientIds.length === 0) return 0;

  const rows = recipientIds.map((recipientId) => ({
    tenant_id: tenantId,
    recipient_id: recipientId,
    type: INQUIRY_NOTIFICATION_TYPE,
    channel: "in_app" as const,
    payload: {
      inquiry_id: details.inquiryId,
      sender_name: details.senderName,
      topic: details.topic,
    },
  }));

  const { error: insertError } = await admin.from("notifications").insert(rows);
  if (insertError) throw failed("notify-insert", insertError);
  return rows.length;
}

export async function listUserInquiryNotifications(
  supabase: TypedClient,
  tenantId: string,
  userId: string
): Promise<InquiryNotificationDbRow[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, created_at, read_at, payload")
    .eq("tenant_id", tenantId)
    .eq("recipient_id", userId)
    .eq("type", INQUIRY_NOTIFICATION_TYPE)
    .order("created_at", { ascending: false })
    .limit(INQUIRY_ALERTS_LIMIT);
  if (error) throw failed("notifications-list", error);
  return data ?? [];
}

export async function markUserInquiryNotificationsRead(
  supabase: TypedClient,
  tenantId: string,
  userId: string,
  notificationIds?: readonly string[]
): Promise<void> {
  const now = new Date().toISOString();
  let query = supabase
    .from("notifications")
    .update({ read_at: now })
    .eq("tenant_id", tenantId)
    .eq("recipient_id", userId)
    .eq("type", INQUIRY_NOTIFICATION_TYPE)
    .is("read_at", null);
  if (notificationIds && notificationIds.length > 0) {
    query = query.in("id", [...notificationIds]);
  }
  const { error } = await query;
  if (error) throw failed("notifications-read", error);
}

export async function markInquiryNotificationReadForInquiry(
  supabase: TypedClient,
  tenantId: string,
  userId: string,
  inquiryId: string
): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("recipient_id", userId)
    .eq("type", INQUIRY_NOTIFICATION_TYPE)
    .is("read_at", null)
    .contains("payload", { inquiry_id: inquiryId });
  if (error) throw failed("notification-sync", error);
}

export async function listTenantInquiries(supabase: TypedClient, tenantId: string): Promise<InquiryDbRow[]> {
  const { data, error } = await supabase
    .from("inquiries")
    .select(INQUIRY_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(INQUIRY_LIST_LIMIT);
  if (error) throw failed("list", error);
  return z.array(inquiryRowSchema).parse(data ?? []);
}

export async function countUnreadTenantInquiries(supabase: TypedClient, tenantId: string): Promise<number> {
  const { count, error } = await supabase
    .from("inquiries")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("status", "unread");
  if (error) throw failed("count-unread", error);
  return count ?? 0;
}

export async function markTenantInquiryRead(
  supabase: TypedClient,
  tenantId: string,
  inquiryId: string
): Promise<InquiryDbRow | null> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("inquiries")
    .update({ status: "read", read_at: now })
    .eq("tenant_id", tenantId)
    .eq("id", inquiryId)
    .eq("status", "unread")
    .select(INQUIRY_COLUMNS)
    .maybeSingle();
  if (error) throw failed("mark-read", error);
  return data ? inquiryRowSchema.parse(data) : null;
}

export async function updateTenantInquiryStatus(
  supabase: TypedClient,
  tenantId: string,
  inquiryId: string,
  status: Extract<DbInquiryStatus, "read" | "resolved">
): Promise<InquiryDbRow | null> {
  const now = new Date().toISOString();
  const patch =
    status === "resolved"
      ? { status: "resolved", read_at: now, resolved_at: now }
      : { status: "read", read_at: now, resolved_at: null };
  const { data, error } = await supabase
    .from("inquiries")
    .update(patch)
    .eq("tenant_id", tenantId)
    .eq("id", inquiryId)
    .select(INQUIRY_COLUMNS)
    .maybeSingle();
  if (error) throw failed("update-status", error);
  return data ? inquiryRowSchema.parse(data) : null;
}

export async function saveTenantInquiryNote(
  supabase: TypedClient,
  tenantId: string,
  inquiryId: string,
  note: string
): Promise<InquiryDbRow | null> {
  const { data, error } = await supabase
    .from("inquiries")
    .update({ internal_note: note })
    .eq("tenant_id", tenantId)
    .eq("id", inquiryId)
    .select(INQUIRY_COLUMNS)
    .maybeSingle();
  if (error) throw failed("save-note", error);
  return data ? inquiryRowSchema.parse(data) : null;
}
