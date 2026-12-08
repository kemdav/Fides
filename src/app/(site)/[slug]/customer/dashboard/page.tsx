import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { JSX } from "react";
import { CustomerOverview } from "@/components/customer/customer-overview";
import { CustomerVisitSummary } from "@/components/customer/customer-visit-summary";
import { getCustomerDashboardMetrics } from "@/features/customer-dashboard";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { customerDashboardPath, tenantLoginPath } from "@/lib/tenant/login-path";
import { tenantSlugSchema } from "@/lib/validations/booking";

export default async function CustomerDashboardPage({ params }: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const parsed = tenantSlugSchema.safeParse(slug);
  if (!parsed.success) notFound();

  return (
    <CustomerOverview visitSummary={
      <Suspense fallback={<CustomerVisitSummary status="loading" />}>
        <VisitSummary slug={parsed.data} />
      </Suspense>
    } />
  );
}

async function VisitSummary({ slug }: { slug: string }): Promise<JSX.Element | null> {
  const tenant = await getTenantBySlug(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.is_published)) return null;

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError" && error.status !== 401 &&
      error.code !== "session_not_found" && error.code !== "refresh_token_not_found") {
    return <CustomerVisitSummary status="unavailable" message="Your visit summary is temporarily unavailable. Refresh to try again." />;
  }
  if (!user) {
    const signIn = `${tenantLoginPath(slug, customerDashboardPath(slug))}&audience=customer`;
    return <CustomerVisitSummary status="unavailable" message={
      <><Link href={signIn} className="font-semibold underline">Sign in</Link> to see your visit summary.</>
    } />;
  }

  const result = await getCustomerDashboardMetrics(supabase, tenant.id, user.id);
  return result.ok
    ? <CustomerVisitSummary status="ready" metrics={result.value} />
    : <CustomerVisitSummary status="unavailable" message={result.error} />;
}
