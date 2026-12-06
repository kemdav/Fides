import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui";

import type { JSX, ReactNode } from "react";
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

function SectionIntro({ label, heading, children }: {
  label: string;
  heading?: string;
  children?: ReactNode;
}): JSX.Element {
  return (
    <div className="min-w-0">
      {heading ? (
        <>
          <p className="text-xs font-bold uppercase tracking-wider text-burnt">{label}</p>
          <h2 className={`mt-3 ${sectionHeading} whitespace-pre-line break-words`}>{heading}</h2>
        </>
      ) : (
        <h2 className={sectionHeading}>{label}</h2>
      )}
      {children}
    </div>
  );
}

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
  const heroPhoto = content?.heroPhotoUrl || coverPhotoUrl;
  const missionPhoto = content?.missionPhotoUrl;
  const cards = content?.expectationCards?.filter(({ title, description }) => title || description) ?? [];

  return (
    <main className="flex-1">
      <section className="bg-powder">
        <div className={`${sectionLayout} grid items-center gap-8 ${heroPhoto ? "lg:grid-cols-2 lg:gap-16" : ""}`}>
          <div className="min-w-0">
            {content?.heading && (
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-burnt">About {businessName}</p>
            )}
            <h1 className="max-w-[430px] break-words font-display text-3xl leading-[1.1] text-ink sm:text-[40px]">
              {content?.heading || `About ${businessName}`}
            </h1>
            {aboutText?.trim() && <p className={`mt-5 max-w-prose ${bodyCopy}`}>{aboutText}</p>}
            <Link href={bookHref} className={buttonClasses({ variant: "brand", size: "lg", className: "mt-6" })}>
              Book an appointment
            </Link>
          </div>
          {heroPhoto && (
            <div className="relative aspect-[1.55/1] overflow-hidden rounded-lg">
              <Image
                src={heroPhoto}
                alt={content?.heroPhotoAlt ?? ""}
                fill
                unoptimized
                className="object-cover"
                sizes="(min-width: 1024px) 50vw, 100vw"
              />
            </div>
          )}
        </div>
      </section>

      {(content?.storyHeading || content?.story) && (
        <section className="bg-white">
          <div className={`${sectionLayout} grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16`}>
            <SectionIntro label="Our story" heading={content.storyHeading} />
            {content.story && <p className={bodyCopy}>{content.story}</p>}
          </div>
        </section>
      )}

      {(content?.missionHeading || content?.mission || missionPhoto) && (
        <section className="bg-powder">
          <div className={`${sectionLayout} grid items-center gap-8 ${missionPhoto ? "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16" : ""}`}>
            {missionPhoto && (
              <div className="relative aspect-[1.35/1] overflow-hidden rounded-lg">
                <Image
                  src={missionPhoto}
                  alt={content?.missionPhotoAlt ?? ""}
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="(min-width: 1024px) 40vw, 100vw"
                />
              </div>
            )}
            <SectionIntro label="Our mission" heading={content?.missionHeading}>
              {content?.mission && <p className={`mt-5 ${bodyCopy}`}>{content.mission}</p>}
            </SectionIntro>
          </div>
        </section>
      )}

      {(content?.expectationsHeading || content?.expectations || cards.length > 0) && (
        <section className="bg-white">
          <div className={sectionLayout}>
            <SectionIntro label="Your time with us" heading={content?.expectationsHeading || `What you can expect at ${businessName}`}>
              {content?.expectations && <p className={`mt-5 max-w-prose ${bodyCopy}`}>{content.expectations}</p>}
            </SectionIntro>
            {cards.length > 0 && (
              <div className="mt-6 grid gap-6 sm:grid-cols-3">
                {cards.map(({ title, description }, index) => (
                  <div key={index} className="min-w-0">
                    <span className="block h-px w-10 bg-burnt" />
                    {title && <h3 className="mt-4 break-words text-base font-semibold text-ink">{title}</h3>}
                    {description && <p className={`mt-3 ${bodyCopy}`}>{description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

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

      <section className="bg-white">
        <div className={`${sectionLayout} flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between`}>
          {(content?.closingHeading || content?.closingMessage) && (
            <div className="min-w-0">
              {content.closingHeading && <h2 className={`${sectionHeading} break-words`}>{content.closingHeading}</h2>}
              {content.closingMessage && <p className={`mt-3 max-w-md ${bodyCopy}`}>{content.closingMessage}</p>}
            </div>
          )}
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href={contactHref} className={buttonClasses({ variant: "brand-outline", size: "lg" })}>
              Contact us
            </Link>
            <Link href={bookHref} className={buttonClasses({ variant: "brand", size: "lg" })}>
              Book an appointment
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
