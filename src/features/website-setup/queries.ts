import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database.types";
import type { ApplicationSetupPrefill, WebsiteSetupPreviewService } from "./model";

type TypedClient = SupabaseClient<Database>;
export type TenantRow = Pick<
  Database["public"]["Tables"]["tenants"]["Row"],
  "id" | "name" | "slug" | "status" | "logo_url" | "brand_color" | "secondary_color" | "accent_color" | "address" | "phone" | "timezone"
>;
export type TenantSettingsRow = Database["public"]["Tables"]["tenant_settings"]["Row"];

export type TenantSetupSnapshot = {
  tenant: TenantRow;
  settings: TenantSettingsRow | null;
  serviceCount: number;
  services: WebsiteSetupPreviewService[];
  application: ApplicationSetupPrefill | null;
};

async function readApprovedApplicationPrefill(tenantId: string): Promise<ApplicationSetupPrefill | null> {
  const admin = getAdminClient();
  if (!admin) return null;

  const { data: app, error: appError } = await admin
    .from("account_applications")
    .select("id, email, phone")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (appError || !app) return null;

  const { data: business } = await admin
    .from("application_businesses")
    .select("business_type, street_address, city, province, zip_code, logo_url")
    .eq("application_id", app.id)
    .maybeSingle();

  return {
    email: app.email || null,
    phone: app.phone || null,
    businessType: business?.business_type || null,
    streetAddress: business?.street_address || null,
    city: business?.city || null,
    province: business?.province || null,
    zipCode: business?.zip_code || null,
    logoUrl: business?.logo_url || null,
  };
}

export async function readTenantSetupSnapshot(
  supabase: TypedClient,
  tenantId: string
): Promise<TenantSetupSnapshot | null> {
  const [tenantRes, settingsRes, countRes, previewRes, application] = await Promise.all([
    supabase
      .from("tenants")
      .select("id, name, slug, status, logo_url, brand_color, secondary_color, accent_color, address, phone, timezone")
      .eq("id", tenantId)
      .maybeSingle(),
    supabase
      .from("tenant_settings")
      .select("*")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("active", true),
    supabase
      .from("services")
      .select("id, name, duration_minutes, price_cents")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .order("created_at", { ascending: true })
      .limit(3),
    readApprovedApplicationPrefill(tenantId),
  ]);

  if (tenantRes.error) throw new Error(`website-setup.tenant: ${tenantRes.error.code ?? "failed"}`);
  if (settingsRes.error) throw new Error(`website-setup.settings: ${settingsRes.error.code ?? "failed"}`);
  if (countRes.error) throw new Error(`website-setup.service-count: ${countRes.error.code ?? "failed"}`);
  if (previewRes.error) throw new Error(`website-setup.services: ${previewRes.error.code ?? "failed"}`);
  if (!tenantRes.data) return null;

  return {
    tenant: tenantRes.data,
    settings: settingsRes.data,
    serviceCount: countRes.count ?? 0,
    services: (previewRes.data ?? []).map((svc) => ({
      id: svc.id,
      name: svc.name,
      durationMinutes: svc.duration_minutes,
      priceCents: svc.price_cents,
    })),
    application,
  };
}

export async function isSubdomainTaken(
  supabase: TypedClient,
  tenantId: string,
  slug: string
): Promise<boolean> {
  const admin = getAdminClient();
  const reader = admin ?? supabase;

  const tenantCheck = await reader
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .neq("id", tenantId)
    .maybeSingle();
  if (tenantCheck.error) throw new Error(`website-setup.slug-check: ${tenantCheck.error.code ?? "failed"}`);
  if (tenantCheck.data) return true;

  if (!admin) return false;

  // also reserve slugs held by pending onboarding applications (server key required)
  const untyped: SupabaseClient = admin;
  const appCheck = await untyped
    .from("application_businesses")
    .select("application_id, account_applications!inner(status, tenant_id)")
    .eq("requested_slug", slug)
    .limit(5);
  if (appCheck.error) return false;

  const rows = (appCheck.data ?? []) as {
    account_applications?: { status?: string; tenant_id?: string | null } | null;
  }[];
  return rows.some((row) => {
    const app = row.account_applications;
    if (!app) return false;
    if (app.tenant_id === tenantId) return false;
    return app.status !== "rejected";
  });
}

export async function upsertSetupDraft(
  supabase: TypedClient,
  tenantId: string,
  draftPayload: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from("tenant_settings")
    .upsert(
      { tenant_id: tenantId, draft_settings: draftPayload as Json },
      { onConflict: "tenant_id" }
    );
  if (error) throw new Error(`website-setup.draft: ${error.code ?? "failed"}`);
}

export async function setSetupDismissedAt(
  supabase: TypedClient,
  tenantId: string,
  dismissedAt: string
): Promise<void> {
  const { error } = await supabase
    .from("tenant_settings")
    .upsert(
      { tenant_id: tenantId, setup_dismissed_at: dismissedAt },
      { onConflict: "tenant_id" }
    );
  if (error) throw new Error(`website-setup.dismiss: ${error.code ?? "failed"}`);
}

export async function setSetupCompletedAt(
  supabase: TypedClient,
  tenantId: string,
  completedAt: string
): Promise<void> {
  const { error } = await supabase
    .from("tenant_settings")
    .upsert(
      { tenant_id: tenantId, setup_completed_at: completedAt },
      { onConflict: "tenant_id" }
    );
  if (error) throw new Error(`website-setup.complete: ${error.code ?? "failed"}`);
}

export async function commitPublishedWebsite(
  supabase: TypedClient,
  tenantId: string,
  tenantPatch: Database["public"]["Tables"]["tenants"]["Update"],
  settingsPatch: Database["public"]["Tables"]["tenant_settings"]["Insert"]
): Promise<void> {
  const { error: tenantError } = await supabase
    .from("tenants")
    .update(tenantPatch)
    .eq("id", tenantId);
  if (tenantError) throw new Error(`website-setup.publish-tenant: ${tenantError.code ?? "failed"}`);

  const { error: settingsError } = await supabase
    .from("tenant_settings")
    .upsert(settingsPatch, { onConflict: "tenant_id" });
  if (settingsError) throw new Error(`website-setup.publish-settings: ${settingsError.code ?? "failed"}`);
}

export async function uploadSetupMediaFile(
  supabase: TypedClient,
  storagePath: string,
  file: File
): Promise<string> {
  const bucket = supabase.storage.from("tenant-assets");
  const { error } = await bucket.upload(storagePath, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type,
  });
  if (error) throw new Error(`website-setup.upload: ${error.message}`);
  return bucket.getPublicUrl(storagePath).data.publicUrl;
}
