"use server";

import { redirect } from "next/navigation";
import { signInToWorkspace } from "@/features/workspace-login";
import { workspaceLoginSchema } from "@/features/workspace-login/schema";
import type { WorkspaceLoginState } from "@/features/workspace-login/schema";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { workspaceDashboardRedirect } from "@/lib/tenant/login-path";

export async function workspaceLogin(
  slug: string,
  returnTo: string | undefined,
  _previous: WorkspaceLoginState,
  form: FormData,
): Promise<WorkspaceLoginState> {
  if (await limitByClient("workspace-login", { limit: 20, windowMs: 15 * MINUTES })) {
    return { error: "Too many sign-in attempts. Please try again later." };
  }
  const parsed = workspaceLoginSchema.safeParse({ slug, email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email address and password." };

  try {
    const result = await signInToWorkspace(parsed.data);
    if (!result.ok) return { error: result.error };
    const supabase = await createClient();
    const { error } = await supabase.auth.setSession(result.session);
    if (error) return { error: "Could not finish signing in. Try again." };
  } catch {
    return { error: "Could not sign in to this workspace. Try again." };
  }
  redirect(workspaceDashboardRedirect(returnTo, parsed.data.slug));
}
