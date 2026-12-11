"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { ReactElement } from "react";
import { workspaceLogin } from "@/app/actions/workspace-login";
import { AuthBanner } from "@/components/auth/auth-ui";
import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { LegalLinks } from "@/components/legal/legal-links";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAuthShell } from "./customer-auth-shell";
import { CustomerLoginCard } from "./customer-login-card";
import { CustomerMfaCard } from "./customer-mfa-card";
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
  const [state, formAction, pending] = useActionState(
    workspaceLogin.bind(null, slug, returnTo, preferCustomer), { status: "default" },
  );
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  // the code step sends the password again with the code, so it is kept here only until sign-in finishes or is abandoned
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [dismissedState, setDismissedState] = useState<unknown>(null);
  const awaitingCode = (state.status === "mfa-required" || state.status === "invalid-code") && credentials !== null && dismissedState !== state;

  function signIn(form: FormData): void {
    setCredentials({ email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") });
    formAction(form);
  }

  function submitCode(code: string): void {
    if (!credentials) return;
    const form = new FormData();
    form.set("email", credentials.email);
    form.set("password", credentials.password);
    form.set("code", code);
    startTransition(() => formAction(form));
  }
  const email = state.status === "default" || state.status === "rate-limited" ? undefined : state.email;
  const status = pending ? "submitting"
    : state.status === "error" || state.status === "mfa-required" || state.status === "invalid-code" ? "default"
    : state.status === "default" ? initialStatus : state.status;

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      {awaitingCode && credentials ? (
        <div className="w-full max-w-md">
          <CustomerMfaCard email={credentials.email} pending={pending} error={state.status === "invalid-code" ? state.message : undefined}
            onSubmit={submitCode}
            onBack={() => {
              setCredentials(null);
              setDismissedState(state);
            }} />
        </div>
      ) : (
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
          action={signIn}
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
        <LegalLinks className="justify-center" linkClassName="hover:text-ink" />
      </div>
      )}
      <ForgotPasswordFlow open={resetEmail !== null} initialEmail={resetEmail ?? ""} signInPath={tenantLoginPath(slug)}
        onClose={() => setResetEmail(null)} />
    </CustomerAuthShell>
  );
}
