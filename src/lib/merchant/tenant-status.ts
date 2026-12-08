import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export const SUSPENDED_MESSAGE = "This business is suspended. Changes are turned off until it is reactivated.";

export type SuspendedRouteAction = "allow" | "owner-billing-only" | "redirect";

function normalizeWorkspacePath(pathname: string): string {
  if (!pathname) return "";
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function suspendedWorkspacePath(slug: string): string {
  return `/${encodeURIComponent(slug)}/suspended`;
}

const WORKSPACE_UTILITY_SECTIONS = new Set(["dashboard", "login", "forgot-password", "suspended"]);

/**
 * Identifies workspace/auth/system routes under `/[slug]/*` that must remain accessible even
 * when `tenant_settings.is_published` is `false` so merchants can sign in and publish again.
 */
export function isWorkspaceUtilityRoute(slug: string, pathname: string): boolean {
  const normalized = normalizeWorkspacePath(pathname);
  if (!normalized) return false;
  const [, workspace, section] = normalized.split("/");
  if (!workspace || !section) return false;
  return (
    (workspace === slug || workspace === encodeURIComponent(slug)) &&
    WORKSPACE_UTILITY_SECTIONS.has(section)
  );
}

/**
 * The private page behind "manage booking" in an email. It stays open while a website is offline,
 * because the appointment still exists and its customer must be able to move or cancel it.
 */
export function isBookingLinkRoute(slug: string, pathname: string): boolean {
  const [, workspace, section, token, ...rest] = normalizeWorkspacePath(pathname).split("/");
  return (workspace === slug || workspace === encodeURIComponent(slug)) && section === "booking" && Boolean(token) && rest.length === 0;
}

/**
 * Determines how a request under `/[slug]/*` should be handled when the workspace is suspended:
 * - `/[slug]/suspended` renders without redirecting to avoid loops
 * - `/[slug]/login` stays open so owners can authenticate and reach billing
 * - `/[slug]/dashboard/settings/subscription` is limited to the authenticated workspace owner
 */
export function resolveSuspendedRouteAction(slug: string, pathname: string): SuspendedRouteAction {
  const normalized = normalizeWorkspacePath(pathname);
  if (!normalized) return "allow";

  const encodedBase = `/${encodeURIComponent(slug)}`;
  const rawBase = `/${slug}`;
  const bases = encodedBase === rawBase ? [rawBase] : [rawBase, encodedBase];

  for (const base of bases) {
    if (
      normalized === `${base}/suspended` ||
      normalized.startsWith(`${base}/suspended/`) ||
      normalized === `${base}/login` ||
      normalized.startsWith(`${base}/login/`)
    ) {
      return "allow";
    }
    if (
      normalized === `${base}/dashboard/settings/subscription` ||
      normalized.startsWith(`${base}/dashboard/settings/subscription/`)
    ) {
      return "owner-billing-only";
    }
  }

  return "redirect";
}

export interface SuspendedViewerState {
  isAuthenticated: boolean;
  isMember: boolean;
  isOwner: boolean;
  billingRestricted: boolean;
}

/**
 * Resolves the signed-in user's workspace relationship and billing-restriction flag for
 * rendering the suspended screen or permitting owner billing access.
 */
export async function loadSuspendedViewerState(
  supabase: SupabaseClient<Database>,
  tenantId: string,
): Promise<SuspendedViewerState> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isAuthenticated: false, isMember: false, isOwner: false, billingRestricted: false };
  }

  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { isAuthenticated: true, isMember: false, isOwner: false, billingRestricted: false };
  }

  const isOwner = membership.role === "owner";
  let billingRestricted = false;
  if (isOwner) {
    // a restriction the billing job applied, so the owner is told what to pay instead of who to call
    const untyped: SupabaseClient = supabase;
    const { data: subscription } = await untyped
      .from("subscriptions")
      .select("billing_restricted_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    billingRestricted = Boolean(subscription?.billing_restricted_at);
  }

  return {
    isAuthenticated: true,
    isMember: true,
    isOwner,
    billingRestricted,
  };
}

/**
 * Whether the business may be operated on. The database blocks writes from signed-in users on its
 * own; call this before writing with the server key. Unreadable counts as closed.
 */
export async function isTenantOpen(
  client: SupabaseClient<Database>,
  tenantId: string,
  allowSuspended = false,
): Promise<boolean> {
  const { data, error } = await client.from("tenants").select("status").eq("id", tenantId).maybeSingle();
  return !error && data !== null && (allowSuspended || data.status !== "suspended") && data.status !== "archived";
}
