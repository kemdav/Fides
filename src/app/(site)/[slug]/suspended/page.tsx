import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { SuspendedView } from "@/components/merchant/suspended-gate";
import { loadSuspendedViewerState } from "@/lib/merchant/tenant-status";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Workspace suspended",
  robots: { index: false, follow: false },
};

export default async function SuspendedWorkspacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);

  if (!tenant || (tenant.status !== "active" && tenant.status !== "suspended")) {
    notFound();
  }

  if (tenant.status !== "suspended") {
    redirect(`/${encodeURIComponent(tenant.slug)}`);
  }

  const supabase = await createClient();
  const viewer = await loadSuspendedViewerState(supabase, tenant.id);

  return (
    <SuspendedView
      slug={tenant.slug}
      businessName={tenant.display_name?.trim() || tenant.name}
      isOwner={viewer.isOwner}
      isAuthenticated={viewer.isAuthenticated}
      billingRestricted={viewer.billingRestricted}
    />
  );
}
