import type { JSX } from "react";
import { notFound } from "next/navigation";
import { CustomerServices } from "@/components/customer/customer-services";
import { findCustomerBookingIdentity } from "@/features/customer-booking/queries";
import {
  getCustomerServicesPageData,
  mapCustomerBranches,
  mapCustomerCatalogServices,
  mapCustomerCategories,
  mapCustomerSpecialists,
} from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";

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

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const identity = user
    ? await findCustomerBookingIdentity(supabase, data.tenant.id, user.id).catch(() => null)
    : null;
  const metadataName = user?.user_metadata.full_name;
  const initialContact = {
    name: identity?.full_name.trim() || (typeof metadataName === "string" ? metadataName.trim() : ""),
    email: identity?.email?.trim() || user?.email?.trim() || "",
    phone: identity?.phone?.trim() || "",
  };

  return (
    <CustomerServices
      initialServices={initialServices}
      categories={categories}
      branches={branches}
      branchOptions={data.branches.map(({ id, name }) => ({ id, name }))}
      specialists={specialists}
      initialContact={initialContact}
    />
  );
}
