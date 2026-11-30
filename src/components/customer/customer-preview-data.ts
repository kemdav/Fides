import type { SidebarAlert } from "@/components/ui/sidebar-notifications";
import { combineDateAndTimeManila, formatTimeManila, getManilaDateKey, MANILA_TIMEZONE } from "@/lib/date-utils";

const firstName = "Bea";
export const previewCustomer = { firstName, name: `${firstName} Flores`, role: "Customer" };
export const manilaTimeLabel = "Asia/Manila (UTC+8)";
export const previewServices = [
  { name: "Wellness massage", specialist: "Mika Reyes", duration: 60, price: 1450 },
  { name: "Hydrating facial", specialist: "Ana Santos", duration: 45, price: 1250 },
  { name: "Scalp and hair treatment", specialist: "Jessa Cruz", duration: 60, price: 1650 },
] as const;

export type PreviewService = (typeof previewServices)[number];
export type PreviewBooking = {
  id: string;
  service: PreviewService;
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
    id: "AP-1024", service: massage, startsAt: previewDate(day, 2, "10:30"), status: "Confirmed",
  };
  const latestVisit: PreviewVisit = {
    id: "VIS-1020", service: hair, startsAt: previewDate(day, -6, "13:00"), receiptNumber: "RC-1020", reference: "DEMO-GC-045286", method: "GCash",
  };
  return {
    bookings: [
      confirmed,
      { id: "AP-1031", service: facial, startsAt: previewDate(day, 7, "14:00"), status: "Pending approval" },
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
        description: `Review the appointment details and check-in pass for your ${confirmed.service.name.toLowerCase()}.`,
        timestamp: previewDate(day, 0, "09:00"), unread: true,
      },
      {
        id: "confirmed", title: "Booking Confirmed", icon: "check-circle", kind: "booking", recordId: confirmed.id,
        description: `Your ${confirmed.service.name.toLowerCase()} was confirmed.`,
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
