import Image from "next/image";
import Link from "next/link";
import type { JSX } from "react";
import { buttonClasses } from "@/components/ui";

export function StorefrontAboutHero({
  businessName,
  heading,
  description,
  photoUrl,
  photoAlt = "",
  bookHref,
}: {
  businessName: string;
  heading?: string;
  description?: string | null;
  photoUrl?: string | null;
  photoAlt?: string;
  bookHref: string;
}): JSX.Element {
  return (
    <section aria-labelledby="about-heading" className="border-b border-hairline bg-powder">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 sm:px-8 sm:py-14 lg:px-[90px] lg:py-16">
        <div className="mx-auto w-full max-w-3xl text-center">
          {heading && (
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-burnt wrap-anywhere">
              About {businessName}
            </p>
          )}
          <h1 id="about-heading" className="font-display text-4xl leading-[1.05] text-ink wrap-anywhere sm:text-5xl lg:text-6xl">
            {heading || `About ${businessName}`}
          </h1>
          {description?.trim() && (
            <p className="mx-auto mt-5 max-w-2xl whitespace-pre-wrap text-sm/6 text-muted wrap-anywhere sm:text-base/7">
              {description}
            </p>
          )}
          <Link href={bookHref} className={buttonClasses({ variant: "brand", size: "lg", className: "mt-6" })}>
            Book an appointment
          </Link>
        </div>
        {photoUrl && (
          <div className="relative aspect-[1.55/1] w-full overflow-hidden rounded-xl sm:aspect-[2.5/1]">
            <Image
              src={photoUrl}
              alt={photoAlt}
              fill
              unoptimized
              loading="eager"
              sizes="(min-width: 1440px) 1260px, 100vw"
              className="object-cover"
            />
          </div>
        )}
      </div>
    </section>
  );
}
