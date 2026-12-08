import { Suspense } from "react";
import type { JSX } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InquiriesView } from "@/components/merchant/inquiries/inquiries-view";
import { demoWorkspaceSlug } from "@/components/merchant/inquiries/inquiry-fixtures";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inquiries", robots: { index: false, follow: false } };

export default async function InquiriesPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  if (slug !== demoWorkspaceSlug) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?${new URLSearchParams({ redirect: `/${slug}/dashboard/inquiries` })}`);

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();

  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  const role = workspaceRoleFromLabel(access?.role);
  if (!role) notFound();
  if (tenant.status === "suspended") redirect(`/${slug}/dashboard`);

  const fullName: unknown = user.user_metadata.full_name;
  return (
    <Suspense>
      <InquiriesView
        workspace={slug}
        businessName={tenant.display_name?.trim() || tenant.name}
        userName={typeof fullName === "string" ? fullName : user.email?.split("@")[0]}
        userRole={role}
      />
    </Suspense>
  );
}
