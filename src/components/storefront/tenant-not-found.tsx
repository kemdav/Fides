"use client";

import Link from "next/link";
import type { JSX } from "react";
import { buttonClasses } from "@/components/ui";
import { getInitials } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

/**
 * the 404 inside a business. The brand block matches the dashboard loading screen (logo or
 * initials over the business name in its colours), and the message follows beneath it
 */
export function TenantNotFound(): JSX.Element {
  const { businessName, slug, logo_url: logoUrl } = useTenant();
  const home = `/${encodeURIComponent(slug)}`;

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-powder px-5 text-ink sm:px-8">
      {/* a soft wash of the business colour behind the brand block */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--color-burnt)_14%,transparent),transparent_70%)]" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-9 py-12 text-center">
        <Link href={home} aria-label={`${businessName} home`}
          className="flex max-w-full flex-col items-center gap-5 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burnt">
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
          <span className="rounded-full bg-burnt/10 px-3 py-1 text-xs font-semibold tracking-wide text-burnt-dark">404 · Page not found</span>
          <h1 className="text-balance text-2xl font-semibold sm:text-3xl">We can&apos;t find that page</h1>
          <p className="max-w-md text-pretty text-base leading-relaxed text-muted">
            The link may be broken or the page may have moved. Try one of these instead.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href={home} className={buttonClasses({ variant: "brand", size: "cta" })}>Back to home</Link>
          <Link href={`${home}/services`} className={buttonClasses({ variant: "brand-outline", size: "cta" })}>Browse services</Link>
        </div>

        <nav aria-label="More pages" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-hairline pt-6 text-sm font-semibold">
          {[["About", "about"], ["Book now", "book"], ["Contact", "contact"]].map(([label, path]) => (
            <Link key={path} href={`${home}/${path}`}
              className="rounded text-body underline-offset-4 hover:text-burnt hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burnt">
              {label}
            </Link>
          ))}
        </nav>
      </main>

      <footer className="py-6 text-center text-xs text-muted">Powered by Fides</footer>
    </div>
  );
}
