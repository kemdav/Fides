import type { Metadata } from "next";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { notFound } from "next/navigation";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { StorefrontReviews } from "@/components/storefront/storefront-reviews";
import {
  StorefrontHeader,
  StorefrontHero,
  FeaturedServices,
  StorefrontAbout,
  StorefrontFooter,
  ConciergeLauncher,
} from "@/components/storefront";
import {
  getStorefrontNav,
  ALL_SERVICES,
} from "@/components/storefront/storefront-data";
import {
  getStorefrontHomeData,
  toStorefrontServiceCard,
} from "@/lib/storefront";

interface StorefrontPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: StorefrontPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getStorefrontHomeData(slug);
  const tenant = data?.tenant;
  const businessName =
    tenant?.displayName?.trim() || tenant?.name || "Storefront";

  const title = tenant?.pageTitle?.trim() || `${businessName} – Home`;
  const description =
    tenant?.metaDescription?.trim() ||
    tenant?.supportingMessage?.trim() ||
    `Browse and book services at ${businessName}`;
  const allowIndexing = tenant?.allowIndexing ?? true;
  const socialTitle = tenant?.socialTitle?.trim() || title;
  const socialDescription = tenant?.socialDescription?.trim() || description;
  const socialImage =
    tenant?.socialImageUrl?.trim() || tenant?.coverPhotoUrl?.trim() || null;

  return {
    title,
    description,
    robots: { index: allowIndexing, follow: allowIndexing },
    openGraph: {
      title: socialTitle,
      description: socialDescription,
      type: "website",
      ...(socialImage ? { images: [{ url: socialImage }] } : {}),
    },
  };
}

export default async function StorefrontPage({ params }: StorefrontPageProps) {
  const { slug } = await params;
  const data = await getStorefrontHomeData(slug);

  if (!data) {
    notFound();
  }

  const { tenant, featuredServices } = data;

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);

  // Map DB services to card format, fall back to demo data if no services exist
  const services =
    featuredServices.length > 0
      ? featuredServices.map((s) => toStorefrontServiceCard(s, slug))
      : ALL_SERVICES.slice(0, 3).map((service) => ({
          ...service,
          href: `/${slug}/book?service=${encodeURIComponent(service.name)}`,
        }));

  const heroHeading = tenant.headline || "A little time for yourself.";
  const heroSubtitle =
    tenant.supportingMessage ||
    "Thoughtful care, experienced specialists, and easy online booking. Choose a service and find a time that works for you.";
  const heroImageSrc =
    tenant.coverPhotoUrl || "/images/storefront/hero Image.png";

  const aboutDescription =
    tenant.about ||
    "Our mission is simple: to create a warm, welcoming space where everyone can find a little time for themselves.";

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink">

      <StorefrontHeader
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}`}
        contactHref={`/${slug}/contact`}
        homeHref={`/${slug}`}
        bookHref={storefrontBookingLoginPath(slug)}
      />

      <main className="flex-1">
        <StorefrontHero
          heading={heroHeading}
          subtitle={heroSubtitle}
          ctaLabel="Book an appointment"
          ctaHref={storefrontBookingLoginPath(slug)}
          imageSrc={heroImageSrc}
          imageAlt={`${businessName} booking on a mobile phone`}
        />

        {tenant.showFeaturedServices && (
          <FeaturedServices
            services={services}
            viewAllHref={`/${slug}/services`}
          />
        )}

        <StorefrontAbout
          businessName={businessName}
          description={aboutDescription}
          ctaHref={`/${slug}/about`}
          imageSrc={heroImageSrc}
          imageAlt={`About ${businessName}`}
        />
        {slug === reviewsWorkspace && <StorefrontReviews businessName={businessName} />}
      </main>

      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}`}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookingLoginPath(slug)}
      />

      <ConciergeLauncher
        businessName={businessName}
        contactHref={`/${slug}/contact`}
        services={services.map((service) => ({
          id: service.href,
          name: service.name,
          category: service.category,
          duration: service.duration,
          price: service.price,
          bookHref: service.href,
        }))}
      />
    </div>
  );
}
