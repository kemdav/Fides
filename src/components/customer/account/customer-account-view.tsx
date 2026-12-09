"use client";

import type { JSX } from "react";
import { PageHeading } from "@/components/admin/primitives";
import { useCustomerDashboard } from "@/components/customer/customer-dashboard-shell";
import type { CustomerAccountView as Account } from "@/features/customer-account";
import { CustomerProfileCard } from "./customer-profile-card";
import { CustomerSecurityCard } from "./customer-security-card";

export function CustomerAccountView({ account }: { account: Account }): JSX.Element {
  const { notify } = useCustomerDashboard();

  return (
    <>
      <PageHeading title="My Account" description={`Manage your profile and sign-in details for ${account.workspace}.`} />
      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <CustomerProfileCard account={account} onNotify={notify} />
        </div>
        <div className="grid min-w-0 gap-6 lg:col-span-5">
          <CustomerSecurityCard slug={account.slug} email={account.email} authenticatorEnabled={account.authenticatorEnabled} onNotify={notify} />
        </div>
      </div>
    </>
  );
}
