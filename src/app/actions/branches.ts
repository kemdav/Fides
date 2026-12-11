"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SwitcherState } from "@/features/branches/service";
import { createBranchInput, branchActiveInput, memberBranchesInput, selectBranchInput, updateBranchInput } from "@/features/branches/schema";
import { createBranch, loadSwitcher, selectBranch, setBranchActive, setMemberBranches, updateBranch } from "@/features/branches/service";
import { merchantAction } from "@/lib/merchant/action";
import { ok, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

type Saved = { message: string };

async function changed(result: Promise<ActionResult<Saved>>): Promise<ActionResult<Saved>> {
  const done = await result;
  if (done.ok) revalidatePath("/", "layout");
  return done;
}

export async function createBranchAction(raw: unknown): Promise<ActionResult<Saved>> {
  return changed(merchantAction("branch-create", createBranchInput, raw, (input, access) => createBranch(access, input)));
}

export async function updateBranchAction(raw: unknown): Promise<ActionResult<Saved>> {
  return changed(merchantAction("branch-update", updateBranchInput, raw, ({ id, ...fields }, access) => updateBranch(access, id, fields)));
}

export async function setBranchActiveAction(raw: unknown): Promise<ActionResult<Saved>> {
  return changed(merchantAction("branch-active", branchActiveInput, raw, (input, access) => setBranchActive(access, input.id, input.active)));
}

export async function setMemberBranchesAction(raw: unknown): Promise<ActionResult<Saved>> {
  return changed(
    merchantAction("branch-member-access", memberBranchesInput, raw, (input, access, supabase) => setMemberBranches(access, supabase, input.profileId, input.branchIds))
  );
}

export async function selectBranchAction(raw: unknown): Promise<ActionResult<{ selectedId: string }>> {
  const result = await merchantAction("branch-select", selectBranchInput, raw, (input, access) => selectBranch(access, input.branchId));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function loadSwitcherAction(slug: unknown): Promise<ActionResult<SwitcherState>> {
  const parsed = z.string().min(1).max(100).safeParse(slug);
  if (!parsed.success) return ok({ tenantId: null, manage: false, branches: [], selectedId: null });
  try {
    return ok(await loadSwitcher(await createClient(), parsed.data));
  } catch {
    return ok({ tenantId: null, manage: false, branches: [], selectedId: null });
  }
}
