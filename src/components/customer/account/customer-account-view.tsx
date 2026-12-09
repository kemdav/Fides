"use client";

import type { JSX } from "react";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { useCustomerDashboard } from "@/components/customer/customer-dashboard-shell";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerProfileCard } from "./customer-profile-card";
import { DeleteAccountCard } from "./delete-account-card";

// todo(customer-account) backend: load and save the signed-in customer; everything here is sample data that resets on reload.
export function CustomerAccountView(): JSX.Element {
  const { businessName } = useTenant();
  const { notify } = useCustomerDashboard();

  return (
    <>
      <PageHeading title="My Account" description={`Manage your profile and sign-in details for ${businessName}.`} />
      <div className="grid w-full min-w-0 max-w-3xl gap-6">
        <CustomerProfileCard onNotify={notify} />
        <Surface className="border border-hairline">
          <h2 className="text-xl font-semibold">Sign-in &amp; Security</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Password, authenticator, and device-management controls are not available in the customer portal yet.
          </p>
        </Surface>
        <DeleteAccountCard />
      </div>
    </>
  );
}
