"use client";

import type { JSX } from "react";
import { PageHeading } from "@/components/admin/primitives";
import { AccountSecurity } from "@/components/merchant/account/account-security";
import { AccountSessions } from "@/components/merchant/account/account-sessions";
import { useCustomerDashboard } from "@/components/customer/customer-dashboard-shell";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerDocumentsCard } from "./customer-documents-card";
import { CustomerProfileCard } from "./customer-profile-card";

// todo(customer-account) backend: load and save the signed-in customer; everything here is sample data that resets on reload.
export function CustomerAccountView(): JSX.Element {
  const { businessName } = useTenant();
  const { notify } = useCustomerDashboard();

  return (
    <>
      <PageHeading title="My Account" description={`Manage your profile, documents, and sign-in details for ${businessName}.`} />
      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="grid min-w-0 gap-6 lg:col-span-7">
          <CustomerProfileCard onNotify={notify} />
          <CustomerDocumentsCard onNotify={notify} />
        </div>
        <div className="grid min-w-0 gap-6 lg:col-span-5">
          <AccountSecurity onNotify={notify} />
          <AccountSessions onNotify={notify} />
        </div>
      </div>
    </>
  );
}
