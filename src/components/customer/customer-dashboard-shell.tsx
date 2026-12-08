"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageContent } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { StaffSuccessDialog } from "@/components/merchant/staff/staff-confirmation-dialog";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerDialogs } from "./customer-dialogs";
import { CustomerReviewExperience } from "./customer-review-experience";
import { createPreviewData } from "./customer-preview-data";
import type { PreviewAlert, PreviewBooking, PreviewService, PreviewVisit } from "./customer-preview-data";
import { CustomerSidebar } from "./customer-sidebar";
import type { CustomerDashboardData } from "@/features/customer-dashboard";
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
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<{ title: string; description: string } | null>(null);
  const unreadCount = data.alerts.filter((alert) => alert.unread).length;
  const storefrontHref = `/${tenant.slug}`;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function markRead(id?: string): void {
    setData((current) => ({
      ...current,
      alerts: current.alerts.map((alert) => !id || alert.id === id ? { ...alert, unread: false } : alert),
    }));
  }

  function openAlert(alert: PreviewAlert): void {
    markRead(alert.id);
    if (alert.kind === "booking") {
      const booking = data.bookings.find((item) => item.id === alert.recordId);
      if (booking) setDialog({ kind: "booking", booking, alert });
    } else {
      const visit = data.visits.find((item) => item.id === alert.recordId);
      if (visit) setDialog({ kind: "receipt", visit, alert });
    }
  }

  function updateBooking(booking: PreviewBooking, message: string): void {
    setData((current) => ({
      ...current,
      bookings: current.bookings.some((item) => item.id === booking.id)
        ? current.bookings.map((item) => item.id === booking.id ? booking : item)
        : [...current.bookings, booking],
    }));
    setDialog(null);
    setToast({ message });
  }

  function handleCustomerBookingRescheduled(_booking: PreviewBooking, message: string): void {
    setDialog(null);
    setToast({ message });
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
    const alert: PreviewAlert = {
      id: `booking-${booking.appointmentId}`,
      title: pending ? "Booking Successful" : "Booking Confirmed",
      description,
      timestamp: new Date().toISOString(),
      icon: "check-circle",
      unread: true,
      kind: "booking",
      recordId: booking.appointmentId,
    };

    setDialog(null);
    setBookingSuccess({
      title: pending ? "Booking Successful" : "Appointment Confirmed",
      description,
    });
    setData((current) => ({
      ...current,
      bookings: [customerBooking, ...current.bookings],
      alerts: [alert, ...current.alerts],
    }));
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
          <CustomerSidebar customerName={dashboardData?.customerName || customerName} alerts={data.alerts}
            onMarkAll={() => markRead()} onAlert={openAlert} onLogout={() => setDialog({ kind: "logout" })} />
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
        <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end">
          {toast && (
            <div className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl border border-hairline bg-ink py-1.5 pr-1.5 pl-4 text-sm font-semibold text-white shadow-popover">
              <Icon name="check-circle" className="size-5" />
              <p>{toast.message}</p>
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
