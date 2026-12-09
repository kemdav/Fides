import "server-only";
import { getAdminClient, type AdminClient } from "@/lib/supabase/admin";
import type { InquiryInput } from "./schema";

function client(): AdminClient {
  const admin = getAdminClient();
  if (!admin) throw new Error("The server key is not configured.");
  return admin;
}

export type InquiryTarget = {
  id: string;
  slug: string;
  status: string;
  businessName: string;
  accentColor: string | null;
  isPublished: boolean;
  alertEmail: string | null;
};

export async function readInquiryTarget(slug: string): Promise<InquiryTarget | null> {
  const db = client();
  const { data: tenant, error } = await db
    .from("tenants")
    .select("id, name, slug, status, accent_color")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  if (!tenant) return null;

  const settings = await db
    .from("tenant_settings")
    .select("display_name, is_published, business_email")
    .eq("tenant_id", tenant.id)
    .maybeSingle();
  if (settings.error) throw settings.error;

  let alertEmail = settings.data?.business_email?.trim() || null;
  if (!alertEmail) {
    const app = await db
      .from("account_applications")
      .select("email")
      .eq("tenant_id", tenant.id)
      .maybeSingle();
    alertEmail = app.data?.email?.trim() || null;
  }

  return {
    id: tenant.id,
    slug: tenant.slug,
    status: tenant.status,
    businessName: settings.data?.display_name?.trim() || tenant.name,
    accentColor: tenant.accent_color,
    isPublished: settings.data?.is_published === true,
    alertEmail,
  };
}

export async function insertInquiry(
  tenantId: string,
  { name, email, phone, topic, message }: InquiryInput
): Promise<{ id: string; createdAt: string }> {
  const { data, error } = await client()
    .from("inquiries")
    .insert({ tenant_id: tenantId, name, email, phone: phone || null, topic, message })
    .select("id, created_at")
    .single();
  if (error) throw error;
  return { id: data.id, createdAt: data.created_at };
}
