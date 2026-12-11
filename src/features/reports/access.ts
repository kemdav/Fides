import "server-only";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createClient } from "@/lib/supabase/server";

export type ReportAccess = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  tenantId: string;
  userId: string;
  role: "owner" | "admin";
};

/** the business's figures are for its owner and admins. null for anyone else */
export async function reportAccess(tenantId: string, allowSuspended = false): Promise<ReportAccess | null> {
  const supabase = await createClient();
  const access = await resolveTenantAccess(supabase, tenantId, { allowSuspended });
  return access && (access.role === "owner" || access.role === "admin")
    ? { supabase, tenantId: access.tenantId, userId: access.userId, role: access.role }
    : null;
}
