import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui";

import type { JSX } from "react";
import type { AboutPageContent } from "@/lib/validations/website-settings";

export interface StorefrontAboutPageProps {
  businessName: string;
  contactHref?: string;
  bookHref?: string;
  content?: AboutPageContent;
  coverPhotoUrl?: string | null;
  aboutText?: string | null;
  address?: string | null;
  phone?: string | null;
  hoursMonFri?: string | null;
  hoursSat?: string | null;
  hoursSun?: string | null;
  showOpeningHours?: boolean;
}

const sectionLayout = "mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-12 lg:px-[90px] lg:py-16";
const sectionHeading = "font-display text-3xl leading-[1.1] text-ink sm:text-[32px]";
const bodyCopy = "whitespace-pre-wrap break-words text-sm/6 text-muted sm:text-base/7";

export function StorefrontAboutPage({
  businessName,
  contactHref = "#contact",
  bookHref = "#book",
  content,
  coverPhotoUrl,
  aboutText,
  address,
  phone,
  hoursMonFri,
  hoursSat,
  hoursSun,
  showOpeningHours = true,
}: StorefrontAboutPageProps): JSX.Element {
  const sections = [
    { title: "Our story", text: content?.story },
    { title: "Our mission", text: content?.mission },
    { title: "What you can expect", text: content?.expectations },
  ];

  return (
    <main className="flex-1">
      <section className="bg-powder">
        <div className={`${sectionLayout} grid items-center gap-8 ${coverPhotoUrl ? "lg:grid-cols-2 lg:gap-16" : ""}`}>
          <div className="min-w-0">
            <h1 className="break-words font-display text-3xl leading-[1.1] text-ink sm:text-[40px]">
              {content?.heading || `About ${businessName}`}
            </h1>
            {aboutText?.trim() && <p className={`mt-5 max-w-prose ${bodyCopy}`}>{aboutText}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href={bookHref} className={buttonClasses({ variant: "brand", size: "lg" })}>
                Book an appointment
              </Link>
              <Link href={contactHref} className={buttonClasses({ variant: "brand-outline", size: "lg" })}>
                Contact us
              </Link>
            </div>
          </div>
          {coverPhotoUrl && (
            <div className="relative aspect-[1.55/1] overflow-hidden rounded-lg">
              <Image
                src={coverPhotoUrl}
                alt=""
                fill
                className="object-cover"
                sizes="(min-width: 1024px) 50vw, 100vw"
              />
            </div>
          )}
        </div>
      </section>

      {sections.map(({ title, text }) => text?.trim() && (
        <section key={title} className="bg-white">
          <div className={`${sectionLayout} grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16`}>
            <h2 className={sectionHeading}>{title}</h2>
            <p className={bodyCopy}>{text}</p>
          </div>
        </section>
      ))}

      {(address || (showOpeningHours && hoursMonFri)) && (
        <section className="border-t border-hairline bg-powder">
          <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-12 lg:px-[90px] lg:py-16">
            <p className="text-xs font-bold uppercase tracking-wider text-burnt">
              Visit us
            </p>
            <h2 className="mt-3 font-display text-3xl leading-[1.1] text-ink sm:text-[32px]">
              Location & hours
            </h2>
            <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {address && (
                <div>
                  <span className="block h-px w-10 bg-burnt" />
                  <h3 className="mt-4 text-base font-semibold text-ink">
                    Our location
                  </h3>
                  <p className="mt-3 text-sm/6 text-muted">{address}</p>
                  {phone && (
                    <p className="mt-1 text-sm/6 font-medium text-burnt">
                      {phone}
                    </p>
                  )}
                </div>
              )}
              {showOpeningHours && hoursMonFri && (
                <div>
                  <span className="block h-px w-10 bg-burnt" />
                  <h3 className="mt-4 text-base font-semibold text-ink">
                    Business hours
                  </h3>
                  <div className="mt-3 space-y-1 text-sm/6 text-muted">
                    <p>
                      <span className="font-medium text-ink">Mon – Fri:</span>{" "}
                      {hoursMonFri}
                    </p>
                    {hoursSat && (
                      <p>
                        <span className="font-medium text-ink">Saturday:</span>{" "}
                        {hoursSat}
                      </p>
                    )}
                    {hoursSun && (
                      <p>
                        <span className="font-medium text-ink">Sunday:</span>{" "}
                        {hoursSun}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

    </main>
  );
}
