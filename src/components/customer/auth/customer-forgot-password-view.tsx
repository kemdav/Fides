"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { AuthCard, AuthField, AuthSubmit } from "@/components/auth/auth-ui";
import { useTenant } from "@/providers/tenant-provider";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { CustomerAuthShell } from "./customer-auth-shell";
import { emailError, readField } from "./customer-auth-validation";

export type CustomerForgotPasswordViewProps = {
  slug: string;
};

export function CustomerForgotPasswordView({
  slug,
}: CustomerForgotPasswordViewProps): ReactElement {
  const tenant = useTenant();
  const loginHref = tenantLoginPath(slug);
  const [error, setError] = useState<string | undefined>();
  const [resetEmail, setResetEmail] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const email = readField(new FormData(event.currentTarget), "email").trim();
    const nextError = emailError(email);
    setError(nextError);
    if (nextError) return;
    setResetEmail(email);
  }

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="flex w-full max-w-md flex-col gap-5">
        <Link
          href={loginHref}
          className="-ml-3 inline-flex w-fit cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-burnt hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="arrow-left" weight="medium" className="size-4" /> Back to login
        </Link>

        <AuthCard
          plain
          headerClassName="items-center text-center"
          title="Reset your password"
          description="Enter your email to receive a password reset code."
        >
          <form onSubmit={handleSubmit} noValidate className="mt-1 flex flex-col gap-5">
            <AuthField
              id="customer-reset-email"
              name="email"
              type="email"
              label="Email address"
              placeholder="you@example.com"
              autoComplete="email"
              required
              error={error}
            />
            <AuthSubmit>Send reset code</AuthSubmit>
          </form>
          <p className="text-xs text-subtle">We’ll send a 4-character verification code to reset your password.</p>
        </AuthCard>
      </div>

      <ForgotPasswordFlow
        open={resetEmail !== null}
        initialEmail={resetEmail ?? ""}
        signInPath={loginHref}
        onClose={() => setResetEmail(null)}
      />
    </CustomerAuthShell>
  );
}
