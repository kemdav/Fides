import "server-only";
import { cache } from "react";
import { getStorefrontReviews } from "@/features/reviews";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { createClient } from "@/lib/supabase/server";
import {
  getStorefrontAddons,
  getStorefrontBranches,
  getStorefrontCategories,
  getStorefrontPackages,
  getStorefrontServices,
  getStorefrontStaff,
  getStorefrontTenant,
} from "./queries";
import type {
  CustomerServicesData,
  StorefrontHomeData,
  StorefrontServicesData,
} from "./queries";
import { isSitePublic } from "./visibility";

const isStorefrontTeamMember = cache(async (tenantId: string): Promise<boolean> => {
  const access = await resolveTenantAccess(await createClient(), tenantId);
  return access !== null;
});

export async function canViewStorefront(
  tenantId: string,
  status: string,
  isPublished: boolean | null,
  allowTeamPreview: boolean,
): Promise<boolean> {
  if (isSitePublic(status, isPublished)) return true;
  return status === "active" && allowTeamPreview && await isStorefrontTeamMember(tenantId);
}

/**
 * Fetches all data needed for the storefront home page in parallel:
 * tenant info, featured services (first 3), and staff members.
 */
export async function getStorefrontHomeData(
  slug: string,
  allowOwnerPreview = false,
): Promise<StorefrontHomeData | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || !(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, allowOwnerPreview))) return null;

  const [services, staff, reviews] = await Promise.all([
    getStorefrontServices(tenant.id),
    getStorefrontStaff(tenant.id),
    getStorefrontReviews(tenant.id),
  ]);

  const explicitFeatured = services.filter((service) => service.featured);

  return {
    tenant,
    featuredServices: (explicitFeatured.length > 0 ? explicitFeatured : services).slice(0, 3),
    staff,
    reviews,
  };
}

/**
 * Fetches all data needed for the storefront services page in parallel:
 * tenant info, all active services, packages, add-ons, and service categories.
 */
export async function getStorefrontServicesData(
  slug: string,
  allowOwnerPreview = false,
): Promise<StorefrontServicesData | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || !(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, allowOwnerPreview))) return null;

  const [services, packages, addons, categories] = await Promise.all([
    getStorefrontServices(tenant.id),
    getStorefrontPackages(tenant.id),
    getStorefrontAddons(tenant.id),
    getStorefrontCategories(tenant.id),
  ]);

  return {
    tenant,
    services,
    packages,
    addons,
    categories,
  };
}

/**
 * Fetches all active catalog data for the customer portal services page
 * in parallel: tenant, services, categories, packages, add-ons, staff, and branches.
 */
export async function getCustomerServicesPageData(
  slug: string,
  allowOwnerPreview = false,
): Promise<CustomerServicesData | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || !(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, allowOwnerPreview))) {
    return null;
  }

  const [services, categories, packages, addOns, staff, branches] = await Promise.all([
    getStorefrontServices(tenant.id),
    getStorefrontCategories(tenant.id),
    getStorefrontPackages(tenant.id),
    getStorefrontAddons(tenant.id),
    getStorefrontStaff(tenant.id),
    getStorefrontBranches(tenant.id),
  ]);

  return {
    tenant,
    services,
    categories,
    packages,
    addOns,
    staff,
    branches,
  };
}