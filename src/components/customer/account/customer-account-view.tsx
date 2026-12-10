"use client";

import { useState, type JSX } from "react";
import { PageHeading } from "@/components/admin/primitives";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import type { CustomerAccountView as Account } from "@/features/customer-account";
import { CustomerProfileCard } from "./customer-profile-card";
import { CustomerSessionsCard } from "./customer-sessions-card";
import { CustomerSecurityCard } from "./customer-security-card";
import { TutorialReplayButton } from "@/features/tutorial/tutorial-replay-button";

export function CustomerAccountView({ account }: { account: Account }): JSX.Element {
  const [success, setSuccess] = useState<{ title: string; description: string } | null>(null);

  function notify(title: string, description = "Your changes have been saved."): void {
    setSuccess({ title, description });
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col">
        <PageHeading title="My Account" description={`Manage your profile and sign-in details for ${account.workspace}.`} />
        <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7" data-tutorial-target="customer-dashboard-account">
            <CustomerProfileCard account={account} onNotify={notify} />
          </div>
          <div className="grid min-w-0 gap-6 lg:col-span-5">
            <CustomerSecurityCard slug={account.slug} email={account.email} authenticatorEnabled={account.authenticatorEnabled} onNotify={notify} />
            <CustomerSessionsCard slug={account.slug} sessions={account.sessions} onNotify={notify} />
          </div>
        </div>
        <section aria-label="Guided Tour" className="mt-auto flex w-full min-w-0 flex-col gap-3 rounded-xl border border-hairline bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:gap-5">
          <div className="min-w-0">
            <h2 className="font-semibold text-ink">Guided Tour</h2>
            <p className="mt-1 text-sm text-muted">Explore your dashboard and customer account features again anytime.</p>
          </div>
          <TutorialReplayButton startLabel="Replay Tutorial" />
        </section>
      </div>
      <SuccessFeedbackModal isOpen={success !== null} onClose={() => setSuccess(null)}
        title={success?.title ?? ""} description={success?.description ?? ""} />
    </>
  );
}
