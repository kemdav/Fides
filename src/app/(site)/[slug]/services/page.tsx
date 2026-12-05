import type { Metadata } from "next";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { notFound } from "next/navigation";
import {
  StorefrontHeader,
  StorefrontFooter,
  ServicesList,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import {
  getStorefrontServicesData,
  toStorefrontServiceCard,
} from "@/lib/storefront";

interface ServicesPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ServicesPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getStorefrontServicesData(slug);
  if (!data) return { robots: { index: false, follow: false } };

  const businessName =
    data?.tenant.displayName?.trim() || data?.tenant.name || "Storefront";

  return {
    title: `${businessName} – Services`,
    description: `Browse all services offered by ${businessName}`,
    openGraph: {
      title: `${businessName} – Services`,
      description: `Browse all services offered by ${businessName}`,
      type: "website",
    },
  };
}

export default async function ServicesPage({ params }: ServicesPageProps) {
  const { slug } = await params;
  const data = await getStorefrontServicesData(slug, true);

  if (!data) {
    notFound();
  }

  const { tenant, categories, services: dbServices } = data;

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);

  const services = dbServices.map((service) => toStorefrontServiceCard(service, slug));

  return (
    <>
      <StorefrontHeader
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}/services`}
        contactHref={`/${slug}/contact`}
        homeHref={`/${slug}`}
        bookHref={storefrontBookingLoginPath(slug)}
      />

      <main className="flex flex-1 bg-powder">
        <ServicesList
          services={services}
          categories={categories}
          contactHref={`/${slug}/contact`}
        />
      </main>

      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}/services`}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookingLoginPath(slug)}
      />
    </>
  );
}
