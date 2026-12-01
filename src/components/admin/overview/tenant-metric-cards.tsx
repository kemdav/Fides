import type { TenantSummary } from "@/features/tenants/model";
import { MetricCard } from "../metric-card";

export function TenantMetricCards({ data }: { data: TenantSummary }) {
  return (
    <>
      <MetricCard
        href="/admin/tenants?status=active"
        label="Active businesses"
        value={data.counts.active}
        caption="View active accounts"
        captionArrow
        icon="users"
      />
      <MetricCard
        href="/admin/tenants?status=renewing"
        label="Renewing in 7 days"
        value={data.counts.renewing}
        caption="Review upcoming renewals"
        captionArrow
        icon="card"
      />
      <MetricCard
        href="/admin/tenants?status=suspended"
        label="Suspended accounts"
        value={data.counts.suspended}
        caption="Review account access"
        captionArrow
        icon="lock"
      />
    </>
  );
}
