import { getServicePhotoFallback } from "../service-photo-fallback.ts";
import type {
  StorefrontAddOn,
  StorefrontBranch,
  StorefrontPackage,
  StorefrontService,
  StorefrontServiceCategory,
  StorefrontStaff,
  StorefrontTenant,
} from "./queries.ts";

export interface CustomerCatalogAddOn {
  id: string;
  name: string;
  duration: number;
  price: number;
}

export interface CustomerCatalogService {
  id: string;
  name: string;
  category: string;
  description: string;
  duration: number;
  price: number;
  imageUrl: string | null;
  addOns: readonly CustomerCatalogAddOn[];
  kind: "service" | "package";
}

export interface CustomerSpecialistOption {
  id: string;
  name: string;
}

function toCustomerCatalogAddOn(addon: StorefrontAddOn): CustomerCatalogAddOn {
  return {
    id: addon.id,
    name: addon.name,
    duration: addon.durationMinutes,
    price: Math.round(addon.priceCents / 100),
  };
}

/**
 * Maps active tenant services and packages into the customer catalog DTO shape,
 * resolving compatible add-ons and graceful image fallbacks when image_url is NULL.
 */
export function mapCustomerCatalogServices(
  services: readonly StorefrontService[],
  packages: readonly StorefrontPackage[],
  addOns: readonly StorefrontAddOn[],
  slug: string,
): CustomerCatalogService[] {
  const mappedServices: CustomerCatalogService[] = services.map((service) => ({
    id: service.id,
    name: service.name,
    category: service.categoryName ?? "General",
    description: service.description ?? "",
    duration: service.durationMinutes,
    price: Math.round(service.priceCents / 100),
    imageUrl: service.imageUrl || getServicePhotoFallback(slug, service.name),
    addOns: addOns
      .filter((addon) => addon.linkedServiceIds.length === 0 || addon.linkedServiceIds.includes(service.id))
      .map(toCustomerCatalogAddOn),
    kind: "service",
  }));

  const globalAddOns = addOns
    .filter((addon) => addon.linkedServiceIds.length === 0)
    .map(toCustomerCatalogAddOn);

  const mappedPackages: CustomerCatalogService[] = packages.map((pkg) => ({
    id: pkg.id,
    name: pkg.name,
    category: "Packages",
    description: pkg.description ?? "",
    duration: pkg.durationMinutes,
    price: Math.round(pkg.priceCents / 100),
    imageUrl: getServicePhotoFallback(slug, pkg.name),
    addOns: globalAddOns,
    kind: "package",
  }));

  return [...mappedServices, ...mappedPackages];
}

/**
 * Builds ordered, deduplicated category filter tabs for the customer catalog.
 */
export function mapCustomerCategories(
  categories: readonly StorefrontServiceCategory[],
  catalogServices: readonly CustomerCatalogService[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const cat of categories) {
    if (!seen.has(cat.name)) {
      seen.add(cat.name);
      result.push(cat.name);
    }
  }

  for (const item of catalogServices) {
    if (!seen.has(item.category)) {
      seen.add(item.category);
      result.push(item.category);
    }
  }

  return result;
}

/**
 * Maps active staff members into specialist options, prepending "Any available specialist".
 */
export function mapCustomerSpecialists(
  staff: readonly StorefrontStaff[],
): CustomerSpecialistOption[] {
  return [
    { id: "any", name: "Any available specialist" },
    ...staff.map((member) => ({ id: member.id, name: member.fullName })),
  ];
}

/**
 * Maps active tenant branches into display names, falling back to the tenant name.
 */
export function mapCustomerBranches(
  branches: readonly StorefrontBranch[],
  tenant: Pick<StorefrontTenant, "displayName" | "name">,
): string[] {
  if (branches.length > 0) {
    return branches.map((branch) => branch.name);
  }
  return [tenant.displayName?.trim() || tenant.name || "Main"];
}
