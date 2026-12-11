import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { ReactElement } from "react";
import { BirReportView } from "@/components/merchant/reports/bir-report-view";
import { reportAccess } from "@/features/reports/access";
import type { LedgerQuery, Quarter } from "@/features/reports/model";
import { loadLedgerPage, loadLedgerSetup, loadReportBranches } from "@/features/reports/service";
import { getTenantBySlug } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "BIR Report View" };

export default async function BirReportsPage({ params }: { params: Promise<{ slug: string }> }): Promise<ReactElement> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  const access = tenant ? await reportAccess(tenant.id, true) : null;
  if (!tenant || !access) notFound();
  if (tenant.status === "suspended") redirect(`/${encodeURIComponent(tenant.slug)}/dashboard`);

  const [setup, branches] = await Promise.all([
    loadLedgerSetup(access.supabase, access.tenantId, access.role === "owner"),
    loadReportBranches(access.tenantId, access.userId),
  ]);
  // the quarter we are in
  const query: LedgerQuery = {
    branchId: null,
    book: "sales",
    year: Number(setup.today.slice(0, 4)),
    quarter: Math.ceil(Number(setup.today.slice(5, 7)) / 3) as Quarter,
    method: "all",
    category: "all",
    search: "",
    sort: "newest",
  };
  const initial = await loadLedgerPage(access.supabase, access.tenantId, { ...query, page: 1 }, branches);

  return <BirReportView slug={slug} tenantId={access.tenantId} setup={setup} initialQuery={query} initial={initial} branches={branches} />;
}
