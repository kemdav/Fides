"use client";

import { BookingTourResume } from "@/features/tutorial/booking-tour";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { useInbox } from "@/components/notifications/inbox-provider";
import { PageContent } from "@/components/admin/primitives";
import { StaffSuccessDialog } from "@/components/merchant/staff/staff-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerDialogs } from "./customer-dialogs";
import { CustomerReviewExperience } from "./customer-review-experience";
import { createPreviewData } from "./customer-preview-data";
import type { PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";
import { CustomerSidebar } from "./customer-sidebar";
import type {
  CustomerDashboardAppointment,
  CustomerDashboardData,
} from "@/features/customer-dashboard";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";

type BookingDetailsDialog = { kind: "booking"; booking: PreviewBooking };

export type CustomerDialog =
  | BookingDetailsDialog
  | { kind: "reschedule" | "cancel"; booking: PreviewBooking; returnTo?: BookingDetailsDialog }
  | { kind: "book"; service?: PreviewService }
  | { kind: "logout" };

type CustomerDashboard = {
  bookings: readonly PreviewBooking[];
  visits: readonly PreviewVisit[];
  customerName: string;
  dashboardData: CustomerDashboardData | null;
  dashboardMessage: string | null;
  createBooking: (draft: BookingDraft) => PreviewBooking;
  openDialog: (dialog: CustomerDialog) => void;
  notify: (message: string) => void;
};

type BookingDraft = Omit<PreviewBooking, "id" | "status">;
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
  const [toast, setToast] = useState<string | null>(null);
  const { refresh: refreshInbox } = useInbox();

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function openNotificationBooking(id: string): void {
    const appointment = dashboardData?.upcomingAppointments.find((item) => item.id === id);
    if (appointment) setDialog({ kind: "booking", booking: toPreviewBooking(appointment) });
    // an older or cancelled booking is not on this page: show it among the customer's bookings
    else router.push(`/${tenant.slug}/customer/appointments?${new URLSearchParams({ booking: id })}`);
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
    refreshInbox();
  }

  function handleCustomerBookingCancelled(booking: PreviewBooking, message: string): void {
    setData((current) => ({
      ...current,
      bookings: current.bookings.map((item) => item.id === booking.id ? booking : item),
    }));
    setDialog(null);
    setBookingSuccess({ title: "Appointment Cancelled", description: message });
    router.refresh();
    refreshInbox();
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
    refreshInbox();
  }

  return (
    <DashboardContext.Provider value={{
      bookings: data.bookings,
      visits: data.visits,
      customerName,
      dashboardData,
      dashboardMessage,
      createBooking,
      openDialog: setDialog,
      notify: setToast,
    }}>
      <CustomerReviewExperience businessName={tenant.businessName} tenantId={tenant.id} prompt={dashboardData?.reviewPrompt ?? null}
        suppressNudge={dialog !== null}>
        <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
          <CustomerSidebar customerName={dashboardData?.customerName || customerName} onOpenBooking={openNotificationBooking}
            onLogout={() => setDialog({ kind: "logout" })} />
          <PageContent id="customer-main" className="min-w-0 flex-1 lg:pt-6">
            <BookingTourResume />
            {children}
          </PageContent>
          <CustomerDialogs dialog={dialog} referenceDay={referenceDay} bookings={data.bookings} onClose={() => setDialog(null)} onOpen={setDialog}
            onBookingChange={updateBooking} onBookingCancelled={handleCustomerBookingCancelled}
            onBookingRescheduled={handleCustomerBookingRescheduled} onBookingCreated={handleCustomerBookingCreated} />
          {bookingSuccess && (
            <StaffSuccessDialog {...bookingSuccess} onClose={() => setBookingSuccess(null)} />
          )}
        </div>
        <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end">
          {toast && (
            <div className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl border border-hairline bg-ink py-1.5 pr-1.5 pl-4 text-sm font-semibold text-white shadow-popover">
              <Icon name="check-circle" className="size-5" />
              <p>{toast}</p>
              <Button variant="ghost" aria-label="Dismiss message" onClick={() => setToast(null)}
                className="size-10 shrink-0 p-0! text-white! hover:bg-white/15!">
                <Icon name="close" className="size-4" />
              </Button>
            </div>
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
