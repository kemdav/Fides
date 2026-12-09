"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { PageHeading, StatusPill, Surface } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClasses } from "@/components/ui/input";
import { BOOKING_STATUS, bookingDayKey, bookingReference, timezoneLabel } from "@/features/customer-appointments/model";
import type { PortalCatalog } from "@/features/customer-appointments/model";
import { formatPeso } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmButton, BookingServiceCount, BookingSummaryDetails } from "./customer-booking-summary";
import type { SummaryItem } from "./customer-booking-summary";
import { BookingOptions, BookingSchedule, ServiceCatalog } from "./customer-service-selection";
import { useNewBooking } from "./use-new-booking";

type Confirmation = {
  appointmentId: string;
  reference: string;
  status: "confirmed" | "pending_approval";
  services: SummaryItem[];
  addOns: SummaryItem[];
  branch: string;
  specialist: string;
  day: string;
  startsAt: string;
  timezone: string;
  qrPassToken: string | null;
  qrPassExpiresAt: string | null;
};

export function CustomerServices({ catalog }: { catalog: PortalCatalog | null }): JSX.Element {
  if (catalog) return <ServiceBooking catalog={catalog} />;
  return (
    <>
      <PageHeading title="Services & Booking" />
      <Surface className="border border-hairline">
        <EmptyState compact title="Online booking is unavailable" description="This business is not taking online bookings right now. Please contact them directly." />
      </Surface>
    </>
  );
}

function ServiceBooking({ catalog }: { catalog: PortalCatalog }): JSX.Element | null {
  const { businessName, slug } = useTenant();
  const router = useRouter();
  const modalTitle = useId();
  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const draft = useNewBooking(slug, catalog);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  if (!draft) return null;

  const hasServices = draft.services.length > 0;
  const summary = {
    services: draft.services, addOns: draft.addons, branch: draft.branch.name, specialist: draft.staffName,
    day: draft.day, startsAt: draft.startsAt, timezone: draft.timezone,
  };

  function confirm(): void {
    if (!draft) return;
    const booked = summary;
    draft.submit((result) => {
      setConfirmation({
        ...booked,
        appointmentId: result.appointmentId,
        reference: bookingReference(result.appointmentId),
        status: result.status,
        specialist: result.assignedStaffName || booked.specialist,
        day: bookingDayKey(result.startsAt, result.timezone),
        startsAt: result.startsAt,
        timezone: result.timezone,
        qrPassToken: result.qrPassToken ?? null,
        qrPassExpiresAt: result.qrPassExpiresAt ?? null,
      });
      setSummaryOpen(false);
      router.refresh();
    });
  }

  function closeDialog(): void {
    setSummaryOpen(false);
    setConfirmation(null);
  }

  const contactFields = hasServices && (draft.needsName || draft.needsEmail || draft.needsPhone) && (
    <div className="space-y-3">
      {draft.needsName && (
        <div className="flex flex-col gap-2">
          <label htmlFor={nameId} className="text-sm font-semibold">Full name</label>
          <input id={nameId} type="text" autoComplete="name" maxLength={120} value={draft.name}
            onChange={(event) => draft.setName(event.target.value)} className={inputClasses(false)} />
        </div>
      )}
      {draft.needsEmail && (
        <div className="flex flex-col gap-2">
          <label htmlFor={emailId} className="text-sm font-semibold">Email address</label>
          <input id={emailId} type="email" autoComplete="email" maxLength={200} value={draft.email}
            onChange={(event) => draft.setEmail(event.target.value)} className={inputClasses(false)} />
        </div>
      )}
      {draft.needsPhone && (
        <div className="flex flex-col gap-2">
          <label htmlFor={phoneId} className="text-sm font-semibold">Phone number</label>
          <input id={phoneId} type="tel" autoComplete="tel" maxLength={30} value={draft.phone}
            onChange={(event) => draft.setPhone(event.target.value)} className={inputClasses(false)} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <PageHeading title="Services & Booking"
        description={`Browse treatments, customize add-ons, and reserve your visit at ${businessName}`}
        actions={<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon name="clock" className="size-4" />{timezoneLabel(draft.timezone)}</span>} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-12">
        <div className="grid min-w-0 gap-5 lg:col-span-8">
          <ServiceCatalog catalog={draft.branch.bootstrap.services} selectedServices={draft.services} onToggle={draft.toggleService} />
          {hasServices && (
            <div className="grid min-w-0 gap-5 motion-safe:animate-[rise-in_250ms_ease-out_both]">
              <BookingOptions compatibleAddOns={draft.compatibleAddons} addOns={draft.addons} onToggleAddOn={draft.toggleAddon}
                branches={catalog.branches} branchIndex={draft.branchIndex} onSelectBranch={draft.setBranchIndex}
                specialists={draft.staff} specialistId={draft.staffId} onSelectSpecialist={draft.setStaffId} />
              <BookingSchedule day={draft.day} today={draft.today} timezone={draft.timezone} loading={draft.loading}
                startsAt={draft.startsAt} slots={draft.slots} notes={draft.notes} isDayAvailable={draft.isDayAvailable}
                onDayChange={draft.setDay} onTimeChange={draft.setStartsAt} onNotesChange={draft.setNotes} />
            </div>
          )}
        </div>
        <aside aria-labelledby="booking-summary-title" className="hidden min-w-0 lg:sticky lg:top-6 lg:col-span-4 lg:block">
          <Surface className="space-y-4 rounded-xl border border-hairline lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <h2 id="booking-summary-title" className="font-display text-2xl leading-tight">Booking Summary</h2>
            <BookingSummaryDetails {...summary} />
            {contactFields}
            {draft.error && <p role="alert" className="text-sm text-danger-dark">{draft.error}</p>}
            <BookingConfirmButton hint={draft.hint} pending={draft.pending} onConfirm={confirm} />
          </Surface>
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-popover sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden">
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-xs font-semibold text-muted">Booking Summary</p>
            {hasServices && <BookingServiceCount count={draft.services.length} />}
          </div>
          <p aria-live="polite" className="text-sm font-semibold tabular-nums">
            {hasServices ? `${formatPeso(draft.cents)} · ${draft.minutes} min` : "No service selected"}
          </p>
        </div>
        <Button variant={hasServices ? "brand" : "outline"} size="dialog" aria-haspopup="dialog"
          onClick={() => setSummaryOpen(true)}>View Summary</Button>
      </div>

      <DashboardModal open={summaryOpen || Boolean(confirmation)} labelledBy={modalTitle} onClose={closeDialog} closeOnBackdrop
        className={summaryOpen ? "max-w-md max-lg:mb-0 max-lg:w-full max-lg:max-w-none max-lg:rounded-b-none" : "max-w-xl"}>
        {confirmation ? (
          <>
            <DashboardModalHeader key="confirmation" titleId={modalTitle}
              title={confirmation.status === "confirmed" ? "Your Booking Is Confirmed" : "Booking Request Received"}
              onClose={closeDialog}
              description={confirmation.status === "confirmed" ? "Your visit is confirmed. Save your one-time check-in QR pass below." : `${businessName} will review your request.`}
              icon={<span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-burnt motion-safe:animate-[rise-in_300ms_ease-out_both] sm:size-12">
                <Icon name="check-circle" className="size-6" />
              </span>} />
            <DashboardModalBody>
              <div className="overflow-hidden rounded-xl border border-hairline">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-brand-tint px-4 py-3">
                  <dl>
                    <dt className="text-xs text-muted">Booking Reference</dt>
                    <dd className="font-semibold tabular-nums">{confirmation.reference}</dd>
                  </dl>
                  <StatusPill tone={BOOKING_STATUS[confirmation.status].tone} className="rounded-full!">{BOOKING_STATUS[confirmation.status].label}</StatusPill>
                </header>
                <div className="p-4">
                  <BookingSummaryDetails {...confirmation} />
                </div>
              </div>
              {confirmation.status === "confirmed" ? (
                <div className="mt-4 space-y-2">
                  <AppointmentCheckInCode
                    code={confirmation.qrPassToken ?? confirmation.appointmentId}
                    expiresAt={confirmation.qrPassExpiresAt}
                    timeZone={confirmation.timezone}
                    oneTime
                    downloadName={`${slug}-${confirmation.reference.toLowerCase()}-qr.png`}
                  />
                  <p className="text-xs leading-5 text-muted">
                    Present this one-time QR code at the front desk when you arrive. It is valid for one check-in only.
                  </p>
                </div>
              ) : (
                <p role="status" className="mt-4 rounded-xl bg-warn-bg px-4 py-3 text-sm leading-6 text-warn-fg">
                  Your booking is awaiting approval. Your one-time check-in QR code will appear once the business confirms it.
                </p>
              )}
            </DashboardModalBody>
            <DashboardModalFooter>
              <Button variant="secondary" size="form" className="w-full sm:w-auto sm:flex-1" onClick={() => {
                closeDialog();
                window.scrollTo({ top: 0 });
              }}>Book Another Visit</Button>
              <Link href={`/${slug}/customer/bookings`} onClick={closeDialog}
                className={buttonClasses({ variant: "brand", size: "form", className: "w-full sm:w-auto sm:flex-1" })}>View in My Bookings</Link>
            </DashboardModalFooter>
          </>
        ) : summaryOpen && (
          <>
            <DashboardModalHeader key="summary" titleId={modalTitle} title="Booking Summary" onClose={closeDialog} />
            <DashboardModalBody>
              <BookingSummaryDetails {...summary} />
              {contactFields}
              {draft.error && <p role="alert" className="text-sm text-danger-dark">{draft.error}</p>}
            </DashboardModalBody>
            <DashboardModalFooter>
              <BookingConfirmButton hint={draft.hint} pending={draft.pending} onConfirm={confirm} onCancel={closeDialog} />
            </DashboardModalFooter>
          </>
        )}
      </DashboardModal>
    </>
  );
}
