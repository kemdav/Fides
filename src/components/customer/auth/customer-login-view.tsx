"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerAuthShell } from "./customer-auth-shell";
import { emailError, readField } from "./customer-auth-validation";
import { CustomerLoginCard } from "./customer-login-card";
import type { CustomerLoginFieldErrors, CustomerLoginStatus } from "./customer-login-types";

export type CustomerLoginViewProps = {
  slug: string;
  /** dev only: open the page in a given state (?state=...) */
  initialStatus?: CustomerLoginStatus;
};

export function CustomerLoginView({
  slug,
  initialStatus = "default",
}: CustomerLoginViewProps): ReactElement {
  const tenant = useTenant();
  const [status, setStatus] = useState<CustomerLoginStatus>(initialStatus);
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<CustomerLoginFieldErrors>({});
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (pendingTimer.current) clearTimeout(pendingTimer.current);
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nextEmail = readField(form, "email");
    const errors: CustomerLoginFieldErrors = {
      email: emailError(nextEmail),
      password: readField(form, "password") ? undefined : "Enter your password.",
    };
    setEmail(nextEmail);

    if (errors.email || errors.password) {
      setFieldErrors(errors);
      setStatus("field-error");
      return;
    }

    setFieldErrors({});
    setStatus("submitting");
    // todo(customer-auth): call the customer sign-in action here and map its
    // result to "invalid-credentials" | "unverified-email" | "rate-limited".
    // front-end only for now, so return to the form after a short pause.
    pendingTimer.current = setTimeout(() => setStatus("default"), 1200);
  }

  return (
    <CustomerAuthShell businessName={tenant.businessName} homeHref={`/${slug}`}>
      <div className="w-full max-w-md">
        <CustomerLoginCard
          // remount on state change so the uncontrolled fields pick up the kept email
          key={status}
          plain
          businessName={tenant.businessName}
          status={status}
          email={email}
          fieldErrors={fieldErrors}
          onSubmit={handleSubmit}
          forgotPasswordHref={`/${slug}/forgot-password`}
          createAccountHref={`/${slug}/register`}
          // todo(customer-auth): send a new verification email before showing this
          onResendVerification={() => setStatus("verification-sent")}
          onBackToSignIn={() => setStatus("default")}
        />
      </div>
    </CustomerAuthShell>
  );
}
