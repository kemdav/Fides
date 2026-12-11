"use client";

import { useState, type JSX } from "react";
import { signOutCustomerDeviceAction, signOutOtherCustomerDevicesAction } from "@/app/actions/customer-account";
import { ActiveSessionsCard } from "@/components/account/active-sessions-card";
import { PageHeading } from "@/components/admin/primitives";
import { SuccessFeedbackModal } from "@/components/merchant/services/confirmation-modals";
import type { CustomerAccountView as Account } from "@/features/customer-account";
import { CustomerProfileCard } from "./customer-profile-card";
import { CustomerSecurityCard } from "./customer-security-card";
import { DeleteAccountCard } from "./delete-account-card";

export function CustomerAccountView({ account }: { account: Account }): JSX.Element {
  const [success, setSuccess] = useState<{ title: string; description: string } | null>(null);

  function notify(title: string, description = "Your changes have been saved."): void {
    setSuccess({ title, description });
  }

  return (
    <>
      <PageHeading title="My Account" description={`Manage your profile and sign-in details for ${account.workspace}.`} />
      <div className="flex w-full min-w-0 flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
        {/* contents on mobile so the delete card can drop to the very end; a column on desktop */}
        <div className="contents lg:col-span-7 lg:grid lg:min-w-0 lg:gap-6">
          <CustomerProfileCard account={account} onNotify={notify} />
          <div className="order-last min-w-0 lg:order-none">
            <DeleteAccountCard />
          </div>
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
