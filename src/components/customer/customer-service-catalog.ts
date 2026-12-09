import { combineDateAndTimeManila, formatTimeManila } from "@/lib/date-utils";
import type {
  CustomerCatalogAddOn,
  CustomerCatalogService,
  CustomerSpecialistOption,
} from "@/lib/storefront";
import { getPreviewEndTime, isPreviewTimeAvailable } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";

export type ServiceCategory = string;
export type CatalogAddOn = CustomerCatalogAddOn;
export type CatalogService = CustomerCatalogService;
export type StudioSpecialist = CustomerSpecialistOption;

export const defaultSpecialist: StudioSpecialist = {
  id: "any",
  name: "Any available specialist",
};

export function getCompatibleAddOns(services: readonly CatalogService[]): CatalogAddOn[] {
  const unique = new Map<string, CatalogAddOn>();
  for (const service of services) {
    for (const addOn of service.addOns) {
      if (!unique.has(addOn.id)) {
        unique.set(addOn.id, addOn);
      }
    }
  }
  return Array.from(unique.values());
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
