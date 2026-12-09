import type { ServiceCardData } from "@/components/storefront/service-card";
import { getServicePhotoFallback } from "@/lib/service-photo-fallback";
import type { StorefrontPackage, StorefrontService } from "./queries";

/**
 * Maps a StorefrontService from the backend into the ServiceCardData shape
 * expected by the storefront UI components.
 */
export function toStorefrontServiceCard(
  service: StorefrontService,
  slug: string
): ServiceCardData {
  const formattedPrice = `₱${Math.round(service.priceCents / 100).toLocaleString("en-PH")}`;
  return {
    name: service.name,
    category: service.categoryName ?? "Service",
    categoryColor: "text-burnt",
    duration: `${service.durationMinutes} min`,
    price: formattedPrice,
    categoryId: service.categoryId,
    imageSrc: service.imageUrl,
    fallbackImageSrc: getServicePhotoFallback(slug, service.name),
    href: `/${slug}/book?service=${encodeURIComponent(service.id)}`,
  };
}

export {
  mapCustomerBranches,
  mapCustomerCatalogServices,
  mapCustomerCategories,
  mapCustomerSpecialists,
} from "./customer-mappers";
export type {
  CustomerCatalogAddOn,
  CustomerCatalogService,
  CustomerSpecialistOption,
} from "./customer-mappers";

/**
 * Maps a StorefrontPackage from the backend into the ServiceCardData shape
 * expected by the storefront UI components.
 */
export function toStorefrontPackageCard(
  pkg: StorefrontPackage,
  slug: string
): ServiceCardData {
  const formattedPrice = `₱${Math.round(pkg.priceCents / 100).toLocaleString("en-PH")}`;
  return {
    name: pkg.name,
    category: "Package",
    categoryColor: "text-burnt",
    duration: `${pkg.durationMinutes} min`,
    price: formattedPrice,
    imageSrc: "/images/storefront/Salon Service photograph.png",
    href: `/${slug}/book?package=${encodeURIComponent(pkg.id)}`,
  };
}
