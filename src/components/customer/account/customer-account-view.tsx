"use client";

import { useState, type JSX } from "react";
import { signOutCustomerDeviceAction, signOutOtherCustomerDevicesAction } from "@/app/actions/customer-account";
import { ActiveSessionsCard } from "@/components/account/active-sessions-card";
import { PageHeading } from "@/components/admin/primitives";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import type { CustomerAccountView as Account } from "@/features/customer-account";
import { CustomerProfileCard } from "./customer-profile-card";
import { CustomerSecurityCard } from "./customer-security-card";

export function CustomerAccountView({ account }: { account: Account }): JSX.Element {
  const [success, setSuccess] = useState<{ title: string; description: string } | null>(null);

  function notify(title: string, description = "Your changes have been saved."): void {
    setSuccess({ title, description });
  }

  return (
    <>
      <PageHeading title="My Account" description={`Manage your profile and sign-in details for ${account.workspace}.`} />
      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <CustomerProfileCard account={account} onNotify={notify} />
        </div>
        <div className="grid min-w-0 gap-6 lg:col-span-5">
          <CustomerSecurityCard slug={account.slug} email={account.email} authenticatorEnabled={account.authenticatorEnabled} onNotify={notify} />
          <ActiveSessionsCard slug={account.slug} sessions={account.sessions} onNotify={notify}
            signOutDeviceAction={signOutCustomerDeviceAction} signOutOtherDevicesAction={signOutOtherCustomerDevicesAction} />
        </div>
      </div>
      <SuccessFeedbackModal isOpen={success !== null} onClose={() => setSuccess(null)}
        title={success?.title ?? ""} description={success?.description ?? ""} />
    </>
  );
}
