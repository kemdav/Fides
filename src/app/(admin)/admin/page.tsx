import type { Metadata } from "next";
import Link from "next/link";
import { MetricCard, OverdueBadge } from "@/components/admin/metric-card";
import { AccountFollowUp } from "@/components/admin/overview/account-follow-up";
import { ActivityChart } from "@/components/admin/overview/activity-chart";
import { TenantMetricCards } from "@/components/admin/overview/tenant-metric-cards";
import { OverviewQueue } from "@/components/admin/overview/overview-queue";
import { RecentDecisions } from "@/components/admin/overview/recent-decisions";
import { UserDistribution } from "@/components/admin/overview/user-distribution";
import { PageContent, PageHeading } from "@/components/admin/primitives";
import { isOverdue } from "@/features/verification/model";
import { loadReviewQueue } from "@/features/verification/service";
import { loadTenants } from "@/features/tenants/service";
import { requireAdminPortal } from "@/lib/admin/access";
import { buttonClasses } from "@/components/ui/button";
import { MetricGrid } from "@/components/ui/metric-grid";
import { PhoneCollapse } from "@/components/ui/phone-collapse";

export const metadata: Metadata = {
  title: "Platform overview",
};

export default async function AdminPage() {
  await requireAdminPortal();
  const [queue, tenants] = await Promise.all([loadReviewQueue(), loadTenants()]);
  const pending = queue.items.filter((item) => item.status === "pending");
  const overdue = pending.filter((item) => isOverdue(item, queue.now)).length;

  return (
    <PageContent>
      <PageHeading
        eyebrow="ADMINISTRATION"
        title="Platform overview"
        description="Review merchant submissions and keep provider account on track."
        actions={
          <Link href="/admin/subscription-tiers" className={buttonClasses({ variant: "secondary", size: "formLg" })}>
            Subscription tiers
          </Link>
        }
      />

      <MetricGrid>
        <MetricCard
          featured
          href="/admin/verification"
          label="Awaiting verification"
          value={pending.length}
          caption="Open verification"
          captionArrow
          icon="verified"
          badge={overdue > 0 ? <OverdueBadge count={overdue} /> : undefined}
        />
        <TenantMetricCards data={tenants} />
      </MetricGrid>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1010fr)_minmax(0,578fr)]">
        <PhoneCollapse title="Verification activity"><ActivityChart /></PhoneCollapse>
        <PhoneCollapse title="User distribution"><UserDistribution /></PhoneCollapse>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1016fr)_minmax(0,568fr)]">
        <OverviewQueue data={queue} />
        <div className="flex flex-col gap-5">
          <PhoneCollapse title="Recent decisions"><RecentDecisions /></PhoneCollapse>
          <AccountFollowUp data={tenants} />
        </div>
      </div>
    </PageContent>
  );
}
