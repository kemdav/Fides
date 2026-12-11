import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { ReactElement } from "react";
import { InventoryView } from "@/components/merchant/inventory/inventory-view";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { canUseInventory, loadInventoryWorkspace } from "@/features/inventory/service";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ params }: { params: Promise<{ slug: string }> }): Promise<ReactElement> {
  const { slug } = await params;
  const basePath = `/${encodeURIComponent(slug)}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(tenantLoginPath(slug, `${basePath}/dashboard/inventory`));

  const tenant = await getTenantBySlug(slug);
  if (!tenant) notFound();
  const access = await resolveTenantAccess(supabase, tenant.id, { allowSuspended: true });
  if (!access || !canUseInventory(access)) notFound();
  if (tenant.status === "suspended") redirect(`${basePath}/dashboard`);

  const workspace = await loadInventoryWorkspace(supabase, access);
  const fullName: unknown = user.user_metadata.full_name;
  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        businessName={tenant.display_name || tenant.name}
        userName={typeof fullName === "string" ? fullName : undefined}
        userEmail={user.email}
        userRole={access.role}
        basePath={basePath}
      />
      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto">
        <InventoryView workspace={workspace} basePath={basePath} canChangePlan={access.role === "owner"} />
      </div>
    </div>
  );
}
