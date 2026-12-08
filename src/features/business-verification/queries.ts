import type { AdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database.types";
import type { ReviewStatus } from "./model";

type Supabase = Awaited<ReturnType<typeof createClient>>;
export type DocumentRow = Tables<"merchant_verification_documents">;

export const VERIFICATION_BUCKET = "merchant-verification-documents";

export async function readTenantDocuments(supabase: Supabase, tenantId: string) {
  return supabase.from("merchant_verification_documents").select("*").eq("tenant_id", tenantId);
}

export async function readTenantCapabilities(supabase: Supabase, tenantId: string) {
  return supabase.from("tenant_capabilities").select("capability").eq("tenant_id", tenantId);
}

export async function readDocument(admin: AdminClient, id: string) {
  return admin.from("merchant_verification_documents").select("*").eq("id", id).maybeSingle();
}

export async function readTenantDocument(admin: AdminClient, tenantId: string, documentType: string) {
  return admin
    .from("merchant_verification_documents")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("document_type", documentType)
    .maybeSingle();
}

export async function readApprovedTypes(admin: AdminClient, tenantId: string) {
  return admin
    .from("merchant_verification_documents")
    .select("document_type")
    .eq("tenant_id", tenantId)
    .eq("status", "approved");
}

export async function saveSubmission(
  admin: AdminClient,
  row: {
    tenant_id: string;
    document_type: string;
    group_code: string;
    file_name: string;
    storage_path: string;
    mime_type: string;
    size_bytes: number;
    uploaded_by: string;
  }
) {
  return admin
    .from("merchant_verification_documents")
    .upsert(
      { ...row, status: "pending", rejection_reason: null, reviewed_by: null, reviewed_at: null },
      { onConflict: "tenant_id,document_type" }
    )
    .select("id")
    .single();
}

export async function saveReview(
  admin: AdminClient,
  id: string,
  review: { status: ReviewStatus; rejection_reason: string | null; reviewed_by: string }
) {
  return admin
    .from("merchant_verification_documents")
    .update({ ...review, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();
}

export async function insertCapability(admin: AdminClient, tenantId: string, capability: string, userId: string) {
  return admin
    .from("tenant_capabilities")
    .upsert({ tenant_id: tenantId, capability, enabled_by: userId }, { onConflict: "tenant_id,capability" });
}

export async function readReviewQueue(admin: AdminClient) {
  return admin
    .from("merchant_verification_documents")
    .select("*, tenants(name, slug)")
    .order("status", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(200);
}
