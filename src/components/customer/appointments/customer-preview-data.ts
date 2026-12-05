import { combineDateAndTimeManila, formatTimeManila, MANILA_TIMEZONE } from "@/lib/date-utils";
import type { PillTone } from "@/components/admin/primitives";

export const manilaTimeLabel = "Asia/Manila (UTC+8)";
export const previewBranch = { name: "Cebu Main", address: "24 Mango Avenue, Cebu City, Cebu 6000" };

export const appointmentGroups = [
  { id: "upcoming", label: "Upcoming", statuses: ["Confirmed", "Pending approval"] },
  { id: "past", label: "Past", statuses: ["Completed", "No-show"] },
  { id: "closed", label: "Cancelled / Declined", statuses: ["Cancelled", "Declined"] },
] as const;

export type AppointmentGroup = (typeof appointmentGroups)[number];
export type AppointmentStatus = AppointmentGroup["statuses"][number];

export const statusTones: Record<AppointmentStatus, PillTone> = {
  Confirmed: "success",
  "Pending approval": "warning",
  Completed: "neutral",
  "No-show": "neutral",
  Cancelled: "danger",
  Declined: "danger",
};

export const previewServices = {
  massage: { name: "Wellness Massage", duration: 60, price: 1450, staff: "Mika Reyes", rescheduleRequiresApproval: false },
  facial: { name: "Hydrating Facial", duration: 45, price: 1250, staff: "Ana Santos", rescheduleRequiresApproval: true },
  hair: { name: "Scalp and Hair Treatment", duration: 60, price: 1650, staff: "Jessa Cruz", rescheduleRequiresApproval: true },
};

export const previewPackages = {
  renewal: { name: "Renewal Package", serviceId: "massage", duration: 15, price: 350 },
};

export const previewAddOns = {
  aroma: { name: "Aromatherapy Essential Oil", duration: 15, price: 250 },
  stone: { name: "Hot Stone Enhancement", duration: 20, price: 450 },
  eye: { name: "Hydrating Eye Mask", duration: 10, price: 200 },
};

type ServiceId = keyof typeof previewServices;
type PackageId = keyof typeof previewPackages;
export type AddOnId = keyof typeof previewAddOns;
export type BookingSelection = { serviceId: ServiceId; packageId?: PackageId; addOnIds: readonly AddOnId[] };
export type BookingUpdate = { at: string; message: string };
export type Cancellation = { reason: string; refund: number; fee: number };

export type PreviewBooking = BookingSelection & {
  reference: string;
  startsAt: string;
  staff?: string;
  status: AppointmentStatus;
  discount: number;
  deposit: number;
  paid: number;
  updates: readonly BookingUpdate[];
  cancellation?: Cancellation;
  declineReason?: string;
  receipt?: { number: string; method: string };
};

const dayFormat = new Intl.DateTimeFormat("en-PH", { timeZone: MANILA_TIMEZONE, month: "short", day: "numeric", year: "numeric" });
export const longDayFormat = new Intl.DateTimeFormat("en-PH", { timeZone: MANILA_TIMEZONE, weekday: "long", month: "long", day: "numeric", year: "numeric" });
const priceFormat = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 0 });

export function formatPreviewPrice(price: number): string {
  return priceFormat.format(price);
}

export function dateFromKey(day: string): Date {
  return new Date(`${day}T12:00:00+08:00`);
}

export function shiftDay(day: string, offset: number): string {
  const date = dateFromKey(day);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function bookingEstimate(selection: BookingSelection, discount = 0): { total: number; duration: number } {
  const service = previewServices[selection.serviceId];
  const packageItem = selection.packageId ? previewPackages[selection.packageId] : undefined;
  const items = selection.addOnIds.map((id) => previewAddOns[id]);
  if (packageItem) items.push(packageItem);
  return items.reduce(({ total, duration }, item) => ({ total: total + item.price, duration: duration + item.duration }), {
    total: service.price - discount,
    duration: service.duration,
  });
}

export function bookingEnd(booking: PreviewBooking): Date {
  return new Date(Date.parse(booking.startsAt) + bookingEstimate(booking).duration * 60_000);
}

export function formatBookingTime(booking: PreviewBooking): string {
  return `${formatTimeManila(booking.startsAt)} – ${formatTimeManila(bookingEnd(booking))}`;
}

export function formatBookingSchedule(booking: PreviewBooking): string {
  return `${dayFormat.format(new Date(booking.startsAt))} · ${formatBookingTime(booking)}`;
}

export function bookingPayment(booking: PreviewBooking): { label: string; tone: PillTone; due: number } {
  const due = bookingEstimate(booking, booking.discount).total - booking.paid;
  if (booking.cancellation?.refund) return { label: "Refund pending", tone: "info", due: 0 };
  if (booking.cancellation?.fee) return { label: "Deposit retained", tone: "warning", due: 0 };
  if (booking.status === "Cancelled" || booking.status === "Declined" || (booking.status === "No-show" && booking.paid === 0)) {
    return { label: "No payment due", tone: "neutral", due: 0 };
  }
  if (due <= 0) return { label: "Paid", tone: "success", due: 0 };
  if (booking.paid > 0) return { label: "Deposit paid", tone: "info", due };
  return { label: "Unpaid", tone: "neutral", due };
}

export function cancellationTerms(booking: PreviewBooking, now: number): Pick<Cancellation, "fee" | "refund"> {
  const late = Date.parse(booking.startsAt) - now < 24 * 60 * 60 * 1000;
  const fee = booking.status === "Confirmed" && late ? booking.deposit : 0;
  return { fee, refund: booking.paid - fee };
}

export function availableBookingTimes(day: string, selection: BookingSelection, bookings: readonly PreviewBooking[], now: number): string[] {
  if (!day || dateFromKey(day).getUTCDay() === 0) return [];
  const occupied = bookings.filter(({ status }) => status === "Confirmed" || status === "Pending approval");
  const duration = bookingEstimate(selection).duration * 60_000;
  const closing = combineDateAndTimeManila(day, "18:00").startsAtDate.getTime();

  return ["10:00", "11:30", "13:30", "15:00", "16:00"].map((time) => combineDateAndTimeManila(day, time).startsAt)
    .filter((time) => {
      const start = Date.parse(time);
      return start > now && start + duration <= closing && occupied.every((booking) =>
        start + duration <= Date.parse(booking.startsAt) || start >= bookingEnd(booking).getTime(),
      );
    });
}

export function createPreviewBookings(today: string): PreviewBooking[] {
  const at = (offset: number, time: string): string => combineDateAndTimeManila(shiftDay(today, offset), time).startsAt;
  const upcomingAt = (offset: number, time: string): string => at(dateFromKey(shiftDay(today, offset)).getUTCDay() === 0 ? offset + 1 : offset, time);
  const request = (offset: number): BookingUpdate => ({ at: at(offset, "09:00"), message: "Appointment requested" });

  return [
    {
      reference: "AP-1024", serviceId: "massage", packageId: "renewal", addOnIds: ["aroma"], startsAt: upcomingAt(2, "10:30"),
      staff: "Mika Reyes", status: "Confirmed", discount: 150, deposit: 500, paid: 500,
      updates: [request(-4), { at: at(-3, "14:20"), message: "Bella Vita Studio confirmed your appointment" }],
    },
    {
      reference: "AP-1031", serviceId: "facial", addOnIds: ["eye"], startsAt: upcomingAt(7, "14:00"),
      status: "Pending approval", discount: 0, deposit: 0, paid: 0, updates: [request(-1)],
    },
    {
      reference: "AP-1046", serviceId: "hair", addOnIds: [], startsAt: upcomingAt(14, "15:00"),
      staff: "Jessa Cruz", status: "Confirmed", discount: 0, deposit: 0, paid: 0,
      updates: [request(-3), { at: at(-1, "10:30"), message: "Bella Vita Studio confirmed your appointment" }],
    },
    {
      reference: "AP-1020", serviceId: "hair", addOnIds: [], startsAt: at(-6, "13:00"),
      staff: "Jessa Cruz", status: "Completed", discount: 0, deposit: 500, paid: 1650,
      updates: [request(-10), { at: at(-9, "11:00"), message: "Appointment confirmed" }, { at: at(-6, "14:00"), message: "Visit completed and payment received" }],
      receipt: { number: "RC-1020", method: "GCash" },
    },
    {
      reference: "AP-1012", serviceId: "massage", addOnIds: ["stone"], startsAt: at(-18, "11:00"),
      staff: "Mika Reyes", status: "No-show", discount: 0, deposit: 0, paid: 0,
      updates: [request(-22), { at: at(-21, "10:15"), message: "Appointment confirmed" }, { at: at(-18, "13:00"), message: "Appointment marked as no-show" }],
    },
    {
      reference: "AP-1016", serviceId: "massage", addOnIds: [], startsAt: at(-10, "14:00"),
      staff: "Mika Reyes", status: "Cancelled", discount: 0, deposit: 500, paid: 500,
      updates: [request(-16), { at: at(-15, "10:00"), message: "Appointment confirmed" }, { at: at(-12, "15:30"), message: "Appointment cancelled and refund requested" }],
      cancellation: { reason: "Cancelled by you", fee: 0, refund: 500 },
    },
    {
      reference: "AP-1005", serviceId: "facial", addOnIds: ["eye"], startsAt: at(-16, "10:00"),
      status: "Declined", discount: 0, deposit: 0, paid: 0,
      updates: [request(-20), { at: at(-19, "12:00"), message: "Bella Vita Studio declined the requested time" }],
      declineReason: "The specialist was unavailable at the requested time. Please choose another schedule.",
    },
  ];
}
