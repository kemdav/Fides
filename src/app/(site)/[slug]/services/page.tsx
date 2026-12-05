import type { Metadata } from "next";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { notFound } from "next/navigation";
import {
  StorefrontHeader,
  StorefrontFooter,
  ServicesList,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { ALL_SERVICES } from "@/components/storefront/storefront-data";
import {
  getStorefrontServicesData,
  toStorefrontPackageCard,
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
  const data = await getStorefrontServicesData(slug);

  if (!data) {
    notFound();
  }

  const { tenant, services: dbServices, packages: dbPackages } = data;

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);

  // Map DB services & packages to card format, fall back to demo data only if catalog is empty
  const hasCatalog = dbServices.length > 0 || dbPackages.length > 0;
  const services = hasCatalog
    ? dbServices.map((s) => toStorefrontServiceCard(s, slug))
    : ALL_SERVICES.map((service) => ({
        ...service,
        href: `/${slug}/book?service=${encodeURIComponent(service.name)}`,
      }));
  const packages = dbPackages.map((p) => toStorefrontPackageCard(p, slug));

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
          packages={packages}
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
