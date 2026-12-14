"use client";

import * as React from "react";
import {
  addToWaitlistAction,
  createSafeWalkInAppointmentAction,
  getWalkInWorkspaceAction,
} from "@/app/actions/walk-ins";
import { buttonClasses, inputClasses } from "@/components/ui";
import type {
  BookableAddonDto,
  BookablePackageDto,
  BookingRulesDto,
} from "@/lib/booking/dtos";
import { getDateKeyInTimezone } from "@/lib/booking/availability";
import { isAddonEligibleForServices } from "@/lib/booking/pricing";
import type { WalkInServiceOption, WalkInStaffOption } from "@/types/walk-ins";
import { getEligibleBookingStaffForSelection } from "@/lib/merchant/booking-staff-eligibility";
import { CalendarPicker } from "@/components/ui/calendar-picker";
import { Listbox, TimeListbox } from "./new-appointment-modal";
import { Icon } from "@/components/admin/icon";
import { Modal } from "@/components/ui/modal";
import { Checkbox } from "@/components/ui/checkbox";
import { CONNECTION_LOST } from "@/lib/connection";

export interface WalkInResult {
  id: string;
  time: string;
  customer: string;
  service: string;
  staff: string;
  source: "Walk-In";
  status: "Confirmed";
  startsAt: string;
}

interface WalkInModalProps {
  isOpen: boolean;
  tenantId?: string;
  services?: WalkInServiceOption[];
  packages?: BookablePackageDto[];
  addons?: BookableAddonDto[];
  staff?: WalkInStaffOption[];
  rules?: BookingRulesDto;
  defaultStaffId?: string;
  onClose: () => void;
  onCreated?: (result: WalkInResult) => void;
  onWaitlistAdded?: () => void;
}

const PACKAGE_KEY_PREFIX = "pkg:";

function formatPeso(cents: number): string {
  return `₱${Math.round(cents / 100).toLocaleString("en-PH")}`;
}

function getTodayManilaDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function WalkInModal({
  isOpen,
  tenantId,
  services: propServices,
  packages: propPackages,
  addons: propAddons,
  staff: propStaff,
  rules: propRules,
  defaultStaffId,
  onClose,
  onCreated,
  onWaitlistAdded,
}: WalkInModalProps) {
  const [services, setServices] = React.useState<WalkInServiceOption[]>(
    propServices ?? [],
  );
  const [loadedPackages, setLoadedPackages] = React.useState<BookablePackageDto[]>([]);
  const [loadedAddons, setLoadedAddons] = React.useState<BookableAddonDto[]>([]);
  const packages = propPackages ?? loadedPackages;
  const addons = propAddons ?? loadedAddons;
  const [staffList, setStaffList] = React.useState<WalkInStaffOption[]>(
    propStaff ?? [],
  );
  const [rules, setRules] = React.useState<BookingRulesDto | undefined>(propRules);
  const [customer, setCustomer] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [serviceId, setServiceId] = React.useState("");
  const [addonId, setAddonId] = React.useState("");
  const [requestedStaffId, setRequestedStaffId] = React.useState(defaultStaffId ?? "any");
  const [date, setDate] = React.useState(getTodayManilaDate);
  const [time, setTime] = React.useState("10:45 AM");
  const [notes, setNotes] = React.useState("");
  const [sendInvitation, setSendInvitation] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isAddingWaitlist, setIsAddingWaitlist] = React.useState(false);
  const [hasLoadedOptions, setHasLoadedOptions] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [slotFull, setSlotFull] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState<
    null | "appointment" | "waitlist"
  >(null);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the services prop
    if (propServices) setServices(propServices);
  }, [propServices]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the staff prop
    if (propStaff) setStaffList(propStaff);
  }, [propStaff]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the rules prop
    if (propRules) setRules(propRules);
  }, [propRules]);

  const wasOpenRef = React.useRef(false);

  const needsWorkspaceFetch =
    !propServices ||
    propServices.length === 0 ||
    !propPackages ||
    !propAddons ||
    !propStaff ||
    propStaff.length === 0 ||
    !propRules;
  const isLoadingOptions = isOpen && needsWorkspaceFetch && !hasLoadedOptions;

  React.useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    setCustomer("");
    setEmail("");
    setPhone("");
    setDate(getTodayManilaDate());
    setTime("10:45 AM");
    setNotes("");
    setSendInvitation(false);
    setError(null);
    setSlotFull(false);
    setConfirmation(null);
    setAddonId("");
    setRequestedStaffId(defaultStaffId ?? "any");
    const pickDefaultService = (
      svcList: WalkInServiceOption[],
      pkgList: BookablePackageDto[],
      currentStaff: WalkInStaffOption[]
    ): string => {
      const preferred =
        svcList.find(
          (svc) => getEligibleBookingStaffForSelection([svc], [], currentStaff).length > 0
        ) ?? svcList[0];
      if (preferred) return preferred.id;
      return pkgList[0] ? `${PACKAGE_KEY_PREFIX}${pkgList[0].id}` : "";
    };

    setServiceId(pickDefaultService(propServices ?? [], propPackages ?? [], propStaff ?? []));

    if (needsWorkspaceFetch) {
      void getWalkInWorkspaceAction(tenantId)
        .then((res) => {
          if (res.success && res.data) {
            setServices(res.data.services);
            setLoadedPackages(res.data.packages);
            setLoadedAddons(res.data.addons);
            setStaffList(res.data.staff);
            setRules(res.data.rules);
            setServiceId(pickDefaultService(res.data.services, res.data.packages, res.data.staff));
          }
        })
        .finally(() => {
          setHasLoadedOptions(true);
        });
    }
  }, [isOpen, needsWorkspaceFetch, tenantId, propServices, propPackages, propAddons, propStaff, propRules, defaultStaffId]);

  if (!isOpen) return null;

  const isPackageSelected = serviceId.startsWith(PACKAGE_KEY_PREFIX);
  const selectedPackage = isPackageSelected
    ? packages.find((pkg) => pkg.id === serviceId.slice(PACKAGE_KEY_PREFIX.length))
    : undefined;
  const selectedService = !isPackageSelected
    ? services.find((service) => service.id === serviceId)
    : undefined;
  const hasSelection = Boolean(selectedService || selectedPackage);
  const effectiveServiceIds = selectedPackage
    ? selectedPackage.bundledServiceIds
    : selectedService
      ? [selectedService.id]
      : [];
  const eligibleAddons = hasSelection
    ? addons.filter((item) => isAddonEligibleForServices(item, effectiveServiceIds))
    : [];
  const selectedAddon = eligibleAddons.find((item) => item.id === addonId);
  const eligibleStaff = getEligibleBookingStaffForSelection(
    selectedService ? [selectedService] : [],
    selectedPackage ? [selectedPackage] : [],
    staffList
  );
  const allowAnyStaff =
    (rules?.staffAssignmentMode ?? "any_available") === "any_available" ||
    eligibleStaff.length === 0;
  const staffId = eligibleStaff.some((member) => member.id === requestedStaffId)
    ? requestedStaffId
    : allowAnyStaff
      ? "any"
      : (eligibleStaff[0]?.id ?? "");
  const noEligibleStaff = hasSelection && !isLoadingOptions && eligibleStaff.length === 0;

  const handleServiceChange = (id: string) => {
    const isPkg = id.startsWith(PACKAGE_KEY_PREFIX);
    const nextPkg = isPkg
      ? packages.find((pkg) => pkg.id === id.slice(PACKAGE_KEY_PREFIX.length))
      : undefined;
    const nextSvc = !isPkg
      ? services.find((service) => service.id === id)
      : undefined;
    const nextEligible = getEligibleBookingStaffForSelection(
      nextSvc ? [nextSvc] : [],
      nextPkg ? [nextPkg] : [],
      staffList
    );
    if (requestedStaffId !== "any"
      && !nextEligible.some((member) => member.id === requestedStaffId)) {
      setRequestedStaffId(
        (rules?.staffAssignmentMode ?? "any_available") === "any_available"
          ? "any"
          : (nextEligible[0]?.id ?? "")
      );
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
  };

  if (confirmation) {
    const isWaitlist = confirmation === "waitlist";
    return (
      <Modal open onClose={onClose} closeOnBackdrop unstyled className="w-[calc(100%-1rem)] max-w-[360px] rounded-[12px] bg-white px-6 py-8 text-center shadow-2xl overflow-visible text-ink backdrop:bg-black/35">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border-2 border-success text-success">
            <Icon name="check" weight="bold" className="size-6" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-ink">
            {isWaitlist
              ? "Added to Waiting List"
              : "Walk-In Appointment Created"}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            {isWaitlist
              ? "The customer is waiting for an available staff member and resource."
              : "The available slot is reserved without displacing an existing booking."}
          </p>
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "brand", size: "md", className: "mt-6 w-32" })}
          >
            Done
          </button>
        </Modal>
    );
  }

  const handleAddToWaitlist = async () => {
    if (!customer.trim() || !phone.trim()) {
      setError(
        "Customer name and contact number are required to add to the waiting list.",
      );
      return;
    }

    setIsAddingWaitlist(true);
    setError(null);
    try {
      const result = await addToWaitlistAction({
        tenantId,
        customerName: customer.trim(),
        customerEmail: email.trim() || undefined,
        customerPhone: phone.trim(),
        serviceId: selectedService?.id ?? selectedPackage?.bundledServiceIds[0] ?? null,
        staffId: staffId === "any" ? null : staffId,
        notes: notes.trim() || undefined,
      });

      if (!result.success) {
        setError(result.error);
        return;
      }

      onWaitlistAdded?.();
      setConfirmation("waitlist");
    } catch {
      setError(CONNECTION_LOST);
    } finally {
      setIsAddingWaitlist(false);
    }
  };

  const handleCreateWalkIn = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!customer.trim() || !phone.trim() || !hasSelection || !date || !time) {
      setError(
        "Customer name, contact number, service, date, and time are required.",
      );
      return;
    }
    if (noEligibleStaff) {
      setError("No eligible staff are available for this service.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSlotFull(false);
    try {
      const result = await createSafeWalkInAppointmentAction({
        tenantId,
        customerName: customer.trim(),
        customerEmail: email.trim() || undefined,
        customerPhone: phone.trim(),
        serviceId: selectedService?.id ?? null,
        serviceIds: selectedService ? [selectedService.id] : [],
        packageIds: selectedPackage ? [selectedPackage.id] : [],
        addonIds: selectedAddon ? [selectedAddon.id] : [],
        staffId,
        date,
        time,
        notes: notes.trim() || undefined,
      });

      if (!result.success || !result.data) {
        if (!result.success && result.code === "SLOT_UNAVAILABLE") {
          setSlotFull(true);
        }
        setError(
          !result.success
            ? result.error
            : "Failed to create walk-in appointment.",
        );
        return;
      }

      onCreated?.({
        id: result.data.id,
        time,
        customer: result.data.customerName,
        service: result.data.serviceName,
        staff: result.data.staffName,
        source: "Walk-In",
        status: "Confirmed",
        startsAt: result.data.startsAt,
      });
      setConfirmation("appointment");
    } catch {
      setError(CONNECTION_LOST);
    } finally {
      setIsSubmitting(false);
    }
  };

  const serviceOptions = [
    ...services.map((s) => ({
      value: s.id,
      label: `${s.name} · ${formatPeso(s.priceCents)}`,
    })),
    ...packages.map((p) => ({
      value: `${PACKAGE_KEY_PREFIX}${p.id}`,
      label: `${p.name} (Package) · ${formatPeso(p.priceCents)}`,
    })),
  ];

  const addonOptions = [
    { value: "", label: "None selected" },
    ...eligibleAddons.map((a) => ({
      value: a.id,
      label: `${a.name} (+${a.durationMinutes} min · +${formatPeso(a.priceCents)})`,
    })),
  ];

  const staffOptions = [
    ...(allowAnyStaff ? [{ value: "any", label: "Any available" }] : []),
    ...eligibleStaff.map((s) => ({
      value: s.id,
      label: s.isAvailableNow ? `${s.fullName} (Available)` : s.fullName,
    })),
  ];

  return (
    <Modal open onClose={onClose} labelledBy="walk-in-title" closeOnBackdrop unstyled className="max-h-[96dvh] w-[calc(100%-1rem)] max-w-[642px] overflow-y-auto rounded-[10px] bg-white px-5 py-5 shadow-2xl sm:px-6 sm:py-5 text-ink backdrop:bg-black/35">
        <div className="flex items-start justify-between">
          <div>
            <h2
              id="walk-in-title"
              className="font-display text-[28px] leading-9 text-body"
            >
              Add Walk-In
            </h2>
            <p className="mt-1 text-xs tracking-wide text-muted">
              Create an immediate appointment or add the customer to the waiting
              list.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walk-in form"
            className="rounded-lg p-1 text-glyph hover:text-ink"
          >
            <Icon name="close" className="size-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-danger/30 bg-danger-bg px-3 py-2.5 text-sm text-danger">
            <p>{error}</p>
            {slotFull && (
              <button
                type="button"
                onClick={handleAddToWaitlist}
                disabled={isAddingWaitlist}
                className="mt-2 text-xs font-semibold underline hover:opacity-80"
              >
                Place {customer.trim() || "customer"} on the waiting list
                instead
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleCreateWalkIn} className="mt-5 space-y-4">
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-muted">
              Customer information
            </legend>
            <label className="block text-sm font-medium text-body">
              Customer name<span className="text-burnt">*</span>
              <input
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="Name"
                className={`${inputClasses()} mt-1.5`}
              />
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block text-sm font-medium text-body">
                Email <span className="font-normal">(optional)</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className={`${inputClasses()} mt-1.5`}
                />
              </label>
              <label className="block text-sm font-medium text-body">
                Contact number<span className="text-burnt">*</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09956663254"
                  className={`${inputClasses()} mt-1.5`}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-muted">
              Service &amp; staff
            </legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="block text-sm font-medium text-body">
                Requested Service<span className="text-burnt">*</span>
                <Listbox
                  id="walk-in-service"
                  label=""
                  value={serviceId}
                  onChange={handleServiceChange}
                  options={
                    serviceOptions.length > 0
                      ? serviceOptions
                      : [{ value: "", label: "Loading services…" }]
                  }
                />
              </div>
              <div className="block text-sm font-medium text-body">
                Service staff<span className="text-burnt">*</span>
                <Listbox
                  id="walk-in-staff"
                  label=""
                  value={eligibleStaff.length ? staffId : ""}
                  onChange={setRequestedStaffId}
                  options={staffOptions}
                  disabled={!hasSelection || isLoadingOptions || noEligibleStaff}
                  placeholder={isLoadingOptions ? "Loading staff…" : noEligibleStaff ? "No eligible staff" : "Select a service first"}
                />
              </div>
            </div>
            {eligibleAddons.length > 0 && (
              <div className="block text-sm font-medium text-body">
                Optional add-on
                <Listbox
                  id="walk-in-addon"
                  label=""
                  value={addonId}
                  onChange={setAddonId}
                  options={addonOptions}
                />
              </div>
            )}
          </fieldset>

          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-muted">
              Schedule
            </legend>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <CalendarPicker
                id="walk-in-date"
                label="Appointment date"
                required
                min={rules ? getDateKeyInTimezone(new Date(), rules.timezone) : getTodayManilaDate()}
                value={date}
                onChange={setDate}
              />
              <div className="block text-sm font-medium text-body">
                Appointment time<span className="text-burnt">*</span>
                <TimeListbox
                  id="walk-in-time"
                  label=""
                  intervalMinutes={rules?.slotIntervalMinutes ?? 15}
                  value={time}
                  onChange={setTime}
                />
              </div>
            </div>
          </fieldset>

          <label className="block text-sm font-medium text-body">
            Notes <span className="font-normal">(optional)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add customer requests or service notes…"
              className={`${inputClasses(false, true)} mt-1.5`}
            />
          </label>

          <Checkbox
            checked={sendInvitation}
            onChange={setSendInvitation}
            className="text-xs text-muted"
            label="Send account invitation after this visit"
          />
          <p className="text-xs tracking-wide text-muted">
            Existing scheduled bookings are protected. If a slot becomes
            unavailable, use the waiting list.
          </p>

          <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-hairline pt-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleAddToWaitlist}
              disabled={isAddingWaitlist || isSubmitting}
              className={buttonClasses({ variant: "brand-outline", size: "dialog" })}
            >
              {isAddingWaitlist ? "Adding…" : "Add to waiting list"}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isAddingWaitlist}
              className={buttonClasses({ variant: "brand", size: "dialog", className: "px-6" })}
            >
              {isSubmitting ? "Creating…" : "Create walk-in appointment"}
            </button>
          </div>
        </form>
      </Modal>
  );
}
