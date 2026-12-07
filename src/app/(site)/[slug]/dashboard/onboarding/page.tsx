import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { JSX } from "react";
import { SetupWizard } from "@/components/merchant/onboarding/website-setup/setup-wizard";
import { loadWebsiteWorkspace } from "@/lib/merchant/website-workspace";

export const metadata: Metadata = {
  title: "Set Up Your Website",
  description: "Guided setup for your first merchant booking website.",
  robots: { index: false, follow: false },
};

export default async function MerchantWebsiteOnboardingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ step?: string }>;
}): Promise<JSX.Element> {
  const [{ slug }, { step }] = await Promise.all([params, searchParams]);
  const dashboardPath = `/${slug}/dashboard`;
  const onboardingPath = `${dashboardPath}/onboarding`;
  const entryStep = step === "branding" ? 1 : undefined;
  const returnTo = entryStep ? `${onboardingPath}?step=branding` : onboardingPath;
  const { user, tenantId, bootstrap } = await loadWebsiteWorkspace(slug, returnTo);

  if (bootstrap.published) {
    redirect(dashboardPath);
  }

  return (
    <SetupWizard
      key={`${tenantId}:${user.id}`}
      tenantId={tenantId}
      userId={user.id}
      entryStep={entryStep}
      services={bootstrap.services}
      serviceCount={bootstrap.serviceCount}
      verification={bootstrap.verification}
      initialFields={bootstrap.initialFields}
      initialMeta={bootstrap.meta}
    />
  );
}
