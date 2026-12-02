"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { AuthCard, AuthField, AuthSubmit } from "@/components/auth/auth-ui";
import { useTenant } from "@/providers/tenant-provider";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { CustomerAuthShell } from "./customer-auth-shell";
import { emailError, readField } from "./customer-auth-validation";
import { CustomerPasswordResetSentModal } from "./customer-check-email-modal";

export type CustomerForgotPasswordViewProps = {
  slug: string;
};

export function CustomerForgotPasswordView({
  slug,
}: CustomerForgotPasswordViewProps): ReactElement {
  const tenant = useTenant();
  const router = useRouter();
  const loginHref = tenantLoginPath(slug);
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nextError = emailError(readField(new FormData(event.currentTarget), "email"));
    setError(nextError);
    if (nextError) return;
    // todo(customer-auth): request the reset email here. the confirmation is
    // shown either way so it never reveals whether an account exists.
    setSent(true);
  }

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="flex w-full max-w-md flex-col gap-5">
        <Link
          href={loginHref}
          className="-ml-3 inline-flex w-fit cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-burnt hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
        >
          <Icon name="arrow-left" weight="medium" className="size-4" /> Back to login
        </Link>

        <AuthCard
          plain
          headerClassName="items-center text-center"
          title="Reset your password"
          description="Enter your email to receive a password reset link."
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
            <AuthSubmit>Send reset link</AuthSubmit>
          </form>
          <p className="text-xs text-subtle">If an account exists, we’ll send a password reset link.</p>
        </AuthCard>
      </div>

      <CustomerPasswordResetSentModal
        open={sent}
        onClose={() => setSent(false)}
        onBackToSignIn={() => router.push(loginHref)}
      />
    </CustomerAuthShell>
  );
}
