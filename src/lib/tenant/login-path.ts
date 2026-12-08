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

export function storefrontBookingReturnRedirect(value: unknown, slug: string): string {
  const bookingBase = `/${slug}/book`;
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n\t]/.test(value)) {
    return bookingBase;
  }
  const destination = new URL(value, "https://workspace.invalid");
  return destination.pathname === bookingBase
    ? `${destination.pathname}${destination.search}`
    : bookingBase;
}

/** sign-in for a returning customer */
export function storefrontBookingLoginPath(slug: string, returnTo?: string): string {
  const params = new URLSearchParams({ audience: "customer" });
  if (returnTo) {
    params.set("redirect", storefrontBookingReturnRedirect(returnTo, slug));
  }
  return `/${slug}/login?${params.toString()}`;
}

export function isStorefrontBookingPath(path: unknown, slug: string): boolean {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || /[\\\r\n\t]/.test(path)) {
    return false;
  }
  return new URL(path, "https://workspace.invalid").pathname === `/${slug}/book`;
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
