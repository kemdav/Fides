import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapAuthError, AUTH_ERROR_MESSAGES } from "@/lib/auth/error-handler";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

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
export async function GET(request: NextRequest) {
  if (await limitByClient("auth-callback", { limit: 30, windowMs: MINUTES })) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }
  const { searchParams, origin } = new URL(request.url);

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

    const failureUrl = new URL("/login", origin);
    failureUrl.searchParams.set("error", message);
    failureUrl.searchParams.set("tab", "forgot");
    return NextResponse.redirect(failureUrl);
  }

  // 2. Exchange authorization code for a session
  const code = searchParams.get("code");
  const type = searchParams.get("type"); // e.g. "recovery", "signup", "invite"
  const redirectTo = searchParams.get("redirect_to") ?? searchParams.get("next");

  if (type === "recovery") {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("message", "Use Forgot your password? to request a new reset code.");
    return NextResponse.redirect(loginUrl);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      const userMessage = mapAuthError(error);
      const failureUrl = new URL("/login", origin);
      failureUrl.searchParams.set("error", userMessage);
      return NextResponse.redirect(failureUrl);
    }

    // Otherwise route to the requested destination or dashboard
    let nextPath =
      redirectTo &&
      redirectTo.startsWith("/") &&
      !redirectTo.startsWith("//") &&
      !redirectTo.includes("\\")
        ? redirectTo
        : "/dashboard";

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
          }
        }
      }
    }
    return NextResponse.redirect(new URL(nextPath, origin));
  }

  // Fallback for requests missing both code and error
  const fallbackUrl = new URL("/login", origin);
  fallbackUrl.searchParams.set("error", "Invalid or missing verification code.");
  return NextResponse.redirect(fallbackUrl);
}
