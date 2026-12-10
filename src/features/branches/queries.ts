import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import type { BranchFields } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const BRANCH_COLUMNS = "id, name, address, phone, email, active, is_default";

export function readBranches(supabase: Supabase | AdminClient, tenantId: string) {
  return supabase
    .from("branches")
    .select(BRANCH_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true });
}

export function insertBranch(admin: AdminClient, tenantId: string, fields: BranchFields) {
  return admin
    .from("branches")
    .insert({ tenant_id: tenantId, name: fields.name, address: fields.address ?? null, phone: fields.phone ?? null, email: fields.email ?? null })
    .select("id")
    .single();
}

export function updateBranchRow(admin: AdminClient, tenantId: string, id: string, fields: BranchFields) {
  return admin
    .from("branches")
    .update({ name: fields.name, address: fields.address ?? null, phone: fields.phone ?? null, email: fields.email ?? null })
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
}

export function updateBranchActive(admin: AdminClient, tenantId: string, id: string, active: boolean) {
  return admin.from("branches").update({ active }).eq("tenant_id", tenantId).eq("id", id).select("id").maybeSingle();
}

// the sql functions can return null (no plan, or no limit), which the generated return types leave out, so results are parsed
function settled<T>(fn: string, result: { data: unknown; error: { message: string } | null }, schema: z.ZodType<T>): T {
  if (result.error) throw new Error(`could not read the branch allowance (${fn}): ${result.error.message}`);
  return schema.parse(result.data);
}

export async function readPlanAllowance(admin: AdminClient, tenantId: string) {
  const [limit, addOn, multiple, planId] = await Promise.all([
    admin.rpc("tenant_branch_limit", { p_tenant_id: tenantId }),
    admin.rpc("tenant_add_on_branches", { p_tenant_id: tenantId }),
    admin.rpc("tenant_has_feature", { p_tenant_id: tenantId, p_feature: "multiple_branches" }),
    admin.rpc("tenant_plan_id", { p_tenant_id: tenantId }),
  ]);
  return {
    limit: settled("tenant_branch_limit", limit, z.number().nullable()),
    addOn: settled("tenant_add_on_branches", addOn, z.number()),
    multiple: settled("tenant_has_feature", multiple, z.boolean()),
    hasPlan: settled("tenant_plan_id", planId, z.string().nullable()) !== null,
  };
}
