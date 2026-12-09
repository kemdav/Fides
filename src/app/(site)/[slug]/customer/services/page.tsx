import type { JSX } from "react";
import { notFound } from "next/navigation";
import { CustomerServices } from "@/components/customer/customer-services";
import { readPortalCatalog } from "@/features/customer-appointments/catalog";
import { findCustomerBookingIdentity } from "@/features/customer-booking/queries";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export default async function CustomerServicesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<JSX.Element> {
  const { slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant || !isSitePublic(tenant.status, tenant.is_published)) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const identity = user
    ? await findCustomerBookingIdentity(supabase, tenant.id, user.id).catch(() => null)
    : null;
  const metadataName = user?.user_metadata.full_name;
  const catalog = await readPortalCatalog(tenant.slug, {
    name: identity?.full_name.trim() || (typeof metadataName === "string" ? metadataName.trim() : ""),
    email: identity?.email?.trim() || user?.email?.trim() || "",
    phone: identity?.phone?.trim() || "",
  });

  return <CustomerServices catalog={catalog} />;
}
