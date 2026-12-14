import type { Metadata } from "next";
import { storefrontBookPath } from "@/lib/tenant/login-path";
import {
  ConciergeLauncher,
  StorefrontHeader,
  StorefrontFooter,
  ServicesList,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import {
  getStorefrontServicesData,
  toStorefrontPackageCard,
  toStorefrontServiceCard,
} from "@/lib/storefront";
import { storefrontRobots } from "@/lib/storefront/visibility";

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
    robots: storefrontRobots(data.tenant.allowIndexing),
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
    return null;
  }

  const { tenant, categories, services: dbServices, packages: dbPackages } = data;

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);

  const services = dbServices.map((service) =>
    toStorefrontServiceCard(service, slug)
  );
  const packages = dbPackages.map((pkg) => toStorefrontPackageCard(pkg, slug));

  return (
    <>
      <StorefrontHeader
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}/services`}
        contactHref={`/${slug}/contact`}
        homeHref={`/${slug}`}
        bookHref={storefrontBookPath(slug)}
      />

      <main className="flex flex-1 bg-powder">
        <ServicesList
          services={services}
          packages={packages}
          categories={categories}
          contactHref={`/${slug}/contact`}
        />
      </main>

      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={`/${slug}/services`}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookPath(slug)}
      />
      <ConciergeLauncher businessName={businessName} />
    </>
  );
}
