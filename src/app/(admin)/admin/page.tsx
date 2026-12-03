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
import { loadReviewPage, loadReviewStats } from "@/features/verification/service";
import { loadOverviewActivity } from "@/features/activity/service";
import { countPaymentsToReview } from "@/features/billing/admin/service";
import { loadTenantSummary } from "@/features/tenants/service";
import { requireAdminPortal } from "@/lib/admin/access";
import { buttonClasses } from "@/components/ui/button";
import { MetricGrid } from "@/components/ui/metric-grid";
import { PhoneCollapse } from "@/components/ui/phone-collapse";

export const metadata: Metadata = {
  title: "Platform overview",
};

export default async function AdminPage() {
  await requireAdminPortal();
  const [queue, stats, tenants, activity, paymentsToReview] = await Promise.all([
    loadReviewPage({ tab: "pending", query: "", sort: "oldest", page: 1 }),
    loadReviewStats(),
    loadTenantSummary(),
    loadOverviewActivity(),
    countPaymentsToReview(),
  ]);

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
          value={stats.pending}
          caption="Open verification"
          captionArrow
          icon="verified"
          badge={stats.overdue > 0 ? <OverdueBadge count={stats.overdue} /> : undefined}
        />
        <TenantMetricCards data={tenants} />
      </MetricGrid>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1010fr)_minmax(0,578fr)]">
        <PhoneCollapse title="Verification activity · last 7 days"><ActivityChart week={activity.week} /></PhoneCollapse>
        <PhoneCollapse title="User distribution"><UserDistribution users={activity.users} /></PhoneCollapse>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1016fr)_minmax(0,568fr)]">
        <OverviewQueue initial={queue} />
        <div className="flex flex-col gap-5">
          <PhoneCollapse title="Recent decisions"><RecentDecisions events={activity.recent} now={activity.now} /></PhoneCollapse>
          <AccountFollowUp data={tenants} paymentsToReview={paymentsToReview} />
        </div>
      </div>
    </PageContent>
  );
}
