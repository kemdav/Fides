import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, Surface } from "@/components/admin/primitives";
import { AccountPanels } from "@/components/merchant/account/account-preview-panels";
import { AccountVerificationSummary } from "@/components/merchant/account/account-verification-summary";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { loadAccount } from "@/features/merchant-account/service";
import { TutorialReplayButton } from "@/features/tutorial";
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
      <div className="min-h-0 min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto lg:[scrollbar-gutter:stable]">
        <PageContent>
          <div className="flex min-h-[calc(100dvh-3.8125rem-2rem)] flex-col justify-between sm:min-h-[calc(100dvh-3.8125rem-3rem)] lg:min-h-[calc(100dvh-4rem)]">
            <div className="flex flex-col gap-5">
              <PageHeading
                title="My Account"
                description="Manage the account signed in to this workspace."
              />
              <AccountPanels
                key={account.slug}
                account={account}
                verificationSummary={
                  <AccountVerificationSummary
                    slug={account.slug}
                    groups={verificationGroups}
                  />
                }
              />
            </div>
            <Surface className="mt-8 flex w-full min-w-0 flex-col gap-4 rounded-xl border border-hairline sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg bg-burnt/10 text-burnt">
                  <Icon name="sparkles" className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-ink">
                    Guided Tour
                  </h2>
                  <p className="mt-1 text-sm leading-5 text-muted">
                    Replay the walkthrough of your workspace whenever you need a
                    refresher.
                  </p>
                </div>
              </div>
              <TutorialReplayButton />
            </Surface>
          </div>
        </PageContent>
      </div>
    </div>
  );
}
