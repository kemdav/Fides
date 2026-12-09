"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { ReactElement } from "react";
import { workspaceLogin } from "@/app/actions/workspace-login";
import { AuthBanner } from "@/components/auth/auth-ui";
import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAuthShell } from "./customer-auth-shell";
import { CustomerLoginCard } from "./customer-login-card";
import type { CustomerLoginStatus } from "./customer-login-types";

export type CustomerLoginViewProps = {
  slug: string;
  initialStatus?: CustomerLoginStatus;
  preferCustomer?: boolean;
  returnTo?: string;
  bookingReturnHref?: string;
  activeMerchantSession?: boolean;
  message?: string;
};

export function CustomerLoginView({
  slug,
  initialStatus = "default",
  preferCustomer = false,
  returnTo,
  bookingReturnHref,
  activeMerchantSession = false,
  message,
}: CustomerLoginViewProps): ReactElement {
  const tenant = useTenant();
  const [state, action, pending] = useActionState(
    workspaceLogin.bind(null, slug, returnTo, preferCustomer), { status: "default" },
  );
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const email = state.status === "default" ? undefined : state.email;
  const status = pending ? "submitting" : state.status === "error" ? "default"
    : state.status === "default" ? initialStatus : state.status;

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="w-full max-w-md space-y-4">
        {activeMerchantSession && (
          <AuthBanner tone="warning" title="Signed in to business workspace">
            <p>
              You are currently signed in as a staff or owner account. Sign in with a customer account below to link this booking, or continue as a guest.
            </p>
            {bookingReturnHref && (
              <p className="mt-2">
                <Link href={bookingReturnHref} className="font-semibold text-burnt underline">
                  Continue booking as guest
                </Link>
              </p>
            )}
          </AuthBanner>
        )}
        <CustomerLoginCard
          key={email}
          plain
          businessName={tenant.businessName}
          description=""
          status={status}
          email={email}
          fieldErrors={state.status === "field-error" ? state.fieldErrors : undefined}
          action={action}
          message={message}
          formError={state.status === "error" ? state.message : undefined}
          forgotPasswordHref={`/${slug}/forgot-password`}
          createAccountHref={`/${slug}/register`}
          onForgotPassword={() => setResetEmail(
            document.querySelector<HTMLInputElement>("#customer-login-email")?.value ?? "",
          )}
          showCustomerSignup={preferCustomer}
          showRemember={false}
        />
        {bookingReturnHref && !activeMerchantSession && (
          <p className="text-center text-sm text-muted">
            <Link href={bookingReturnHref} className="font-medium text-burnt hover:underline">
              Or return to booking and finish as guest
            </Link>
          </p>
        )}
      </div>
      <ForgotPasswordFlow open={resetEmail !== null} initialEmail={resetEmail ?? ""} signInPath={tenantLoginPath(slug)}
        onClose={() => setResetEmail(null)} />
    </CustomerAuthShell>
  );
}
