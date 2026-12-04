"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactElement } from "react";
import {
  AuthCard,
  AuthField,
  AuthFootnote,
  AuthPasswordField,
  AuthSubmit,
  AuthTextLink,
} from "@/components/auth/auth-ui";
import { useTenant } from "@/providers/tenant-provider";
import { tenantLoginPath } from "@/lib/tenant/login-path";
import { CustomerAuthShell } from "./customer-auth-shell";
import { emailError, MIN_PASSWORD_LENGTH, readField } from "./customer-auth-validation";
import { CustomerVerificationSentModal } from "./customer-check-email-modal";

type RegisterErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export type CustomerRegisterViewProps = {
  slug: string;
};

// passwords are read untrimmed: spaces are valid password characters
function readPassword(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function validate(form: FormData): RegisterErrors {
  const password = readPassword(form, "password");
  const confirmPassword = readPassword(form, "confirmPassword");

  return {
    fullName: readField(form, "fullName") ? undefined : "Enter your full name.",
    email: emailError(readField(form, "email")),
    password: !password
      ? "Create a password."
      : password.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        : undefined,
    confirmPassword: !confirmPassword
      ? "Confirm your password."
      : confirmPassword !== password
        ? "Passwords do not match."
        : undefined,
  };
}

export function CustomerRegisterView({ slug }: CustomerRegisterViewProps): ReactElement {
  const tenant = useTenant();
  const router = useRouter();
  const loginHref = tenantLoginPath(slug);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [sent, setSent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nextErrors = validate(new FormData(event.currentTarget));
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    // todo(customer-auth): create the customer account here, then show the
    // verification confirmation.
    setSent(true);
  }

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="w-full max-w-md">
        <AuthCard
          plain
          title="Create your account"
          description={`Book your next visit at ${tenant.businessName}.`}
        >
          <form onSubmit={handleSubmit} noValidate className="mt-1 flex flex-col gap-5">
            <AuthField
              id="customer-register-name"
              name="fullName"
              label="Full name"
              placeholder="Your full name"
              autoComplete="name"
              required
              error={errors.fullName}
            />
            <AuthField
              id="customer-register-email"
              name="email"
              type="email"
              label="Email address"
              placeholder="you@example.com"
              autoComplete="email"
              required
              error={errors.email}
            />
            <AuthPasswordField
              id="customer-register-password"
              name="password"
              placeholder="Create a password"
              autoComplete="new-password"
              required
              error={errors.password}
            />
            <AuthPasswordField
              id="customer-register-confirm-password"
              name="confirmPassword"
              label="Confirm password"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              required
              error={errors.confirmPassword}
            />
            <p className="text-xs text-subtle">
              Use at least {MIN_PASSWORD_LENGTH} characters for your password.
            </p>
            <AuthSubmit loadingLabel="Creating account…">Create account</AuthSubmit>
          </form>

          <p className="text-xs text-subtle">
            By creating an account, you agree to the Terms of Service and Privacy Policy.
          </p>
          <div className="pt-2">
            <AuthFootnote>
              Already have an account? <AuthTextLink href={loginHref}>Sign in</AuthTextLink>
            </AuthFootnote>
          </div>
        </AuthCard>
      </div>

      <CustomerVerificationSentModal
        open={sent}
        onClose={() => setSent(false)}
        onBackToSignIn={() => router.push(loginHref)}
      />
    </CustomerAuthShell>
  );
}
