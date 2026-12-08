import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import type { InquiryInput } from "./schema";

function client(): SupabaseClient {
  const admin = getAdminClient();
  if (!admin) throw new Error("The server key is not configured.");
  // the generated types predate this table
  return admin as SupabaseClient;
}

export type InquiryTarget = { id: string; status: string; isPublished: boolean };

export async function readInquiryTarget(slug: string): Promise<InquiryTarget | null> {
  const { data: tenant, error } = await client().from("tenants").select("id, status").eq("slug", slug).maybeSingle<{ id: string; status: string }>();
  if (error) throw error;
  if (!tenant) return null;
  const settings = await client().from("tenant_settings").select("is_published").eq("tenant_id", tenant.id).maybeSingle<{ is_published: boolean | null }>();
  if (settings.error) throw settings.error;
  return { ...tenant, isPublished: settings.data?.is_published === true };
}

export async function insertInquiry(tenantId: string, { name, email, phone, topic, message }: InquiryInput): Promise<void> {
  const { error } = await client().from("inquiries").insert({ tenant_id: tenantId, name, email, phone: phone || null, topic, message });
  if (error) throw error;
}
