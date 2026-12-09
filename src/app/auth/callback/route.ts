import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapAuthError, AUTH_ERROR_MESSAGES } from "@/lib/auth/error-handler";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { isWorkspaceSlug, tenantLoginPath } from "@/lib/tenant/login-path";

/**
 * Supabase Auth Callback Route Handler.
 *
 * Processes:
 * - Email confirmation links
 * - OAuth code exchanges
 *
 * Catches expired, malformed, or rejected tokens and prompts user to request
 * a fresh link instead of dropping them into a broken UI state.
 */
/** the workspace named by the first part of a local path, if any */
function workspaceOf(path: string | null): string | null {
  const first = path?.startsWith("/") && !path.startsWith("//") ? path.split(/[/?#]/)[1] : undefined;
  return isWorkspaceSlug(first) ? first : null;
}

export async function GET(request: NextRequest) {
  if (await limitByClient("auth-callback", { limit: 30, windowMs: MINUTES })) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }
  const { searchParams, origin } = new URL(request.url);

  // a failed link goes back to the sign-in page of the workspace it was for, or to the home page when none is named
  const returnPath = searchParams.get("redirect_to") ?? searchParams.get("next");
  const signInUrl = (message: string): URL => {
    const workspace = workspaceOf(returnPath);
    const url = new URL(workspace ? tenantLoginPath(workspace) : "/", origin);
    if (workspace) url.searchParams.set("message", message);
    return url;
  };

  // 1. Check for errors passed directly by Supabase Auth in query params
  const errorParam = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  const errorDescription = searchParams.get("error_description");
  // the description comes from the address bar, so it is only read, never shown

  if (errorParam || errorCode) {
    const isExpiredOtp =
      errorCode === "otp_expired" ||
      errorCode === "bad_jwt" ||
      errorDescription?.toLowerCase().includes("expired") ||
      errorDescription?.toLowerCase().includes("invalid");

    const message = isExpiredOtp
      ? AUTH_ERROR_MESSAGES.EXPIRED_RESET_LINK
      : AUTH_ERROR_MESSAGES.DEFAULT_ERROR;

    return NextResponse.redirect(signInUrl(message));
  }

  // 2. Exchange authorization code for a session
  const code = searchParams.get("code");
  const type = searchParams.get("type"); // e.g. "recovery", "signup", "invite"
  const redirectTo = searchParams.get("redirect_to") ?? searchParams.get("next");

  if (type === "recovery") {
    return NextResponse.redirect(signInUrl("Use Forgot your password? to request a new reset code."));
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const userMessage = mapAuthError(error);
      return NextResponse.redirect(signInUrl(userMessage));
    }

    // Otherwise route to the requested destination, or to the person's own dashboard
    let nextPath =
      redirectTo &&
      redirectTo.startsWith("/") &&
      !redirectTo.startsWith("//") &&
      !redirectTo.includes("\\")
        ? redirectTo
        : "/dashboard";
    let resolvedWorkspace = false;

    if (
      nextPath === "/dashboard" ||
      nextPath === "/overview" ||
      nextPath === "/appointments" ||
      nextPath.startsWith("/dashboard/") ||
      nextPath === "/tenant-dashboard"
    ) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tenant_id")
          .eq("id", user.id)
          .maybeSingle();
        if (profile?.tenant_id) {
          const { data: tenant } = await supabase
            .from("tenants")
            .select("slug")
            .eq("id", profile.tenant_id)
            .maybeSingle();
          if (tenant?.slug) {
            nextPath = nextPath.endsWith("/appointments")
              ? `/${tenant.slug}/dashboard/appointments`
              : `/${tenant.slug}/dashboard`;
            resolvedWorkspace = true;
          }
        }
      }
      // the old shared dashboard addresses no longer exist, so anyone without a workspace goes home
      if (!resolvedWorkspace) nextPath = "/";
    }
    return NextResponse.redirect(new URL(nextPath, origin));
  }

  // Fallback for requests missing both code and error
  return NextResponse.redirect(signInUrl("Invalid or missing verification code."));
}
