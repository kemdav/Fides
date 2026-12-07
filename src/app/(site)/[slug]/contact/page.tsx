import type { Metadata } from "next";
import { storefrontBookingLoginPath } from "@/lib/tenant/login-path";
import { notFound } from "next/navigation";
import {
  StorefrontContactPage,
  StorefrontFooter,
  StorefrontHeader,
} from "@/components/storefront";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { canViewStorefront, getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";

interface ContactPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.is_published)) {
    return { robots: { index: false, follow: false } };
  }

  const businessName =
    tenant?.display_name?.trim() || tenant?.name || "Storefront";

  return {
    title: `${businessName} – Contact`,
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
        bookHref={storefrontBookingLoginPath(slug)}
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
        showOpeningHours={tenant.showOpeningHours}
        contactPage={tenant.contactPage}
        servicesHref={`/${slug}/services`}
        bookingHref={storefrontBookingLoginPath(slug)}
      />
      <StorefrontFooter
        businessName={businessName}
        navLinks={nav}
        activeHref={contactHref}
        contactHref={contactHref}
        bookHref={storefrontBookingLoginPath(slug)}
        background="white"
      />
    </>
  );
}
