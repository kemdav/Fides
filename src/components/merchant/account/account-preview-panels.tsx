"use client";

import { useState, type JSX, type ReactNode } from "react";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import type { AccountView } from "@/features/merchant-account/service";
import { AccountInformation } from "./account-information";
import { AccountSecurity } from "./account-security";
import { AccountSessions } from "./account-sessions";

export function AccountPanels({ verificationSummary, account }: {
  account: AccountView;
  verificationSummary: ReactNode;
}): JSX.Element {
  const [success, setSuccess] = useState<{ title: string; description: string } | null>(null);

  function notify(title: string, description = "Your changes have been saved."): void {
    setSuccess({ title, description });
  }

  return (
    <div className="grid w-full min-w-0 grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      <div className="grid min-w-0 gap-6 lg:col-span-7 lg:row-span-2 lg:grid-rows-subgrid">
        <AccountInformation account={account} onNotify={notify} />
        {verificationSummary}
      </div>
      <div className="grid min-w-0 gap-6 lg:col-span-5 lg:row-span-2 lg:grid-rows-subgrid">
        <AccountSecurity slug={account.slug} authenticatorEnabled={account.authenticatorEnabled} onNotify={notify} />
        <AccountSessions slug={account.slug} onNotify={notify} />
      </div>
      <SuccessFeedbackModal isOpen={success !== null} onClose={() => setSuccess(null)}
        title={success?.title ?? ""} description={success?.description ?? ""} />
    </div>
  );
}
