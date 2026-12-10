import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import { resolveSuspendedRouteAction, suspendedWorkspacePath } from "@/lib/merchant/tenant-status";
import { getAdminClient } from "@/lib/supabase/admin";
import { RESERVED_SUBDOMAINS, TENANT_HEADER } from "@/lib/tenant/constants";
import { slugForCustomDomain } from "@/features/tenant-hosts/service";
import { resolveTenantFromHostname } from "@/lib/tenant/get-tenant";
import { routeTenantHost } from "@/lib/tenant/host-routing";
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

// the shared sign-in and dashboard addresses from before each business had its own
const LEGACY_PATH = /^\/(?:login|tenant-dashboard|dashboard(?:\/.*)?)$/;
const LOCAL_HOSTNAME = /^(?:localhost|127\.0\.0\.1|\[::1\])$/;
const OPERATIONAL_ROLES = ["owner", "admin", "receptionist", "staff"] as const;

/** old links go to the signed-in person's own workspace dashboard, and everyone else to the home page */
async function legacyDestination(request: NextRequest): Promise<URL> {
  const home = new URL("/", request.url);
  const admin = getAdminClient();
  if (!admin || !publicEnv.supabaseUrl || !publicEnv.supabaseKey) return home;
  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => undefined },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return home;
  const { data: member } = await admin.from("tenant_memberships").select("tenant_id")
    .eq("profile_id", user.id).in("role", OPERATIONAL_ROLES).limit(1).maybeSingle();
  if (!member) return home;
  const { data: tenant } = await admin.from("tenants").select("slug").eq("id", member.tenant_id).maybeSingle();
  if (!tenant || !isWorkspaceSlug(tenant.slug)) return home;
  const { pathname, search } = request.nextUrl;
  const rest = pathname.startsWith("/dashboard/") ? pathname.slice("/dashboard".length) : "";
  return new URL(`/${tenant.slug}/dashboard${rest}${search}`, request.url);
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const resolved = resolveTenantFromHostname(request.headers.get("host") ?? "");
  // the business is only ever taken from the host, never from a header the browser sent
  const tenantSlug = resolved.slug ?? (resolved.customDomain ? await slugForCustomDomain(resolved.customDomain) : null);
  const { pathname, search } = request.nextUrl;

  // on a business host, "/services" is served by "/<slug>/services"
  let internalPath = pathname;
  if (tenantSlug) {
    const route = routeTenantHost(tenantSlug, pathname);
    // admin and other platform pages never open on a business host
    if (route.kind === "platform") {
      const target = new URL(pathname + search, publicEnv.siteUrl);
      // next points a localhost redirect back at the current host, which would loop in local development
      if (LOCAL_HOSTNAME.test(target.hostname)) return new NextResponse(null, { status: 404 });
      return NextResponse.redirect(target);
    }
    if (route.kind === "rewrite") internalPath = route.path;
  } else if (LEGACY_PATH.test(pathname)) {
    return NextResponse.redirect(await legacyDestination(request));
  }
  const rewriteUrl = internalPath === pathname ? null : new URL(internalPath + search, request.url);

  const requestHeaders = new Headers(request.headers);
  if (tenantSlug) requestHeaders.set(TENANT_HEADER, tenantSlug);
  else requestHeaders.delete(TENANT_HEADER);
  requestHeaders.set("x-pathname", internalPath);

  const forward = (): NextResponse => rewriteUrl
    ? NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  let response = forward();

  if (!publicEnv.supabaseUrl || !publicEnv.supabaseKey) return response;

  const pathSlug = workspaceSlugFromDashboardPath(internalPath);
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
        if (resolveSuspendedRouteAction(dashboardTenant, internalPath) === "redirect") {
          return redirectWithCookies(new URL(suspendedWorkspacePath(dashboardTenant), request.url), response, request);
        }
      }
    }
  }

  const isProtected = Boolean(dashboardTenant);
  if (!isProtected && !request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"))) return response;

  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = forward();
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if ((!user || error) && dashboardTenant) {
    if (isDashboardTenantSuspended) {
      return redirectWithCookies(new URL(suspendedWorkspacePath(dashboardTenant), request.url), response, request, true);
    }
    const loginUrl = new URL(tenantLoginPath(dashboardTenant), request.url);
    const returnTo = internalPath + search;
    loginUrl.searchParams.set("redirect", returnTo);
    return redirectWithCookies(loginUrl, response, request, true);
  }

  return response;
}
