import type { Metadata } from "next";
import { TenantsScreen } from "@/components/admin/tenants-screen";
import type { TenantStatusFilter } from "@/features/tenants/model";
import { loadTenantPage } from "@/features/tenants/service";
import { requireAdminPortal } from "@/lib/admin/access";

export const metadata: Metadata = {
  title: "Tenants & subscriptions",
};

const filters: TenantStatusFilter[] = ["active", "suspended", "renewing"];

export default async function TenantsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdminPortal();
  const { status } = await searchParams;
  const initialFilter = filters.find((filter) => filter === status) ?? "all";
  const initial = await loadTenantPage({ query: "", status: initialFilter, plan: "all", sort: "newest", page: 1 });

  return <TenantsScreen key={initialFilter} initial={initial} initialFilter={initialFilter} />;
}
