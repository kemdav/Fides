import type { IconName } from "@/components/admin/icon";
import type { AppointmentDetails } from "@/components/merchant/overview/appointment-details-modal";
import { formatTimeManila, MANILA_TIMEZONE } from "@/lib/date-utils";
import type { DashboardDetailKind } from "@/lib/merchant/dashboard-detail-links";
import { calculateVatSplit, formatDateManila } from "@/lib/payments";
import type { PaymentRecordDTO } from "@/types/payments";

import { demoWorkspaceSlug, newStorefrontInquiry } from "./inquiries/inquiry-fixtures";

export { demoWorkspaceSlug };

export type WorkspaceNotification = {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  kind: DashboardDetailKind;
  recordId: string;
  icon: IconName;
  unread: boolean;
};

function demoBooking(
  booking: Pick<AppointmentDetails, "id" | "customerName" | "starts_at" | "ends_at" | "status" | "total_cents"> & {
    service: string;
    staff: string;
    resource: string;
  },
): AppointmentDetails {
  const { service, staff, resource, ...details } = booking;
  return {
    ...details,
    source: "online",
    notes: null,
    customers: null,
    staff_members: { full_name: staff },
    appointment_services: [{
      line_type: "service",
      item_name: service,
      price_cents: details.total_cents,
      duration_minutes: 60,
      services: { name: service },
      packages: null,
      service_addons: null,
    }],
    resource_allocations: [{ resources: { name: resource } }],
    payments: [],
    amountDue: details.total_cents,
    timezone: MANILA_TIMEZONE,
  };
}

const onlineBooking = demoBooking({
  id: "demo-booking-01",
  customerName: "Bea Flores",
  starts_at: "2026-11-30T02:30:00Z",
  ends_at: "2026-11-30T03:30:00Z",
  status: "pending_approval",
  total_cents: 120_000,
  service: "Wellness massage",
  staff: "Sofia Lim",
  resource: "Treatment room 1",
});

const checkedInBooking = demoBooking({
  id: "demo-booking-02",
  customerName: "Ana Reyes",
  starts_at: "2026-11-30T01:00:00Z",
  ends_at: "2026-11-30T01:45:00Z",
  status: "checked_in",
  total_cents: 65_000,
  service: "Signature haircut",
  staff: "Marco Reyes",
  resource: "Chair A",
});

const rescheduledBooking = demoBooking({
  id: "demo-booking-03",
  customerName: "Sofia Cruz",
  starts_at: "2026-11-30T06:00:00Z",
  ends_at: "2026-11-30T07:30:00Z",
  status: "confirmed",
  total_cents: 180_000,
  service: "Hair color",
  staff: "Elena Cruz",
  resource: "Chair B",
});

const demoBookings = [onlineBooking, checkedInBooking, rescheduledBooking];
const paidAt = "2026-11-30T00:48:00Z";
const paymentAmount = 145_000;
const { netCents, vatCents } = calculateVatSplit(paymentAmount);

const recordedPayment: PaymentRecordDTO = {
  id: "demo-payment-01",
  appointmentId: null,
  customerId: null,
  customerName: "Carlo Dela Cruz",
  serviceSummary: "Signature haircut and Scalp detox",
  staffName: "Marco Reyes",
  method: "ewallet",
  methodLabel: "GCash",
  referenceNumber: "DEMO-GCASH-01",
  amountCents: paymentAmount,
  netCents,
  vatCents,
  appointmentTotalCents: paymentAmount,
  appointmentPaidCents: paymentAmount,
  appointmentBalanceCents: 0,
  status: "paid",
  recordedByName: "Maria Santos",
  notes: null,
  voidReason: null,
  voidedAt: null,
  refundReason: null,
  refundedAt: null,
  paidAt,
  formattedDate: formatDateManila(paidAt),
  formattedTime: formatTimeManila(paidAt),
};

export const demoNotifications: readonly WorkspaceNotification[] = [
  {
    id: "storefront-inquiry",
    title: "New Storefront Inquiry",
    description: `${newStorefrontInquiry.sender} asked about ${newStorefrontInquiry.subject.toLowerCase()}`,
    timestamp: newStorefrontInquiry.receivedAt,
    kind: "inquiry",
    recordId: newStorefrontInquiry.id,
    icon: "letter",
    unread: true,
  },
  {
    id: "online-booking",
    title: "New Online Booking",
    description: "Bea Flores requested Wellness massage for 10:30 AM",
    timestamp: "2026-11-30T01:15:00Z",
    kind: "booking",
    recordId: onlineBooking.id,
    icon: "calendar",
    unread: true,
  },
  {
    id: "checked-in",
    title: "Customer Checked In",
    description: "Ana Reyes checked in via QR code for Signature haircut",
    timestamp: "2026-11-30T01:05:00Z",
    kind: "booking",
    recordId: checkedInBooking.id,
    icon: "qr-code",
    unread: true,
  },
  {
    id: "payment",
    title: "Payment Recorded",
    description: "₱1,450 received via GCash for Carlo Dela Cruz",
    timestamp: recordedPayment.paidAt,
    kind: "payment",
    recordId: recordedPayment.id,
    icon: "card",
    unread: true,
  },
  {
    id: "rescheduled",
    title: "Booking Rescheduled",
    description: "Sofia Cruz moved Hair color to tomorrow, 2:00 PM",
    timestamp: "2026-11-29T08:20:00Z",
    kind: "booking",
    recordId: rescheduledBooking.id,
    icon: "clock",
    unread: false,
  },
];

export function getDemoBooking(slug: string, id: string | null): AppointmentDetails | undefined {
  return slug === demoWorkspaceSlug ? demoBookings.find((booking) => booking.id === id) : undefined;
}

export function getDemoPayment(slug: string, id: string | null): PaymentRecordDTO | undefined {
  return slug === demoWorkspaceSlug && id === recordedPayment.id ? recordedPayment : undefined;
}
