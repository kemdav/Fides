import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageContent, PageHeading, Surface } from "@/components/admin/primitives";
import { AccountPreviewPanels } from "@/components/merchant/account/account-preview-panels";
import { AccountVerificationSummary } from "@/components/merchant/account/account-verification-summary";
import { MerchantSidebar } from "@/components/merchant/merchant-sidebar";
import { loadVerificationPanel } from "@/features/business-verification/service";
import { TutorialReplayButton } from "@/features/tutorial";
import { staffRoleLabels } from "@/lib/merchant/staff-profile";
import { createClient } from "@/lib/supabase/server";
import { workspaceRole } from "@/lib/merchant/workspace-roles";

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?workspace=${encodeURIComponent(slug)}`);

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, name, slug")
    .eq("slug", slug)
    .maybeSingle();
  if (!tenant) notFound();

  const { data: membership, error } = await supabase
    .from("tenant_memberships")
    .select("role, profiles(full_name, email)")
    .eq("tenant_id", tenant.id)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (error) throw error;
  const memberRole = workspaceRole(membership?.role);
  if (!membership || !memberRole) notFound();

  const email = user.email || membership.profiles?.email || "";
  const name = membership.profiles?.full_name?.trim() || email || "My Account";
  const role =
    memberRole === "owner" ? "Business owner" : staffRoleLabels[memberRole];
  const verificationGroups = await loadVerificationPanel(supabase, tenant.id).catch(() => null);

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:h-dvh lg:flex-row lg:overflow-hidden">
      <MerchantSidebar
        businessName={tenant.name}
        userName={name}
        userEmail={email}
        userRole={memberRole}
        basePath={`/${tenant.slug}`}
      />
      <div className="min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto lg:[scrollbar-gutter:stable]">
        <PageContent>
          <PageHeading
            title="My Account"
            description="View the account signed in to this workspace."
          />
          <Surface className="mb-6 flex flex-col gap-4 rounded-xl border border-hairline sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt">
                <Icon name="sparkles" className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-ink">Guided Tour</h2>
                <p className="mt-1 text-sm leading-5 text-muted">
                  Replay the walkthrough of your workspace whenever you need a refresher.
                </p>
              </div>
            </div>
            <TutorialReplayButton />
          </Surface>
          <AccountPreviewPanels
            key={tenant.slug}
            name={name}
            role={role}
            email={email}
            workspace={tenant.name}
            verificationSummary={<AccountVerificationSummary slug={tenant.slug} groups={verificationGroups} />}
          />
        </PageContent>
      </div>
    </div>
  );
}
