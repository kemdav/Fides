import { combineDateAndTimeManila, formatTimeManila } from "@/lib/date-utils";
import { getPreviewEndTime, isPreviewTimeAvailable, previewAddOns, previewServices } from "./customer-preview-data";
import type { PreviewAddOn, PreviewBooking, PreviewTreatment } from "./customer-preview-data";

export const serviceCategories = ["Massages", "Facials", "Hair & Scalp", "Packages"] as const;

export type ServiceCategory = (typeof serviceCategories)[number];
export type CatalogService = PreviewTreatment & {
  id: string;
  category: ServiceCategory;
  description: string;
  imageSrc: string;
  addOns: readonly PreviewAddOn[];
};

const [massage, facial, scalp] = previewServices;
const [aromatherapy, hotStone, scalpRelief, eyeMask] = previewAddOns;

export const serviceCatalog: readonly CatalogService[] = [
  {
    ...massage,
    id: "wellness-massage",
    name: "Wellness Massage",
    category: "Massages",
    description: "A full-body massage with adjustable pressure to ease tension and help you unwind.",
    imageSrc: "/images/storefront/Massage%20Service%20photograph.png",
    addOns: [aromatherapy, hotStone],
  },
  {
    ...facial,
    id: "hydrating-facial",
    name: "Hydrating Facial",
    duration: 55,
    category: "Facials",
    description: "A gentle cleanse, exfoliation, and moisture-rich mask for dry or tired skin.",
    imageSrc: "/images/storefront/Facial%20Service%20photograph.png",
    addOns: [eyeMask],
  },
  {
    ...scalp,
    id: "scalp-and-hair",
    name: "Scalp and Hair Treatment",
    category: "Hair & Scalp",
    description: "A scalp cleanse and massage followed by deep conditioning for softer hair.",
    imageSrc: "/images/storefront/Salon%20Service%20photograph.png",
    addOns: [scalpRelief],
  },
  {
    id: "renewal-package",
    name: "Renewal Package",
    category: "Packages",
    description: "A relaxing massage and an express hydrating facial in one visit.",
    imageSrc: "/images/storefront/Massage%20Service%20photograph.png",
    duration: 90,
    price: 2350,
    addOns: [aromatherapy, eyeMask],
  },
];

export const studioBranch = "Cebu Main";

export const studioSpecialists = [
  { id: "any", name: "Any available specialist" },
  { id: "mika", name: "Mika Reyes" },
  { id: "jessa", name: "Jessa Cruz" },
] as const;

export type StudioSpecialist = (typeof studioSpecialists)[number];

export function getCompatibleAddOns(services: readonly CatalogService[]): PreviewAddOn[] {
  return [...new Set(services.flatMap((service) => service.addOns))];
}

const studioSlotTimes = ["09:30", "10:30", "13:00", "14:00", "15:30", "17:00"];

export type CatalogSlot = { startsAt: string; label: string; available: boolean };

function getCatalogTimes(
  day: string,
  duration: number,
  bookings: readonly PreviewBooking[],
  now: Date,
  excludeId?: string,
): Omit<CatalogSlot, "label">[] {
  const { startsAtDate: closing } = combineDateAndTimeManila(day, "18:30");
  const { startsAtDate: afternoon } = combineDateAndTimeManila(day, "12:00");
  const weekday = afternoon.getUTCDay();
  const heldTime = weekday === 6 ? "10:30" : "14:00";

  return studioSlotTimes.map((time) => {
    const { startsAt } = combineDateAndTimeManila(day, time);
    return {
      startsAt,
      available: weekday !== 0 && time !== heldTime && getPreviewEndTime(startsAt, duration) <= closing &&
        isPreviewTimeAvailable(startsAt, duration, bookings, now, excludeId),
    };
  });
}

export function getCatalogSlots(
  day: string,
  duration: number,
  bookings: readonly PreviewBooking[],
  now: Date,
  excludeId?: string,
): CatalogSlot[] {
  return getCatalogTimes(day, duration, bookings, now, excludeId)
    .map((slot) => ({ ...slot, label: formatTimeManila(slot.startsAt) }));
}

export function hasCatalogAvailability(day: string, duration: number, bookings: readonly PreviewBooking[], now: Date): boolean {
  return getCatalogTimes(day, duration, bookings, now).some((slot) => slot.available);
}
