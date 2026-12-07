import Image from "next/image";
import Link from "next/link";
import type { JSX } from "react";
import { buttonClasses } from "@/components/ui";
import { getStorefrontInitials } from "@/lib/utils";
import { AboutPreviewPlaceholder } from "./about-preview-placeholder";

export function StorefrontAboutHero({
  businessName,
  heading,
  description,
  logoUrl,
  logoInitials,
  bookHref,
  showPlaceholders = false,
}: {
  businessName: string;
  heading?: string;
  description?: string | null;
  logoUrl?: string | null;
  logoInitials?: string;
  bookHref: string;
  showPlaceholders?: boolean;
}): JSX.Element {
  const displayInitials = logoInitials?.trim() || getStorefrontInitials(businessName);

  return (
    <section aria-labelledby="about-heading" className="border-b border-hairline bg-powder">
      <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16 lg:px-[90px] lg:py-18">
        <div className="min-w-0 max-w-2xl">
          <p className="mb-4 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-burnt">
            <span aria-hidden="true" className="h-px w-7 bg-burnt" />
            About us
          </p>
          <h1 id="about-heading" className="font-display text-4xl leading-[1.04] text-ink wrap-anywhere sm:text-5xl lg:text-6xl">
            {heading?.trim() || businessName}
          </h1>
          {description?.trim() ? (
            <p className="mt-5 max-w-xl whitespace-pre-wrap text-sm/7 text-muted wrap-anywhere sm:text-base/8">
              {description}
            </p>
          ) : showPlaceholders && (
            <AboutPreviewPlaceholder label="Your business introduction" className="mt-5 max-w-sm" />
          )}
          <Link href={bookHref} className={buttonClasses({ variant: "brand", size: "lg", className: "mt-7" })}>
            Book an appointment
          </Link>
        </div>

        <div className="relative isolate grid min-h-52 place-items-center overflow-hidden rounded-3xl border-2 border-burnt/45 bg-linear-to-br from-white to-mist p-8 sm:min-h-64 lg:aspect-[5/4]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-14 size-48 rounded-full border border-burnt/20 sm:size-64" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-14 size-56 rounded-full border border-burnt/20 sm:size-72" />
          <div className="relative grid size-28 place-items-center rounded-full border border-burnt/25 bg-powder p-2 shadow-card sm:size-36 lg:size-44">
            <div className="relative grid size-full place-items-center overflow-hidden rounded-full border border-hairline bg-white">
              {logoUrl ? (
                <Image src={logoUrl} alt={`${businessName} logo`} fill unoptimized className="object-contain p-4 sm:p-5" />
              ) : (
                <span className="font-display text-3xl leading-none tracking-tight text-burnt sm:text-4xl lg:text-5xl" aria-label={businessName}>
                  {displayInitials}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
