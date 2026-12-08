"use client";

import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui";
import { AboutPreviewPlaceholder } from "./about-preview-placeholder";
import { StorefrontAboutHero } from "./storefront-about-hero";
import { useScrollAnimation, useStaggeredAnimation } from "@/lib/hooks/use-scroll-animation";

import type { JSX, ReactNode } from "react";
import { ABOUT_EXPECTATION_COUNT } from "@/lib/validations/website-settings";
import type { AboutPageContent } from "@/lib/validations/website-settings";

export interface StorefrontAboutPageProps {
  businessName: string;
  contactHref?: string;
  bookHref?: string;
  content?: AboutPageContent;
  logoUrl?: string | null;
  logoInitials?: string;
  aboutText?: string | null;
  address?: string | null;
  phone?: string | null;
  hoursMonFri?: string | null;
  hoursSat?: string | null;
  hoursSun?: string | null;
  showOpeningHours?: boolean;
  showPlaceholders?: boolean;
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
  logoUrl,
  logoInitials,
  aboutText,
  address,
  phone,
  hoursMonFri,
  hoursSat,
  hoursSun,
  showOpeningHours = true,
  showPlaceholders = false,
}: StorefrontAboutPageProps): JSX.Element {
  const storySection = useScrollAnimation({ threshold: 0.1 });
  const missionSection = useScrollAnimation({ threshold: 0.1 });
  const expectationsSection = useScrollAnimation({ threshold: 0.1 });
  const locationSection = useScrollAnimation({ threshold: 0.1 });
  const closingSection = useScrollAnimation({ threshold: 0.2 });

  const missionPhoto = content?.missionPhotoUrl;
  const cards = Array.from({ length: ABOUT_EXPECTATION_COUNT }, (_, index) => {
    const card = content?.expectationCards?.[index];
    return { title: card?.title.trim(), description: card?.description.trim(), index };
  }).filter(({ title, description }) => showPlaceholders || title || description);
  const hasHours = showOpeningHours && Boolean(hoursMonFri);

  return (
    <main className="flex-1">
      <StorefrontAboutHero
        businessName={businessName}
        heading={content?.heading}
        description={aboutText}
        logoUrl={logoUrl}
        logoInitials={logoInitials}
        bookHref={bookHref}
        showPlaceholders={showPlaceholders}
      />

      {(showPlaceholders || content?.storyHeading || content?.story) && (
        <section 
          ref={storySection.ref as React.RefObject<HTMLElement>}
          className="bg-white"
          style={{
            opacity: storySection.isVisible ? 1 : 0,
            transform: storySection.isVisible ? "translateY(0)" : "translateY(30px)",
            transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
          }}
        >
          <div className={`${sectionLayout} grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16`}>
            <SectionIntro label="Our story" heading={content?.storyHeading} />
            {content?.story?.trim()
              ? <p className={bodyCopy}>{content.story}</p>
              : showPlaceholders && <AboutPreviewPlaceholder label="Your business story" />}
          </div>
        </section>
      )}

      {(showPlaceholders || content?.missionHeading || content?.mission || missionPhoto) && (
        <section 
          ref={missionSection.ref as React.RefObject<HTMLElement>}
          className="bg-powder"
          style={{
            opacity: missionSection.isVisible ? 1 : 0,
            transform: missionSection.isVisible ? "translateY(0)" : "translateY(30px)",
            transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
          }}
        >
          <div className={`${sectionLayout} grid items-center gap-8 ${missionPhoto || showPlaceholders ? "lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16" : ""}`}>
            {missionPhoto ? (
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
            ) : showPlaceholders && (
              <AboutPreviewPlaceholder label="Your mission photo" photo className="aspect-[1.35/1]" />
            )}
            <SectionIntro label="Our mission" heading={content?.missionHeading}>
              {content?.mission?.trim()
                ? <p className={`mt-5 ${bodyCopy}`}>{content.mission}</p>
                : showPlaceholders && <AboutPreviewPlaceholder label="Your mission statement" className="mt-5" />}
            </SectionIntro>
          </div>
        </section>
      )}

      {(content?.expectationsHeading || content?.expectations || cards.length > 0) && (
        <section 
          ref={expectationsSection.ref as React.RefObject<HTMLElement>}
          className="bg-white"
          style={{
            opacity: expectationsSection.isVisible ? 1 : 0,
            transform: expectationsSection.isVisible ? "translateY(0)" : "translateY(30px)",
            transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
          }}
        >
          <div className={sectionLayout}>
            <SectionIntro label="Your time with us" heading={content?.expectationsHeading || `What you can expect at ${businessName}`}>
              {content?.expectations?.trim()
                ? <p className={`mt-5 max-w-prose ${bodyCopy}`}>{content.expectations}</p>
                : showPlaceholders && <AboutPreviewPlaceholder label="Your expectations introduction" className="mt-5 max-w-prose" />}
            </SectionIntro>
            {cards.length > 0 && (
              <div className="mt-6 grid gap-6 sm:grid-cols-3">
                {cards.map(({ title, description, index }) => !title && !description ? (
                  <AboutPreviewPlaceholder key={index} label={`Expectation ${index + 1}`} />
                ) : (
                  <ExpectationCard 
                    key={index} 
                    title={title} 
                    description={description} 
                    index={index}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {(showPlaceholders || address || hasHours) && (
        <section 
          ref={locationSection.ref as React.RefObject<HTMLElement>}
          className="border-t border-hairline bg-powder"
          style={{
            opacity: locationSection.isVisible ? 1 : 0,
            transform: locationSection.isVisible ? "translateY(0)" : "translateY(30px)",
            transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
          }}
        >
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
              {hasHours && (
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
              {showPlaceholders && !address && <AboutPreviewPlaceholder label="Your business address" />}
              {showPlaceholders && showOpeningHours && !hasHours && <AboutPreviewPlaceholder label="Your opening hours" />}
            </div>
          </div>
        </section>
      )}

      <section 
        ref={closingSection.ref as React.RefObject<HTMLElement>}
        className="bg-white"
        style={{
          opacity: closingSection.isVisible ? 1 : 0,
          transform: closingSection.isVisible ? "translateY(0)" : "translateY(30px)",
          transition: "opacity 0.8s ease-out, transform 0.8s ease-out",
        }}
      >
        <div className={`${sectionLayout} flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between`}>
          {(content?.closingHeading || content?.closingMessage) && (
            <div className="min-w-0">
              {content.closingHeading && <h2 className={`${sectionHeading} break-words`}>{content.closingHeading}</h2>}
              {content.closingMessage && <p className={`mt-3 max-w-md ${bodyCopy}`}>{content.closingMessage}</p>}
            </div>
          )}
          {showPlaceholders && !content?.closingHeading && !content?.closingMessage && (
            <AboutPreviewPlaceholder label="Your closing message" />
          )}
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link 
              href={contactHref} 
              className={buttonClasses({ variant: "brand-outline", size: "lg" }) + " transition-transform duration-300 hover:scale-105"}
            >
              Contact us
            </Link>
            <Link 
              href={bookHref} 
              className={buttonClasses({ variant: "brand", size: "lg" }) + " transition-transform duration-300 hover:scale-105"}
            >
              Book an appointment
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function ExpectationCard({ title, description, index }: { title?: string; description?: string; index: number }): JSX.Element {
  const { ref, isVisible, delay } = useStaggeredAnimation(index, { threshold: 0.3, triggerOnce: false });
  const bodyCopy = "whitespace-pre-wrap break-words text-sm/6 text-muted sm:text-base/7";

  return (
    <div 
      ref={ref as React.RefObject<HTMLDivElement>}
      className="min-w-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(20px)",
        transition: `opacity 0.6s ease-out ${delay}ms, transform 0.6s ease-out ${delay}ms`,
      }}
    >
      <span className="block h-px w-10 bg-burnt" />
      {title && <h3 className="mt-4 break-words text-base font-semibold text-ink">{title}</h3>}
      {description && <p className={`mt-3 ${bodyCopy}`}>{description}</p>}
    </div>
  );
}
