import type { SidebarAlert } from "@/components/ui/sidebar-notifications";
import { combineDateAndTimeManila, formatTimeManila, getManilaDateKey, MANILA_TIMEZONE } from "@/lib/date-utils";
import type { TenantContextValue } from "@/providers/tenant-provider";

const firstName = "Bea";
export const previewCustomer = { firstName, name: `${firstName} Flores`, role: "Customer" };
export const manilaTimeLabel = "Asia/Manila (UTC+8)";
export const previewServices = [
  { name: "Wellness massage", specialist: "Mika Reyes", duration: 60, price: 1450 },
  { name: "Hydrating facial", specialist: "Ana Santos", duration: 45, price: 1250 },
  { name: "Scalp and hair treatment", specialist: "Jessa Cruz", duration: 60, price: 1650 },
] as const;

export const previewAddOns = [
  { name: "Aromatherapy Essential Oil", duration: 15, price: 250 },
  { name: "Hot Stone Enhancement", duration: 20, price: 450 },
  { name: "Scalp & Shoulder Relief", duration: 15, price: 300 },
  { name: "Hydrating Eye Mask", duration: 10, price: 200 },
] as const;

export type PreviewTreatment = { name: string; duration: number; price: number };
export type PreviewService = PreviewTreatment & { specialist: string };
export type PreviewAddOn = (typeof previewAddOns)[number];
export type PreviewBooking = {
  id: string;
  services: readonly PreviewTreatment[];
  serviceIds?: string[];
  specialist: string;
  staffId?: string | null;
  branchId?: string | null;
  addOns?: readonly PreviewAddOn[];
  branch?: string;
  notes?: string;
  startsAt: string;
  status: "Confirmed" | "Pending approval" | "Cancelled";
};
export type PreviewVisit = {
  id: string;
  service: PreviewService;
  startsAt: string;
  receiptNumber: string;
  reference: string;
  method: "GCash" | "Card";
};
export type PreviewAlert = SidebarAlert & (
  | { kind: "booking"; recordId: string }
  | { kind: "receipt"; recordId: string }
);

type PreviewData = {
  bookings: PreviewBooking[];
  visits: PreviewVisit[];
  alerts: PreviewAlert[];
};

const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE, month: "short", day: "numeric", year: "numeric",
});
const moneyFormat = new Intl.NumberFormat("en-PH", {
  style: "currency", currency: "PHP", maximumFractionDigits: 0,
});
const previewBookingWindowDays = 14;
const previewSlotTimes = ["10:00", "11:30", "14:00", "16:00"];

type PreviewBookingDay = { day: string; slots: string[] };
type PreviewOpeningHours = Pick<TenantContextValue, "hours_mon_fri" | "hours_sat" | "hours_sun">;

function previewDate(day: string, offset: number, time: string): string {
  const anchor = new Date(`${day}T12:00:00+08:00`);
  anchor.setUTCDate(anchor.getUTCDate() + offset);
  return combineDateAndTimeManila(getManilaDateKey(anchor), time).startsAt;
}

export function formatPreviewDay(startsAt: string): string {
  return dayFormat.format(new Date(startsAt));
}

export function formatPreviewAppointment(startsAt: string): string {
  return `${formatPreviewDay(startsAt)} · ${formatTimeManila(startsAt)}`;
}

export function formatPreviewPrice(price: number): string {
  return moneyFormat.format(price);
}

export function getPreviewBookingEstimate(services: readonly PreviewTreatment[], addOns: readonly PreviewAddOn[] = []): {
  duration: number;
  price: number;
} {
  return [...services, ...addOns].reduce((total, item) => ({
    duration: total.duration + item.duration,
    price: total.price + item.price,
  }), { duration: 0, price: 0 });
}

export function formatPreviewServices(services: readonly PreviewTreatment[]): string {
  return services.map(({ name }) => name).join(", ");
}

export function getPreviewEndTime(startsAt: string, duration: number): Date {
  return new Date(Date.parse(startsAt) + duration * 60_000);
}

export function isPreviewTimeAvailable(
  startsAt: string,
  duration: number,
  bookings: readonly PreviewBooking[],
  now: Date,
  excludeId?: string,
): boolean {
  const start = Date.parse(startsAt);
  if (start <= now.getTime()) return false;
  const end = getPreviewEndTime(startsAt, duration);

  return !bookings.some((booking) =>
    booking.status !== "Cancelled" && booking.id !== excludeId &&
    Date.parse(booking.startsAt) < end.getTime() &&
    getPreviewEndTime(booking.startsAt, getPreviewBookingEstimate(booking.services, booking.addOns).duration).getTime() > start
  );
}

export function getPreviewBookingDays(referenceDay: string, bookings: readonly PreviewBooking[], {
  hours_mon_fri, hours_sat, hours_sun,
}: PreviewOpeningHours): PreviewBookingDay[] {
  const today = getManilaDateKey();
  const anchor = referenceDay > today ? referenceDay : today;
  const reserved = new Set(bookings.filter((booking) => booking.status !== "Cancelled").map((booking) => booking.startsAt));
  const days: PreviewBookingDay[] = [];

  for (let offset = 1; offset <= previewBookingWindowDays; offset += 1) {
    const noon = new Date(previewDate(anchor, offset, "12:00"));
    const weekday = noon.getUTCDay();
    const hours = weekday === 0 ? hours_sun?.trim() || "Closed" : weekday === 6 ? hours_sat : hours_mon_fri;
    if (/^closed\b/i.test(hours?.trim() ?? "")) continue;

    const day = getManilaDateKey(noon);
    const slots = previewSlotTimes.map((time) => combineDateAndTimeManila(day, time).startsAt)
      .filter((startsAt) => !reserved.has(startsAt));
    if (slots.length > 0) days.push({ day, slots });
  }

  return days;
}

export function previewTimeOptions(referenceDay: string, booking?: PreviewBooking): string[] {
  const today = getManilaDateKey();
  const bookingDay = booking ? getManilaDateKey(booking.startsAt) : referenceDay;
  const anchor = bookingDay > today ? bookingDay : today;
  return [
    previewDate(anchor, 1, "10:30"),
    previewDate(anchor, 2, "13:00"),
    previewDate(anchor, 4, "15:30"),
  ];
}

export function createPreviewData(day: string): PreviewData {
  const [massage, facial, hair] = previewServices;
  const confirmed: PreviewBooking = {
    id: "AP-1024", services: [massage], specialist: massage.specialist, startsAt: previewDate(day, 2, "10:30"), status: "Confirmed",
  };
  const latestVisit: PreviewVisit = {
    id: "VIS-1020", service: hair, startsAt: previewDate(day, -6, "13:00"), receiptNumber: "RC-1020", reference: "DEMO-GC-045286", method: "GCash",
  };
  return {
    bookings: [
      confirmed,
      { id: "AP-1031", services: [facial], specialist: facial.specialist, startsAt: previewDate(day, 7, "14:00"), status: "Pending approval" },
    ],
    visits: [
      latestVisit,
      { id: "VIS-1012", service: massage, startsAt: previewDate(day, -18, "11:00"), receiptNumber: "RC-1012", reference: "DEMO-CARD-043762", method: "Card" },
      { id: "VIS-1005", service: facial, startsAt: previewDate(day, -30, "14:00"), receiptNumber: "RC-1005", reference: "DEMO-GC-043105", method: "GCash" },
      { id: "VIS-994", service: massage, startsAt: previewDate(day, -46, "10:00"), receiptNumber: "RC-994", reference: "DEMO-CARD-042676", method: "Card" },
      { id: "VIS-981", service: hair, startsAt: previewDate(day, -59, "15:00"), receiptNumber: "RC-981", reference: "DEMO-GC-041981", method: "GCash" },
      { id: "VIS-976", service: facial, startsAt: previewDate(day, -73, "11:00"), receiptNumber: "RC-976", reference: "DEMO-GC-041476", method: "GCash" },
    ],
    alerts: [
      {
        id: "reminder", title: "Appointment Reminder", icon: "clock", kind: "booking", recordId: confirmed.id,
        description: `Review the appointment details and check-in pass for your ${massage.name.toLowerCase()}.`,
        timestamp: previewDate(day, 0, "09:00"), unread: true,
      },
      {
        id: "confirmed", title: "Booking Confirmed", icon: "check-circle", kind: "booking", recordId: confirmed.id,
        description: `Your ${massage.name.toLowerCase()} was confirmed.`,
        timestamp: previewDate(day, -3, "14:20"), unread: true,
      },
      {
        id: "receipt", title: "Receipt Ready", icon: "document", kind: "receipt", recordId: latestVisit.id,
        description: `View the receipt for your ${latestVisit.service.name.toLowerCase()}.`,
        timestamp: previewDate(day, -6, "14:05"), unread: false,
      },
    ],
  };
}
