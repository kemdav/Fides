"use client";

import { createContext, useContext, useEffect, useId, useMemo, useState } from "react";
import type { JSX, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { Icon } from "@/components/admin/icon";
import { PageContent } from "@/components/admin/primitives";
import { useInbox } from "@/components/notifications/inbox-provider";
import { Button } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import type { CustomerBooking } from "@/features/customer-appointments/model";
import type { BookingTarget } from "@/features/customer-appointments/schema";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerBookingDialogs } from "./appointments/customer-dialogs";
import type { BookingDialog } from "./appointments/customer-dialogs";
import { CustomerSidebar } from "./customer-sidebar";

type CustomerDashboard = {
  name: string;
  bookings: readonly CustomerBooking[];
  today: string;
  unreadCount: number;
  openDialog: (dialog: BookingDialog) => void;
};

const DashboardContext = createContext<CustomerDashboard | null>(null);

export function useCustomerDashboard(): CustomerDashboard {
  const dashboard = useContext(DashboardContext);
  if (!dashboard) throw new Error("Customer dashboard context is missing");
  return dashboard;
}

export function CustomerDashboardShell({ name, bookings, today, children }: {
  name: string;
  bookings: readonly CustomerBooking[];
  today: string;
  children: ReactNode;
}): JSX.Element {
  const { slug } = useTenant();
  const router = useRouter();
  const [dialog, setDialog] = useState<BookingDialog | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { unread: unreadCount } = useInbox();
  const appointmentId = dialog?.booking.id;
  const target = useMemo<BookingTarget | null>(() => (appointmentId ? { slug, appointmentId } : null), [slug, appointmentId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <DashboardContext.Provider value={{ name, bookings, today, unreadCount, openDialog: setDialog }}>
      <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
        <CustomerSidebar name={name} onLogout={() => setLeaving(true)} />
        <PageContent id="customer-main" className="min-w-0 flex-1 lg:pt-6">
          {children}
        </PageContent>
        <CustomerBookingDialogs dialog={dialog} target={target} slug={slug} onClose={() => setDialog(null)} onOpen={setDialog}
          onDone={(message) => {
            setDialog(null);
            setToast(message);
            router.refresh();
          }} />
        <LogoutDialog open={leaving} slug={slug} onClose={() => setLeaving(false)} />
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
    </DashboardContext.Provider>
  );
}

function LogoutDialog({ open, slug, onClose }: { open: boolean; slug: string; onClose: () => void }): JSX.Element {
  const titleId = useId();

  return (
    <DashboardModal open={open} labelledBy={titleId} onClose={onClose}>
      <DashboardModalHeader titleId={titleId} title="Log out?" onClose={onClose} />
      <DashboardModalBody>
        <p className="text-sm text-body">You will need to sign in again to see your bookings.</p>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onClose}>Stay signed in</Button>
        <form action={logout} className="flex">
          <input type="hidden" name="workspace" value={slug} />
          <Button type="submit" variant="brand" size="dialog" className="w-full">Log out</Button>
        </form>
      </DashboardModalFooter>
    </DashboardModal>
  );
}
