import { notFound } from "next/navigation";
import type { JSX } from "react";
import { ServicesList } from "@/components/storefront";
import { getStorefrontServicesData, toStorefrontServiceCard } from "@/lib/storefront";

export default async function CustomerServicesPage({ params }: { params: Promise<{ slug: string }> }): Promise<JSX.Element> {
  const { slug } = await params;
  const data = await getStorefrontServicesData(slug);
  if (!data) notFound();

  // the list brings its own heading
  return (
    <ServicesList
      services={data.services.map((service) => toStorefrontServiceCard(service, slug))}
      categories={data.categories}
      contactHref={`/${slug}/contact`}
    />
  );
}
