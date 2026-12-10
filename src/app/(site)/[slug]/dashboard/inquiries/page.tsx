import { Suspense } from "react";
import type { JSX } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InquiriesView } from "@/components/merchant/inquiries/inquiries-view";
import { loadInquiries } from "@/features/inquiries/inbox-service";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Inquiries", robots: { index: false, follow: false } };

export default async function InquiriesPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(tenantLoginPath(slug, `/${slug}/dashboard/inquiries`));

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();

  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  const role = workspaceRoleFromLabel(access?.role);
  if (!role || !canManageBookings(role)) notFound();
  if (tenant.status === "suspended") redirect(`/${slug}/dashboard`);

  const loaded = await loadInquiries(supabase, tenant.id);
  const fullName: unknown = user.user_metadata.full_name;
  return (
    <Suspense>
      <InquiriesView
        tenantId={tenant.id}
        workspace={slug}
        businessName={tenant.display_name?.trim() || tenant.name}
        userName={typeof fullName === "string" ? fullName : user.email?.split("@")[0]}
        userRole={role}
        initialInquiries={loaded.ok ? loaded.value : []}
        initialError={loaded.ok ? undefined : loaded.error}
      />
    </Suspense>
  );
}
