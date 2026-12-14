"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { logWarn } from "@/lib/log";
import { isWorkspaceSlug, tenantLoginPath } from "@/lib/tenant/login-path";
import { createClient } from "@/lib/supabase/server";

export async function logout(formData?: FormData): Promise<void> {
  const workspace = formData?.get("workspace");
  const store = await cookies();
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) logWarn("auth.logout.revoke-failed", error);
  } catch (error) {
    logWarn("auth.logout.unavailable", error);
  } finally {
    for (const { name } of store.getAll()) {
      if (/^sb-[\w-]+-auth-token(?:-code-verifier)?(?:\.\d+)?$/.test(name)) store.delete(name);
    }
  }

  const target = isWorkspaceSlug(workspace) ? tenantLoginPath(workspace) : "/";
  revalidatePath(isWorkspaceSlug(workspace) ? `/${workspace}` : "/", "layout");
  // every workspace has its own sign-in page; without one the visitor goes to the home page
  redirect(target);
}
