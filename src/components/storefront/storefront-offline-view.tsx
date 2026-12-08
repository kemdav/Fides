import Link from "next/link";
import type { JSX } from "react";
import { CustomerTenantLogo } from "@/components/customer/customer-tenant-logo";

export function StorefrontOfflineView({ businessName }: { businessName: string }): JSX.Element {
  return (
    <main className="grid min-h-dvh place-items-center bg-powder px-5 py-8 text-ink sm:px-8 sm:py-12">
      <div className="w-full max-w-5xl">
        <section
          aria-labelledby="storefront-offline-title"
          className="grid overflow-hidden rounded-3xl border border-hairline bg-white shadow-card md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        >
          <div
            aria-hidden="true"
            className="relative isolate grid min-h-36 place-items-center overflow-hidden border-b border-burnt/15 bg-brand-secondary md:order-last md:min-h-96 md:border-b-0 md:border-l"
          >
            <span className="absolute size-44 rounded-full border border-burnt/20 md:size-64" />
            <span className="absolute size-64 rounded-full border border-burnt/15 md:size-88" />
            <span className="absolute size-84 rounded-full border border-burnt/10 md:size-112" />
            <CustomerTenantLogo display />
          </div>

          <div className="flex min-w-0 flex-col justify-center px-6 py-9 sm:px-10 sm:py-12 lg:p-14">
            <p className="wrap-break-word text-sm font-semibold text-burnt">{businessName}</p>
            <h1
              id="storefront-offline-title"
              className="mt-3 text-balance font-display text-4xl leading-tight sm:text-5xl"
            >
              We’ll be back soon
            </h1>
            <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-body">
              We’re updating our online storefront. Online booking is temporarily unavailable.
            </p>
            <p className="mt-6 max-w-md border-t border-hairline pt-5 text-sm leading-relaxed text-muted">
              Please check back soon or contact the business directly for help.
            </p>
          </div>
        </section>

        <footer className="mt-5 text-center text-xs text-muted">Powered by Fides</footer>
      </div>
    </main>
  );
}

export function StorefrontPreviewBanner({ slug }: { slug: string }): JSX.Element {
  return (
    <div
      role="status"
      className="border-b border-warn-fg/20 bg-warn-bg px-4 py-2.5 text-xs text-warn-fg"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          Preview mode · Your storefront is currently offline to public visitors.
        </span>
        <Link
          href={`/${encodeURIComponent(slug)}/dashboard/settings/website`}
          className="font-semibold underline underline-offset-4 hover:opacity-80"
        >
          Manage visibility
        </Link>
      </div>
    </div>
  );
}
