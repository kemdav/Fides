"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";
import { getAvailableSlots } from "@/app/(site)/[slug]/book/actions";
import {
  getCustomerBookingOptionsAction,
  submitCustomerBookingAction,
} from "@/app/(site)/[slug]/customer/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModalBody, DashboardModalFooter } from "@/components/ui/dashboard-modal";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { addDaysToDateKey, resolveEligibleStaffForServices } from "@/lib/booking/availability";
import type {
  AvailableSlotsResultDto,
  BookingServiceDto,
  PublicBookingResultDto,
} from "@/lib/booking/dtos";
import { formatTimeManila } from "@/lib/date-utils";
import { useTenant } from "@/providers/tenant-provider";
import type { CustomerBookingOptions } from "@/features/customer-booking";

const priceFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

function formatPrice(priceCents: number): string {
  return priceFormatter.format(priceCents / 100);
}

function getFirstAvailableDate(availability: AvailableSlotsResultDto): string {
  return availability.days.find((day) => day.hasAvailability)?.date ?? "";
}

export function CustomerLiveBookingForm({
  initialServiceName,
  onDismiss,
  onSuccess,
}: {
  initialServiceName?: string;
  onDismiss: () => void;
  onSuccess: (
    booking: PublicBookingResultDto,
    serviceNames: string[],
    serviceIds: string[],
    branchId: string | null
  ) => void;
}): JSX.Element {
  const id = useId();
  const { slug } = useTenant();
  const [options, setOptions] = useState<CustomerBookingOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [extraServiceIds, setExtraServiceIds] = useState<string[]>([]);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [staffId, setStaffId] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [availability, setAvailability] = useState<AvailableSlotsResultDto | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const optionsRequest = useRef(0);
  const slotsRequest = useRef(0);

  const applyOptionsResult = useCallback((
    result: Awaited<ReturnType<typeof getCustomerBookingOptionsAction>>,
    branchId?: string
  ) => {
    setIsLoadingOptions(false);
    if (!result.ok) {
      setOptions(null);
      setOptionsError(result.error.message);
      return;
    }

    setOptions(result.data);
    setPhone((current) => current || result.data.customer.phone || "");
    setSelectedBranchId(branchId ?? "");
    setServiceId((current) => {
      if (result.data.bootstrap.services.some((service) => service.id === current)) return current;
      const preferred = result.data.bootstrap.services.find(
        (service) => service.name === initialServiceName
      );
      return preferred?.id ?? "";
    });
    setExtraServiceIds([]);
    setAddonIds([]);
    setStaffId(result.data.bootstrap.rules.staffAssignmentMode === "specific_staff" ? "" : "any");
  }, [initialServiceName]);

  const requestOptions = useCallback(async (branchId?: string) => {
    const requestId = ++optionsRequest.current;
    setIsLoadingOptions(true);
    setOptionsError(null);
    setOptions(null);
    setAvailability(null);
    setSelectedDate("");
    setStartsAt("");

    try {
      const result = await getCustomerBookingOptionsAction({ slug, branchId });
      if (requestId !== optionsRequest.current) return;
      applyOptionsResult(result, branchId);
    } catch {
      if (requestId !== optionsRequest.current) return;
      setIsLoadingOptions(false);
      setOptions(null);
      setOptionsError("Unable to load booking options. Please try again.");
    }
  }, [applyOptionsResult, slug]);

  useEffect(() => {
    let active = true;
    const requestId = ++optionsRequest.current;
    void getCustomerBookingOptionsAction({ slug }).then((result) => {
      if (!active || requestId !== optionsRequest.current) return;
      applyOptionsResult(result);
    }).catch(() => {
      if (!active || requestId !== optionsRequest.current) return;
      setIsLoadingOptions(false);
      setOptionsError("Unable to load booking options. Please try again.");
    });
    return () => {
      active = false;
      optionsRequest.current += 1;
    };
  }, [applyOptionsResult, slug]);

  const bootstrap = options?.bootstrap;
  const services = bootstrap?.services ?? [];
  const selectedService = services.find((service) => service.id === serviceId);
  const selectedServices: BookingServiceDto[] = [
    ...(selectedService ? [selectedService] : []),
    ...services.filter((service) => extraServiceIds.includes(service.id)),
  ];
  const selectedServiceIds = selectedServices.map((service) => service.id);
  const availableAddons = (bootstrap?.addons ?? []).filter(
    (addon) =>
      addon.linkedServiceIds.length === 0 ||
      addon.linkedServiceIds.some((linkedId) => selectedServiceIds.includes(linkedId))
  );
  const eligibleStaff = resolveEligibleStaffForServices(bootstrap?.staff ?? [], selectedServices);
  const allowAnyStaff =
    bootstrap?.rules.staffAssignmentMode === "any_available" || eligibleStaff.length === 0;
  const effectiveStaffId =
    staffId === "any" && allowAnyStaff
      ? "any"
      : eligibleStaff.some((staff) => staff.id === staffId)
        ? staffId
        : allowAnyStaff
          ? "any"
          : (eligibleStaff[0]?.id ?? "any");
  const needsBranchChoice = (options?.branches.length ?? 0) > 1;
  const activeBranchId = needsBranchChoice
    ? selectedBranchId
    : bootstrap?.branchId ?? options?.branches[0]?.id ?? "";
  const totalDuration =
    selectedServices.reduce((total, service) => total + service.durationMinutes, 0) +
    availableAddons
      .filter((addon) => addonIds.includes(addon.id))
      .reduce((total, addon) => total + addon.durationMinutes, 0);
  const totalPriceCents =
    selectedServices.reduce((total, service) => total + service.priceCents, 0) +
    availableAddons
      .filter((addon) => addonIds.includes(addon.id))
      .reduce((total, addon) => total + addon.priceCents, 0);
  const availableDays = availability?.days ?? [];
  const daySlots = availableDays.find((day) => day.date === selectedDate)?.slots ?? [];
  const availableSlots = daySlots.filter((slot) => slot.available);
  const maxDate = bootstrap
    ? addDaysToDateKey(bootstrap.todayDateKey, Math.max(0, bootstrap.rules.maxAdvanceDays))
    : undefined;

  useEffect(() => {
    if (!bootstrap || !selectedService || (needsBranchChoice && !activeBranchId)) return;
    let active = true;
    const requestId = ++slotsRequest.current;
    void Promise.resolve().then(() => {
      if (!active || requestId !== slotsRequest.current) return null;
      setIsLoadingAvailability(true);
      setAvailabilityError(null);
      setAvailability(null);
      setStartsAt("");
      return getAvailableSlots({
        slug,
        serviceId,
        extraServiceIds,
        addonIds,
        staffId: effectiveStaffId,
        branchId: activeBranchId || undefined,
        fromDate: bootstrap.todayDateKey,
        toDate: addDaysToDateKey(
          bootstrap.todayDateKey,
          Math.min(30, Math.max(0, bootstrap.rules.maxAdvanceDays))
        ),
      });
    }).then((result) => {
      if (!result || !active || requestId !== slotsRequest.current) return;
      setIsLoadingAvailability(false);
      if (!result.ok) {
        setAvailabilityError(result.error.message);
        return;
      }
      setAvailability(result.data);
      setSelectedDate((current) =>
        result.data.days.some((day) => day.date === current && day.hasAvailability)
          ? current
          : getFirstAvailableDate(result.data)
      );
    }).catch(() => {
      if (!active || requestId !== slotsRequest.current) return;
      setIsLoadingAvailability(false);
      setAvailabilityError("Unable to load available times. Please try again.");
    });

    return () => {
      active = false;
      slotsRequest.current += 1;
    };
  }, [
    activeBranchId,
    addonIds,
    bootstrap,
    effectiveStaffId,
    extraServiceIds,
    needsBranchChoice,
    selectedService,
    serviceId,
    slug,
  ]);

  function resetSchedule(): void {
    setAvailability(null);
    setSelectedDate("");
    setStartsAt("");
    setAvailabilityError(null);
  }

  function toggleId(ids: string[], selectedId: string): string[] {
    return ids.includes(selectedId)
      ? ids.filter((idValue) => idValue !== selectedId)
      : [...ids, selectedId];
  }

  async function changeBranch(branchId: string): Promise<void> {
    setSelectedBranchId(branchId);
    setServiceId("");
    setExtraServiceIds([]);
    setAddonIds([]);
    setStaffId("");
    await requestOptions(branchId);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!bootstrap || !selectedService || !startsAt || !phone.trim()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitCustomerBookingAction({
        slug,
        branchId: activeBranchId || undefined,
        serviceId,
        extraServiceIds,
        addonIds,
        staffId: effectiveStaffId,
        startsAt,
        customerPhone: phone,
        notes: notes.trim() || undefined,
      });
      if (!result.ok) {
        setSubmitError(result.error.message);
        if (result.error.code === "CONFLICT") resetSchedule();
        return;
      }
      onSuccess(
        result.data,
        selectedServices.map((service) => service.name),
        selectedServices.map((service) => service.id),
        activeBranchId || null
      );
    } catch {
      setSubmitError("Unable to submit your appointment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <DashboardModalBody>
        <form id={id} className="space-y-5" onSubmit={submit} aria-busy={isLoadingOptions || isSubmitting}>
          {isLoadingOptions && (
            <p role="status" className="text-sm text-muted">Loading booking options…</p>
          )}
          {optionsError && (
            <div role="alert" className="space-y-2 text-sm font-semibold text-danger-dark">
              <p>{optionsError}</p>
              <Button variant="secondary" size="sm" onClick={() => { void requestOptions(selectedBranchId || undefined); }}>
                Retry loading options
              </Button>
            </div>
          )}

          {options && bootstrap && (
            <>
              <div className="rounded-lg bg-mist px-4 py-3">
                <p className="text-sm font-semibold">{options.customer.fullName}</p>
                <p className="mt-0.5 break-all text-xs text-muted">{options.customer.email}</p>
              </div>

              {needsBranchChoice && (
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-branch`} className="text-sm font-semibold">Branch</label>
                  <SelectField id={`${id}-branch`} value={selectedBranchId} onChange={(value) => { void changeBranch(value); }}
                    placeholder="Choose a branch" floating
                    options={options.branches.map((branch) => ({
                      value: branch.id,
                      label: branch.name,
                      detail: branch.address ?? undefined,
                    }))} />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor={`${id}-service`} className="text-sm font-semibold">Service</label>
                <SelectField id={`${id}-service`} value={serviceId} onChange={(value) => {
                  setServiceId(value);
                  setExtraServiceIds([]);
                  setAddonIds([]);
                  resetSchedule();
                }} placeholder="Choose a service" floating
                  options={services.map((service) => ({
                    value: service.id,
                    label: service.name,
                    detail: `${service.durationMinutes} min · ${formatPrice(service.priceCents)}`,
                  }))} />
              </div>

              {selectedService && services.length > 1 && (
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-semibold">
                    Additional services <span className="text-xs font-normal text-muted">(optional)</span>
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {services.filter((service) => service.id !== serviceId).map((service) => (
                      <Checkbox key={service.id} checked={extraServiceIds.includes(service.id)}
                        onChange={() => {
                          setExtraServiceIds((current) => toggleId(current, service.id));
                          resetSchedule();
                        }} align="start"
                        className="min-h-12 w-full rounded-lg border border-hairline px-3 py-2 hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                        label={<span className="min-w-0">
                          <span className="block wrap-anywhere font-semibold">{service.name}</span>
                          <span className="block text-xs text-muted">{service.durationMinutes} min · {formatPrice(service.priceCents)}</span>
                        </span>} />
                    ))}
                  </div>
                </fieldset>
              )}

              {selectedService && availableAddons.length > 0 && (
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-semibold">
                    Add-ons <span className="text-xs font-normal text-muted">(optional)</span>
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {availableAddons.map((addon) => (
                      <Checkbox key={addon.id} checked={addonIds.includes(addon.id)}
                        onChange={() => {
                          setAddonIds((current) => toggleId(current, addon.id));
                          resetSchedule();
                        }} align="start"
                        className="min-h-12 w-full rounded-lg border border-hairline px-3 py-2 hover:bg-mist has-checked:border-burnt has-checked:bg-burnt/5"
                        label={<span className="min-w-0">
                          <span className="block wrap-anywhere font-semibold">{addon.name}</span>
                          <span className="block text-xs text-muted">{addon.durationMinutes} min · {formatPrice(addon.priceCents)}</span>
                        </span>} />
                    ))}
                  </div>
                </fieldset>
              )}

              {selectedService && eligibleStaff.length > 0 && (
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-staff`} className="text-sm font-semibold">Staff member</label>
                  <SelectField id={`${id}-staff`} value={effectiveStaffId} onChange={(value) => {
                    setStaffId(value);
                    resetSchedule();
                  }} floating
                    options={[
                      ...(allowAnyStaff ? [{ value: "any", label: "Any available" }] : []),
                      ...eligibleStaff.map((member) => ({
                        value: member.id,
                        label: member.fullName,
                        detail: member.title ?? undefined,
                      })),
                    ]} />
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-date`} className="text-sm font-semibold">Appointment date</label>
                  <DatePicker id={`${id}-date`} value={selectedDate} min={bootstrap.todayDateKey} max={maxDate}
                    onChange={(value) => { setSelectedDate(value); setStartsAt(""); }}
                    isDateDisabled={(day) => !availableDays.some((option) => option.date === day && option.hasAvailability)}
                    disabled={!availability || availableDays.every((day) => !day.hasAvailability)}
                    placeholder={isLoadingAvailability ? "Loading available dates" : "Choose a date"} />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <label htmlFor={`${id}-time`} className="text-sm font-semibold">Available time</label>
                  <SelectField id={`${id}-time`} value={startsAt} onChange={setStartsAt}
                    disabled={availableSlots.length === 0} floating
                    placeholder={isLoadingAvailability ? "Loading available times" : "Choose a time"}
                    options={availableSlots.map((slot) => ({
                      value: slot.startsAt,
                      label: formatTimeManila(slot.startsAt),
                    }))} />
                </div>
              </div>
              <p className="text-xs text-muted">Times shown in {bootstrap.rules.timezone}.</p>
              {isLoadingAvailability && <p role="status" className="text-sm text-muted">Checking availability…</p>}
              {availabilityError && <p role="alert" className="text-sm font-semibold text-danger-dark">{availabilityError}</p>}

              <div className="space-y-1.5">
                <label htmlFor={`${id}-phone`} className="text-sm font-semibold">Phone number</label>
                <input id={`${id}-phone`} type="tel" autoComplete="tel" required minLength={7} maxLength={40}
                  className={inputClasses()} value={phone} onChange={(event) => setPhone(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${id}-notes`} className="text-sm font-semibold">
                  Special requests <span className="text-xs font-normal text-muted">(optional)</span>
                </label>
                <textarea id={`${id}-notes`} rows={3} maxLength={500} className={inputClasses(false, true)}
                  value={notes} onChange={(event) => setNotes(event.target.value)} />
              </div>

              {selectedService && (
                <dl aria-live="polite" className="grid grid-cols-2 gap-3 rounded-lg bg-mist px-4 py-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Estimated duration</dt>
                    <dd className="mt-0.5 font-semibold">{totalDuration} min</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-muted">Estimated total</dt>
                    <dd className="mt-0.5 font-semibold">{formatPrice(totalPriceCents)}</dd>
                  </div>
                </dl>
              )}
              {submitError && <p role="alert" className="text-sm font-semibold text-danger-dark">{submitError}</p>}
            </>
          )}
        </form>
      </DashboardModalBody>
      <DashboardModalFooter className="max-sm:[&>*]:flex-1">
        <Button variant="secondary" size="dialog" onClick={onDismiss}>Close</Button>
        <Button variant="brand" size="dialog" type="submit" form={id}
          disabled={!selectedService || !startsAt || phone.trim().length < 7 || isLoadingOptions || isLoadingAvailability || isSubmitting}>
          {isSubmitting ? "Submitting…" : "Request appointment"}
        </Button>
      </DashboardModalFooter>
    </>
  );
}
