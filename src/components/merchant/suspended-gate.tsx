"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { Button, buttonClasses } from "@/components/ui/button";

const NoticeContext = createContext<string | null>(null);

/** place inside a page's content column; shows nothing unless the business is suspended */
export function SuspendedNotice() {
  const notice = useContext(NoticeContext);
  return notice ? (
    <p role="status" className="rounded-lg bg-warn-bg px-4 py-3 text-sm leading-[21px] text-warn-fg">
      {notice}
    </p>
  ) : null;
}

/**
 * Shared suspended workspace view rendered by both `/[slug]/suspended` and `SuspendedGate`.
 */
export function SuspendedView({
  slug,
  businessName,
  isOwner,
  isAuthenticated = true,
  billingRestricted,
}: {
  slug: string;
  businessName: string;
  isOwner: boolean;
  isAuthenticated?: boolean;
  billingRestricted: boolean;
}) {
  const billing = `/${slug}/dashboard/settings/subscription`;
  const login = `/${slug}/login`;

  return (
    <main className="grid min-h-dvh place-items-center bg-powder px-4 py-8 text-ink">
      <section className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-line bg-white p-6 shadow-lg sm:p-8">
        <h1 className="font-display text-[28px] leading-tight">
          {isOwner && billingRestricted ? "This account is restricted" : "This account is suspended"}
        </h1>
        <p className="break-words text-sm leading-relaxed text-muted">
          {isOwner && billingRestricted
            ? `${businessName} cannot make changes and its website is hidden until the open invoice is paid. Open billing, pay it and send your proof of payment.`
            : isOwner
            ? `${businessName} cannot make changes and its website is hidden. You can still open billing to settle payments or ask to be reactivated.`
            : `${businessName} is suspended. Please contact the business owner.`}
        </p>
        {isOwner ? (
          <Link href={billing} className={buttonClasses({ variant: "brand", size: "form" })}>
            Go to billing
          </Link>
        ) : null}
        {isAuthenticated ? (
          <form action={logout}>
            <input type="hidden" name="workspace" value={slug} />
            <Button type="submit" variant="secondary" size="form" className="w-full">
              Log out
            </Button>
          </form>
        ) : (
          <Link href={login} className={buttonClasses({ variant: "secondary", size: "form" })}>
            Business owner sign-in
          </Link>
        )}
      </section>
    </main>
  );
}

/**
 * A suspended business only reaches billing. This explains why the rest is closed; the database
 * is what actually refuses changes.
 */
export function SuspendedGate({
  slug,
  businessName,
  isOwner,
  billingRestricted,
  children,
}: {
  slug: string;
  businessName: string;
  isOwner: boolean;
  /** restricted by the billing job for an unpaid invoice or an ended plan */
  billingRestricted: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();

  if (isOwner && pathname.endsWith("/dashboard/settings/subscription")) {
    return (
      <NoticeContext.Provider value={
          billingRestricted
            ? `${businessName} is restricted because a payment is overdue or the plan ended. Pay the open invoice and send your proof of payment: access returns once we verify it.`
            : `${businessName} is suspended. Only billing is available until it is reactivated.`
        }>
        {children}
      </NoticeContext.Provider>
    );
  }

  return (
    <SuspendedView
      slug={slug}
      businessName={businessName}
      isOwner={isOwner}
      isAuthenticated
      billingRestricted={billingRestricted}
    />
  );
}
