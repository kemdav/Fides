"use client";

import { useEffect, useId, useState, useTransition } from "react";
import type { JSX } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getAvailableSlots, submitPublicBooking } from "@/app/(site)/[slug]/book/actions";
import { Icon } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { AppointmentCheckInCode } from "@/components/merchant/appointments/appointment-check-in-code";
import { AppointmentStatusPill } from "@/components/merchant/appointment-status-pill";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { inputClasses } from "@/components/ui/input";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { addDaysToDateKey } from "@/lib/booking/availability";
import type { AvailableDayDto } from "@/lib/booking/dtos";
import { getManilaDateKey, MANILA_TIMEZONE } from "@/lib/date-utils";
import { bookingContactSchema } from "@/lib/validations/booking";
import { useTenant } from "@/providers/tenant-provider";
import { BookingConfirmButton, BookingServiceCount, BookingSummaryDetails } from "./customer-booking-summary";
import { formatPreviewPrice, getPreviewBookingEstimate, manilaTimeLabel } from "./customer-preview-data";
import type { PreviewTreatment } from "./customer-preview-data";
import { defaultSpecialist, getCompatibleAddOns } from "./customer-service-catalog";
import type { CatalogAddOn, CatalogService, CatalogSlot, StudioSpecialist } from "./customer-service-catalog";
import { BookingOptions, BookingSchedule, ServiceCatalog } from "./customer-service-selection";

const SHOWN_DAYS = 60;
// one availability request covers at most 31 days
const CHUNK_DAYS = 31;

type LoadedSlots = {
  key: string;
  days: AvailableDayDto[];
  error: string;
};

type PortalConfirmation = {
  appointmentId: string;
  reference: string;
  status: "confirmed" | "pending_approval";
  services: readonly PreviewTreatment[];
  addOns: readonly CatalogAddOn[];
  branch: string;
  specialist: string;
  startsAt: string;
  timezone: string;
  qrPassToken: string | null;
  qrPassExpiresAt: string | null;
};

export interface CustomerServicesProps {
  initialServices: readonly CatalogService[];
  categories: readonly string[];
  branches: readonly string[];
  branchOptions?: readonly { id: string; name: string }[];
  specialists: readonly StudioSpecialist[];
  initialContact?: { name: string; email: string; phone: string };
}

export function CustomerServices({
  initialServices,
  categories,
  branches,
  branchOptions = [],
  specialists,
  initialContact,
}: CustomerServicesProps): JSX.Element {
  const { businessName, slug } = useTenant();
  const router = useRouter();
  const modalTitle = useId();
  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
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
  const [customerName, setCustomerName] = useState(initialContact?.name ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialContact?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialContact?.phone ?? "");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<PortalConfirmation | null>(null);
  const [bookingError, setBookingError] = useState("");
  const [slotReloads, setSlotReloads] = useState(0);
  const [loadedSlots, setLoadedSlots] = useState<LoadedSlots | null>(null);
  const [isSubmitting, startSubmit] = useTransition();

  const today = getManilaDateKey(new Date());
  const lastDay = addDaysToDateKey(today, SHOWN_DAYS);
  const hasServices = services.length > 0;
  const compatibleAddOns = getCompatibleAddOns(services);
  const estimate = getPreviewBookingEstimate(services, addOns);

  const selectedServiceIds = services.filter((item) => item.kind === "service").map((item) => item.id);
  const selectedPackageIds = services.filter((item) => item.kind === "package").map((item) => item.id);
  // single-branch tenants match the public booking page by not scoping queries to a branch_id
  const selectedBranchId = branchOptions.length > 1
    ? branchOptions.find((item) => item.name === branch)?.id
    : undefined;

  const availabilityRequest = hasServices
    ? {
        slug,
        serviceId: selectedServiceIds[0] ?? null,
        extraServiceIds: selectedServiceIds.slice(1),
        packageIds: selectedPackageIds,
        addonIds: addOns.map((item) => item.id),
        staffId: specialist.id === "any" ? "any" : specialist.id,
        branchId: selectedBranchId,
      }
    : null;
  const availabilityKey = availabilityRequest ? JSON.stringify([availabilityRequest, slotReloads]) : "";

  useEffect(() => {
    if (!availabilityKey) return;
    let live = true;
    const [request] = JSON.parse(availabilityKey) as [NonNullable<typeof availabilityRequest>, number];
    const ranges: { fromDate: string; toDate: string }[] = [];
    for (let from = today; from <= lastDay; from = addDaysToDateKey(from, CHUNK_DAYS)) {
      const to = addDaysToDateKey(from, CHUNK_DAYS - 1);
      ranges.push({ fromDate: from, toDate: to < lastDay ? to : lastDay });
    }
    void Promise.all(ranges.map((range) => getAvailableSlots({ ...request, ...range })))
      .then((results) => {
        if (!live) return;
        const failed = results.find((result) => !result.ok);
        setLoadedSlots({
          key: availabilityKey,
          days: results.flatMap((result) => (result.ok ? result.data.days : [])),
          error: failed && !failed.ok ? failed.error.message : "",
        });
      })
      .catch(() => {
        if (live) {
          setLoadedSlots({
            key: availabilityKey,
            days: [],
            error: "Unable to load available times. Please try again.",
          });
        }
      });
    return () => {
      live = false;
    };
  }, [availabilityKey, today, lastDay]);

  const activeLoaded = loadedSlots?.key === availabilityKey ? loadedSlots : null;
  const isLoadingSlots = Boolean(availabilityKey) && !activeLoaded;
  const slots: CatalogSlot[] = (activeLoaded?.days.find((item) => item.date === day)?.slots ?? []).map(
    (slot) => ({
      startsAt: slot.startsAt,
      label: slot.startTimeLabel,
      available: slot.available,
    }),
  );
  const startsAt = day && slots.some((slot) => slot.startsAt === requestedTime && slot.available)
    ? requestedTime
    : "";
  const summary = { services, addOns, branch, specialist: specialist.name, day, startsAt };

  const needsName = !initialContact?.name;
  const needsEmail = !initialContact?.email;
  const needsPhone = !initialContact?.phone;
  const nameValid = bookingContactSchema.shape.customerName.safeParse(customerName).success;
  const emailValid = bookingContactSchema.shape.customerEmail.safeParse(customerEmail).success;
  const phoneValid = bookingContactSchema.shape.customerPhone.safeParse(customerPhone).success;

  let hint = "";
  if (isSubmitting) hint = "Confirming your booking…";
  else if (!hasServices) hint = "Select a service or package to get started.";
  else if (isLoadingSlots) hint = "Loading available times…";
  else if (!day) hint = "Choose an appointment date to continue.";
  else if (!startsAt) hint = "Choose an available time to continue.";
  else if (!nameValid) hint = "Add your full name to continue.";
  else if (!emailValid) hint = "Add a valid email address for your confirmation.";
  else if (!phoneValid) hint = "Add a phone number so the business can reach you.";

  function updateSelection(nextServices: CatalogService[], nextAddOns: CatalogAddOn[]): void {
    setServices(nextServices);
    setAddOns(nextAddOns);
    setRequestedTime("");
    setBookingError("");
    if (!nextServices.length) setDay("");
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

  function selectBranch(value: string): void {
    if (value === branch) return;
    setBranch(value);
    setDay("");
    setRequestedTime("");
    setBookingError("");
  }

  function selectSpecialist(value: StudioSpecialist): void {
    if (value.id === specialist.id) return;
    setSpecialist(value);
    setRequestedTime("");
    setBookingError("");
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
    if (hint || !availabilityRequest || !startsAt || isSubmitting) return;
    const bookedServices = services.map(({ name, price, duration }) => ({ name, price, duration }));
    const bookedAddOns = [...addOns];
    const bookedBranch = branch;
    const bookedSpecialist = specialist.name;
    const requestPayload = {
      ...availabilityRequest,
      startsAt,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      notes: notes.trim() || undefined,
    };

    setBookingError("");
    startSubmit(async () => {
      const result = await submitPublicBooking(requestPayload);
      if (result.ok) {
        setConfirmation({
          appointmentId: result.data.appointmentId,
          reference: result.data.appointmentId.slice(0, 8).toUpperCase(),
          status: result.data.status,
          services: bookedServices,
          addOns: bookedAddOns,
          branch: bookedBranch,
          specialist: result.data.assignedStaffName || bookedSpecialist,
          startsAt: result.data.startsAt,
          timezone: result.data.timezone || MANILA_TIMEZONE,
          qrPassToken: result.data.qrPassToken ?? null,
          qrPassExpiresAt: result.data.qrPassExpiresAt ?? null,
        });
        setSummaryOpen(false);
        resetDraft();
        router.refresh();
        return;
      }

      setBookingError(result.error.message);
      if (result.error.code === "CONFLICT") {
        setRequestedTime("");
        setSlotReloads((count) => count + 1);
      }
    });
  }

  function closeDialog(): void {
    setSummaryOpen(false);
    setConfirmation(null);
  }

  const displayedError = bookingError || activeLoaded?.error || "";
  const contactFields = hasServices && (needsName || needsEmail || needsPhone) && (
    <div className="space-y-3">
      {needsName && (
        <div className="flex flex-col gap-2">
          <label htmlFor={nameId} className="text-sm font-semibold">Full name</label>
          <input id={nameId} type="text" autoComplete="name" maxLength={120} value={customerName}
            onChange={(event) => { setCustomerName(event.target.value); setBookingError(""); }}
            className={inputClasses(false)} />
        </div>
      )}
      {needsEmail && (
        <div className="flex flex-col gap-2">
          <label htmlFor={emailId} className="text-sm font-semibold">Email address</label>
          <input id={emailId} type="email" autoComplete="email" maxLength={200} value={customerEmail}
            onChange={(event) => { setCustomerEmail(event.target.value); setBookingError(""); }}
            className={inputClasses(false)} />
        </div>
      )}
      {needsPhone && (
        <div className="flex flex-col gap-2">
          <label htmlFor={phoneId} className="text-sm font-semibold">Phone number</label>
          <input id={phoneId} type="tel" autoComplete="tel" maxLength={30} value={customerPhone}
            onChange={(event) => { setCustomerPhone(event.target.value); setBookingError(""); }}
            className={inputClasses(false)} />
        </div>
      )}
    </div>
  );

  return (
    <>
      {isSubmitting && <MascotLoadingDialog label="Confirming your booking…" />}
      <PageHeading title="Services & Booking"
        description={`Browse treatments, customize add-ons, and reserve your visit at ${businessName}`}
        actions={<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted"><Icon name="clock" className="size-4" />{manilaTimeLabel}</span>} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-12">
        <div data-tour="service-catalog" className="grid min-w-0 gap-5 lg:col-span-8">
          <ServiceCatalog catalog={initialServices} categories={categories} selectedServices={services} onToggle={toggleService} />
          {hasServices && (
            <div className="grid min-w-0 gap-5 motion-safe:animate-[rise-in_250ms_ease-out_both]">
              <BookingOptions
                compatibleAddOns={compatibleAddOns}
                addOns={addOns}
                onToggleAddOn={changeAddOn}
                branches={availableBranches}
                branch={branch}
                onSelectBranch={selectBranch}
                specialists={availableSpecialists}
                specialist={specialist}
                onSelectSpecialist={selectSpecialist}
              />
              <BookingSchedule
                step={compatibleAddOns.length > 0 ? 4 : 3}
                day={day}
                today={today}
                startsAt={startsAt}
                slots={slots}
                notes={notes}
                isDayAvailable={(date) =>
                  activeLoaded?.days.some((item) => item.date === date && item.hasAvailability) ?? false
                }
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
            {contactFields}
            {displayedError && <p role="alert" className="text-sm text-danger-dark">{displayedError}</p>}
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
                  <AppointmentStatusPill
                    status={confirmation.status === "confirmed" ? "Confirmed" : "Pending approval"}
                    className="rounded-full!"
                  />
                </header>
                <div className="p-4">
                  <BookingSummaryDetails services={confirmation.services} addOns={confirmation.addOns}
                    branch={confirmation.branch} specialist={confirmation.specialist}
                    day={getManilaDateKey(confirmation.startsAt)} startsAt={confirmation.startsAt} />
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
              <Link href={`/${slug}/customer/appointments`} onClick={closeDialog}
                className={buttonClasses({ variant: "brand", size: "form", className: "w-full sm:w-auto sm:flex-1" })}>View in My Bookings</Link>
            </DashboardModalFooter>
          </>
        ) : summaryOpen && (
          <>
            <DashboardModalHeader key="summary" titleId={modalTitle} title="Booking Summary" onClose={closeDialog} />
            <DashboardModalBody>
              <BookingSummaryDetails {...summary} />
              {contactFields}
              {displayedError && <p role="alert" className="text-sm text-danger-dark">{displayedError}</p>}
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
