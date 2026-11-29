import { isRenewingSoon, type TenantList } from "@/features/tenants/model";
import { MetricCard } from "../metric-card";

export function TenantMetricCards({ data }: { data: TenantList }) {
  return (
    <>
      <MetricCard
        href="/admin/tenants?status=active"
        label="Active businesses"
        value={data.tenants.filter((tenant) => tenant.access === "active").length}
        caption="View active accounts"
        captionArrow
        icon="users"
      />
      <MetricCard
        href="/admin/tenants?status=renewing"
        label="Renewing in 7 days"
        value={data.tenants.filter((tenant) => isRenewingSoon(tenant, data.now)).length}
        caption="Review upcoming renewals"
        captionArrow
        icon="card"
      />
      <MetricCard
        href="/admin/tenants?status=suspended"
        label="Suspended accounts"
        value={data.tenants.filter((tenant) => tenant.access === "suspended").length}
        caption="Review account access"
        captionArrow
        icon="lock"
      />
    </>
  );
}
