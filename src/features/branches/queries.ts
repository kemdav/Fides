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

/** the branches one person is limited to. no rows means every branch */
export async function readMemberScope(admin: AdminClient, tenantId: string, profileId: string): Promise<string[]> {
  const { data, error } = await admin.from("membership_branches").select("branch_id").eq("tenant_id", tenantId).eq("profile_id", profileId);
  if (error) throw new Error(`could not read branch access: ${error.message}`);
  return data.map((row) => row.branch_id);
}

const teamRow = z.object({
  profile_id: z.string(),
  role: z.string(),
  profiles: z.object({ full_name: z.string().nullable(), email: z.string().nullable() }).nullable(),
});

/** everyone besides the owner and customers, with the branches each is limited to */
export async function readTeamAccess(admin: AdminClient, tenantId: string) {
  const [members, scopes] = await Promise.all([
    admin.from("tenant_memberships").select("profile_id, role, profiles(full_name, email)").eq("tenant_id", tenantId).in("role", ["admin", "receptionist", "staff"]),
    admin.from("membership_branches").select("profile_id, branch_id").eq("tenant_id", tenantId),
  ]);
  if (members.error) throw new Error(`could not read the team: ${members.error.message}`);
  if (scopes.error) throw new Error(`could not read branch access: ${scopes.error.message}`);
  return { members: z.array(teamRow).parse(members.data), scopes: scopes.data };
}

/** runs as the signed-in manager, so the database checks who may change it */
export function writeMemberBranches(supabase: Supabase, tenantId: string, profileId: string, branchIds: readonly string[]) {
  return supabase.rpc("set_member_branches", { p_tenant_id: tenantId, p_profile_id: profileId, p_branch_ids: [...branchIds] });
}
