import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

export async function findRequestByHash(admin: AdminClient, tokenHash: string) {
  const { data, error } = await admin.from("application_change_requests").select("*").eq("token_hash", tokenHash).maybeSingle();
  if (error) throw new Error(`could not read the change request: ${error.message}`);
  return data;
}

export async function findOpenRequest(admin: AdminClient, applicationId: string) {
  const { data, error } = await admin
    .from("application_change_requests")
    .select("*")
    .eq("application_id", applicationId)
    .is("used_at", null)
    .maybeSingle();
  if (error) throw new Error(`could not read the change request: ${error.message}`);
  return data;
}

export async function readApplicant(admin: AdminClient, applicationId: string) {
  const [application, business, identity] = await Promise.all([
    admin.from("account_applications").select("id, status, email, full_name, reference_code").eq("id", applicationId).maybeSingle(),
    admin.from("application_businesses").select("business_name").eq("application_id", applicationId).maybeSingle(),
    admin.from("application_identities").select("owner_legal_name").eq("application_id", applicationId).maybeSingle(),
  ]);
  if (application.error) throw new Error(`could not read the application: ${application.error.message}`);
  if (!application.data) return null;
  return {
    ...application.data,
    businessName: business.data?.business_name ?? application.data.full_name,
    ownerName: identity.data?.owner_legal_name ?? application.data.full_name,
  };
}

export async function readBusinessValues(admin: AdminClient, applicationId: string) {
  const { data, error } = await admin
    .from("application_businesses")
    .select("business_name, business_type, established_year, street_address, city, province, zip_code")
    .eq("application_id", applicationId)
    .maybeSingle();
  if (error) throw new Error(`could not read the business: ${error.message}`);
  return data;
}

export async function readDocumentPaths(admin: AdminClient, applicationId: string, documentTypes: string[]): Promise<string[]> {
  const { data, error } = await admin
    .from("application_documents")
    .select("storage_path")
    .eq("application_id", applicationId)
    .in("document_type", documentTypes);
  if (error) throw new Error(`could not read the documents: ${error.message}`);
  return (data ?? []).flatMap((row) => (row.storage_path ? [row.storage_path] : []));
}
