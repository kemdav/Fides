import type { JSX, ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SuspendedGate } from "@/components/merchant/suspended-gate";
import { InboxProvider } from "@/components/notifications/inbox-provider";
import { MerchantTutorial } from "@/features/tutorial";
import {
  loadSuspendedViewerState,
  resolveSuspendedRouteAction,
  suspendedWorkspacePath,
} from "@/lib/merchant/tenant-status";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const [{ slug }, headerStore] = await Promise.all([params, headers()]);
  const tenant = await getTenantBySlug(slug);
  if (tenant?.status !== "suspended") {
    return (
      <InboxProvider key={slug} slug={slug} audience="team">
        <MerchantTutorial workspace={slug} published={tenant?.is_published === true}>{children}</MerchantTutorial>
      </InboxProvider>
    );
  }

  const supabase = await createClient();
  const viewer = await loadSuspendedViewerState(supabase, tenant.id);
  const pathname = headerStore.get("x-pathname") ?? "";
  const routeAction = resolveSuspendedRouteAction(tenant.slug, pathname);

  // only the authenticated owner reaching subscription billing may stay inside the dashboard shell
  if (routeAction !== "owner-billing-only" || !viewer.isOwner) {
    redirect(suspendedWorkspacePath(tenant.slug));
  }

  return (
    <InboxProvider key={slug} slug={slug} audience="team">
      <SuspendedGate slug={slug} businessName={tenant.name} isOwner={viewer.isOwner} billingRestricted={viewer.billingRestricted}>
        {children}
      </SuspendedGate>
    </InboxProvider>
  );
}
