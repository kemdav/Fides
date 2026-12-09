"use server";

import { redirect } from "next/navigation";
import { signInToWorkspace } from "@/features/workspace-login";
import { authenticatorCodeSchema, workspaceLoginSchema } from "@/features/workspace-login/schema";
import type { WorkspaceLoginState } from "@/features/workspace-login/schema";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import {
  isStorefrontBookingPath,
  storefrontBookingReturnRedirect,
  workspaceDashboardRedirect,
} from "@/lib/tenant/login-path";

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

  // the second step sends the same form again with the code, so no half-finished sign-in is kept on the server
  const rawCode = form.get("code");
  let code: string | undefined;
  if (typeof rawCode === "string" && rawCode !== "") {
    const checked = authenticatorCodeSchema.safeParse(rawCode);
    if (!checked.success) return { status: "invalid-code", email: parsed.data.email, message: checked.error.issues[0]?.message ?? "Enter the 6 digits shown in your app." };
    if (await limitByClient("workspace-login-code", { limit: 10, windowMs: 15 * MINUTES }, parsed.data.email)) {
      return { status: "rate-limited", message: "Too many attempts. Please wait a few minutes and try again." };
    }
    code = checked.data;
  }

  const hasBookingReturn = isStorefrontBookingPath(returnTo, parsed.data.slug);
  const customerAudience = preferCustomer && (!returnTo || hasBookingReturn);

  let destination: "merchant" | "customer";
  try {
    const result = await signInToWorkspace(parsed.data, customerAudience, code);
    if (!result.ok) {
      if (result.code === "mfa-required") return { status: "mfa-required", email: parsed.data.email };
      return { status: result.code, message: result.error, email: parsed.data.email };
    }
    if (customerAudience && result.destination === "merchant") {
      return {
        status: "error",
        message: "This account is a business workspace account. Sign in with a customer account, or return to booking to finish as a guest.",
        email: parsed.data.email,
      };
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.setSession(result.session);
    if (error) return { status: "error", message: "Could not finish signing in. Try again.", email: parsed.data.email };
    destination = result.destination;
  } catch {
    return { status: "error", message: "Could not sign in to this workspace. Try again.", email: parsed.data.email };
  }
  redirect(
    destination === "customer"
      ? hasBookingReturn
        ? storefrontBookingReturnRedirect(returnTo, parsed.data.slug)
        : `/${parsed.data.slug}/customer/dashboard`
      : workspaceDashboardRedirect(returnTo, parsed.data.slug)
  );
}
