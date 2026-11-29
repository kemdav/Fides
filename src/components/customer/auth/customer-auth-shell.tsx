import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";

export type CustomerAuthShellProps = {
  businessName: string;
  homeHref: string;
  children: ReactNode;
};

/** full-page layout for customer sign-in, sign-up and password reset */
export function CustomerAuthShell({
  businessName,
  homeHref,
  children,
}: CustomerAuthShellProps): ReactElement {
  return (
    <main className="flex min-h-dvh flex-col bg-linear-to-b from-auth-sky via-auth-cream via-30% to-white to-60%">
      <header className="flex items-center justify-between gap-4 px-5 py-6 sm:px-12 sm:py-8">
        <Link
          href={homeHref}
          className="min-w-0 rounded-md font-display text-2xl text-burnt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40 sm:text-[28px]"
        >
          {businessName}
        </Link>
        <Link
          href={homeHref}
          className="inline-flex shrink-0 items-center gap-2 rounded-md px-2 py-2 text-xs font-semibold text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
        >
          Go to website
          <Icon name="arrow-right" weight="medium" className="size-4" />
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
        {children}
      </div>

      <footer className="pb-6 text-center text-xs text-subtle">Powered by Fides</footer>
    </main>
  );
}
