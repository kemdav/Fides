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
};

export function branchCookieName(tenantId: string): string {
  return `fides-branch-${tenantId}`;
}

/** the branch the workspace shows: the saved one while it is still active, otherwise the default */
export function resolveSelectedBranch(branches: readonly Branch[], saved: string | undefined): string | null {
  const active = branches.filter((branch) => branch.active);
  if (active.length === 0) return null;
  return (active.find((branch) => branch.id === saved) ?? active.find((branch) => branch.isDefault) ?? active[0])?.id ?? null;
}
