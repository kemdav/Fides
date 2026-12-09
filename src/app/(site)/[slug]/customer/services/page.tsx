import type { JSX } from "react";
import { notFound } from "next/navigation";
import { CustomerServices } from "@/components/customer/customer-services";
import {
  getCustomerServicesPageData,
  mapCustomerBranches,
  mapCustomerCatalogServices,
  mapCustomerCategories,
  mapCustomerSpecialists,
} from "@/lib/storefront";

export default async function CustomerServicesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const data = await getCustomerServicesPageData(slug);
  if (!data) notFound();

  const initialServices = mapCustomerCatalogServices(
    data.services,
    data.packages,
    data.addOns,
    data.tenant.slug,
  );
  const categories = mapCustomerCategories(data.categories, initialServices);
  const branches = mapCustomerBranches(data.branches, data.tenant);
  const specialists = mapCustomerSpecialists(data.staff);

  return (
    <CustomerServices
      initialServices={initialServices}
      categories={categories}
      branches={branches}
      specialists={specialists}
    />
  );
}
