import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageContent, PageHeading } from "@/components/admin/primitives";
import { AccountPanels } from "@/components/merchant/account/account-preview-panels";
import { AccountVerificationSummary } from "@/components/merchant/account/account-verification-summary";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { loadAccount } from "@/features/merchant-account/service";
import { createClient } from "@/lib/supabase/server";
import { tenantLoginPath } from "@/lib/tenant/login-path";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: false },
};

export default async function MerchantAccountPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadAccount(await createClient(), slug);
  if (!result.ok) {
    if (result.code === "UNAUTHENTICATED") redirect(tenantLoginPath(slug));
    notFound();
  }
  const { account, role, verificationGroups } = result.value;

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        businessName={account.workspace}
        userName={account.name}
        userEmail={account.email}
        userRole={role}
        basePath={`/${account.slug}`}
      />
      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto lg:[scrollbar-gutter:stable]">
        <PageContent>
          <PageHeading title="My Account" description="Manage the account signed in to this workspace." />
          <AccountPanels
            key={account.slug}
            account={account}
            verificationSummary={<AccountVerificationSummary slug={account.slug} groups={verificationGroups} />}
          />
        </PageContent>
      </div>
    </div>
  );
}
