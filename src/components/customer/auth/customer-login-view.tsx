"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { ReactElement } from "react";
import { workspaceLogin } from "@/app/actions/workspace-login";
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
  message?: string;
};

export function CustomerLoginView({
  slug, initialStatus = "default", preferCustomer = false, returnTo, message,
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
      <div className="w-full max-w-md">
        <CustomerLoginCard
          key={email}
          plain
          businessName={tenant.businessName}
          description={`Sign in to ${tenant.businessName}.`}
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
        <div className="mt-4 text-center">
          <Link href={preferCustomer ? tenantLoginPath(slug) : `${tenantLoginPath(slug)}?audience=customer`}
            className="rounded text-sm font-semibold text-burnt underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40">
            {preferCustomer ? "Staff and owner sign-in" : "Customer sign-in"}
          </Link>
        </div>
      </div>
      <ForgotPasswordFlow open={resetEmail !== null} initialEmail={resetEmail ?? ""} signInPath={tenantLoginPath(slug)}
        onClose={() => setResetEmail(null)} />
    </CustomerAuthShell>
  );
}
