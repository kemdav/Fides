"use server";

import { redirect } from "next/navigation";
import { signInToWorkspace } from "@/features/workspace-login";
import { workspaceLoginSchema } from "@/features/workspace-login/schema";
import type { WorkspaceLoginState } from "@/features/workspace-login/schema";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { customerDashboardPath, workspaceDashboardRedirect } from "@/lib/tenant/login-path";

export async function workspaceLogin(
  slug: string,
  returnTo: string | undefined,
  preferCustomer: boolean,
  _previous: WorkspaceLoginState,
  form: FormData,
): Promise<WorkspaceLoginState> {
  if (await limitByClient("workspace-login", { limit: 20, windowMs: 15 * MINUTES })) {
    return { status: "rate-limited", message: "Too many sign-in attempts. Please try again later." };
  }
  const parsed = workspaceLoginSchema.safeParse({ slug, email: form.get("email"), password: form.get("password") });
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    return { status: "field-error", fieldErrors: {
      email: errors.email ? "Enter a valid email address." : undefined,
      password: errors.password ? "Enter your password." : undefined,
    } };
  }

  const customerDashboard = customerDashboardPath(parsed.data.slug);
  const returnToCustomerDashboard = returnTo === customerDashboard;
  let destination: "merchant" | "customer";
  try {
    const result = await signInToWorkspace(parsed.data, preferCustomer && (!returnTo || returnToCustomerDashboard));
    if (!result.ok) return { status: result.code, message: result.error, email: parsed.data.email };
    const supabase = await createClient();
    const { error } = await supabase.auth.setSession(result.session);
    if (error) return { status: "error", message: "Could not finish signing in. Try again.", email: parsed.data.email };
    destination = result.destination;
  } catch {
    return { status: "error", message: "Could not sign in to this workspace. Try again.", email: parsed.data.email };
  }
  if (destination === "customer") {
    // a customer always lands in their own dashboard after signing in
    redirect(customerDashboard);
  }
  redirect(workspaceDashboardRedirect(returnTo, parsed.data.slug));
}
