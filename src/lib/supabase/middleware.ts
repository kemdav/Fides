import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { resolveSuspendedRouteAction, suspendedWorkspacePath } from "@/lib/merchant/tenant-status";
import { getAdminClient } from "@/lib/supabase/admin";
import { RESERVED_SUBDOMAINS, TENANT_HEADER } from "@/lib/tenant/constants";
import { resolveTenantFromHostname } from "@/lib/tenant/get-tenant";
import { isWorkspaceSlug, tenantLoginPath, workspaceSlugFromDashboardPath } from "@/lib/tenant/login-path";

function redirectWithCookies(url: URL, base: NextResponse, request: NextRequest, clearAuthCookies = false) {
  const response = NextResponse.redirect(url);
  for (const cookie of base.cookies.getAll()) response.cookies.set(cookie);
  if (clearAuthCookies) {
    for (const cookie of request.cookies.getAll()) {
      if (cookie.name.startsWith("sb-")) response.cookies.set(cookie.name, "", { maxAge: 0, path: "/" });
    }
  }
  return response;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const host = request.headers.get("host") ?? "";
  const resolved = resolveTenantFromHostname(host);
  const pathname = request.nextUrl.pathname;
  const isDefaultDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  if (isWorkspaceSlug(resolved.slug) && (pathname === "/login" || isDefaultDashboard)) {
    const destination = request.nextUrl.clone();
    destination.pathname = `/${resolved.slug}${pathname}`;
    return NextResponse.redirect(destination);
  }
  const tenantSlug = resolved.slug ?? request.headers.get(TENANT_HEADER) ?? null;

  const requestHeaders = new Headers(request.headers);
  if (tenantSlug) requestHeaders.set(TENANT_HEADER, tenantSlug);
  else requestHeaders.delete(TENANT_HEADER);
  requestHeaders.set("x-pathname", pathname);

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  if (!publicEnv.supabaseUrl || !publicEnv.supabaseKey) return response;

  const pathSlug = workspaceSlugFromDashboardPath(pathname);
  const dashboardTenant = pathSlug && !RESERVED_SUBDOMAINS.has(pathSlug) ? pathSlug : undefined;

  let isDashboardTenantSuspended = false;
  if (dashboardTenant) {
    const admin = getAdminClient();
    if (admin) {
      const { data: tenant } = await admin
        .from("tenants")
        .select("status")
        .eq("slug", dashboardTenant)
        .maybeSingle();
      if (tenant?.status === "suspended") {
        isDashboardTenantSuspended = true;
        if (resolveSuspendedRouteAction(dashboardTenant, pathname) === "redirect") {
          return redirectWithCookies(new URL(suspendedWorkspacePath(dashboardTenant), request.url), response, request);
        }
      }
    }
  }

  const isProtected = Boolean(dashboardTenant || isDefaultDashboard);
  if (!isProtected && !request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"))) return response;

  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request: { headers: requestHeaders } });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if ((!user || error) && isProtected) {
    if (isDashboardTenantSuspended && dashboardTenant) {
      return redirectWithCookies(new URL(suspendedWorkspacePath(dashboardTenant), request.url), response, request, true);
    }
    const loginUrl = new URL(dashboardTenant ? tenantLoginPath(dashboardTenant) : "/login", request.url);
    const returnTo = pathname + request.nextUrl.search;
    loginUrl.searchParams.set("redirect", returnTo);
    return redirectWithCookies(loginUrl, response, request, true);
  }

  return response;
}
