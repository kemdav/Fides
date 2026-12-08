const BELLA_VITA_SERVICE_PHOTO_FALLBACKS: Readonly<Record<string, string>> = {
  "signature haircut": "/images/storefront/Salon%20Service%20photograph.png",
  "balayage & gloss": "/images/storefront/Salon%20Service%20photograph.png",
  "botanical spa manicure": "/images/storefront/Massage%20Service%20photograph.png",
  "wellness massage": "/images/storefront/Massage%20Service%20photograph.png",
  "hydra facial treatment": "/images/storefront/Facial%20Service%20photograph.png",
  "scalp detox & therapy": "/images/storefront/Facial%20Service%20photograph.png",
};

export function getServicePhotoFallback(
  tenantSlug: string,
  serviceName: string
): string | null {
  if (tenantSlug.trim().toLowerCase() !== "bella-vita") return null;
  return BELLA_VITA_SERVICE_PHOTO_FALLBACKS[serviceName.trim().toLowerCase()] ?? null;
}
