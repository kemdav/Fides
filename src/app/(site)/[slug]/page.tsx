import type { Metadata } from "next";
import { storefrontBookPath } from "@/lib/tenant/login-path";
import { toStorefrontReviewItem } from "@/features/reviews";
import { StorefrontReviews } from "@/components/storefront/storefront-reviews";
import {
  StorefrontHeader,
  StorefrontHero,
  FeaturedServices,
  StorefrontAbout,
  StorefrontFooter,
  ConciergeLauncher,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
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
  if (!data) return { robots: { index: false, follow: false } };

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
  const data = await getStorefrontHomeData(slug, true);

  if (!data) {
    return null;
  }

  const { tenant, featuredServices } = data;

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);

  const services = featuredServices.map((service) => toStorefrontServiceCard(service, slug));

  const heroHeading = tenant.headline || "A little time for yourself.";
  const heroSubtitle =
    tenant.supportingMessage ||
    "Thoughtful care, experienced specialists, and easy online booking. Choose a service and find a time that works for you.";
  const heroImageSrc = tenant.coverPhotoUrl?.trim();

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
        bookHref={storefrontBookPath(slug)}
      />

      <main className="flex-1">
        <StorefrontHero
          heading={heroHeading}
          subtitle={heroSubtitle}
          ctaLabel="Book an appointment"
          ctaHref={storefrontBookPath(slug)}
          imageSrc={heroImageSrc}
          imageAlt=""
        />

        {tenant.showFeaturedServices && services.length > 0 && (
          <FeaturedServices
            services={services}
            viewAllHref={`/${slug}/services`}
          />
        )}

        <StorefrontAbout
          businessName={businessName}
          description={aboutDescription}
          ctaHref={`/${slug}/about`}
          imageSrc={tenant.homepageAboutPhotoUrl || heroImageSrc}
          imageAlt={`About ${businessName}`}
        />
        <StorefrontReviews
          businessName={businessName}
          display={tenant.reviewDisplay}
          initialReviews={data.reviews.reviews.map(toStorefrontReviewItem)}
          summary={data.reviews.summary}
        />
      </main>

      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}`}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookPath(slug)}
      />

      {tenant.aiConciergeEnabled ? (
        <ConciergeLauncher
          businessName={businessName}
          contactHref={`/${slug}/contact`}
          services={services.map((service, index) => ({
            id: featuredServices[index]?.id ?? service.href,
            name: service.name,
            category: service.category,
            duration: service.duration,
            price: service.price,
            bookHref: service.href,
          }))}
        />
      ) : null}
    </div>
  );
}
