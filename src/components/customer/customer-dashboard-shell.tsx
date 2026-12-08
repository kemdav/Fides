"use client";

import { createContext, useContext, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { markCustomerNotificationsReadAction } from "@/app/(site)/[slug]/customer/actions";
import { PageContent } from "@/components/admin/primitives";
import { StaffSuccessDialog } from "@/components/merchant/staff/staff-confirmation-dialog";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerDialogs } from "./customer-dialogs";
import { CustomerReviewExperience } from "./customer-review-experience";
import { createPreviewData } from "./customer-preview-data";
import type { PreviewAlert, PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";
import { CustomerSidebar } from "./customer-sidebar";
import type {
  CustomerDashboardAppointment,
  CustomerDashboardData,
  CustomerDashboardNotification,
} from "@/features/customer-dashboard";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";

type BookingDetailsDialog = { kind: "booking"; booking: PreviewBooking; alert?: PreviewAlert };

export type CustomerDialog =
  | BookingDetailsDialog
  | { kind: "reschedule" | "cancel"; booking: PreviewBooking; returnTo?: BookingDetailsDialog }
  | { kind: "receipt"; visit: PreviewVisit; alert?: PreviewAlert }
  | { kind: "book"; service?: PreviewService }
  | { kind: "logout" };

type CustomerDashboard = {
  bookings: readonly PreviewBooking[];
  visits: readonly PreviewVisit[];
  unreadCount: number;
  customerName: string;
  dashboardData: CustomerDashboardData | null;
  dashboardMessage: string | null;
  createBooking: (draft: BookingDraft) => PreviewBooking;
  openDialog: (dialog: CustomerDialog) => void;
};

type BookingDraft = Omit<PreviewBooking, "id" | "status">;
type CustomerNotificationState = {
  source: CustomerDashboardData | null;
  alerts: readonly CustomerDashboardNotification[];
  unreadCount: number;
};

const DashboardContext = createContext<CustomerDashboard | null>(null);

export function useCustomerDashboard(): CustomerDashboard {
  const dashboard = useContext(DashboardContext);
  if (!dashboard) throw new Error("Customer dashboard context is missing");
  return dashboard;
}

export function CustomerDashboardShell({ referenceDay, customerName, dashboardData, dashboardMessage, children }: {
  referenceDay: string;
  customerName: string;
  dashboardData: CustomerDashboardData | null;
  dashboardMessage: string | null;
  children: ReactNode;
}): JSX.Element {
  const tenant = useTenant();
  const router = useRouter();
  const [data, setData] = useState(() => createPreviewData(referenceDay));
  const nextBookingReference = useRef(1052);
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<{ title: string; description: string } | null>(null);
  const [notificationState, setNotificationState] = useState<CustomerNotificationState>(() => ({
    source: dashboardData,
    alerts: dashboardData?.notifications ?? [],
    unreadCount: dashboardData?.metrics.unreadUpdates ?? 0,
  }));
  if (notificationState.source !== dashboardData) {
    setNotificationState({
      source: dashboardData,
      alerts: dashboardData?.notifications ?? [],
      unreadCount: dashboardData?.metrics.unreadUpdates ?? 0,
    });
  }
  const { alerts, unreadCount } = notificationState;
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const storefrontHref = `/${tenant.slug}`;

  async function markRead(notificationIds?: readonly string[]): Promise<void> {
    if (notificationIds && !alerts.some((alert) => notificationIds.includes(alert.id) && alert.unread)) return;
    if (!notificationIds && unreadCount === 0) return;

    setNotificationError(null);
    const result = await markCustomerNotificationsReadAction({
      slug: tenant.slug,
      ...(notificationIds ? { notificationIds: [...new Set(notificationIds)] } : {}),
    });
    if (!result.ok) {
      setNotificationError(result.error);
      console.error("[customer-notifications] Could not update notifications:", result.error);
      return;
    }

    setNotificationState((current) => ({
      ...current,
      alerts: current.alerts.map((alert) =>
        !notificationIds || notificationIds.includes(alert.id) ? { ...alert, unread: false } : alert,
      ),
      unreadCount: result.value.unreadUpdates,
    }));
    router.refresh();
  }

  function openAlert(alert: CustomerDashboardNotification): void {
    void markRead([alert.id]);
    const appointment = alert.appointmentId
      ? dashboardData?.upcomingAppointments.find((item) => item.id === alert.appointmentId)
      : undefined;
    if (appointment) setDialog({ kind: "booking", booking: toPreviewBooking(appointment) });
  }

  function updateBooking(booking: PreviewBooking, message: string): void {
    setData((current) => ({
      ...current,
      bookings: current.bookings.some((item) => item.id === booking.id)
        ? current.bookings.map((item) => item.id === booking.id ? booking : item)
        : [...current.bookings, booking],
    }));
    setDialog(null);
    setBookingSuccess({
      title: booking.status === "Cancelled" ? "Appointment Cancelled" : "Appointment Updated",
      description: message,
    });
  }

  function handleCustomerBookingRescheduled(booking: PreviewBooking, message: string): void {
    setData((current) => ({
      ...current,
      bookings: current.bookings.map((item) => item.id === booking.id ? booking : item),
    }));
    setDialog(null);
    setBookingSuccess({ title: "Appointment Rescheduled", description: message });
    router.refresh();
  }

  function createBooking(draft: BookingDraft): PreviewBooking {
    const booking: PreviewBooking = { ...draft, id: `AP-${nextBookingReference.current++}`, status: "Pending approval" };
    setData((current) => ({ ...current, bookings: [...current.bookings, booking] }));
    return booking;
  }

  function handleCustomerBookingCreated(
    booking: PublicBookingResultDto,
    serviceNames: string[],
    serviceIds: string[],
    branchId: string | null
  ): void {
    const serviceName = serviceNames.join(", ") || "appointment";
    const pending = booking.status === "pending_approval";
    const description = pending
      ? `Your ${serviceName} appointment was booked successfully and is pending confirmation.`
      : `Your ${serviceName} appointment has been confirmed.`;
    const customerBooking: PreviewBooking = {
      id: booking.appointmentId,
      services: [{
        name: serviceName,
        duration: booking.totalDurationMinutes,
        price: booking.totalPriceCents / 100,
      }],
      serviceIds,
      specialist: booking.assignedStaffName,
      staffId: booking.assignedStaffId,
      branchId,
      startsAt: booking.startsAt,
      status: pending ? "Pending approval" : "Confirmed",
    };
    setDialog(null);
    setBookingSuccess({
      title: pending ? "Booking Successful" : "Appointment Confirmed",
      description,
    });
    setData((current) => ({ ...current, bookings: [customerBooking, ...current.bookings] }));
    router.refresh();
  }

  return (
    <DashboardContext.Provider value={{
      bookings: data.bookings,
      visits: data.visits,
      unreadCount,
      customerName,
      dashboardData,
      dashboardMessage,
      createBooking,
      openDialog: setDialog,
    }}>
      <CustomerReviewExperience referenceDay={referenceDay} businessName={tenant.businessName} suppressNudge={dialog !== null}>
        <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
          <CustomerSidebar customerName={dashboardData?.customerName || customerName} alerts={alerts}
            notificationError={notificationError} onMarkAll={() => { void markRead(); }} onAlert={openAlert}
            onLogout={() => setDialog({ kind: "logout" })} />
          <PageContent id="customer-main" className="min-w-0 flex-1 lg:pt-6">
            {children}
          </PageContent>
          <CustomerDialogs dialog={dialog} referenceDay={referenceDay} bookings={data.bookings} onClose={() => setDialog(null)} onOpen={setDialog}
            onBookingChange={updateBooking} onBookingRescheduled={handleCustomerBookingRescheduled}
            onBookingCreated={handleCustomerBookingCreated} onLogout={() => {
              setDialog(null);
              router.replace(storefrontHref);
            }} />
          {bookingSuccess && (
            <StaffSuccessDialog {...bookingSuccess} onClose={() => setBookingSuccess(null)} />
          )}
        </div>
      </CustomerReviewExperience>
    </DashboardContext.Provider>
  );
}

function toPreviewBooking(appointment: CustomerDashboardAppointment): PreviewBooking {
  return {
    id: appointment.id,
    services: [{
      name: appointment.serviceNames.join(", ") || "Appointment",
      duration: appointment.durationMinutes,
      price: appointment.totalCents / 100,
    }],
    specialist: appointment.specialist,
    serviceIds: appointment.serviceIds,
    staffId: appointment.staffId,
    branchId: appointment.branchId,
    startsAt: appointment.startsAt,
    status: appointment.status === "confirmed" ? "Confirmed" : "Pending approval",
  };
}
