"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { isWorkspaceSlug, tenantLoginPath } from "@/lib/tenant/login-path";
import { createClient } from "@/lib/supabase/server";

export async function logout(formData?: FormData): Promise<void> {
  const workspace = formData?.get("workspace");
  const store = await cookies();
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.warn("Could not revoke the current Supabase session", error.code);
  } catch {
    console.warn("Could not contact Supabase during logout.");
  } finally {
    for (const { name } of store.getAll()) {
      if (/^sb-[\w-]+-auth-token(?:-code-verifier)?(?:\.\d+)?$/.test(name)) store.delete(name);
    }
  }

  revalidatePath("/", "layout");
  // every workspace has its own sign-in page; without one the visitor goes to the home page
  redirect(isWorkspaceSlug(workspace) ? tenantLoginPath(workspace) : "/");
}
