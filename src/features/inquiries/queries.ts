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

export async function readOpenTenantId(slug: string): Promise<string | null> {
  const { data, error } = await client().from("tenants").select("id").eq("slug", slug).eq("status", "active").maybeSingle<{ id: string }>();
  if (error) throw error;
  return data?.id ?? null;
}

export async function insertInquiry(tenantId: string, { name, email, phone, topic, message }: InquiryInput): Promise<void> {
  const { error } = await client().from("inquiries").insert({ tenant_id: tenantId, name, email, phone: phone || null, topic, message });
  if (error) throw error;
}
