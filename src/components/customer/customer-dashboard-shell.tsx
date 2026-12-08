"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageContent } from "@/components/admin/primitives";
import { useDashboardDetailLink } from "@/components/merchant/use-dashboard-detail-link";
import { useInbox } from "@/components/notifications/inbox-provider";
import { Button } from "@/components/ui/button";
import type { CustomerBooking, PortalCatalog } from "@/features/customer-appointments/model";
import { useTenant } from "@/providers/tenant-provider";
import { toReviewVisit } from "./appointments/customer-review-visit";
import { CustomerDialogs } from "./customer-dialogs";
import { CustomerReviewExperience, CustomerReviewNudge } from "./customer-review-experience";
import { CustomerSidebar } from "./customer-sidebar";

type BookingDetailsDialog = { kind: "booking"; booking: CustomerBooking };

export type CustomerDialog =
  | BookingDetailsDialog
  | { kind: "reschedule" | "cancel"; booking: CustomerBooking; returnTo?: BookingDetailsDialog }
  | { kind: "receipt"; booking: CustomerBooking }
  | { kind: "book"; serviceIds?: readonly string[] }
  | { kind: "logout" };

type CustomerDashboard = {
  name: string;
  bookings: readonly CustomerBooking[];
  /** null when the business is not taking online bookings */
  catalog: PortalCatalog | null;
  timezone: string;
  today: string;
  unreadCount: number;
  openDialog: (dialog: CustomerDialog) => void;
  notify: (message: string) => void;
};

const DashboardContext = createContext<CustomerDashboard | null>(null);

export function useCustomerDashboard(): CustomerDashboard {
  const dashboard = useContext(DashboardContext);
  if (!dashboard) throw new Error("Customer dashboard context is missing");
  return dashboard;
}

export function CustomerDashboardShell({ name, bookings, catalog, timezone, today, children }: {
  name: string;
  bookings: readonly CustomerBooking[];
  catalog: PortalCatalog | null;
  timezone: string;
  today: string;
  children: ReactNode;
}): JSX.Element {
  const tenant = useTenant();
  const router = useRouter();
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

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function done(message: string): void {
    close();
    setToast({ message });
    router.refresh();
  }

  return (
    <DashboardContext.Provider value={{
      name, bookings, catalog, timezone, today, unreadCount, openDialog: setDialog,
      notify: (message) => setToast({ message }),
    }}>
      <CustomerReviewExperience visits={completed} customerName={name} businessName={tenant.businessName} suppressNudge={shown !== null}>
        <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
          <CustomerSidebar name={name} onLogout={() => setDialog({ kind: "logout" })} />
          <PageContent id="customer-main" className="min-w-0 flex-1 lg:pt-6">
            <CustomerReviewNudge />
            {children}
          </PageContent>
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
          )}
        </div>
      </CustomerReviewExperience>
    </DashboardContext.Provider>
  );
}
