"use client";

import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { buttonClasses } from "@/components/ui";
import { getInitials } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

export type TenantArea = "storefront" | "dashboard";
type PageLink = { label: string; href: string };

/** the pages worth offering depend on where the visitor was: the website, their customer portal or the workspace */
function linksFor(area: TenantArea, home: string): { primary: PageLink; secondary: PageLink; more: PageLink[] } {
  if (area === "dashboard") {
    return {
      primary: { label: "Back to dashboard", href: `${home}/dashboard` },
      secondary: { label: "View my website", href: home },
      more: [
        { label: "Appointments", href: `${home}/dashboard/appointments` },
        { label: "Customers", href: `${home}/dashboard/customers` },
        { label: "Services", href: `${home}/dashboard/services` },
      ],
    };
  }
  return {
    primary: { label: "Back to home", href: home },
    secondary: { label: "Browse services", href: `${home}/services` },
    more: [
      { label: "About", href: `${home}/about` },
      { label: "Book now", href: `${home}/book` },
      { label: "Contact", href: `${home}/contact` },
    ],
  };
}

/**
 * the shared page for a business when something is wrong (not found, an error). The brand block matches the
 * dashboard loading screen, the colours are the business's own, and the links fit where the visitor was
 */
export function TenantStatusPage({ area, badge, title, description, onRetry }: {
  /** the website, or the merchant workspace. The customer portal has its own in-page version */
  area: TenantArea;
  badge: string;
  title: string;
  description: ReactNode;
  /** shows a Try again button first */
  onRetry?: () => void;
}): JSX.Element {
  const { businessName, slug, logo_url: logoUrl } = useTenant();
  const home = `/${encodeURIComponent(slug)}`;
  const links = linksFor(area, home);
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burnt";

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-powder px-5 text-ink sm:px-8">
      {/* a soft wash of the business colour behind the brand block */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--color-burnt)_14%,transparent),transparent_70%)]" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-9 py-12 text-center">
        <Link href={home} aria-label={`${businessName} home`}
          className={`flex max-w-full flex-col items-center gap-5 rounded-2xl ${focus}`}>
          {logoUrl ? (
            // logos live in public storage at unknown sizes
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-20 rounded-2xl object-cover" />
          ) : (
            <span aria-hidden className="grid size-20 place-items-center rounded-2xl bg-burnt font-display text-3xl text-on-burnt">
              {getInitials(businessName)}
            </span>
          )}
          <span className="max-w-full wrap-break-word font-display text-3xl leading-tight text-burnt">{businessName}</span>
        </Link>

        <div className="flex flex-col items-center gap-4">
          <span className="rounded-full bg-burnt/10 px-3 py-1 text-xs font-semibold tracking-wide text-burnt-dark">{badge}</span>
          <h1 className="text-balance text-2xl font-semibold sm:text-3xl">{title}</h1>
          <p className="max-w-md text-pretty text-base leading-relaxed text-muted">{description}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {onRetry ? (
            <>
              <button type="button" onClick={onRetry} className={buttonClasses({ variant: "brand", size: "cta" })}>Try again</button>
              <Link href={links.primary.href} className={buttonClasses({ variant: "brand-outline", size: "cta" })}>{links.primary.label}</Link>
            </>
          ) : (
            <>
              <Link href={links.primary.href} className={buttonClasses({ variant: "brand", size: "cta" })}>{links.primary.label}</Link>
              <Link href={links.secondary.href} className={buttonClasses({ variant: "brand-outline", size: "cta" })}>{links.secondary.label}</Link>
            </>
          )}
        </div>

        <nav aria-label="More pages" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-hairline pt-6 text-sm font-semibold">
          {links.more.map(({ label, href }) => (
            <Link key={href} href={href}
              className={`rounded text-body underline-offset-4 hover:text-burnt hover:underline ${focus}`}>
              {label}
            </Link>
          ))}
        </nav>
      </main>

      <footer className="py-6 text-center text-xs text-muted">Powered by Fides</footer>
    </div>
  );
}
