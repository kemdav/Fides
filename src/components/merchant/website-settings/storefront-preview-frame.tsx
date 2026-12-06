"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  FeaturedServices,
  StorefrontAbout,
  StorefrontAboutPage,
  StorefrontFooter,
  StorefrontHeader,
  StorefrontHero,
} from "@/components/storefront";
import type { StorefrontAboutPageProps } from "@/components/storefront/storefront-about-page";
import type { ServiceCardData } from "@/components/storefront/service-card";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { StorefrontReviews } from "@/components/storefront/storefront-reviews";
import {
  getStorefrontTypographyStyle,
  STOREFRONT_GOOGLE_FONTS_HREF,
  tenantColorStyle,
} from "@/lib/brand-colors";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import type { PreviewServiceItem, WebsiteSettingsData } from "./types";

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
    name: "Facial treatment",
    durationMinutes: 50,
    priceCents: 95000,
    categoryName: "Skin care",
  },
];

const PREVIEW_SRC_DOC = "<!doctype html><html><head></head><body></body></html>";

function syncHeadStyles(iframeDoc: Document): void {
  const head = iframeDoc.head;
  if (!head) return;

  // Keep already-cloned nodes so stylesheets do not re-fetch and flash on updates.
  const existingHrefs = new Set(
    Array.from(head.querySelectorAll('link[rel="stylesheet"]')).map((el) =>
      el.getAttribute("href"),
    ),
  );
  const existingInline = new Set(
    Array.from(head.querySelectorAll("style")).map((el) => el.textContent ?? ""),
  );

  for (const node of Array.from(document.head.children)) {
    if (node.tagName === "LINK" && node.getAttribute("rel") === "stylesheet") {
      const href = node.getAttribute("href");
      if (href && !existingHrefs.has(href)) {
        const clone = iframeDoc.createElement("link");
        clone.rel = "stylesheet";
        clone.href = href;
        head.appendChild(clone);
        existingHrefs.add(href);
      }
    } else if (node.tagName === "STYLE") {
      const text = node.textContent ?? "";
      if (text && !existingInline.has(text)) {
        const clone = iframeDoc.createElement("style");
        clone.textContent = text;
        head.appendChild(clone);
        existingInline.add(text);
      }
    }
  }

  if (!existingHrefs.has(STOREFRONT_GOOGLE_FONTS_HREF)) {
    const fontLink = iframeDoc.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href = STOREFRONT_GOOGLE_FONTS_HREF;
    head.appendChild(fontLink);
  }

  if (!head.querySelector('style[data-preview-reset="true"]')) {
    const resetStyle = iframeDoc.createElement("style");
    resetStyle.setAttribute("data-preview-reset", "true");
    resetStyle.textContent = "html,body{margin:0;padding:0;overflow-x:hidden;}";
    head.appendChild(resetStyle);
  }

  iframeDoc.documentElement.className = document.documentElement.className;
  iframeDoc.body.className = document.body.className;
}

export type StorefrontPreviewData = Pick<WebsiteSettingsData,
  "businessName" | "subdomain" | "headline" | "supportingMessage" | "coverPhotoUrl" |
  "about" | "typography" | "mainColor" | "secondaryColor" | "accentColor" | "showFeaturedServices"
>;

type AboutPreviewData = Omit<StorefrontAboutPageProps, "businessName" | "contactHref" | "bookHref" | "coverPhotoUrl" | "aboutText"> & {
  logoUrl?: string;
};

export function getAboutPreviewData(data: WebsiteSettingsData): AboutPreviewData {
  return {
    content: data.aboutPage,
    logoUrl: data.logoUrl,
    address: [data.streetAddress, data.cityProvince, data.postalCode].filter(Boolean).join(", "),
    phone: data.phoneNumber,
    hoursMonFri: data.hoursMonFri,
    hoursSat: data.hoursSat,
    hoursSun: data.hoursSun,
    showOpeningHours: data.showOpeningHours,
  };
}

export function StorefrontLiveReplica({
  data,
  aboutPage,
  slug,
  services = [],
}: {
  data: StorefrontPreviewData;
  aboutPage?: AboutPreviewData;
  slug?: string;
  services?: PreviewServiceItem[];
}): React.JSX.Element {
  const resolvedSlug = slug?.trim() || data.subdomain.trim() || "bella-vita";
  const businessName = data.businessName.trim() || "Bella Vita Studio";
  const nav = getStorefrontNav(resolvedSlug);
  const bookHref = storefrontBookingLoginPath(resolvedSlug);
  const contactHref = `/${resolvedSlug}/contact`;
  const homeHref = `/${resolvedSlug}`;
  const activeHref = aboutPage ? `${homeHref}/about` : homeHref;

  const sourceServices =
    services.length > 0 ? services.slice(0, 3) : FALLBACK_PREVIEW_SERVICES;
  const serviceCards: ServiceCardData[] = sourceServices.map((svc) => ({
    name: svc.name,
    category: svc.categoryName?.trim() || "Service",
    categoryColor: "text-burnt",
    duration: `${svc.durationMinutes} min`,
    price: `₱${Math.round(svc.priceCents / 100).toLocaleString("en-PH")}`,
    imageSrc: svc.imageUrl ?? null,
    href: `/${resolvedSlug}/book?service=${encodeURIComponent(svc.id)}`,
  }));

  const heroHeading = data.headline || "A little time for yourself.";
  const heroSubtitle =
    data.supportingMessage ||
    "Thoughtful care, experienced specialists, and easy online booking. Choose a service and find a time that works for you.";
  const heroImageSrc =
    data.coverPhotoUrl || "/images/storefront/hero Image.png";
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
      className="pointer-events-none select-none flex min-h-dvh flex-col bg-powder text-ink"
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

      {aboutPage ? (
        <StorefrontAboutPage
          {...aboutPage}
          businessName={businessName}
          aboutText={data.about}
          coverPhotoUrl={data.coverPhotoUrl}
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
            imageAlt={`${businessName} booking on a mobile phone`}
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
            imageSrc={heroImageSrc}
            imageAlt={`About ${businessName}`}
          />
          {resolvedSlug === reviewsWorkspace && (
            <StorefrontReviews businessName={businessName} />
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

export function StorefrontPreviewFrame({
  data,
  slug,
  services = [],
  device,
  showAboutPage = false,
  displayHeight = 460,
  className = "",
}: {
  data: WebsiteSettingsData;
  slug?: string;
  services?: PreviewServiceItem[];
  device: "desktop" | "mobile";
  showAboutPage?: boolean;
  displayHeight?: number;
  className?: string;
}): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [containerSize, setContainerSize] = React.useState({ width: 0, height: 0 });
  const [mountNode, setMountNode] = React.useState<HTMLElement | null>(null);

  const virtualWidth = device === "mobile" ? 390 : 1280;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => setContainerSize({ width: el.clientWidth, height: el.clientHeight });
    const frameId = requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(frameId);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [device]);

  const attachFrame = React.useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || !doc.body) return;
    syncHeadStyles(doc);
    setMountNode(doc.body);
  }, []);

  React.useEffect(() => {
    const doc = iframeRef.current?.contentDocument;
    const frameId =
      doc?.readyState === "complete" ? requestAnimationFrame(attachFrame) : null;
    if (typeof MutationObserver === "undefined") {
      return () => {
        if (frameId !== null) cancelAnimationFrame(frameId);
      };
    }
    const observer = new MutationObserver(() => {
      const currentDoc = iframeRef.current?.contentDocument;
      if (currentDoc) syncHeadStyles(currentDoc);
    });
    observer.observe(document.head, { childList: true, subtree: false });
    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [attachFrame]);

  const fallbackScale = device === "mobile" ? 290 / 390 : 460 / 1280;
  const scale =
    containerSize.width > 0 ? Math.min(1, containerSize.width / virtualWidth) : fallbackScale;
  const viewportHeight = containerSize.height || displayHeight;
  const internalHeight = Math.max(400, Math.ceil(viewportHeight / scale));

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-xl border border-hairline bg-powder transition-all duration-200 ${className}`}
      style={{ height: displayHeight }}
    >
      <iframe
        ref={iframeRef}
        title="Website storefront preview"
        srcDoc={PREVIEW_SRC_DOC}
        onLoad={attachFrame}
        tabIndex={-1}
        className="absolute left-0 top-0 block border-0 bg-powder"
        style={{
          width: virtualWidth,
          height: internalHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      />
      {mountNode
        ? createPortal(
            <StorefrontLiveReplica
              data={data}
              slug={slug}
              services={services}
              aboutPage={showAboutPage ? getAboutPreviewData(data) : undefined}
            />,
            mountNode,
          )
        : null}
    </div>
  );
}
