import type { Metadata } from "next";
import type { JSX } from "react";
import { notFound, redirect } from "next/navigation";
import { ReviewsView } from "@/components/merchant/reviews/reviews-view";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Reviews", robots: { index: false, follow: false } };

export default async function ReviewsPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  if (slug !== reviewsWorkspace) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(tenantLoginPath(slug, `/${slug}/dashboard/reviews`));

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();
  const access = await resolveTenantAccess(supabase, tenant.id);
  const role = workspaceRoleFromLabel(access?.role);
  if (role !== "owner" && role !== "admin") notFound();

  const fullName: unknown = user.user_metadata.full_name;
  return <ReviewsView businessName={tenant.display_name?.trim() || tenant.name}
    userName={typeof fullName === "string" ? fullName : user.email?.split("@")[0]} userRole={role} />;
}
