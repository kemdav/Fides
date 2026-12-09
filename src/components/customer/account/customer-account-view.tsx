"use client";

import type { JSX } from "react";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { Icon } from "@/components/admin/icon";
import { useCustomerDashboard } from "@/components/customer/customer-dashboard-shell";
import type { CustomerAccountView as Account } from "@/features/customer-account";
import { CustomerProfileCard } from "./customer-profile-card";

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
          <Surface className="border border-hairline">
            <h2 className="text-xl font-semibold">Sign-in &amp; Security</h2>
            <dl className="mt-5 border-t border-hairline pt-5">
              <dt className="text-sm text-muted">Signed in as</dt>
              <dd className="mt-1 wrap-anywhere text-sm font-medium">{account.email || "Not provided"}</dd>
            </dl>
            <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-muted">
              <Icon name="shield-check" className="mt-1 size-4 shrink-0" />
              Password, authenticator, and device-management controls are not available in the customer portal yet.
            </p>
          </Surface>
          <Surface className="border border-hairline">
            <h2 className="text-xl font-semibold">Your Business</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Your bookings, receipts, and these details are shared with <span className="font-medium text-ink">{account.workspace}</span> only.
            </p>
          </Surface>
        </div>
      </div>
    </>
  );
}
