export type Branch = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  active: boolean;
  isDefault: boolean;
};

export type BranchAllowance = {
  used: number;
  limit: number | null;
  multipleAllowed: boolean;
  canAdd: boolean;
  blockedReason: "not_in_plan" | "limit" | null;
};

export function branchAllowance(input: {
  activeCount: number;
  tierLimit: number | null;
  addOnBranches: number;
  hasMultipleFeature: boolean;
  hasPlan: boolean;
}): BranchAllowance {
  const multipleAllowed = !input.hasPlan || input.hasMultipleFeature || input.addOnBranches > 0;
  const limit = !input.hasPlan || input.tierLimit === null ? null : input.tierLimit + input.addOnBranches;
  const atLimit = limit !== null && input.activeCount >= limit;
  const blockedReason = input.activeCount >= 1 && !multipleAllowed ? "not_in_plan" : atLimit ? "limit" : null;
  return { used: input.activeCount, limit, multipleAllowed, canAdd: blockedReason === null, blockedReason };
}

export function allowanceLabel(allowance: Pick<BranchAllowance, "used" | "limit">): string {
  return allowance.limit === null ? `${allowance.used} branches in use (unlimited)` : `${allowance.used} of ${allowance.limit} branches in use`;
}

export const BRANCH_ERRORS: Record<string, [message: string, status: number]> = {
  branch_limit_reached: ["You have reached your plan’s branch limit. Upgrade your plan or add a branch to continue.", 409],
  branches_not_in_plan: ["Your plan does not include multiple branches. Upgrade your plan to add more.", 409],
  default_branch_locked: ["The main branch cannot be deactivated.", 409],
  branch_tenant_mismatch: ["This branch does not belong to your business.", 403],
  branch_access_denied: ["You do not have access to that branch.", 403],
  branch_scope_manager_limited: ["Only the owner or an admin who works across every branch can change branch access.", 403],
  branch_scope_self: ["You cannot change your own branch access. Ask the owner.", 403],
  branch_scope_not_allowed: ["The owner always has access to every branch.", 409],
  member_not_found: ["This person is no longer on your team.", 404],
  branch_not_found: ["One of those branches is no longer active.", 409],
};

/** someone on the team and the branches they may work in. an empty list means every branch */
export type MemberAccess = { profileId: string; name: string; email: string; role: string; branchIds: string[] };

/** the branches a person may use. null scope means every branch */
export function scopeBranches<T extends Pick<Branch, "id">>(branches: readonly T[], scope: readonly string[] | null): T[] {
  return scope === null ? [...branches] : branches.filter((branch) => scope.includes(branch.id));
}

export function accessLabel(branchIds: readonly string[], branches: readonly Pick<Branch, "id" | "name">[]): string {
  if (branchIds.length === 0) return "All branches";
  const names = branches.filter((branch) => branchIds.includes(branch.id)).map((branch) => branch.name);
  return names.length ? names.join(", ") : "No active branch";
}

export function branchCookieName(tenantId: string): string {
  return `fides-branch-${tenantId}`;
}

/** the branch the workspace shows: the saved one while it is still active, otherwise the default */
export function resolveSelectedBranch(branches: readonly Branch[], saved: string | undefined): string | null {
  const active = branches.filter((branch) => branch.active);
  if (active.length === 0) return null;
  return (active.find((branch) => branch.id === saved) ?? active.find((branch) => branch.isDefault) ?? active[0])?.id ?? null;
}
