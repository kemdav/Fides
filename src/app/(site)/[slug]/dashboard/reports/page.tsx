import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { ReactElement } from "react";
import { presetRange } from "@/components/merchant/reports/report-data";
import { ReportsView } from "@/components/merchant/reports/reports-view";
import { reportAccess } from "@/features/reports/access";
import { loadReportSummary } from "@/features/reports/service";
import { getTenantBySlug } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Merchant Reports" };

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}): Promise<ReactElement> {
  const [{ slug }, { view }] = await Promise.all([params, searchParams]);
  const tenant = await getTenantBySlug(slug);
  const access = tenant ? await reportAccess(tenant.id, true) : null;
  if (!tenant || !access) notFound();
  if (tenant.status === "suspended") redirect(`/${encodeURIComponent(tenant.slug)}/dashboard`);

  const mode = view === "business" ? "business" : "operational";
  const defaults = { operational: presetRange("week"), business: presetRange("month") };
  const initial = await loadReportSummary(access.supabase, access.tenantId, { ...defaults[mode], source: "all", mode });

  return <ReportsView slug={slug} tenantId={access.tenantId} canChangePlan={access.role === "owner"} initialMode={mode} initial={initial} defaults={defaults} />;
}
