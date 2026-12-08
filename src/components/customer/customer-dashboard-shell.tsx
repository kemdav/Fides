"use client";

<<<<<<< HEAD
import { createContext, useContext, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useInbox } from "@/components/notifications/inbox-provider";
import { PageContent } from "@/components/admin/primitives";
import { StaffSuccessDialog } from "@/components/merchant/staff/staff-confirmation-dialog";
=======
import { createContext, useContext, useEffect, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageContent } from "@/components/admin/primitives";
import { useDashboardDetailLink } from "@/components/merchant/use-dashboard-detail-link";
import { useInbox } from "@/components/notifications/inbox-provider";
import { Button } from "@/components/ui/button";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
import { useTenant } from "@/providers/tenant-provider";
import { toReviewVisit } from "./appointments/customer-review-visit";
import { CustomerDialogs } from "./customer-dialogs";
import { CustomerReviewExperience, CustomerReviewNudge } from "./customer-review-experience";
import { CustomerSidebar } from "./customer-sidebar";
import type {
  CustomerDashboardAppointment,
  CustomerDashboardData,
} from "@/features/customer-dashboard";
import type { PublicBookingResultDto } from "@/lib/booking/dtos";

type BookingDetailsDialog = { kind: "booking"; booking: CustomerBooking };

export type CustomerDialog =
  | BookingDetailsDialog
  | { kind: "reschedule" | "cancel"; booking: CustomerBooking; returnTo?: BookingDetailsDialog }
  | { kind: "receipt"; booking: CustomerBooking }
  | { kind: "book"; serviceIds?: readonly string[] }
  | { kind: "logout" };

type CustomerDashboard = {
<<<<<<< HEAD
  bookings: readonly PreviewBooking[];
  visits: readonly PreviewVisit[];
  customerName: string;
  dashboardData: CustomerDashboardData | null;
  dashboardMessage: string | null;
  createBooking: (draft: BookingDraft) => PreviewBooking;
  openDialog: (dialog: CustomerDialog) => void;
};

type BookingDraft = Omit<PreviewBooking, "id" | "status">;
=======
  name: string;
  bookings: readonly CustomerBooking[];
  /** null when the business is not taking online bookings */
  catalog: PortalCatalog | null;
  timezone: string;
  today: string;
  unreadCount: number;
  openDialog: (dialog: CustomerDialog) => void;
};

>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
const DashboardContext = createContext<CustomerDashboard | null>(null);

export function useCustomerDashboard(): CustomerDashboard {
  const dashboard = useContext(DashboardContext);
  if (!dashboard) throw new Error("Customer dashboard context is missing");
  return dashboard;
}

<<<<<<< HEAD
export function CustomerDashboardShell({ referenceDay, customerName, dashboardData, dashboardMessage, children }: {
  referenceDay: string;
  customerName: string;
  dashboardData: CustomerDashboardData | null;
  dashboardMessage: string | null;
=======
export function CustomerDashboardShell({ name, bookings, catalog, timezone, today, children }: {
  name: string;
  bookings: readonly CustomerBooking[];
  catalog: PortalCatalog | null;
  timezone: string;
  today: string;
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  children: ReactNode;
}): JSX.Element {
  const tenant = useTenant();
  const router = useRouter();
<<<<<<< HEAD
  const [data, setData] = useState(() => createPreviewData(referenceDay));
  const nextBookingReference = useRef(1052);
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<{ title: string; description: string } | null>(null);
  const { refresh: refreshInbox } = useInbox();
=======
  const [dialog, setDialog] = useState<CustomerDialog | null>(null);
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const { unread: unreadCount } = useInbox();
  const completed = bookings.filter((booking) => booking.status === "completed").map(toReviewVisit);
  // a notification links to one booking. only the customer's own records are ever looked in
  const { recordId, close: closeLink } = useDashboardDetailLink("booking");
  const linked = bookings.find((booking) => booking.id === recordId);
  const shown: CustomerDialog | null = dialog ?? (linked ? { kind: "booking", booking: linked } : null);

  // the portal may have loaded before the change the notification is about
  useEffect(() => {
    if (recordId) router.refresh();
  }, [recordId, router]);

  function close(): void {
    setDialog(null);
    closeLink();
  }
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577

  function openNotificationBooking(id: string): void {
    const appointment = dashboardData?.upcomingAppointments.find((item) => item.id === id);
    if (appointment) setDialog({ kind: "booking", booking: toPreviewBooking(appointment) });
  }

<<<<<<< HEAD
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

  function createBooking(draft: BookingDraft): PreviewBooking {
    const booking: PreviewBooking = { ...draft, id: `AP-${nextBookingReference.current++}`, status: "Pending approval" };
    setData((current) => ({ ...current, bookings: [...current.bookings, booking] }));
    return booking;
=======
  function done(message: string): void {
    close();
    setToast({ message });
    router.refresh();
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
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
<<<<<<< HEAD
    <DashboardContext.Provider value={{
      bookings: data.bookings,
      visits: data.visits,
      customerName,
      dashboardData,
      dashboardMessage,
      createBooking,
      openDialog: setDialog,
    }}>
      <CustomerReviewExperience referenceDay={referenceDay} businessName={tenant.businessName} suppressNudge={dialog !== null}>
        <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
          <CustomerSidebar customerName={dashboardData?.customerName || customerName} onOpenBooking={openNotificationBooking}
            onLogout={() => setDialog({ kind: "logout" })} />
=======
    <DashboardContext.Provider value={{ name, bookings, catalog, timezone, today, unreadCount, openDialog: setDialog }}>
      <CustomerReviewExperience visits={completed} customerName={name} businessName={tenant.businessName} suppressNudge={shown !== null}>
        <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
          <CustomerSidebar name={name} onLogout={() => setDialog({ kind: "logout" })} />
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
          <PageContent id="customer-main" className="min-w-0 flex-1 lg:pt-6">
            <CustomerReviewNudge />
            {children}
          </PageContent>
<<<<<<< HEAD
          <CustomerDialogs dialog={dialog} referenceDay={referenceDay} bookings={data.bookings} onClose={() => setDialog(null)} onOpen={setDialog}
            onBookingChange={updateBooking} onBookingRescheduled={handleCustomerBookingRescheduled}
            onBookingCreated={handleCustomerBookingCreated} />
          {bookingSuccess && (
            <StaffSuccessDialog {...bookingSuccess} onClose={() => setBookingSuccess(null)} />
=======
          <CustomerDialogs dialog={shown} catalog={catalog} onClose={close} onOpen={setDialog} onDone={done} />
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
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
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
