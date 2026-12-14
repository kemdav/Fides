import type { Metadata } from "next";
import { storefrontBookPath } from "@/lib/tenant/login-path";
import { notFound } from "next/navigation";
import {
  ConciergeLauncher,
  StorefrontContactPage,
  StorefrontFooter,
  StorefrontHeader,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic, storefrontRobots } from "@/lib/storefront/visibility";

interface ContactPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.isPublished)) {
    return { robots: { index: false, follow: false } };
  }

  const businessName =
    tenant.displayName?.trim() || tenant.name || "Storefront";

  return {
    title: `${businessName} – Contact`,
    robots: storefrontRobots(tenant.allowIndexing),
    description: `Contact ${businessName}. Have questions about our services or need guidance? We are here to help.`,
    openGraph: {
      title: `${businessName} – Contact`,
      description: `Contact ${businessName}. Have questions about our services or need guidance? We are here to help.`,
      type: "website",
    },
  };
}

export default async function ContactPage({ params }: ContactPageProps) {
  const { slug } = await params;
  const tenant = await getStorefrontTenant(slug);

  if (!tenant || tenant.status !== "active") {
    notFound();
  }
  if (!(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, true))) {
    return null;
  }

  const businessName = tenant.displayName?.trim() || tenant.name;
  const nav = getStorefrontNav(slug);
  const contactHref = `/${slug}/contact`;

  return (
    <>
      <StorefrontHeader
        businessName={businessName}
        navLinks={nav}
        activeHref={contactHref}
        contactHref={contactHref}
        homeHref={`/${slug}`}
        bookHref={storefrontBookPath(slug)}
      />
      <StorefrontContactPage
        tenantId={tenant.id}
        tenantSlug={slug}
        businessName={businessName}
        email={tenant.email}
        phone={tenant.phone}
        address={tenant.address}
        hoursMonFri={tenant.hoursMonFri}
        hoursSat={tenant.hoursSat}
        hoursSun={tenant.hoursSun}
        contactPage={tenant.contactPage}
        servicesHref={`/${slug}/services`}
        bookingHref={storefrontBookPath(slug)}
      />
      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={contactHref}
        contactHref={contactHref}
        bookHref={storefrontBookPath(slug)}
      />
      <ConciergeLauncher businessName={businessName} />
    </>
  );
}
