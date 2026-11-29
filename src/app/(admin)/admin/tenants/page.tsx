import type { Metadata } from "next";
import { TenantsScreen } from "@/components/admin/tenants-screen";
import type { TenantStatusFilter } from "@/features/tenants/model";
import { loadTenants } from "@/features/tenants/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Tenants & subscriptions",
};

const filters: TenantStatusFilter[] = ["active", "suspended", "renewing"];

export default async function TenantsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdminPortal();
  const [{ status }, data] = await Promise.all([searchParams, loadTenants()]);
  const initialFilter = filters.find((filter) => filter === status) ?? "all";

  return <TenantsScreen data={data} initialFilter={initialFilter} />;
}
