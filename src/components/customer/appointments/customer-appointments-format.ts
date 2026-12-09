import type { PillTone } from "@/components/admin/primitives";
import type {
  CustomerAppointmentDto,
  CustomerAppointmentStatusLabel,
} from "@/features/customer-appointments/mappers";
import { formatTimeManila, MANILA_TIMEZONE } from "@/lib/date-utils";

export const manilaTimeLabel = "Asia/Manila (UTC+8)";

export const appointmentGroups = [
  {
    id: "upcoming",
    label: "Upcoming",
    statuses: [
      "Confirmed",
      "Checked in",
      "In service",
      "Pending approval",
    ] as const satisfies readonly CustomerAppointmentStatusLabel[],
  },
  {
    id: "past",
    label: "Past",
    statuses: [
      "Completed",
      "No-show",
    ] as const satisfies readonly CustomerAppointmentStatusLabel[],
  },
  {
    id: "closed",
    label: "Cancelled / Declined",
    statuses: [
      "Cancelled",
      "Declined",
      "Expired",
    ] as const satisfies readonly CustomerAppointmentStatusLabel[],
  },
] as const;

export type AppointmentGroup = (typeof appointmentGroups)[number];

export const statusTones: Record<CustomerAppointmentStatusLabel, PillTone> = {
  Confirmed: "success",
  "Checked in": "info",
  "In service": "info",
  "Pending approval": "warning",
  Completed: "neutral",
  "No-show": "neutral",
  Cancelled: "danger",
  Declined: "danger",
  Expired: "neutral",
};

const dayFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

export const longDayFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

const priceFormat = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPriceFromCents(cents: number): string {
  return priceFormat.format(cents / 100);
}

export function dateFromKey(day: string): Date {
  return new Date(`${day}T12:00:00+08:00`);
}

export function shiftDay(day: string, offset: number): string {
  const date = dateFromKey(day);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function formatAppointmentTimeRange(
  booking: Pick<CustomerAppointmentDto, "startsAt" | "endsAt">
): string {
  return `${formatTimeManila(booking.startsAt)} – ${formatTimeManila(booking.endsAt)}`;
}

export function formatAppointmentSchedule(
  booking: Pick<CustomerAppointmentDto, "startsAt" | "endsAt">
): string {
  return `${dayFormat.format(new Date(booking.startsAt))} · ${formatAppointmentTimeRange(booking)}`;
}

export function getPaymentSummary(booking: CustomerAppointmentDto): {
  label: string;
  tone: PillTone;
  dueCents: number;
} {
  switch (booking.paymentStatus) {
    case "refunded":
      return { label: "Refunded", tone: "info", dueCents: 0 };
    case "none":
      return { label: "No payment due", tone: "neutral", dueCents: 0 };
    case "paid":
      return { label: "Paid", tone: "success", dueCents: 0 };
    case "partial":
      return {
        label: "Deposit paid",
        tone: "info",
        dueCents: booking.remainingCents,
      };
    case "unpaid":
      return {
        label: "Unpaid",
        tone: "neutral",
        dueCents: booking.remainingCents,
      };
  }
}

export function buildRebookHref(
  slug: string,
  booking: Pick<CustomerAppointmentDto, "primaryServiceId" | "primaryPackageId">
): string {
  const params = new URLSearchParams();
  if (booking.primaryServiceId) {
    params.set("service", booking.primaryServiceId);
  } else if (booking.primaryPackageId) {
    params.set("package", booking.primaryPackageId);
  }
  const query = params.toString();
  return query ? `/${slug}/book?${query}` : `/${slug}/book`;
}
