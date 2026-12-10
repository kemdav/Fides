"use client";

import type * as React from "react";
import {
  FeaturedServices,
  StorefrontAbout,
  StorefrontAboutPage,
  StorefrontContactPage,
  StorefrontFooter,
  StorefrontHeader,
  StorefrontHero,
} from "@/components/storefront";
import type { ServiceCardData } from "@/components/storefront/service-card";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { StorefrontReviews } from "@/components/storefront/storefront-reviews";
import {
  getStorefrontTypographyStyle,
  tenantColorStyle,
} from "@/lib/brand-colors";
import { getServicePhotoFallback } from "@/lib/service-photo-fallback";
import { storefrontBookPath } from "@/lib/tenant/login-path";
import type { PreviewServiceItem } from "./types";
import type { WebsitePreviewSnapshot } from "./website-preview-session";

const FALLBACK_PREVIEW_SERVICES: PreviewServiceItem[] = [
  {
    id: "fallback-1",
    name: "Signature haircut",
    durationMinutes: 45,
    priceCents: 65000,
    categoryName: "Hair care",
  },
  {
    id: "fallback-2",
    name: "Wellness massage",
    durationMinutes: 60,
    priceCents: 120000,
    categoryName: "Body & spa",
  },
  {
    id: "fallback-3",
    name: "Hydra facial treatment",
    durationMinutes: 50,
    priceCents: 95000,
    categoryName: "Skin care",
  },
];

export function StorefrontLiveReplica({
  data,
  page,
  aboutPage,
  slug,
  services = [],
  embedded = false,
}: WebsitePreviewSnapshot & { embedded?: boolean }): React.JSX.Element {
  const resolvedSlug = slug?.trim() || data.subdomain.trim() || "bella-vita";
  const businessName = data.businessName.trim() || "Bella Vita Studio";
  const nav = getStorefrontNav(resolvedSlug);
  const bookHref = storefrontBookPath(resolvedSlug);
  const contactHref = `/${resolvedSlug}/contact`;
  const homeHref = `/${resolvedSlug}`;
  const activeHref = page === "about" ? `${homeHref}/about` : page === "contact" ? contactHref : homeHref;

  const sourceServices =
    services.length > 0 ? services.slice(0, 3) : FALLBACK_PREVIEW_SERVICES;
  const serviceCards: ServiceCardData[] = sourceServices.map((svc) => ({
    name: svc.name,
    category: svc.categoryName?.trim() || "Service",
    categoryColor: "text-burnt",
    duration: `${svc.durationMinutes} min`,
    price: `₱${Math.round(svc.priceCents / 100).toLocaleString("en-PH")}`,
    imageSrc: svc.imageUrl ?? null,
    fallbackImageSrc: getServicePhotoFallback(resolvedSlug, svc.name),
    href: `/${resolvedSlug}/book?service=${encodeURIComponent(svc.id)}`,
  }));

  const heroHeading = data.headline || "A little time for yourself.";
  const heroSubtitle =
    data.supportingMessage ||
    "Thoughtful care, experienced specialists, and easy online booking. Choose a service and find a time that works for you.";
  const heroImageSrc = data.coverPhotoUrl?.trim();
  const aboutDescription =
    data.about ||
    "Our mission is simple: to create a warm, welcoming space where everyone can find a little time for themselves.";

  const brandingStyle: React.CSSProperties = {
    ...getStorefrontTypographyStyle(data.typography),
    ...tenantColorStyle(
      data.mainColor,
      data.secondaryColor,
      data.accentColor,
    ),
  };

  return (
    <div
      aria-hidden="true"
      onClickCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`pointer-events-none select-none flex flex-col bg-powder text-ink ${embedded ? "" : "min-h-dvh"}`}
      style={brandingStyle}
    >
      <StorefrontHeader
        businessName={businessName}
        logoUrl={aboutPage?.logoUrl}
        navLinks={nav}
        activeHref={activeHref}
        contactHref={contactHref}
        homeHref={homeHref}
        bookHref={bookHref}
      />

      {page === "contact" ? (
        <StorefrontContactPage
          tenantId="website-preview"
          tenantSlug={resolvedSlug}
          businessName={businessName}
          email={data.businessEmail || null}
          phone={data.phoneNumber || null}
          address={[data.streetAddress, data.cityProvince, data.postalCode].filter(Boolean).join(", ") || null}
          hoursMonFri={data.hoursMonFri}
          hoursSat={data.hoursSat}
          hoursSun={data.hoursSun}
          contactPage={data.contactPage}
          servicesHref={`/${resolvedSlug}/services`}
          bookingHref={bookHref}
        />
      ) : page === "about" && aboutPage ? (
        <StorefrontAboutPage
          {...aboutPage}
          showPlaceholders
          businessName={businessName}
          aboutText={data.about}
          contactHref={contactHref}
          bookHref={bookHref}
        />
      ) : (
        <main className="flex-1">
          <StorefrontHero
            heading={heroHeading}
            subtitle={heroSubtitle}
            ctaLabel="Book an appointment"
            ctaHref={bookHref}
            imageSrc={heroImageSrc}
            imageAlt=""
            showImagePlaceholder
          />

          {data.showFeaturedServices && serviceCards.length > 0 && (
            <FeaturedServices
              services={serviceCards}
              viewAllHref={`/${resolvedSlug}/services`}
            />
          )}

          <StorefrontAbout
            businessName={businessName}
            description={aboutDescription}
            ctaHref={`/${resolvedSlug}/about`}
            imageSrc={data.homepageAboutPhotoUrl || heroImageSrc}
            imageAlt={`About ${businessName}`}
          />
          {resolvedSlug === reviewsWorkspace && (
            <StorefrontReviews businessName={businessName} display={data.reviewDisplay} preview />
          )}
        </main>
      )}

      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={activeHref}
        contactHref={contactHref}
        bookHref={bookHref}
      />
    </div>
  );
}
