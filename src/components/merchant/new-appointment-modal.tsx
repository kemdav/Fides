"use client";

import * as React from "react";
import { fieldOutlineClasses } from "@/components/admin/fields";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { CalendarPicker } from "@/components/ui/calendar-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Listbox } from "@/components/ui/listbox";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { createAppointmentBookingAction } from "@/app/actions/appointments";
import { customerPageAction } from "@/app/actions/customers";
import type { CustomerPage } from "@/features/customers/model";
import { useServerPage } from "@/components/ui/use-server-page";
import type {
  BookableAddonDto,
  BookablePackageDto,
  BookingRulesDto,
  BookingServiceDto,
} from "@/lib/booking/dtos";
import { getDateKeyInTimezone } from "@/lib/booking/availability";
import {
  isAddonEligibleForServices,
  resolveBookingCatalogSelection,
} from "@/lib/booking/pricing";
import {
  generateScheduleTimeSlots,
  resolveEffectiveBufferMinutes,
} from "@/lib/booking/policies";
import { getEligibleBookingStaffForSelection } from "@/lib/merchant/booking-staff-eligibility";
import type {
  AppointmentServiceOption,
  AppointmentStaffOption,
} from "@/types/appointments";

export type { AppointmentServiceOption, AppointmentStaffOption };
export { Listbox } from "@/components/ui/listbox";

// ─── static option lists ─────────────────────────────────────────────────────

const RESOURCE_OPTIONS: Record<string, string[]> = {
  "Signature haircut":        ["Chair A", "Chair B", "Chair C"],
  "Balayage & gloss":         ["Chair A", "Chair B"],
  "Botanical spa manicure":   ["Nail Station 1", "Nail Station 2"],
  "Facial treatment":         ["Treatment room 1", "Treatment room 2", "Treatment room 3"],
  "Wellness massage":         ["Treatment room 1", "Treatment room 2"],
};

function toggleSelectionId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
}

// ─── helpers ─────────────────────────────────────────────────────────────────

const NO_MATCHES = { rows: [], total: 0, page: 1, pages: 1 };

function addMinutes(timeStr: string, mins: number): string {
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return timeStr;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  const totalMins = h * 60 + m + mins;
  const nh = Math.floor(totalMins / 60) % 24;
  const nm = totalMins % 60;
  const ap = nh >= 12 ? "PM" : "AM";
  const displayH = nh === 0 ? 12 : nh > 12 ? nh - 12 : nh;
  return `${String(displayH).padStart(2, "0")}:${String(nm).padStart(2, "0")} ${ap}`;
}


// ─── Shared input class ───────────────────────────────────────────────────────

const fieldCls =
  `${fieldOutlineClasses} h-11 w-full px-3 text-sm text-ink placeholder:text-glyph`;

// ─── Time listbox ─────────────────────────────────────────────────────────────

export function TimeListbox({
  id,
  label,
  required,
  value,
  onChange,
  intervalMinutes = 30,
}: {
  id: string;
  label: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  intervalMinutes?: number;
}): React.JSX.Element {
  const options = React.useMemo(
    () =>
      generateScheduleTimeSlots(intervalMinutes).map((slot) => ({
        value: slot.label12,
        label: slot.label12,
      })),
    [intervalMinutes]
  );

  return (
    <Listbox
      id={id}
      label={label}
      required={required}
      value={value}
      placement="above"
      options={options}
      onChange={onChange}
      placeholder="Select a time"
    />
  );
}

// ─── Stepper indicator ────────────────────────────────────────────────────────

function StepperIndicator({ step }: { step: 1 | 2 }) {
  return (
    <div className="flex items-start gap-0">
      {/* Step 1 */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2 transition-colors ${
          step === 1
            ? "bg-burnt text-on-burnt ring-burnt"
            : "bg-burnt text-on-burnt ring-burnt"
        }`}>
          {step === 2 ? (
            <Icon name="check" weight="bold" className="size-3.5" />
          ) : "1"}
        </span>
        <span className={`text-center text-xs font-semibold transition-colors ${step === 1 ? "text-ink" : "text-muted"}`}>
          Customer details
        </span>
      </div>

      {/* Connector */}
      <div className="mt-3 h-px flex-1 bg-hairline" />

      {/* Step 2 */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2 transition-colors ${
          step === 2
            ? "bg-burnt text-on-burnt ring-burnt"
            : "bg-white text-muted ring-line"
        }`}>
          2
        </span>
        <span className={`text-center text-xs font-semibold transition-colors ${step === 2 ? "text-ink" : "text-muted"}`}>
          Service &amp; schedule
        </span>
      </div>
    </div>
  );
}

// ─── Error / warning banners ──────────────────────────────────────────────────

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
      <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function WarningBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-warn-fg/30 bg-warn-bg px-4 py-3 text-sm text-warn-fg">
      <Icon name="warning" className="mt-0.5 size-4 shrink-0" />
      <span>{message} Choose an available slot to continue.</span>
    </div>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NewAppointmentResult {
  id: string;
  time: string;
  customer: string;
  service: string;
  staff: string;
  source: "Online" | "Walk-In";
  status: "Confirmed";
  startsAt: string;
}

interface Props {
  isOpen: boolean;
  tenantId?: string;
  services?: AppointmentServiceOption[];
  packages?: BookablePackageDto[];
  addons?: BookableAddonDto[];
  staff?: AppointmentStaffOption[];
  rules?: BookingRulesDto;
  onClose: () => void;
  onCreated: (result: NewAppointmentResult) => void;
  bookingMode?: "appointment" | "walk-in";
}

type SelectedCustomer = { id: string; name: string; email: string; phone: string };

// ─── Main modal ───────────────────────────────────────────────────────────────

export function NewAppointmentModal({
  isOpen,
  tenantId,
  services = [],
  packages = [],
  addons = [],
  staff = [],
  rules,
  onClose,
  onCreated,
  bookingMode = "appointment",
}: Props) {
  const router = useRouter();

  const [step, setStep] = React.useState<1 | 2>(1);

  // step 1
  const [customerType, setCustomerType]   = React.useState<"existing" | "new">("existing");
  const [customerSearch, setCustomerSearch] = React.useState("");
  const [selectedCustomer, setSelectedCustomer] = React.useState<SelectedCustomer | null>(null);
  const [customerName, setCustomerName]   = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [bookingSource, setBookingSource] = React.useState<"Phone" | "Walk-in">("Phone");
  const [notes, setNotes]                 = React.useState("");
  const [step1Error, setStep1Error]       = React.useState<string | null>(null);

  // step 2
  const [selectedServiceIds, setSelectedServiceIds] = React.useState<string[]>([]);
  const [selectedPackageIds, setSelectedPackageIds] = React.useState<string[]>([]);
  const [requestedStaffId, setRequestedStaffId] = React.useState("");
  const [resource, setResource]             = React.useState("");
  const [selectedAddonIds, setSelectedAddonIds] = React.useState<string[]>([]);
  const [date, setDate]                     = React.useState(new Date().toISOString().slice(0, 10));
  const [time, setTime]                     = React.useState("");
  const [step2Error, setStep2Error]         = React.useState<string | null>(null);
  const [conflictWarning, setConflictWarning] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting]     = React.useState(false);

  const term = customerSearch.trim();
  const search = useServerPage<CustomerPage>(
    NO_MATCHES,
    { tenantId: tenantId ?? "", query: term, filter: "all", page: 1 },
    customerPageAction,
    { enabled: Boolean(isOpen && tenantId && customerType === "existing" && !selectedCustomer && term.length >= 2) }
  );

  const timezone = rules?.timezone ?? "Asia/Manila";
  const slotIntervalMinutes = rules?.slotIntervalMinutes ?? 30;
  const staffAssignmentMode = rules?.staffAssignmentMode ?? "any_available";

  const catalogServices: BookingServiceDto[] = React.useMemo(
    () =>
      services.map((service) => ({
        id: service.id,
        name: service.name,
        category: "Service",
        description: null,
        durationMinutes: service.durationMinutes,
        bufferMinutes: service.bufferMinutes ?? 0,
        priceCents: service.priceCents,
        eligibleStaffIds: service.eligibleStaffIds ?? [],
      })),
    [services]
  );

  const selectedServices = services.filter((service) =>
    selectedServiceIds.includes(service.id)
  );
  const selectedPackages = packages.filter((pkg) =>
    selectedPackageIds.includes(pkg.id)
  );
  const hasCatalogSelection =
    selectedServices.length > 0 || selectedPackages.length > 0;

  const baseSelectionResult = hasCatalogSelection
    ? resolveBookingCatalogSelection(
        { services: catalogServices, packages, addons },
        {
          serviceIds: selectedServiceIds,
          packageIds: selectedPackageIds,
          addonIds: [],
        }
      )
    : null;
  const effectiveServiceIds =
    baseSelectionResult && baseSelectionResult.ok
      ? baseSelectionResult.data.effectiveServiceIds
      : [];
  const eligibleAddons = hasCatalogSelection
    ? addons.filter((item) => isAddonEligibleForServices(item, effectiveServiceIds))
    : [];
  const activeAddonIds = eligibleAddons
    .filter((item) => selectedAddonIds.includes(item.id))
    .map((item) => item.id);

  const fullSelectionResult = hasCatalogSelection
    ? resolveBookingCatalogSelection(
        { services: catalogServices, packages, addons },
        {
          serviceIds: selectedServiceIds,
          packageIds: selectedPackageIds,
          addonIds: activeAddonIds,
        }
      )
    : null;
  const resolvedPricing =
    fullSelectionResult && fullSelectionResult.ok ? fullSelectionResult.data : null;

  const selectedAddons = resolvedPricing?.selectedAddons ?? [];
  const selectedCatalogNames = [
    ...selectedPackages.map((pkg) => pkg.name),
    ...selectedServices.map((service) => service.name),
  ];
  const selectedCatalogName = selectedCatalogNames.join(", ");
  const primaryResourceKey =
    selectedServices[0]?.name ?? selectedPackages[0]?.name ?? "";
  const basePriceCents =
    (baseSelectionResult && baseSelectionResult.ok
      ? baseSelectionResult.data.totalPriceCents
      : 0);
  const totalPriceCents = resolvedPricing?.totalPriceCents ?? 0;
  const addonPriceCents = Math.max(0, totalPriceCents - basePriceCents);
  const servicePrice = Math.round(basePriceCents / 100);
  const addonPrice = Math.round(addonPriceCents / 100);
  const totalPrice = Math.round(totalPriceCents / 100);
  const serviceDuration = resolvedPricing?.totalDurationMinutes ?? 60;
  const effectiveBufferMinutes = resolveEffectiveBufferMinutes(
    resolvedPricing?.maxServiceBufferMinutes,
    rules?.defaultBufferMinutes ?? 0
  );
  const resourceOptions = primaryResourceKey
    ? (RESOURCE_OPTIONS[primaryResourceKey] ?? ["Chair A", "Chair B"])
    : [];
  const displayCustomer = customerType === "existing" ? customerSearch.trim() : customerName.trim();
  const sourceLabel = bookingSource === "Walk-in" ? "Walk-In" : "Online";
  const endTime = time ? addMinutes(time, serviceDuration) : null;
  const bufferEnd = time && effectiveBufferMinutes > 0
    ? addMinutes(time, serviceDuration + effectiveBufferMinutes)
    : null;

  const eligibleStaff = getEligibleBookingStaffForSelection(
    selectedServices,
    selectedPackages,
    staff
  );
  const allowAnyStaff =
    staffAssignmentMode === "any_available" || eligibleStaff.length === 0;
  const selectedStaff = eligibleStaff.find((member) => member.id === requestedStaffId);
  const staffId =
    eligibleStaff.length > 0 && requestedStaffId
      ? requestedStaffId === "any"
        ? allowAnyStaff
          ? "any"
          : (eligibleStaff[0]?.id ?? "")
        : (selectedStaff?.id ?? (allowAnyStaff ? "any" : ""))
      : "";
  const noEligibleStaff = hasCatalogSelection && eligibleStaff.length === 0;
  const staffDropdownOptions = [
    ...(allowAnyStaff ? [{ value: "any", label: "Any available" }] : []),
    ...eligibleStaff.map((member) => ({ value: member.id, label: member.fullName })),
  ];

  const syncSelectionDependencies = (
    nextServiceIds: string[],
    nextPackageIds: string[]
  ) => {
    const nextServices = services.filter((s) => nextServiceIds.includes(s.id));
    const nextPackages = packages.filter((p) => nextPackageIds.includes(p.id));
    const nextEligibleStaff = getEligibleBookingStaffForSelection(
      nextServices,
      nextPackages,
      staff
    );
    if (
      requestedStaffId &&
      requestedStaffId !== "any" &&
      !nextEligibleStaff.some((member) => member.id === requestedStaffId)
    ) {
      setRequestedStaffId(
        staffAssignmentMode === "any_available" || nextEligibleStaff.length === 0
          ? "any"
          : ""
      );
    }
    const nextEffectiveIds = Array.from(
      new Set([
        ...nextServices.map((s) => s.id),
        ...nextPackages.flatMap((p) => p.bundledServiceIds),
      ])
    );
    setSelectedAddonIds((current) =>
      current.filter((id) => {
        const addon = addons.find((item) => item.id === id);
        return Boolean(addon && isAddonEligibleForServices(addon, nextEffectiveIds));
      })
    );
    setStep2Error(null);
    setConflictWarning(null);
  };

  const handleToggleService = (id: string) => {
    const nextServiceIds = toggleSelectionId(selectedServiceIds, id);
    setSelectedServiceIds(nextServiceIds);
    syncSelectionDependencies(nextServiceIds, selectedPackageIds);
  };

  const handleTogglePackage = (id: string) => {
    const nextPackageIds = toggleSelectionId(selectedPackageIds, id);
    setSelectedPackageIds(nextPackageIds);
    syncSelectionDependencies(selectedServiceIds, nextPackageIds);
  };

  const selectionSignature = `${selectedServiceIds.join(",")}|${selectedPackageIds.join(",")}`;

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResource(resourceOptions[0] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionSignature]);

  React.useEffect(() => {
    if (!isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStep(1);
      setCustomerType("existing");
      setCustomerSearch(""); setCustomerName("");
      setSelectedCustomer(null);
      setCustomerEmail(""); setCustomerPhone("");
      setBookingSource(bookingMode === "walk-in" ? "Walk-in" : "Phone"); setNotes("");
      setStep1Error(null);
      setSelectedServiceIds([]); setSelectedPackageIds([]); setRequestedStaffId("");
      setResource(""); setSelectedAddonIds([]);
      setDate(new Date().toISOString().slice(0, 10));
      setTime("");
      setStep2Error(null); setConflictWarning(null);
      setIsSubmitting(false);
    }
  }, [bookingMode, isOpen]);

  if (!isOpen) return null;

  const handleNext = () => {
    setStep1Error(null);
    const name = customerType === "existing" ? customerSearch.trim() : customerName.trim();
    if (!name) { setStep1Error("Please enter or search for a customer name before continuing."); return; }
    if (customerType === "existing" && !selectedCustomer) {
      setStep1Error("Select the customer from the search result before continuing.");
      return;
    }
    if (customerType === "new" && !customerPhone.trim()) { setStep1Error("Contact number is required for new customers."); return; }
    setStep(2);
  };

  const handleSelectCustomer = (customer: CustomerPage["rows"][number]) => {
    setSelectedCustomer({ id: customer.id, name: customer.fullName, email: customer.email ?? "", phone: customer.phone ?? "" });
    setCustomerSearch(customer.fullName);
    setStep1Error(null);
  };

  const handleSubmit = async () => {
    setStep2Error(null); setConflictWarning(null);
    if (!hasCatalogSelection) { setStep2Error("Please select a service or package."); return; }
    if (!staffId)     { setStep2Error("Please select a staff member."); return; }
    if (!resource)    { setStep2Error("Please select a required resource."); return; }
    if (!date)        { setStep2Error("Please select an appointment date."); return; }
    if (!time)        { setStep2Error("Please select an available start time."); return; }

    const resolvedName  = customerType === "existing" ? customerSearch.trim() : customerName.trim();
    const sourceValue   = bookingSource === "Walk-in" ? "walk_in" as const : "phone" as const;

    setIsSubmitting(true);
    try {
      const res = await createAppointmentBookingAction({
        customerName:  resolvedName,
        customerId:    customerType === "existing" ? selectedCustomer?.id : undefined,
        customerEmail: customerEmail.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        serviceName:   selectedCatalogName,
        serviceId:     selectedServices[0]?.id,
        serviceIds:    selectedServices.map((item) => item.id),
        packageIds:    selectedPackages.map((item) => item.id),
        addonIds:      selectedAddons.map((item) => item.id),
        staffName:     selectedStaff?.fullName,
        staffId:       selectedStaff?.id,
        date, time, source: sourceValue,
        notes: notes.trim() || undefined,
        tenantIdParam: tenantId,
      });

      if (!res.success) {
        const msg = res.error ?? "Failed to create appointment.";
        if (msg.toLowerCase().includes("conflict") || msg.toLowerCase().includes("booking")) {
          setConflictWarning(msg);
        } else {
          setStep2Error(msg);
        }
        return;
      }
      if (!res.data) { setStep2Error("Booking was processed but no confirmation was returned. Please refresh."); return; }

      const created = res.data;
      onCreated({ id: created.id, time, customer: created.customerName, service: created.serviceName, staff: created.staffName, source: sourceLabel, status: "Confirmed", startsAt: created.starts_at });
      router.refresh();
      onClose();
    } catch (err: unknown) {
      setStep2Error(err instanceof Error ? err.message : "An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      labelledBy="appt-modal-title"
      className="relative flex w-full max-w-lg flex-col rounded-[14px] border border-line bg-white shadow-2xl"
      style={{ maxHeight: "92dvh" }}
    >
        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="px-6 pt-6 pb-5 border-b border-hairline shrink-0 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 id="appt-modal-title" className="font-display text-[26px] leading-[34px] text-ink">
                {bookingMode === "walk-in" ? "Add Walk-In" : "New Appointment"}
              </h2>
              <p className="text-xs text-muted mt-1">
                Step {step} of 2: {step === 1 ? "Customer details" : "Service & schedule"}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close"
              className="flex size-8 items-center justify-center rounded-lg text-glyph hover:bg-mist hover:text-ink transition-colors -mr-1 mt-0.5"
            >
              <Icon name="close" className="size-5" />
            </button>
          </div>

          {/* Stepper */}
          <StepperIndicator step={step} />
        </div>

        {/* ── Scrollable body ──────────────────────────────────────────── */}
        <div className="overflow-y-auto flex-1 px-6 py-6 space-y-6">

          {/* ═══════════════════════════════════════════════════════════
              STEP 1: CUSTOMER DETAILS
             ═══════════════════════════════════════════════════════════ */}
          {step === 1 && (
            <>
              {/* Customer type toggle */}
              <div className="space-y-2">
                <p className="text-sm font-semibold text-ink">Customer</p>
                <div className="grid grid-cols-2 rounded-lg border border-hairline overflow-hidden">
                  {(["existing", "new"] as const).map((type) => (
                    <button key={type} type="button"
                      onClick={() => { setCustomerType(type); setStep1Error(null); }}
                      className={`py-2.5 text-sm font-semibold transition-colors ${customerType === type ? "bg-burnt text-on-burnt" : "bg-white text-body hover:bg-mist"}`}
                    >
                      {type === "existing" ? "Existing customer" : "New customer"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Existing: search */}
              {customerType === "existing" && (
                <div className="space-y-1.5">
                  <label htmlFor="customer-search" className="block text-sm font-semibold text-ink">
                    Search name, phone or email
                  </label>
                  <div className="relative">
                    <Icon name="search" className="pointer-events-none absolute left-3 top-3 size-4 text-glyph" />
                    <input id="customer-search" type="text" value={customerSearch}
                      onChange={(e) => {
                        setCustomerSearch(e.target.value);
                        setSelectedCustomer(null);
                        setStep1Error(null);
                      }}
                      placeholder="Enter search name, phone or email"
                      className={`${fieldCls} pl-10`}
                    />
                  </div>
                  {!selectedCustomer && term.length >= 2 && (
                    <div className="rounded-lg bg-mist p-2">
                      {search.error ? (
                        <p role="alert" className="px-1 py-2 text-xs text-danger">{search.error}</p>
                      ) : search.data.rows.length > 0 ? (
                        <ul className="flex flex-col gap-1">
                          {search.data.rows.slice(0, 5).map((match) => (
                            <li key={match.id}>
                              <button
                                type="button"
                                onClick={() => handleSelectCustomer(match)}
                                className="flex min-h-11 w-full flex-col items-start rounded-md bg-white px-3 py-2 text-left hover:bg-burnt/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                              >
                                <span className="break-words text-sm font-semibold text-ink">
                                  {match.fullName} · {match.totalVisits} {match.totalVisits === 1 ? "visit" : "visits"}
                                </span>
                                <span className="break-all text-xs text-muted">
                                  {[match.email, match.phone].filter(Boolean).join(" · ") || "No contact details"}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p role="status" className="px-1 py-2 text-xs text-muted">
                          {search.loading || search.data === NO_MATCHES ? "Searching…" : "No customer found. Choose New customer instead."}
                        </p>
                      )}
                      {search.data.total > 5 ? (
                        <p className="px-1 pt-2 text-xs text-muted">Showing 5 of {search.data.total}. Type more to narrow it.</p>
                      ) : null}
                    </div>
                  )}
                  {selectedCustomer && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-success-deep" role="status">
                      <Icon name="verified" className="size-3.5" />
                      Customer selected. Continue to the next step to schedule the appointment.
                    </p>
                  )}
                </div>
              )}

              {/* New: fields */}
              {customerType === "new" && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="new-customer-name" className="block text-sm font-semibold text-ink">
                      Full name <span className="text-burnt">*</span>
                    </label>
                    <input id="new-customer-name" type="text" value={customerName}
                      onChange={(e) => { setCustomerName(e.target.value); setStep1Error(null); }}
                      placeholder="e.g. Ana Reyes"
                      className={fieldCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="new-customer-phone" className="block text-sm font-semibold text-ink">
                        Contact number <span className="text-burnt">*</span>
                      </label>
                      <input id="new-customer-phone" type="tel" value={customerPhone}
                        onChange={(e) => { setCustomerPhone(e.target.value); setStep1Error(null); }}
                        placeholder="09xxxxxxxxx"
                        className={fieldCls}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="new-customer-email" className="block text-sm font-semibold text-ink">
                        Email <span className="text-muted font-normal">(optional)</span>
                      </label>
                      <input id="new-customer-email" type="email" value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="email@example.com"
                        className={fieldCls}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Booking source toggle */}
              <div className="space-y-2">
                <p className="text-sm font-semibold text-ink">Booking source</p>
                <div className="grid grid-cols-2 rounded-lg border border-hairline overflow-hidden">
                  {(["Phone", "Walk-in"] as const).map((src) => (
                    <button key={src} type="button" onClick={() => setBookingSource(src)}
                      className={`py-2.5 text-sm font-semibold transition-colors ${bookingSource === src ? "bg-burnt text-on-burnt" : "bg-white text-body hover:bg-mist"}`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label htmlFor="appt-notes" className="block text-sm font-semibold text-ink">
                  Notes <span className="text-muted font-normal">(optional)</span>
                </label>
                <textarea id="appt-notes" rows={3} value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add notes (optional)..."
                  className={`${fieldOutlineClasses} w-full resize-none px-3 py-2.5 text-sm text-ink placeholder:text-glyph`}
                />
              </div>

              {step1Error && <ErrorBanner message={step1Error} />}
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════
              STEP 2: SERVICE & SCHEDULE
             ═══════════════════════════════════════════════════════════ */}
          {step === 2 && (
            <>
              {/* Customer summary banner */}
              <div className="flex items-center justify-between rounded-lg bg-mist border border-hairline px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{displayCustomer || "—"}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {customerType === "existing" ? "Existing customer" : "New customer"}
                    {" · Source: "}{bookingSource}
                  </p>
                </div>
                <button type="button"
                  onClick={() => { setStep(1); setStep2Error(null); setConflictWarning(null); }}
                  className="text-xs font-semibold text-burnt hover:text-burnt-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded"
                >
                  Edit
                </button>
              </div>

              {/* ── Section: Service & eligible staff ──────────────── */}
              <div className="space-y-4">
                {/* Section header — visually distinct from field labels */}
                <div className="border-b border-hairline pb-2">
                  <h3 className="text-base font-bold text-ink">Services, packages &amp; eligible staff</h3>
                  <p className="text-xs text-muted mt-0.5">Select any combination of services and packages, then assign an eligible staff member.</p>
                </div>

                {packages.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-ink">Packages</p>
                    <div className="space-y-2">
                      {packages.map((pkg) => {
                        const checked = selectedPackageIds.includes(pkg.id);
                        const price = Math.round(pkg.priceCents / 100).toLocaleString("en-PH");
                        return (
                          <div
                            key={pkg.id}
                            className={`rounded-lg border px-3 py-2.5 transition-colors ${
                              checked
                                ? "border-burnt bg-burnt/5"
                                : "border-hairline bg-white hover:border-burnt/40"
                            }`}
                          >
                            <Checkbox
                              checked={checked}
                              onChange={() => handleTogglePackage(pkg.id)}
                              align="start"
                              className="w-full"
                              label={
                                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                  <span className="font-medium text-ink">
                                    {pkg.name}
                                    {pkg.bundledServices.length > 0 ? (
                                      <span className="block text-xs font-normal text-muted">
                                        Includes {pkg.bundledServices.map((b) => b.name).join(", ")}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="text-xs font-medium text-muted tabular-nums">
                                    {pkg.durationMinutes} min · ₱{price}
                                  </span>
                                </span>
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-ink">
                    Services {packages.length > 0 ? <span className="text-xs font-normal text-muted">(combine with a package or choose individually)</span> : null}
                  </p>
                  {services.length > 0 ? (
                    <div className="space-y-2">
                      {services.map((service) => {
                        const checked = selectedServiceIds.includes(service.id);
                        const price = Math.round(service.priceCents / 100).toLocaleString("en-PH");
                        return (
                          <div
                            key={service.id}
                            className={`rounded-lg border px-3 py-2.5 transition-colors ${
                              checked
                                ? "border-burnt bg-burnt/5"
                                : "border-hairline bg-white hover:border-burnt/40"
                            }`}
                          >
                            <Checkbox
                              checked={checked}
                              onChange={() => handleToggleService(service.id)}
                              className="w-full"
                              label={
                                <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                  <span className="font-medium text-ink">{service.name}</span>
                                  <span className="text-xs font-medium text-muted tabular-nums">
                                    {service.durationMinutes} min · ₱{price}
                                  </span>
                                </span>
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-muted">No active standalone services found.</p>
                  )}
                </div>

                {/* Staff + Resource row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Listbox
                    id="staff-select"
                    label="Staff"
                    required
                    value={staffId}
                    onChange={(v) => { setRequestedStaffId(v); setStep2Error(null); setConflictWarning(null); }}
                    options={staffDropdownOptions}
                    disabled={!hasCatalogSelection || noEligibleStaff}
                    placeholder={noEligibleStaff ? "No eligible staff" : "Select an option"}
                  />
                  <Listbox
                    id="resource-select"
                    label="Required resource"
                    required
                    value={resource}
                    onChange={(v) => { setResource(v); setStep2Error(null); }}
                    options={
                      resourceOptions.length > 0
                        ? resourceOptions.map((r) => ({ value: r, label: r }))
                        : [{ value: "Chair A", label: "Chair A" }]
                    }
                    placeholder={resourceOptions.length === 0 ? "Select a service first" : undefined}
                  />
                </div>

                {/* Eligibility hint */}
                {noEligibleStaff ? (
                  <p role="alert" className="text-xs font-medium text-danger">
                    No active staff member is qualified for every selected service in this combination.
                  </p>
                ) : hasCatalogSelection && selectedStaff ? (
                  <p className="text-xs text-muted">
                    Only staff qualified for {selectedCatalogName.toLowerCase()} are shown.{" "}
                    <span className="font-medium text-body">{selectedStaff.fullName}</span> is available for the full slot.
                  </p>
                ) : null}

                {/* Optional Add-ons */}
                {hasCatalogSelection && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-ink">Optional add-ons</p>
                    {eligibleAddons.length > 0 ? (
                      <div className="space-y-2">
                        {eligibleAddons.map((addon) => {
                          const checked = activeAddonIds.includes(addon.id);
                          const price = Math.round(addon.priceCents / 100).toLocaleString("en-PH");
                          return (
                            <div
                              key={addon.id}
                              className={`rounded-lg border px-3 py-2.5 transition-colors ${
                                checked
                                  ? "border-burnt bg-burnt/5"
                                  : "border-hairline bg-white hover:border-burnt/40"
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onChange={() => {
                                  setSelectedAddonIds((current) => toggleSelectionId(current, addon.id));
                                  setStep2Error(null);
                                  setConflictWarning(null);
                                }}
                                className="w-full"
                                label={
                                  <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                    <span className="font-medium text-ink">{addon.name}</span>
                                    <span className="text-xs font-medium text-muted tabular-nums">
                                      +{addon.durationMinutes} min · +₱{price}
                                    </span>
                                  </span>
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">No eligible add-ons for the current selection.</p>
                    )}
                  </div>
                )}
              </div>

              {/* ── Section: Date & Time ───────────────────────────── */}
              <div className="space-y-4">
                <div className="border-b border-hairline pb-2">
                  <h3 className="text-base font-bold text-ink">Date &amp; Time</h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CalendarPicker
                    id="appt-date"
                    label="Date"
                    required
                    min={getDateKeyInTimezone(new Date(), timezone)}
                    value={date}
                    onChange={(v) => { setDate(v); setStep2Error(null); setConflictWarning(null); }}
                  />
                  <TimeListbox
                    id="time-select"
                    label="Available start time"
                    required
                    intervalMinutes={slotIntervalMinutes}
                    value={time}
                    onChange={(v) => { setTime(v); setStep2Error(null); setConflictWarning(null); }}
                  />
                </div>

                {/* End time / buffer */}
                {endTime && (
                  <p className="text-xs text-burnt">
                    End {endTime} · {serviceDuration} min service
                    {bufferEnd
                      ? ` · ${effectiveBufferMinutes} min cleanup buffer until ${bufferEnd}`
                      : ""}
                  </p>
                )}
                <p className="text-xs text-muted -mt-2">{timezone}</p>
              </div>

              {/* Error / conflict banners */}
              {conflictWarning && <WarningBanner message={conflictWarning} />}
              {step2Error      && <ErrorBanner   message={step2Error} />}

              {/* Booking summary strip */}
              <div className="rounded-lg border border-hairline bg-mist px-4 py-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-medium text-body">
                  <span>
                    Service / package{" "}
                    <strong className="text-ink">₱{hasCatalogSelection ? servicePrice.toLocaleString() : "—"}</strong>
                  </span>
                  <span>
                    Add-ons{" "}
                    <strong className="text-ink">₱{addonPrice.toLocaleString()}</strong>
                  </span>
                  <span className="ml-auto font-bold text-ink">
                    Total ₱{hasCatalogSelection ? totalPrice.toLocaleString() : "—"}
                  </span>
                </div>
                <p className="text-muted">Deposit ₱0 · Pay at visit ₱{hasCatalogSelection ? totalPrice.toLocaleString() : "—"}</p>
                <p className="text-muted">
                  Status after creation: <strong className="text-ink">Confirmed</strong> · Automatic confirmation is enabled.
                </p>
              </div>

              {/* Slot verification note */}
              {!conflictWarning && hasCatalogSelection && staffId && date && time && (
                <p className="text-xs text-muted flex items-center gap-1.5">
                  <Icon name="check" weight="bold" className="size-3.5 shrink-0 text-success" />
                  Slot checked against staff shifts, breaks, leave, closures, resource allocation, and cleanup buffer.
                </p>
              )}
            </>
          )}
        </div>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <div className="shrink-0 px-6 py-4 border-t border-hairline flex items-center justify-between gap-3">
          {step === 2 ? (
            <Button variant="outline" size="sm" type="button"
              onClick={() => { setStep(1); setStep2Error(null); setConflictWarning(null); }}
            >
              Back
            </Button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>

            {step === 1 ? (
              <Button variant="brand" size="form" type="button" onClick={handleNext}
                className={`transition-opacity ${(customerType === "existing" ? customerSearch.trim() : customerName.trim()) ? "" : "opacity-60"}`}
              >
                Next: Select Service
              </Button>
            ) : (
              <Button variant="brand" size="form" type="button"
                disabled={isSubmitting || !hasCatalogSelection || !staffId || !date || !time}
                onClick={handleSubmit}
              >
                {isSubmitting ? "Creating…" : "Create appointment"}
              </Button>
            )}
          </div>
        </div>
    </Modal>
  );
}
