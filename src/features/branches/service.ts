import "server-only";
import { cookies } from "next/headers";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { resolveTenantAccess, type TenantAccess } from "@/lib/merchant/access";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { BRANCH_ERRORS, branchAllowance, branchCookieName, resolveSelectedBranch, scopeBranches, type Branch, type BranchAllowance, type MemberAccess } from "./model";
import { insertBranch, readBranches, readMemberScope, readPlanAllowance, readTeamAccess, updateBranchActive, updateBranchRow, writeMemberBranches } from "./queries";
import type { BranchFields } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type BranchRow = { id: string; name: string; address: string | null; phone: string | null; email: string | null; active: boolean; is_default: boolean };

const MANAGER_ROLES = ["owner", "admin"];

const toBranch = (row: BranchRow): Branch => ({
  id: row.id,
  name: row.name,
  address: row.address,
  phone: row.phone,
  email: row.email,
  active: row.active,
  isDefault: row.is_default,
});

function assertCanManage(access: TenantAccess): void {
  if (!MANAGER_ROLES.includes(access.role)) throw new ServiceError("Only the business owner or an admin can manage branches.", 403);
}

/** adding, renaming or closing a branch affects every branch, so someone limited to some cannot do it */
async function assertManagesEveryBranch(access: TenantAccess): Promise<void> {
  assertCanManage(access);
  if ((await branchScope(access.tenantId, access.userId)) !== null) {
    throw new ServiceError("Only the owner or an admin who works across every branch can change branches.", 403);
  }
}

function branchError(event: string, error: { message: string; code?: string }): ServiceError {
  const known = Object.entries(BRANCH_ERRORS).find(([key]) => error.message.includes(key));
  if (known) return new ServiceError(known[1][0], known[1][1]);
  if (error.code === "23505") return new ServiceError("A branch with this name already exists.", 409);
  logError(event, error);
  return new ServiceError("Could not save the branch. Please try again.", 500);
}

export async function loadBranches(supabase: Supabase | ReturnType<typeof createAdminClient>, tenantId: string): Promise<Branch[]> {
  const { data, error } = await readBranches(supabase, tenantId);
  if (error) {
    logError("branches.load", error);
    throw new ServiceError("Could not load your branches.", 500);
  }
  return data.map(toBranch);
}

export async function loadAllowance(tenantId: string, branches: readonly Branch[]): Promise<BranchAllowance> {
  const plan = await readPlanAllowance(createAdminClient(), tenantId);
  return branchAllowance({
    activeCount: branches.filter((branch) => branch.active).length,
    tierLimit: plan.limit === null ? null : plan.limit - plan.addOn,
    addOnBranches: plan.addOn,
    hasMultipleFeature: plan.multiple,
    hasPlan: plan.hasPlan,
  });
}

export type BranchWorkspace = {
  tenantId: string;
  businessName: string;
  userName: string;
  userEmail: string;
  role: string;
  branches: Branch[];
  allowance: BranchAllowance;
  /** who works where. null when this person cannot change it */
  team: MemberAccess[] | null;
};

export async function loadBranchWorkspace(supabase: Supabase, slug: string): Promise<BranchWorkspace | null> {
  const { data: tenant } = await supabase.from("tenants").select("id, name").eq("slug", slug).maybeSingle();
  if (!tenant) return null;
  const access = await resolveTenantAccess(supabase, tenant.id);
  if (!access) return null;
  const [branches, profile, auth] = await Promise.all([
    loadBranches(supabase, tenant.id),
    supabase.from("profiles").select("full_name, email").eq("id", access.userId).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  const email = auth.data.user?.email ?? profile.data?.email ?? "";
  return {
    tenantId: tenant.id,
    businessName: tenant.name,
    userName: profile.data?.full_name?.trim() || email || "Merchant user",
    userEmail: email,
    role: access.role,
    branches,
    allowance: await loadAllowance(tenant.id, branches),
    team: await loadTeamAccess(access),
  };
}

/**
 * every branch this person can see, closed ones included, since past sales stay on the books.
 * for report filters and the per-branch consolidation
 */
export async function viewerBranches(tenantId: string, userId: string): Promise<Pick<Branch, "id" | "name" | "active">[]> {
  const [all, scope] = await Promise.all([loadBranches(createAdminClient(), tenantId), branchScope(tenantId, userId)]);
  return scopeBranches(all, scope).map(({ id, name, active }) => ({ id, name, active }));
}

/** the branches this person is limited to, or null for every branch. owners are never limited */
export async function branchScope(tenantId: string, userId: string): Promise<string[] | null> {
  const ids = await readMemberScope(createAdminClient(), tenantId, userId);
  return ids.length ? ids : null;
}

async function loadTeamAccess(access: TenantAccess): Promise<MemberAccess[] | null> {
  if (!MANAGER_ROLES.includes(access.role) || (await branchScope(access.tenantId, access.userId)) !== null) return null;
  const { members, scopes } = await readTeamAccess(createAdminClient(), access.tenantId);
  return members
    .filter((member) => member.profile_id !== access.userId)
    .map((member) => ({
      profileId: member.profile_id,
      name: member.profiles?.full_name?.trim() || member.profiles?.email || "Team member",
      email: member.profiles?.email ?? "",
      role: member.role,
      branchIds: scopes.filter((scope) => scope.profile_id === member.profile_id).map((scope) => scope.branch_id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function setMemberBranches(access: TenantAccess, supabase: Supabase, profileId: string, branchIds: readonly string[]): Promise<{ message: string }> {
  assertCanManage(access);
  const { error } = await writeMemberBranches(supabase, access.tenantId, profileId, branchIds);
  if (error) {
    if (error.message.includes("FORBIDDEN")) throw new ServiceError("Only the business owner or an admin can change branch access.", 403);
    throw branchError("branches.member-access", error);
  }
  return { message: branchIds.length ? "Branch access saved." : "They can now work in every branch." };
}

export async function createBranch(access: TenantAccess, fields: BranchFields): Promise<{ message: string }> {
  await assertManagesEveryBranch(access);
  const { error } = await insertBranch(createAdminClient(), access.tenantId, fields);
  if (error) throw branchError("branches.create", error);
  return { message: `${fields.name} was added.` };
}

export async function updateBranch(access: TenantAccess, id: string, fields: BranchFields): Promise<{ message: string }> {
  await assertManagesEveryBranch(access);
  const { data, error } = await updateBranchRow(createAdminClient(), access.tenantId, id, fields);
  if (error) throw branchError("branches.update", error);
  if (!data) throw new ServiceError("This branch no longer exists.", 404);
  return { message: "Branch saved." };
}

export async function setBranchActive(access: TenantAccess, id: string, active: boolean): Promise<{ message: string }> {
  await assertManagesEveryBranch(access);
  const { data, error } = await updateBranchActive(createAdminClient(), access.tenantId, id, active);
  if (error) throw branchError("branches.active", error);
  if (!data) throw new ServiceError("This branch no longer exists.", 404);
  return { message: active ? "Branch activated." : "Branch deactivated." };
}

export type SwitcherState = { tenantId: string | null; manage: boolean; branches: Branch[]; selectedId: string | null };

const NO_SWITCHER: SwitcherState = { tenantId: null, manage: false, branches: [], selectedId: null };

/** single-branch businesses on plans without multiple branches get nothing extra */
export async function loadSwitcher(supabase: Supabase, slug: string): Promise<SwitcherState> {
  const { data: tenant } = await supabase.from("tenants").select("id").eq("slug", slug).maybeSingle();
  if (!tenant) return NO_SWITCHER;
  const access = await resolveTenantAccess(supabase, tenant.id);
  if (!access) return NO_SWITCHER;
  const all = await loadBranches(supabase, tenant.id);
  const active = all.filter((branch) => branch.active);
  const allowance = await loadAllowance(tenant.id, all);
  const manage = allowance.multipleAllowed && MANAGER_ROLES.includes(access.role);
  if (active.length < 2) return { ...NO_SWITCHER, tenantId: tenant.id, manage };
  const mine = scopeBranches(active, await branchScope(tenant.id, access.userId));
  const saved = (await cookies()).get(branchCookieName(tenant.id))?.value;
  return { tenantId: tenant.id, manage, branches: mine, selectedId: await pickBranch(tenant.id, access.userId, all, saved) };
}

/** the saved branch while this person may still use it, otherwise their first; a limit to inactive branches keeps one of them */
async function pickBranch(tenantId: string, userId: string, all: readonly Branch[], saved: string | undefined): Promise<string | null> {
  const scope = await branchScope(tenantId, userId);
  const allowed = scopeBranches(all, scope);
  const usable = allowed.filter((branch) => branch.active);
  if (usable.length) return resolveSelectedBranch(usable, saved);
  return allowed[0]?.id ?? null;
}

export async function selectBranch(access: TenantAccess, branchId: string): Promise<{ selectedId: string }> {
  const branches = scopeBranches(await loadBranches(createAdminClient(), access.tenantId), await branchScope(access.tenantId, access.userId));
  if (!branches.some((branch) => branch.id === branchId && branch.active)) throw new ServiceError("This branch is not available.", 404);
  (await cookies()).set(branchCookieName(access.tenantId), branchId, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  return { selectedId: branchId };
}

/**
 * the branch the workspace shows this person. null means "do not filter": the business has a single
 * active branch and the person is not limited, so nothing changes for it
 */
export async function selectedBranchId(tenantId: string, userId: string): Promise<string | null> {
  const all = await loadBranches(createAdminClient(), tenantId);
  const scope = await branchScope(tenantId, userId);
  if (scope === null && all.filter((branch) => branch.active).length < 2) return null;
  const saved = (await cookies()).get(branchCookieName(tenantId))?.value;
  return pickBranch(tenantId, userId, all, saved);
}

/** refuses a branch this person is limited away from. server paths that use the service key call this */
export async function assertBranchAllowed(access: TenantAccess, branchId: string | null): Promise<void> {
  if (!branchId) return;
  const scope = await branchScope(access.tenantId, access.userId);
  if (scope !== null && !scope.includes(branchId)) throw new ServiceError("You do not have access to that branch.", 403);
}

/** for the public booking page: only id, name and address leave the server */
export async function loadPublicBranches(tenantId: string): Promise<Pick<Branch, "id" | "name" | "address">[]> {
  const branches = await loadBranches(createAdminClient(), tenantId);
  return branches.filter((branch) => branch.active).map(({ id, name, address }) => ({ id, name, address }));
}
