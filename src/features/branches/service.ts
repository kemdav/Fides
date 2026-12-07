import "server-only";
import { cookies } from "next/headers";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { resolveTenantAccess, type TenantAccess } from "@/lib/merchant/access";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { BRANCH_ERRORS, branchAllowance, branchCookieName, resolveSelectedBranch, type Branch, type BranchAllowance } from "./model";
import { insertBranch, readBranches, readPlanAllowance, updateBranchActive, updateBranchRow } from "./queries";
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
  };
}

export async function createBranch(access: TenantAccess, fields: BranchFields): Promise<{ message: string }> {
  assertCanManage(access);
  const { error } = await insertBranch(createAdminClient(), access.tenantId, fields);
  if (error) throw branchError("branches.create", error);
  return { message: `${fields.name} was added.` };
}

export async function updateBranch(access: TenantAccess, id: string, fields: BranchFields): Promise<{ message: string }> {
  assertCanManage(access);
  const { data, error } = await updateBranchRow(createAdminClient(), access.tenantId, id, fields);
  if (error) throw branchError("branches.update", error);
  if (!data) throw new ServiceError("This branch no longer exists.", 404);
  return { message: "Branch saved." };
}

export async function setBranchActive(access: TenantAccess, id: string, active: boolean): Promise<{ message: string }> {
  assertCanManage(access);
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
  const saved = (await cookies()).get(branchCookieName(tenant.id))?.value;
  return { tenantId: tenant.id, manage, branches: active, selectedId: resolveSelectedBranch(active, saved) };
}

export async function selectBranch(access: TenantAccess, branchId: string): Promise<{ selectedId: string }> {
  const branches = await loadBranches(createAdminClient(), access.tenantId);
  if (!branches.some((branch) => branch.id === branchId && branch.active)) throw new ServiceError("This branch is not available.", 404);
  (await cookies()).set(branchCookieName(access.tenantId), branchId, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 365 });
  return { selectedId: branchId };
}

/** null means "do not filter": the business has a single active branch, so nothing changes for it */
export async function selectedBranchId(tenantId: string): Promise<string | null> {
  const branches = (await loadBranches(createAdminClient(), tenantId)).filter((branch) => branch.active);
  if (branches.length < 2) return null;
  const saved = (await cookies()).get(branchCookieName(tenantId))?.value;
  return resolveSelectedBranch(branches, saved);
}

/** for the public booking page: only id, name and address leave the server */
export async function loadPublicBranches(tenantId: string): Promise<Pick<Branch, "id" | "name" | "address">[]> {
  const branches = await loadBranches(createAdminClient(), tenantId);
  return branches.filter((branch) => branch.active).map(({ id, name, address }) => ({ id, name, address }));
}
