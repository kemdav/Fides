"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { openOwnUpdatePath } from "@/features/application-updates/service";
import { getAccountAccess } from "@/lib/applications/service";
import { AUTH_ERROR_MESSAGES, mapAuthError } from "@/lib/auth/error-handler";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { isWorkspaceSlug, tenantLoginPath } from "@/lib/tenant/login-path";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginFieldErrors, loginSchema, safeRedirect, type LoginFieldErrors } from "@/lib/validations/auth";

export type LoginState = { error: string | null; email: string; fieldErrors?: LoginFieldErrors };

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");

  if (
    await limitByClient("login-ip", { limit: 30, windowMs: 15 * MINUTES }) ||
    await limitByClient("login", { limit: 10, windowMs: 15 * MINUTES }, email)
  ) {
    return { error: "Too many login attempts. Please wait a few minutes and try again.", email };
  }

  const parsed = loginSchema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields and try again.", email, fieldErrors: loginFieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { error: mapAuthError(error), email };
  }

  // Only business owners may enter through this surface (not staff, receptionists or admins).
  const admin = createAdminClient();
  const [{ data: profile }, { data: ownerMembership }] = await Promise.all([
    admin.from("profiles").select("role, tenant_id").eq("id", data.user.id).maybeSingle(),
    admin.from("tenant_memberships").select("tenant_id").eq("profile_id", data.user.id).eq("role", "owner").limit(1).maybeSingle(),
  ]);
  const isOwner = Boolean(ownerMembership) || profile?.role === "owner";
  if ((profile || ownerMembership) && !isOwner) {
    await supabase.auth.signOut();
    return { error: AUTH_ERROR_MESSAGES.NOT_OWNER, email };
  }

  const access = await getAccountAccess(data.user.id);
  // a suspended owner may sign in, but only to reach billing
  let suspended = !access.ok && access.reason === "suspended";
  if (!access.ok && access.reason !== "suspended") {
    await supabase.auth.signOut();
    // no session is kept: the update page works from its own private link
    if (access.reason === "changes_requested") {
      const path = await openOwnUpdatePath(access.applicationId);
      if (path) redirect(path);
      return { error: AUTH_ERROR_MESSAGES.CHANGES_REQUESTED, email };
    }
    const message = {
      none: AUTH_ERROR_MESSAGES.NO_ACCOUNT,
      pending: AUTH_ERROR_MESSAGES.PENDING,
      rejected: AUTH_ERROR_MESSAGES.REJECTED,
    }[access.reason];
    return { error: message, email };
  }

  const requestedRedirect = safeRedirect(formData.get("redirect"));
  const onboardingRedirect = requestedRedirect.match(/^\/(?:([a-z0-9-]+)\/)?dashboard\/onboarding(?:\?.*)?$/);
  let target = requestedRedirect;

  let tenantSlug: string | null = null;
  const resolvedTenantId = ownerMembership?.tenant_id ?? profile?.tenant_id ?? (access.ok ? access.tenantId : null);
  if (resolvedTenantId) {
    const { data: tenant } = await admin
      .from("tenants")
      .select("slug, status")
      .eq("id", resolvedTenantId)
      .maybeSingle();
    tenantSlug = tenant?.slug ?? null;
    if (tenant?.status === "suspended") suspended = true;
  }

  if (!tenantSlug && !onboardingRedirect && !requestedRedirect.match(/^\/[a-z0-9-]+\/dashboard(?:\/appointments)?$/)) {
    await supabase.auth.signOut();
    return { error: AUTH_ERROR_MESSAGES.NO_ACCOUNT, email };
  }

  if (tenantSlug) {
    const canonicalOverview = `/${tenantSlug}/dashboard`;
    const canonicalAppointments = `/${tenantSlug}/dashboard/appointments`;
    if (onboardingRedirect) {
      const requestedTenant = onboardingRedirect[1];
      if (!requestedTenant) {
        target = `/${tenantSlug}${requestedRedirect}`;
      } else if (requestedTenant !== tenantSlug) {
        target = canonicalOverview;
      }
    } else if (
      requestedRedirect === "/dashboard" ||
      requestedRedirect.startsWith("/dashboard/") ||
      requestedRedirect === "/tenant-dashboard" ||
      requestedRedirect === "/overview" ||
      requestedRedirect === "/appointments"
    ) {
      target = requestedRedirect.endsWith("/appointments") ||
        requestedRedirect === "/appointments"
        ? canonicalAppointments
        : canonicalOverview;
    } else if (
      requestedRedirect === canonicalOverview ||
      requestedRedirect === canonicalAppointments
    ) {
      target = requestedRedirect;
    } else if (requestedRedirect.match(/^\/[a-z0-9-]+\/dashboard(?:\/appointments)?$/)) {
      target = requestedRedirect.startsWith(`/${tenantSlug}/dashboard`)
        ? requestedRedirect
        : canonicalOverview;
    } else {
      target = canonicalOverview;
    }
  }

  if (suspended) {
    if (!tenantSlug) {
      await supabase.auth.signOut();
      return { error: AUTH_ERROR_MESSAGES.SUSPENDED, email };
    }
    target = `/${tenantSlug}/dashboard/settings/subscription`;
  }

  revalidatePath("/", "layout");
  redirect(target);
}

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
  redirect(isWorkspaceSlug(workspace) ? tenantLoginPath(workspace) : "/login");
}
