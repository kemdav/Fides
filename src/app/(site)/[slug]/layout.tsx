import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { ReviewsProvider } from "@/components/reviews/reviews-context";
import { StorefrontTutorial } from "@/features/tutorial/storefront-tutorial";
import { BookingTourProvider } from "@/features/tutorial/booking-tour";
import type { TourState } from "@/features/tutorial/model";
import { loadTourState } from "@/features/tutorial/service";
import { logError } from "@/lib/log";
import {
  isBookingLinkRoute,
  isWorkspaceUtilityRoute,
  loadSuspendedViewerState,
  resolveSuspendedRouteAction,
  suspendedWorkspacePath,
} from "@/lib/merchant/tenant-status";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { StorefrontPreviewBanner } from "@/components/storefront/storefront-offline-view";
import { TenantShell } from "@/components/storefront/tenant-shell";
import { isKnownBusinessPath } from "@/lib/tenant/business-routes";

/** a customer's place in the booking guide. guests, who have no sign-in cookie, cost no database call */
async function loadBookingTour(tenantId: string): Promise<TourState> {
  const signedIn = (await cookies()).getAll().some(({ name }) => /^sb-.+-auth-token/.test(name));
  if (!signedIn) return { kind: "guest" };
  try {
    return await loadTourState(await createClient(), tenantId);
  } catch (error) {
    logError("tutorial.load", error);
    return { kind: "unavailable" };
  }
}

interface TenantLayoutProps {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function TenantLayout({
  children,
  params,
}: TenantLayoutProps) {
  const [{ slug }, headerStore] = await Promise.all([params, headers()]);
  const [tenant, theme] = await Promise.all([
    getTenantBySlug(slug),
    getStorefrontTenant(slug),
  ]);

  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) {
    notFound();
  }

  const pathname = headerStore.get("x-pathname") ?? "";
  if (tenant.status === "suspended") {
    const routeAction = resolveSuspendedRouteAction(tenant.slug, pathname);
    if (routeAction === "redirect") {
      redirect(suspendedWorkspacePath(tenant.slug));
    }
    if (routeAction === "owner-billing-only") {
      const viewer = await loadSuspendedViewerState(await createClient(), tenant.id);
      if (!viewer.isOwner) {
        redirect(suspendedWorkspacePath(tenant.slug));
      }
    }
  }

  // thrown here, above the loading screen, so the answer is a real 404. (site)/not-found.tsx shows the business's own screen
  if (pathname && !isKnownBusinessPath(tenant.slug, pathname)) notFound();

  const isWorkspaceRoute = isWorkspaceUtilityRoute(tenant.slug, pathname);
  const sitePublic = isSitePublic(tenant.status, tenant.is_published);
  const showOfflineGate = tenant.status === "active" && !isWorkspaceRoute && !isBookingLinkRoute(tenant.slug, pathname) && !sitePublic;
  const canPreviewOffline = showOfflineGate
    ? await canViewStorefront(tenant.id, tenant.status, tenant.is_published, true)
    : false;
  // an unpublished website answers 404; the not-found page shows the business's offline screen
  if (showOfflineGate && !canPreviewOffline) notFound();
  const tour = await loadBookingTour(tenant.id);

  return (
    <TenantShell tenant={tenant} theme={theme}>
      {showOfflineGate ? <StorefrontPreviewBanner slug={tenant.slug} /> : null}
      <StorefrontTutorial workspace={tenant.slug}>
        <BookingTourProvider key={tour.kind === "customer" ? `${tenant.id}:${tour.profileId}` : `${tenant.id}:${tour.kind}`} slug={tenant.slug} sync={tour}>
          {tenant.slug === reviewsWorkspace ? <ReviewsProvider>{children}</ReviewsProvider> : children}
        </BookingTourProvider>
      </StorefrontTutorial>
    </TenantShell>
  );
}
