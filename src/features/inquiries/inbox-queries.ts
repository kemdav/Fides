import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { INQUIRY_LIST_LIMIT, type DbInquiryStatus, type InquiryDbRow } from "./inbox-model";

// the signed-in user's client applies rls; generated types predate public.inquiries
const INQUIRY_COLUMNS = "id, name, email, phone, topic, message, created_at, status, internal_note";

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

export async function readTenantIdBySlug(supabase: SupabaseClient, slug: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw failed("tenant", error);
  const parsed = z.object({ id: z.string() }).nullable().parse(data);
  return parsed?.id ?? null;
}

export async function listTenantInquiries(supabase: SupabaseClient, tenantId: string): Promise<InquiryDbRow[]> {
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

export async function countUnreadTenantInquiries(supabase: SupabaseClient, tenantId: string): Promise<number> {
  const { count, error } = await supabase
    .from("inquiries")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("status", "unread");
  if (error) throw failed("count-unread", error);
  return count ?? 0;
}

export async function markTenantInquiryRead(
  supabase: SupabaseClient,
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
  supabase: SupabaseClient,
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
  supabase: SupabaseClient,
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
