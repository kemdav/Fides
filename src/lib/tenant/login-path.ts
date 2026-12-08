const workspaceSlugPattern = /^[a-z0-9-]{1,80}$/;

export function isWorkspaceSlug(value: unknown): value is string {
  return typeof value === "string" && workspaceSlugPattern.test(value);
}

export function tenantLoginPath(slug: string, returnTo?: string): string {
  return `/${slug}/login${returnTo ? `?${new URLSearchParams({ redirect: returnTo })}` : ""}`;
}

/** where Book now goes: booking starts with a service, and needs no account */
export function storefrontBookPath(slug: string): string {
  return `/${slug}/services`;
}

/** sign-in for a returning customer */
export function storefrontBookingLoginPath(slug: string): string {
  return `${tenantLoginPath(slug)}?audience=customer`;
}

export function customerDashboardPath(slug: string): string {
  return `/${slug}/customer/dashboard`;
}

export function workspaceSlugFromDashboardPath(path: string): string | undefined {
  return /^\/([a-z0-9-]{1,80})\/dashboard(?:\/|\?|$)/.exec(path)?.[1];
}

export function workspaceDashboardRedirect(value: unknown, slug: string): string {
  const dashboard = `/${slug}/dashboard`;
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n\t]/.test(value)) {
    return dashboard;
  }
  const destination = new URL(value, "https://workspace.invalid");
  return destination.pathname === dashboard || destination.pathname.startsWith(`${dashboard}/`)
    ? `${destination.pathname}${destination.search}`
    : dashboard;
}
