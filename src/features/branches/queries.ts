import type { SupabaseClient } from "@supabase/supabase-js";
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

export async function readPlanAllowance(admin: AdminClient, tenantId: string) {
  const db = admin as unknown as SupabaseClient;
  const call = async <T>(fn: string, args: Record<string, string>, schema: z.ZodType<T>): Promise<T> => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(`could not read the branch allowance (${fn}): ${error.message}`);
    return schema.parse(data);
  };
  const [limit, addOn, multiple, planId] = await Promise.all([
    call("tenant_branch_limit", { p_tenant_id: tenantId }, z.number().nullable()),
    call("tenant_add_on_branches", { p_tenant_id: tenantId }, z.number()),
    call("tenant_has_feature", { p_tenant_id: tenantId, p_feature: "multiple_branches" }, z.boolean()),
    call("tenant_plan_id", { p_tenant_id: tenantId }, z.string().nullable()),
  ]);
  return { limit, addOn, multiple, hasPlan: planId !== null };
}
