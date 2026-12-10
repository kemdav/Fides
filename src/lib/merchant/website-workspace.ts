import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { extractSetupMeta, type WebsiteSetupBootstrap } from "@/features/website-setup/model";
import { loadWebsiteSetupBootstrap } from "@/features/website-setup/service";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import { tenantLoginPath } from "@/lib/tenant/login-path";

/**
 * Returns whether the first-time website setup prompt should stay hidden:
 * true when published, marked complete, or explicitly dismissed; false when still incomplete; null on read error.
 */
export async function getWebsitePublished(
  supabase: SupabaseClient<Database>,
  tenantId: string
): Promise<boolean | null> {
  const { data, error } = await supabase
    .from("tenant_settings")
    .select("is_published, setup_completed_at, setup_dismissed_at, draft_settings")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) return null;
  if (data?.is_published === true || data?.setup_completed_at || data?.setup_dismissed_at) return true;
  const meta = extractSetupMeta(data?.draft_settings);
  if (meta.dismissedAt) return true;
  return false;
}

export async function loadWebsiteWorkspace(
  slug: string,
  returnTo: string
): Promise<{
  user: { id: string; email?: string };
  tenantId: string;
  bootstrap: WebsiteSetupBootstrap;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(tenantLoginPath(slug, returnTo));

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (!tenant) notFound();

  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  if (access?.role !== "owner") notFound();

  const bootstrap = await loadWebsiteSetupBootstrap(supabase, tenant.id);
  if (!bootstrap.ok) notFound();

  return {
    user: { id: user.id, email: user.email },
    tenantId: tenant.id,
    bootstrap: bootstrap.value,
  };
}
