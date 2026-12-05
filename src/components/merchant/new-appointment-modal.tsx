"use client";

import * as React from "react";
import { fieldOutlineClasses } from "@/components/admin/fields";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import { CalendarPicker } from "@/components/ui/calendar-picker";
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
} from "@/lib/booking/dtos";
import { getDateKeyInTimezone } from "@/lib/booking/availability";
import { isAddonEligibleForServices } from "@/lib/booking/pricing";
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

const PACKAGE_KEY_PREFIX = "pkg:";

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
  const [serviceId, setServiceId]           = React.useState("");
  const [requestedStaffId, setRequestedStaffId] = React.useState("");
  const [resource, setResource]             = React.useState("");
  const [addonId, setAddonId]               = React.useState("");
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
  const isPackageSelected = serviceId.startsWith(PACKAGE_KEY_PREFIX);
  const selectedPackage = isPackageSelected
    ? packages.find((pkg) => pkg.id === serviceId.slice(PACKAGE_KEY_PREFIX.length))
    : undefined;
  const selectedService = !isPackageSelected
    ? services.find((service) => service.id === serviceId)
    : undefined;
  const hasCatalogSelection = Boolean(selectedService || selectedPackage);
  const selectedCatalogName = selectedPackage?.name ?? selectedService?.name ?? "";
  const effectiveServiceIds = selectedPackage
    ? selectedPackage.bundledServiceIds
    : selectedService
      ? [selectedService.id]
      : [];
  const eligibleAddons = hasCatalogSelection
    ? addons.filter((item) => isAddonEligibleForServices(item, effectiveServiceIds))
    : [];
  const selectedAddon = eligibleAddons.find((item) => item.id === addonId);
  const basePriceCents = selectedPackage?.priceCents ?? selectedService?.priceCents ?? 0;
  const addonPriceCents = selectedAddon?.priceCents ?? 0;
  const totalPriceCents = basePriceCents + addonPriceCents;
  const servicePrice = Math.round(basePriceCents / 100);
  const addonPrice = Math.round(addonPriceCents / 100);
  const totalPrice = Math.round(totalPriceCents / 100);
  const serviceDuration =
    (selectedPackage?.durationMinutes ?? selectedService?.durationMinutes ?? 60) +
    (selectedAddon?.durationMinutes ?? 0);
  const effectiveBufferMinutes = resolveEffectiveBufferMinutes(
    selectedPackage?.bufferMinutes ?? selectedService?.bufferMinutes,
    rules?.defaultBufferMinutes ?? 0
  );
  const resourceOptions = selectedCatalogName
    ? (RESOURCE_OPTIONS[selectedCatalogName] ?? ["Chair A", "Chair B"])
    : [];
  const displayCustomer = customerType === "existing" ? customerSearch.trim() : customerName.trim();
  const sourceLabel = bookingSource === "Walk-in" ? "Walk-In" : "Online";
  const endTime = time ? addMinutes(time, serviceDuration) : null;
  const bufferEnd = time && effectiveBufferMinutes > 0
    ? addMinutes(time, serviceDuration + effectiveBufferMinutes)
    : null;

  const eligibleStaff = getEligibleBookingStaffForSelection(
    selectedService ? [selectedService] : [],
    selectedPackage ? [selectedPackage] : [],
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
  const serviceDropdownOptions = [
    ...services.map((service) => {
      const price = Math.round(service.priceCents / 100).toLocaleString("en-PH");
      return {
        value: service.id,
        label: `${service.name} – ${service.durationMinutes} min · ₱${price}`,
      };
    }),
    ...packages.map((pkg) => {
      const price = Math.round(pkg.priceCents / 100).toLocaleString("en-PH");
      return {
        value: `${PACKAGE_KEY_PREFIX}${pkg.id}`,
        label: `${pkg.name} (Package) – ${pkg.durationMinutes} min · ₱${price}`,
      };
    }),
  ];
  const addonDropdownOptions = [
    { value: "", label: "None selected" },
    ...eligibleAddons.map((item) => {
      const price = Math.round(item.priceCents / 100).toLocaleString("en-PH");
      return {
        value: item.id,
        label: `${item.name} (+${item.durationMinutes} min · +₱${price})`,
      };
    }),
  ];

  const handleServiceChange = (id: string) => {
    const isPkg = id.startsWith(PACKAGE_KEY_PREFIX);
    const nextPkg = isPkg
      ? packages.find((pkg) => pkg.id === id.slice(PACKAGE_KEY_PREFIX.length))
      : undefined;
    const nextSvc = !isPkg
      ? services.find((service) => service.id === id)
      : undefined;
    const nextEligibleStaff = getEligibleBookingStaffForSelection(
      nextSvc ? [nextSvc] : [],
      nextPkg ? [nextPkg] : [],
      staff
    );
    if (requestedStaffId && requestedStaffId !== "any"
      && !nextEligibleStaff.some((member) => member.id === requestedStaffId)) {
      setRequestedStaffId(allowAnyStaff ? "any" : "");
    }
    const nextEffectiveSvcIds = nextPkg
      ? nextPkg.bundledServiceIds
      : nextSvc
        ? [nextSvc.id]
        : [];
    if (addonId) {
      const currentAddon = addons.find((item) => item.id === addonId);
      if (!currentAddon || !isAddonEligibleForServices(currentAddon, nextEffectiveSvcIds)) {
        setAddonId("");
      }
    }
    setServiceId(id);
    setStep2Error(null);
    setConflictWarning(null);
  };

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResource(resourceOptions[0] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId]);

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
      setServiceId(""); setRequestedStaffId("");
      setResource(""); setAddonId("");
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
        serviceId:     selectedService?.id,
        serviceIds:    selectedService ? [selectedService.id] : [],
        packageIds:    selectedPackage ? [selectedPackage.id] : [],
        addonIds:      selectedAddon ? [selectedAddon.id] : [],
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
                {bookingMode === "walk-in" ? "Add walk-in" : "New appointment"}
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
                  <h3 className="text-base font-bold text-ink">Service &amp; eligible staff</h3>
                  <p className="text-xs text-muted mt-0.5">Select the service, assign a staff member, and pick a resource.</p>
                </div>

                {/* Service + Staff row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Listbox
                    id="service-select"
                    label="Service or package"
                    required
                    value={serviceId}
                    onChange={handleServiceChange}
                    options={serviceDropdownOptions}
                    placeholder="Select an option"
                  />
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
                </div>

                {/* Eligibility hint */}
                {hasCatalogSelection && selectedStaff && (
                  <p className="text-xs text-muted">
                    Only staff qualified for {selectedCatalogName.toLowerCase()} are shown.{" "}
                    <span className="font-medium text-body">{selectedStaff.fullName}</span> is available for the full slot.
                  </p>
                )}

                {/* Resource + Add-ons row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  <Listbox
                    id="addon-select"
                    label="Optional add-ons"
                    value={addonId}
                    onChange={(v) => { setAddonId(v); setStep2Error(null); setConflictWarning(null); }}
                    options={addonDropdownOptions}
                    disabled={!hasCatalogSelection}
                  />
                </div>
              </div>

              {/* ── Section: Date & Time ───────────────────────────── */}
              <div className="space-y-4">
                <div className="border-b border-hairline pb-2">
                  <h3 className="text-base font-bold text-ink">Date &amp; time</h3>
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
