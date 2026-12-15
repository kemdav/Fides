import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ServicesView } from "@/components/merchant/services/services-view";
import { createClient } from "@/lib/supabase/server";
import { getCatalogProfile, getCatalogTenant, getMerchantCatalog } from "@/features/services";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { canManageBookings, workspaceRoleFromLabel } from "@/lib/merchant/workspace-roles";
import { tenantLoginPath } from "@/lib/tenant/login-path";

interface MerchantServicesPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: MerchantServicesPageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const tenant = await getCatalogTenant(supabase, slug);

  return {
    title: tenant?.name?.trim()
      ? `${tenant.name.trim()} Services`
      : "Merchant Service Management",
    description: "Manage service catalog, packages, add-ons, and staff eligibility.",
  };
}

export default async function MerchantServicesPage({
  params,
}: MerchantServicesPageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(tenantLoginPath(slug, `/${slug}/dashboard/services`));
  }

  const tenant = await getCatalogTenant(supabase, slug);
  if (!tenant) notFound();

  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  if (!access || !canManageBookings(workspaceRoleFromLabel(access.role))) notFound();
  if (tenant.status === "suspended") redirect(`/${slug}/dashboard`);

  const [profile, catalog] = await Promise.all([
    getCatalogProfile(supabase, access.userId),
    getMerchantCatalog(supabase, access.tenantId),
  ]);
  const userRole = access.role;
  const formattedRole =
    userRole === "owner"
      ? "Business owner"
      : userRole.charAt(0).toUpperCase() + userRole.slice(1);

  return (
    <ServicesView
      businessName={tenant.name}
      userName={profile?.full_name?.trim() || user.email?.split("@")[0] || "Merchant"}
      userEmail={user.email ?? "merchant@fides.ph"}
      userRole={formattedRole}
      tenantId={tenant.id}
      basePath={`/${slug}`}
      canManageCategories={["owner", "admin"].includes(userRole)}
      {...catalog}
    />
  );
}
