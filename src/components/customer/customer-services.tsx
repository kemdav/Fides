"use client";

import { useId, useState } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { getManilaDateKey } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmButton, BookingServiceCount, BookingSummaryDetails } from "./customer-booking-summary";
import { useCustomerDashboard } from "./customer-dashboard-shell";
import { formatPreviewPrice, getPreviewBookingEstimate, manilaTimeLabel } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";
import { defaultSpecialist, getCatalogSlots, getCompatibleAddOns, hasCatalogAvailability } from "./customer-service-catalog";
import type { CatalogAddOn, CatalogService, StudioSpecialist } from "./customer-service-catalog";
import { BookingOptions, BookingSchedule, ServiceCatalog } from "./customer-service-selection";

export interface CustomerServicesProps {
  initialServices: readonly CatalogService[];
  categories: readonly string[];
  branches: readonly string[];
  specialists: readonly StudioSpecialist[];
}

export function CustomerServices({
  initialServices,
  categories,
  branches,
  specialists,
}: CustomerServicesProps): JSX.Element {
  const { businessName, slug } = useTenant();
  const { bookings, createBooking } = useCustomerDashboard();
  const modalTitle = useId();
  const defaultBranch = branches[0] ?? "Main";
  const initialSpecialist = specialists[0] ?? defaultSpecialist;
  const availableBranches = branches.length > 0 ? branches : [defaultBranch];
  const availableSpecialists = specialists.length > 0 ? specialists : [defaultSpecialist];

  const [services, setServices] = useState<CatalogService[]>([]);
  const [addOns, setAddOns] = useState<CatalogAddOn[]>([]);
  const [branch, setBranch] = useState(defaultBranch);
  const [specialist, setSpecialist] = useState<StudioSpecialist>(initialSpecialist);
  const [day, setDay] = useState("");
  const [requestedTime, setRequestedTime] = useState("");
  const [notes, setNotes] = useState("");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<PreviewBooking | null>(null);
  const [bookingError, setBookingError] = useState("");

  const now = new Date();
  const today = getManilaDateKey(now);
  const hasServices = services.length > 0;
  const compatibleAddOns = getCompatibleAddOns(services);
  const estimate = getPreviewBookingEstimate(services, addOns);
  const slots = hasServices ? getCatalogSlots(day || today, estimate.duration, bookings, now) : [];
  const startsAt = day && slots.some((slot) => slot.startsAt === requestedTime && slot.available) ? requestedTime : "";
  const summary = { services, addOns, branch, specialist: specialist.name, day, startsAt };

  let hint = "";
  if (!hasServices) hint = "Select a service or package to get started.";
  else if (!day) hint = "Choose an appointment date to continue.";
  else if (!startsAt) hint = "Choose an available time to continue.";

  function updateSelection(nextServices: CatalogService[], nextAddOns: CatalogAddOn[]): void {
    setServices(nextServices);
    setAddOns(nextAddOns);
    setBookingError("");
    if (!day || !nextServices.length) {
      setDay("");
      setRequestedTime("");
      return;
    }
    const { duration } = getPreviewBookingEstimate(nextServices, nextAddOns);
    const availableTimes = getCatalogSlots(day, duration, bookings, new Date()).filter((slot) => slot.available);
    if (!availableTimes.length) setDay("");
    if (requestedTime && !availableTimes.some((slot) => slot.startsAt === requestedTime)) {
      setRequestedTime("");
    }
  }

  function toggleService(item: CatalogService): void {
    const isSelected = services.some((service) => service.id === item.id);
    const next = isSelected
      ? services.filter((service) => service.id !== item.id)
      : [...services, item];
    const compatible = getCompatibleAddOns(next);
    const compatibleIds = new Set(compatible.map((addOn) => addOn.id));
    updateSelection(next, addOns.filter((addOn) => compatibleIds.has(addOn.id)));
  }

  function changeAddOn(addOn: CatalogAddOn, checked: boolean): void {
    const next = checked
      ? (addOns.some((item) => item.id === addOn.id) ? addOns : [...addOns, addOn])
      : addOns.filter((item) => item.id !== addOn.id);
    updateSelection(services, next);
  }

  function selectDay(value: string): void {
    if (value === day) return;
    setDay(value);
    setRequestedTime("");
    setBookingError("");
  }

  function resetDraft(): void {
    setServices([]);
    setAddOns([]);
    setBranch(defaultBranch);
    setSpecialist(initialSpecialist);
    setDay("");
    setRequestedTime("");
    setNotes("");
    setBookingError("");
  }

  function confirm(): void {
    if (!hasServices || !day || !startsAt) return;
    if (!getCatalogSlots(day, estimate.duration, bookings, new Date())
      .some((slot) => slot.startsAt === startsAt && slot.available)) {
      setRequestedTime("");
      setBookingError("That time is unavailable. Choose another appointment time.");
      return;
    }

    const booking = createBooking({
      services: services.map(({ name, price, duration }) => ({ name, price, duration })),
      specialist: specialist.name,
      addOns,
      branch,
      startsAt,
      notes: notes.trim() || undefined,
    });
    setConfirmation(booking);
    setSummaryOpen(false);
    resetDraft();
  }

  function closeDialog(): void {
    setSummaryOpen(false);
    setConfirmation(null);
    resetDraft();
  }

  return (
    <>
      <PageHeading title="Services & Booking"
        description={`Browse treatments, customize add-ons, and reserve your visit at ${businessName}`}
        actions={<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon name="clock" className="size-4" />{manilaTimeLabel}</span>} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-12">
        <div className="grid min-w-0 gap-5 lg:col-span-8">
          <ServiceCatalog catalog={initialServices} categories={categories} selectedServices={services} onToggle={toggleService} />
          {hasServices && (
            <div className="grid min-w-0 gap-5 motion-safe:animate-[rise-in_250ms_ease-out_both]">
              <BookingOptions
                compatibleAddOns={compatibleAddOns}
                addOns={addOns}
                onToggleAddOn={changeAddOn}
                branches={availableBranches}
                branch={branch}
                onSelectBranch={setBranch}
                specialists={availableSpecialists}
                specialist={specialist}
                onSelectSpecialist={setSpecialist}
              />
              <BookingSchedule
                step={compatibleAddOns.length > 0 ? 4 : 3}
                day={day}
                today={today}
                startsAt={startsAt}
                slots={slots}
                notes={notes}
                isDayAvailable={(date) => hasCatalogAvailability(date, estimate.duration, bookings, now)}
                onDayChange={selectDay}
                onTimeChange={(value) => {
                  setRequestedTime(value);
                  setBookingError("");
                }}
                onNotesChange={setNotes}
              />
            </div>
          )}
        </div>
        <aside aria-labelledby="booking-summary-title" className="hidden min-w-0 lg:sticky lg:top-6 lg:col-span-4 lg:block">
          <Surface className="space-y-4 rounded-xl border border-hairline lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <h2 id="booking-summary-title" className="font-display text-2xl leading-tight">Booking Summary</h2>
            <BookingSummaryDetails {...summary} />
            {bookingError && <p role="alert" className="text-sm text-danger-dark">{bookingError}</p>}
            <BookingConfirmButton hint={hint} onConfirm={confirm} />
          </Surface>
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-popover sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden">
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-xs font-semibold text-muted">Booking Summary</p>
            {hasServices && <BookingServiceCount count={services.length} />}
          </div>
          <p aria-live="polite" className="text-sm font-semibold tabular-nums">
            {hasServices ? `${formatPreviewPrice(estimate.price)} · ${estimate.duration} min` : "No service selected"}
          </p>
        </div>
        <Button variant={hasServices ? "brand" : "outline"} size="dialog" aria-haspopup="dialog"
          onClick={() => setSummaryOpen(true)}>View Summary</Button>
      </div>

      <DashboardModal open={summaryOpen || Boolean(confirmation)} labelledBy={modalTitle} onClose={closeDialog} closeOnBackdrop
        className={summaryOpen ? "max-w-md max-lg:mb-0 max-lg:w-full max-lg:max-w-none max-lg:rounded-b-none" : "max-w-xl"}>
        {confirmation ? (
          <>
            <DashboardModalHeader key="confirmation" titleId={modalTitle} title="Booking Request Received" onClose={closeDialog}
              description="Your visit is saved in this preview."
              icon={<span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-brand-tint text-burnt motion-safe:animate-[rise-in_300ms_ease-out_both] sm:size-12">
                <Icon name="check-circle" className="size-6" />
              </span>} />
            <DashboardModalBody>
              <div className="overflow-hidden rounded-xl border border-hairline">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-brand-tint px-4 py-3">
                  <dl>
                    <dt className="text-xs text-muted">Booking Reference</dt>
                    <dd className="font-semibold tabular-nums">{confirmation.id}</dd>
                  </dl>
                  <AppointmentStatusPill status={confirmation.status} className="rounded-full!" />
                </header>
                <div className="p-4">
                  <BookingSummaryDetails services={confirmation.services} addOns={confirmation.addOns ?? []}
                    branch={confirmation.branch ?? defaultBranch} specialist={confirmation.specialist}
                    day={getManilaDateKey(confirmation.startsAt)} startsAt={confirmation.startsAt} />
                </div>
              </div>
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
              {bookingError && <p role="alert" className="text-sm text-danger-dark">{bookingError}</p>}
            </DashboardModalBody>
            <DashboardModalFooter>
              <BookingConfirmButton hint={hint} onConfirm={confirm} onCancel={closeDialog} />
            </DashboardModalFooter>
          </>
        )}
      </DashboardModal>
    </>
  );
}
