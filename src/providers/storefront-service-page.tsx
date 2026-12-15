"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  getAvailableSlots,
  previewAppointmentConflict,
  submitPublicBooking,
} from "@/app/(site)/[slug]/book/actions";
import { Icon } from "@/components/admin/icon";
import {
  StorefrontFooter,
  StorefrontHeader,
} from "@/components/storefront";
import { BookingConfirmation } from "@/components/storefront/booking/booking-confirmation";
import { BookingContactFields } from "@/components/storefront/booking/booking-contact-fields";
import type { BookingContact, BookingContactErrors } from "@/components/storefront/booking/booking-contact-fields";
import { ServicePhoto } from "@/components/storefront/service-photo";
import { getStorefrontNav } from "@/components/storefront/storefront-data";
import { Button, CheckIcon } from "@/components/ui";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import {
  addDaysToDateKey,
  resolveEligibleStaffForServices,
} from "@/lib/booking/availability";
import { formatBookingPolicySummary } from "@/lib/booking/policies";
import { storefrontBookingLoginPath, storefrontBookPath } from "@/lib/tenant/login-path";
import { bookingContactSchema } from "@/lib/validations/booking";
import { getServicePhotoFallback } from "@/lib/service-photo-fallback";
import type {
  AvailableDayDto,
  BookablePackageDto,
  BookableStaffDto,
  BookingAddonDto,
  BookingBootstrapDto,
  BookingServiceDto,
  OpeningHoursWindowDto,
  PublicBookingResultDto,
  TimeSlotDto,
} from "@/lib/booking/dtos";
import { useTenant } from "@/providers/tenant-provider";

const BOOKING_STEPS = ["Service", "Staff", "Date & time", "Review & confirm"] as const;
const BOOKING_TOUR_PANELS = ["storefront-selection-panel", "storefront-specialist-panel", "storefront-schedule-panel", "storefront-review-panel"];
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function formatPrice(priceCents: number): string {
  return `₱${Math.round(priceCents / 100).toLocaleString("en-PH")}`;
}

function formatDuration(minutes: number): string {
  return `${minutes} min`;
}

function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

function SelectableOption({
  selected,
  onToggle,
  eyebrow,
  servicePhoto,
  servicePhotoFallback,
  title,
  description,
  meta,
}: {
  selected: boolean;
  onToggle: () => void;
  eyebrow?: string;
  servicePhoto?: string | null;
  servicePhotoFallback?: string | null;
  title: string;
  description?: string | null;
  meta: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onToggle}
      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
        selected
          ? "border-burnt bg-burnt/5"
          : "border-line bg-white hover:border-burnt/50"
      }`}
    >
      {selected ? (
        <CheckIcon tone="success" className="mt-0.5 size-5" />
      ) : (
        <span
          aria-hidden
          className="mt-0.5 size-5 shrink-0 rounded-full border border-outline bg-white"
        />
      )}
      {servicePhoto !== undefined && <ServicePhoto src={servicePhoto} fallbackSrc={servicePhotoFallback} sizes="56px" className="size-14 rounded-lg" />}
      <span className="min-w-0 flex-1">
        {eyebrow ? (
          <span className="block text-xs font-bold uppercase tracking-wide text-burnt">
            {eyebrow}
          </span>
        ) : null}
        <span className="block font-semibold text-ink">{title}</span>
        {description ? (
          <span className="mt-1 block text-sm/6 text-muted">{description}</span>
        ) : null}
        <span className="mt-2 block text-sm font-semibold text-ink">
          {meta}
        </span>
      </span>
    </button>
  );
}

function StaffRadioOption({
  value,
  label,
  description,
  checked,
  onSelect,
}: {
  value: string;
  label: string;
  description?: string | null;
  checked: boolean;
  onSelect: (value: string) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-burnt/40 ${
        checked
          ? "border-burnt bg-burnt/5"
          : "border-line bg-white hover:border-burnt/50"
      }`}
    >
      <input
        type="radio"
        name="staff-member"
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="mt-1 size-4 shrink-0 accent-burnt focus-visible:outline-none"
      />
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{label}</span>
        {description ? (
          <span className="mt-1 block text-sm text-muted">{description}</span>
        ) : null}
      </span>
    </label>
  );
}

function ReviewRow({
  label,
  onEdit,
  children,
}: {
  label: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-center justify-between gap-3 sm:block">
        <dt className="text-sm text-muted">{label}</dt>
        <Button
          variant="ghost"
          size="sm"
          onClick={onEdit}
          aria-label={`Edit ${label.toLowerCase()}`}
          className="-ml-3 h-7 px-3 font-semibold text-burnt hover:bg-burnt/10 sm:mt-1"
        >
          Edit
        </Button>
      </div>
      <dd className="text-sm font-semibold text-ink sm:text-right">
        {children}
      </dd>
    </div>
  );
}

function getDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatSelectedDate(value: string): string {
  if (!value) return "Not selected";
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function getMonthRangeForDate(
  year: number,
  monthZeroBased: number,
  today: string,
  maxDateKey: string
): { fromDate: string; toDate: string } | null {
  const monthStart = `${year}-${String(monthZeroBased + 1).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(year, monthZeroBased + 1, 0)).getUTCDate();
  const monthEnd = `${year}-${String(monthZeroBased + 1).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  const fromDate = monthStart < today ? today : monthStart;
  const toDate = monthEnd > maxDateKey ? maxDateKey : monthEnd;

  if (fromDate > toDate) return null;
  return { fromDate, toDate };
}

function BookingCalendar({
  today,
  maxDateKey,
  selectedDate,
  weeklyHours,
  daysByDate,
  onSelect,
  onMonthRangeChange,
}: {
  today: string;
  maxDateKey: string;
  selectedDate: string;
  weeklyHours: readonly OpeningHoursWindowDto[];
  daysByDate: Readonly<Record<string, AvailableDayDto>>;
  onSelect: (value: string) => void;
  onMonthRangeChange: (year: number, monthZeroBased: number) => void;
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const [year, month] = (selectedDate || today).split("-").map(Number);
    return new Date(year, month - 1, 1);
  });

  const [currentYear, currentMonth] = today.split("-").map(Number);
  const [maxYear, maxMonth] = maxDateKey.split("-").map(Number);
  const firstMonth = new Date(currentYear, currentMonth - 1, 1);
  const lastMonth = new Date(maxYear, maxMonth - 1, 1);
  const monthToShow =
    visibleMonth < firstMonth
      ? firstMonth
      : visibleMonth > lastMonth
        ? lastMonth
        : visibleMonth;
  const year = monthToShow.getFullYear();
  const month = monthToShow.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = new Date(year, month, 1).getDay();
  const isCurrentMonth = year === currentYear && month === currentMonth - 1;
  const isLastMonth = year === maxYear && month === maxMonth - 1;
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(monthToShow);

  function shiftMonth(offset: number) {
    const target = new Date(year, month + offset, 1);
    setVisibleMonth(target);
    onMonthRangeChange(target.getFullYear(), target.getMonth());
  }

  return (
    <div className="mt-3 rounded-xl border border-line p-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          disabled={isCurrentMonth}
          onClick={() => shiftMonth(-1)}
          className="grid size-9 place-items-center rounded-lg border border-line text-ink transition-colors hover:border-burnt/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="chevron-down" weight="bold" className="size-4 rotate-90" />
        </button>
        <p aria-live="polite" className="text-sm font-semibold text-ink">
          {monthLabel}
        </p>
        <button
          type="button"
          aria-label="Next month"
          disabled={isLastMonth}
          onClick={() => shiftMonth(1)}
          className="grid size-9 place-items-center rounded-lg border border-line text-ink transition-colors hover:border-burnt/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="chevron-down" weight="bold" className="size-4 -rotate-90" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="py-1 text-xs font-semibold text-muted">
            {label}
          </span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const date = new Date(year, month, index + 1);
          const value = getDateKey(date);
          const isPast = value < today;
          const isBeyondWindow = value > maxDateKey;
          const dayInfo = daysByDate[value];
          const isClosedByRule = weeklyHours[date.getDay()] === "closed";
          const isClosed = dayInfo ? dayInfo.isClosed : isClosedByRule;
          const hasNoSlots = dayInfo ? !dayInfo.hasAvailability : false;
          const isDisabled = isPast || isBeyondWindow || isClosed || hasNoSlots;
          const isSelected = !isDisabled && selectedDate === value;
          const isToday = value === today;
          const statusSuffix = isClosed
            ? " (closed)"
            : isBeyondWindow
              ? " (outside booking window)"
              : hasNoSlots
                ? " (no times available)"
                : "";
          return (
            <button
              key={value}
              type="button"
              disabled={isDisabled}
              aria-pressed={isSelected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${formatSelectedDate(value)}${statusSuffix}`}
              onClick={() => onSelect(value)}
              className={`aspect-square rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed ${
                isDisabled
                  ? "border-transparent text-muted/50 line-through"
                  : isSelected
                    ? "border-burnt bg-burnt/10 text-ink"
                    : `border-transparent text-ink hover:border-burnt/50 hover:bg-burnt/5 ${
                        isToday ? "underline decoration-burnt underline-offset-4" : ""
                      }`
              }`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted">
        Unavailable dates are past days, closed days, or dates with no open times.
      </p>
    </div>
  );
}

function StorefrontShell({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const tenant = useTenant();
  const navLinks = getStorefrontNav(slug);

  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink">
      <StorefrontHeader
        businessName={tenant.businessName}
        navLinks={navLinks}
        homeHref={`/${slug}`}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookPath(slug)}
      />
      {children}
      <StorefrontFooter
        businessName={tenant.businessName}
        navLinks={navLinks}
        contactHref={`/${slug}/contact`}
        bookHref={storefrontBookPath(slug)}
      />
    </div>
  );
}

export function StorefrontServicePage({
  bootstrap,
  signedIn,
}: {
  bootstrap: BookingBootstrapDto;
  /** filled in for someone already signed in */
  signedIn?: Pick<BookingContact, "customerName" | "customerEmail">;
}): React.JSX.Element {
  const {
    slug,
    services,
    packages = [],
    addons,
    staff,
    rules,
    weeklyHours,
    todayDateKey,
  } = bootstrap;

  const [step, setStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
  const selectedServiceId = bootstrap.preselectedServiceId ?? "";
  const selectedPackageId = bootstrap.preselectedPackageId ?? "";
  const [extraServiceIds, setExtraServiceIds] = useState<string[]>([]);
  const [extraPackageIds, setExtraPackageIds] = useState<string[]>([]);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(() =>
    rules.staffAssignmentMode === "specific_staff" ? "" : "any"
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStartsAt, setSelectedStartsAt] = useState("");
  const [daysByDate, setDaysByDate] = useState<Record<string, AvailableDayDto>>(
    {}
  );
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isCheckingConflict, setIsCheckingConflict] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [contact, setContact] = useState<BookingContact>(() => ({
    customerName: signedIn?.customerName ?? "",
    customerEmail: signedIn?.customerEmail ?? "",
    customerPhone: "",
    notes: "",
  }));
  const [contactErrors, setContactErrors] = useState<BookingContactErrors>({});
  const [isBooking, setIsBooking] = useState(false);
  const [booked, setBooked] = useState<PublicBookingResultDto | null>(null);

  const slotRequestSeq = useRef(0);

  const maxDateKey = addDaysToDateKey(
    todayDateKey,
    Math.max(0, rules.maxAdvanceDays)
  );

  const selectedService: BookingServiceDto | undefined = services.find(
    (service) => service.id === selectedServiceId
  );
  const selectedPackage: BookablePackageDto | undefined = packages.find(
    (pkg) => pkg.id === selectedPackageId
  );
  const hasPrimarySelection = Boolean(selectedService || selectedPackage);
  const otherServices = services.filter(
    (service) => service.id !== selectedServiceId
  );
  const otherPackages = packages.filter(
    (pkg) => pkg.id !== selectedPackageId
  );
  const extraServices = otherServices.filter((service) =>
    extraServiceIds.includes(service.id)
  );
  const extraPackages = otherPackages.filter((pkg) =>
    extraPackageIds.includes(pkg.id)
  );
  const selectedServicesList = selectedService
    ? [selectedService, ...extraServices]
    : extraServices;
  const selectedPackagesList = selectedPackage
    ? [selectedPackage, ...extraPackages]
    : extraPackages;
  const bookedServiceIds = Array.from(
    new Set([
      ...selectedServicesList.map((service) => service.id),
      ...selectedPackagesList.flatMap((pkg) => pkg.bundledServiceIds),
    ])
  );

  const availableAddons: BookingAddonDto[] = addons.filter(
    (addon) =>
      addon.linkedServiceIds.length === 0 ||
      addon.linkedServiceIds.some((id) => bookedServiceIds.includes(id))
  );
  const selectedAddons = availableAddons.filter((addon) =>
    addonIds.includes(addon.id)
  );

  const totalMinutes =
    selectedServicesList.reduce((sum, item) => sum + item.durationMinutes, 0) +
    selectedPackagesList.reduce((sum, item) => sum + item.durationMinutes, 0) +
    selectedAddons.reduce((sum, item) => sum + item.durationMinutes, 0);
  const totalCents =
    selectedServicesList.reduce((sum, item) => sum + item.priceCents, 0) +
    selectedPackagesList.reduce((sum, item) => sum + item.priceCents, 0) +
    selectedAddons.reduce((sum, item) => sum + item.priceCents, 0);
  const hasExtras =
    extraServices.length > 0 ||
    extraPackages.length > 0 ||
    selectedAddons.length > 0;

  const serviceStaff: BookableStaffDto[] = resolveEligibleStaffForServices(
    staff,
    selectedServicesList,
    selectedPackagesList
  );

  const allowAnyStaff =
    rules.staffAssignmentMode === "any_available" || serviceStaff.length === 0;
  const effectiveStaffId =
    selectedStaffId === "any" && allowAnyStaff
      ? "any"
      : serviceStaff.some((member) => member.id === selectedStaffId)
        ? selectedStaffId
        : allowAnyStaff
          ? "any"
          : (serviceStaff[0]?.id ?? "any");

  const selectedStaff =
    effectiveStaffId === "any"
      ? null
      : (serviceStaff.find((member) => member.id === effectiveStaffId) ?? null);

  const currentDaySlots: TimeSlotDto[] = selectedDate
    ? (daysByDate[selectedDate]?.slots ?? [])
    : [];
  const selectedSlot =
    currentDaySlots.find(
      (slot) => slot.startsAt === selectedStartsAt && slot.available
    ) ?? null;
  const hasDateAndTime = selectedSlot !== null;

  function invalidateAvailabilityCache() {
    slotRequestSeq.current += 1;
    setDaysByDate({});
    setSelectedDate("");
    setSelectedStartsAt("");
    setSlotsError(null);
  }

  async function fetchSlotsForWindow(
    fromDate: string,
    toDate: string,
    autoSelectFirstAvailable: boolean
  ) {
    if (!hasPrimarySelection) return;
    const requestId = ++slotRequestSeq.current;
    setIsLoadingSlots(true);
    setSlotsError(null);

    try {
      const response = await getAvailableSlots({
        slug,
        serviceId: selectedService?.id ?? null,
        extraServiceIds: extraServices.map((item) => item.id),
        packageIds: selectedPackagesList.map((item) => item.id),
        addonIds: selectedAddons.map((item) => item.id),
        staffId: effectiveStaffId,
        branchId: bootstrap.branchId ?? undefined,
        fromDate,
        toDate,
      });

      if (requestId !== slotRequestSeq.current) return;

      if (!response.ok) {
        setSlotsError(response.error.message);
        return;
      }

      setDaysByDate((prev) => {
        const next = { ...prev };
        for (const day of response.data.days) {
          next[day.date] = day;
        }
        return next;
      });

      if (autoSelectFirstAvailable) {
        const firstOpenDay = response.data.days.find((day) => day.hasAvailability);
        setSelectedDate((current) => {
          if (
            current &&
            response.data.days.some(
              (day) => day.date === current && day.hasAvailability
            )
          ) {
            return current;
          }
          return firstOpenDay?.date ?? response.data.days[0]?.date ?? "";
        });
      }
    } catch {
      if (requestId !== slotRequestSeq.current) return;
      setSlotsError("Unable to load available times. Please try again.");
    } finally {
      if (requestId === slotRequestSeq.current) {
        setIsLoadingSlots(false);
      }
    }
  }

  function loadInitialAvailabilityWindow() {
    const endWindow = addDaysToDateKey(todayDateKey, 30);
    const toDate = endWindow > maxDateKey ? maxDateKey : endWindow;
    void fetchSlotsForWindow(todayDateKey, toDate, true);
  }

  function handleMonthRangeChange(year: number, monthZeroBased: number) {
    const range = getMonthRangeForDate(
      year,
      monthZeroBased,
      todayDateKey,
      maxDateKey
    );
    if (!range) return;
    const missingAnyDay = !daysByDate[range.fromDate] || !daysByDate[range.toDate];
    if (missingAnyDay) {
      void fetchSlotsForWindow(range.fromDate, range.toDate, false);
    }
  }

  async function verifyAndAdvanceToReview() {
    if (!hasPrimarySelection || !selectedSlot) {
      setError("Choose an available date and time to continue.");
      return;
    }

    setIsCheckingConflict(true);
    setError(null);

    const check = await previewAppointmentConflict({
      slug,
      serviceId: selectedService?.id ?? null,
      extraServiceIds: extraServices.map((item) => item.id),
      packageIds: selectedPackagesList.map((item) => item.id),
      addonIds: selectedAddons.map((item) => item.id),
      staffId: effectiveStaffId,
      branchId: bootstrap.branchId ?? undefined,
      startsAt: selectedSlot.startsAt,
    });

    setIsCheckingConflict(false);

    if (!check.ok) {
      setError(check.error.message);
      return;
    }

    if (check.data.hasConflict) {
      setError(
        check.data.message ??
          "That time slot is no longer available. Please choose another time."
      );
      setSelectedStartsAt("");
      if (selectedDate) {
        void fetchSlotsForWindow(selectedDate, selectedDate, false);
      }
      return;
    }

    setStep(3);
    setFurthestStep((current) => Math.max(current, 3));
  }

  function continueToNextStep() {
    if (step === 0 && !hasPrimarySelection) {
      setError("Choose a service or package to continue.");
      return;
    }
    if (step === 2) {
      void verifyAndAdvanceToReview();
      return;
    }
    const next = Math.min(step + 1, BOOKING_STEPS.length - 1);
    goToStep(next);
  }

  function goToStep(index: number) {
    if (index === 3) {
      void verifyAndAdvanceToReview();
      return;
    }

    if (index === 2) {
      const hasCachedWindow = Object.keys(daysByDate).length > 0;
      if (!hasCachedWindow) {
        loadInitialAvailabilityWindow();
      }
    }

    setError(null);
    setStep(index);
    setFurthestStep((current) => Math.max(current, index));
  }

  function changeContact(field: keyof BookingContact, value: string) {
    setContact((current) => ({ ...current, [field]: value }));
    setContactErrors((current) => ({ ...current, [field]: undefined }));
    setError(null);
  }

  async function confirmBooking() {
    if (!hasPrimarySelection || !selectedSlot || isBooking) return;

    const checked = bookingContactSchema.safeParse(contact);
    if (!checked.success) {
      const issues = checked.error.flatten().fieldErrors;
      setContactErrors({
        customerName: issues.customerName?.[0],
        customerEmail: issues.customerEmail?.[0],
        customerPhone: issues.customerPhone?.[0],
        notes: issues.notes?.[0],
      });
      setError("Check your details and try again.");
      return;
    }

    setIsBooking(true);
    setContactErrors({});
    setError(null);
    try {
      const response = await submitPublicBooking({
        slug,
        serviceId: selectedService?.id ?? null,
        extraServiceIds: extraServices.map((item) => item.id),
        packageIds: selectedPackagesList.map((item) => item.id),
        addonIds: selectedAddons.map((item) => item.id),
        staffId: effectiveStaffId,
        branchId: bootstrap.branchId ?? undefined,
        startsAt: selectedSlot.startsAt,
        ...checked.data,
        notes: checked.data.notes || undefined,
      });

      if (response.ok) {
        setBooked(response.data);
        window.scrollTo({ top: 0 });
        return;
      }

      if (response.error.fieldErrors) {
        setContactErrors({
          customerName: response.error.fieldErrors.customerName?.[0],
          customerEmail: response.error.fieldErrors.customerEmail?.[0],
          customerPhone: response.error.fieldErrors.customerPhone?.[0],
          notes: response.error.fieldErrors.notes?.[0],
        });
      }
      setError(response.error.message);
      // someone else got there first, so pick another time
      if (response.error.code === "CONFLICT") {
        invalidateAvailabilityCache();
        setStep(2);
        setFurthestStep(2);
        loadInitialAvailabilityWindow();
      }
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setIsBooking(false);
    }
  }

  return (
    <StorefrontShell slug={slug}>
      <main className="flex-1 bg-powder">
        <div className="mx-auto w-full max-w-[1080px] px-5 py-8 sm:px-8 sm:py-12 lg:px-10">
          <Link
            href={`/${slug}/services`}
            className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-burnt hover:underline"
          >
            <Icon name="arrow-left" className="size-4" /> All services
          </Link>

          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-wide text-burnt">
              Online booking
            </p>
            <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
              Book an appointment
            </h1>
            <p className="mt-2 max-w-2xl text-sm/6 text-muted">
              Choose a service, a team member, and an available time. Review
              your details to receive your confirmation and one-time check-in QR pass.
            </p>
          </div>

          {isBooking ? <MascotLoadingDialog label="Confirming your booking…" /> : null}

          {booked ? (
            <BookingConfirmation
              slug={slug}
              businessName={bootstrap.tenantName}
              result={booked}
              serviceNames={[
                ...selectedPackagesList,
                ...selectedServicesList,
              ].map((item) => item.name)}
              addonNames={selectedAddons.map((item) => item.name)}
              customerName={contact.customerName.trim()}
              customerEmail={contact.customerEmail.trim()}
              notes={contact.notes}
            />
          ) : (
          <>
          <ol
            aria-label="Booking steps"
            data-tour="booking-steps"
            className="mb-8 grid scroll-mt-24 grid-cols-2 gap-3 sm:grid-cols-4 lg:scroll-mt-28"
          >
            {BOOKING_STEPS.map((label, index) => {
              const isCurrent = index === step;
              const isComplete = !isCurrent && index < furthestStep;
              const isReachable =
                !isCurrent &&
                index <= furthestStep &&
                (index < 3 || hasDateAndTime);
              return (
                <li key={label}>
                  <button
                    type="button"
                    data-tutorial-target={index === 1 ? "storefront-specialist-step" : index === 2 ? "storefront-schedule-step" : index === 3 ? "storefront-review-step" : undefined}
                    aria-current={isCurrent ? "step" : undefined}
                    disabled={!isReachable || isCheckingConflict || isBooking}
                    onClick={() => goToStep(index)}
                    className={`flex w-full items-center gap-2 rounded-lg border px-3 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                      isCurrent
                        ? "border-burnt bg-white text-burnt"
                        : isComplete
                          ? "border-success/30 bg-white text-ink"
                          : isReachable
                            ? "border-outline/50 bg-white text-ink"
                            : "border-outline/50 bg-white/60 text-muted"
                    } ${
                      isReachable
                        ? "cursor-pointer hover:border-burnt/50 hover:bg-burnt/5"
                        : ""
                    }`}
                  >
                    {isComplete ? (
                      <CheckIcon tone="success" className="size-5" />
                    ) : (
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full text-xs ${
                          isCurrent
                            ? "bg-burnt text-on-burnt"
                            : "bg-mist text-muted"
                        }`}
                      >
                        {index + 1}
                      </span>
                    )}
                    {label}
                  </button>
                </li>
              );
            })}
          </ol>

          <section data-tutorial-target={BOOKING_TOUR_PANELS[step]} className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-8">
            {step === 0 ? (
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  {selectedPackage ? "Your selected package" : "Your selected service"}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {hasPrimarySelection
                    ? "Review the details before choosing your staff member."
                    : "Choose a service or package from the storefront to begin your booking."}
                </p>
                {selectedService ? (
                  <div className="mt-6 rounded-xl border border-burnt/40 bg-burnt/5 p-5 sm:p-6">
                    <ServicePhoto
                      src={selectedService.imageUrl}
                      fallbackSrc={getServicePhotoFallback(slug, selectedService.name)}
                      sizes="(max-width: 640px) 100vw, 640px"
                      className="mb-4 aspect-[3/1] w-full rounded-lg"
                    />
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-burnt">
                          {selectedService.category}
                        </p>
                        <h3 className="mt-2 text-lg font-semibold text-ink">
                          {selectedService.name}
                        </h3>
                        {selectedService.description ? (
                          <p className="mt-2 max-w-2xl text-sm/6 text-muted">
                            {selectedService.description}
                          </p>
                        ) : null}
                      </div>
                      <CheckIcon tone="success" className="size-6" />
                    </div>
                    <dl className="mt-5 grid gap-4 border-t border-burnt/15 pt-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Duration
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">
                          {formatDuration(selectedService.durationMinutes)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Price
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">
                          {formatPrice(selectedService.priceCents)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : selectedPackage ? (
                  <div className="mt-6 rounded-xl border border-burnt/40 bg-burnt/5 p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-burnt">
                          Package
                        </p>
                        <h3 className="mt-2 text-lg font-semibold text-ink">
                          {selectedPackage.name}
                        </h3>
                        {selectedPackage.description ? (
                          <p className="mt-2 max-w-2xl text-sm/6 text-muted">
                            {selectedPackage.description}
                          </p>
                        ) : null}
                      </div>
                      <CheckIcon tone="success" className="size-6" />
                    </div>
                    <dl className="mt-5 grid gap-4 border-t border-burnt/15 pt-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Duration
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">
                          {formatDuration(selectedPackage.durationMinutes)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Price
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-ink">
                          {formatPrice(selectedPackage.priceCents)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <p className="mt-6 rounded-lg bg-mist p-4 text-sm text-muted">
                    {services.length === 0 && packages.length === 0
                      ? "There are no services or packages available to book right now."
                      : "No service or package is selected. Return to the services page to choose one."}
                  </p>
                )}
                <Link
                  href={`/${slug}/services`}
                  className="mt-4 inline-flex text-sm font-semibold text-burnt hover:underline"
                >
                  {hasPrimarySelection ? "Change selection" : "Browse services"}
                </Link>
                {signedIn ? null : (
                  <p className="mt-4 text-sm text-muted">
                    No account needed. Have one?{" "}
                    <Link
                      href={storefrontBookingLoginPath(
                        slug,
                        selectedService
                          ? `/${slug}/book?service=${encodeURIComponent(selectedService.id)}`
                          : `/${slug}/book`
                      )}
                      className="font-semibold text-burnt underline underline-offset-2"
                    >
                      Sign in
                    </Link>
                  </p>
                )}

                {hasPrimarySelection && availableAddons.length > 0 ? (
                  <div className="mt-8">
                    <h3 className="text-base font-semibold text-ink">
                      Add-ons{" "}
                      <span className="text-sm font-normal text-muted">
                        (optional)
                      </span>
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Enhance your appointment with extras.
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {availableAddons.map((addon) => (
                        <SelectableOption
                          key={addon.id}
                          selected={addonIds.includes(addon.id)}
                          onToggle={() => {
                            setAddonIds((ids) => toggleId(ids, addon.id));
                            invalidateAvailabilityCache();
                          }}
                          title={addon.name}
                          description={addon.description}
                          meta={`+${formatDuration(addon.durationMinutes)} · +${formatPrice(addon.priceCents)}`}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {hasPrimarySelection && otherPackages.length > 0 ? (
                  <div className="mt-8">
                    <h3 className="text-base font-semibold text-ink">
                      Packages{" "}
                      <span className="text-sm font-normal text-muted">
                        (optional)
                      </span>
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Include a service bundle in the same visit.
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {otherPackages.map((pkg) => (
                        <SelectableOption
                          key={pkg.id}
                          selected={extraPackageIds.includes(pkg.id)}
                          onToggle={() => {
                            setExtraPackageIds((ids) => toggleId(ids, pkg.id));
                            invalidateAvailabilityCache();
                          }}
                          eyebrow="Package"
                          title={pkg.name}
                          description={pkg.description}
                          meta={`${formatDuration(pkg.durationMinutes)} · ${formatPrice(pkg.priceCents)}`}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {hasPrimarySelection && otherServices.length > 0 ? (
                  <div className="mt-8">
                    <h3 className="text-base font-semibold text-ink">
                      Additional services{" "}
                      <span className="text-sm font-normal text-muted">
                        (optional)
                      </span>
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Book more than one service in the same visit.
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {otherServices.map((service) => (
                        <SelectableOption
                          key={service.id}
                          selected={extraServiceIds.includes(service.id)}
                          onToggle={() => {
                            setExtraServiceIds((ids) => toggleId(ids, service.id));
                            invalidateAvailabilityCache();
                          }}
                          eyebrow={service.category}
                          servicePhoto={service.imageUrl ?? null}
                          servicePhotoFallback={getServicePhotoFallback(slug, service.name)}
                          title={service.name}
                          description={service.description}
                          meta={`${formatDuration(service.durationMinutes)} · ${formatPrice(service.priceCents)}`}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {hasPrimarySelection && hasExtras ? (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-selected px-4 py-3 text-sm">
                    <span className="text-muted">
                      {selectedServicesList.length + selectedPackagesList.length + selectedAddons.length} items selected
                    </span>
                    <span className="font-semibold text-ink">
                      Estimated total: {formatDuration(totalMinutes)} ·{" "}
                      {formatPrice(totalCents)}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {step === 1 ? (
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  Choose your staff member
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {allowAnyStaff
                    ? "Select someone specific or let the team choose who is available."
                    : "Select an eligible team member for this service."}
                </p>
                <div
                  role="radiogroup"
                  aria-label="Staff member"
                  className="mt-6 grid gap-3 sm:grid-cols-2"
                >
                  {allowAnyStaff ? (
                    <StaffRadioOption
                      value="any"
                      label="Any available staff member"
                      description="Let the team match you with someone."
                      checked={effectiveStaffId === "any"}
                      onSelect={(value) => {
                        setSelectedStaffId(value);
                        invalidateAvailabilityCache();
                      }}
                    />
                  ) : null}
                  {serviceStaff.map((member) => (
                    <StaffRadioOption
                      key={member.id}
                      value={member.id}
                      label={member.fullName}
                      description={member.title}
                      checked={effectiveStaffId === member.id}
                      onSelect={(value) => {
                        setSelectedStaffId(value);
                        invalidateAvailabilityCache();
                      }}
                    />
                  ))}
                </div>
                {serviceStaff.length === 0 ? (
                  <p className="mt-4 text-sm text-muted">
                    No individual staff profiles are listed for this selection.
                    You can continue with any available team member.
                  </p>
                ) : null}
              </div>
            ) : null}

            {step === 2 ? (
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  Choose a date and time
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Select an open date and time based on live staff availability.
                </p>
                <div className="mt-6 grid grid-cols-1 items-start gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
                  <div className="w-full max-w-md md:w-sm lg:w-md">
                    <h3 className="text-sm font-semibold text-ink">Date</h3>
                    <BookingCalendar
                      today={todayDateKey}
                      maxDateKey={maxDateKey}
                      selectedDate={selectedDate}
                      weeklyHours={weeklyHours}
                      daysByDate={daysByDate}
                      onSelect={(value) => {
                        if (selectedDate !== value) {
                          setSelectedDate(value);
                          setSelectedStartsAt("");
                        }
                        setError(null);
                      }}
                      onMonthRangeChange={handleMonthRangeChange}
                    />
                  </div>

                  <div>
                    <h3
                      id="booking-preferred-time"
                      className="text-sm font-semibold text-ink"
                    >
                      Available times
                    </h3>
                    {isLoadingSlots && currentDaySlots.length === 0 ? (
                      <p
                        aria-live="polite"
                        className="mt-3 rounded-lg bg-selected px-4 py-3 text-sm text-muted"
                      >
                        Checking available times…
                      </p>
                    ) : slotsError ? (
                      <p
                        role="alert"
                        className="mt-3 rounded-lg bg-danger-bg px-4 py-3 text-sm font-medium text-danger-dark"
                      >
                        {slotsError}
                      </p>
                    ) : (
                      <div
                        role="group"
                        aria-labelledby="booking-preferred-time"
                        aria-describedby="booking-preferred-time-zone"
                        className="mt-3 flex flex-wrap gap-3"
                      >
                        {currentDaySlots.map((slot) => {
                          const isDisabled = !slot.available;
                          const isSelected =
                            !isDisabled && selectedStartsAt === slot.startsAt;
                          return (
                            <button
                              key={slot.startsAt}
                              type="button"
                              aria-pressed={isSelected}
                              disabled={isDisabled}
                              onClick={() => {
                                setSelectedStartsAt((current) =>
                                  current === slot.startsAt ? "" : slot.startsAt
                                );
                                setError(null);
                              }}
                              className={`rounded-lg border px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                                isDisabled
                                  ? "border-line bg-mist text-muted/60"
                                  : isSelected
                                    ? "border-burnt bg-burnt/15 text-ink"
                                    : "border-outline bg-white text-ink hover:border-burnt hover:bg-burnt/5"
                              }`}
                            >
                              {slot.startTimeLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {!isLoadingSlots &&
                    !slotsError &&
                    selectedDate &&
                    currentDaySlots.length === 0 ? (
                      <p className="mt-3 text-sm text-muted">
                        No open time slots on this date. Choose another date to
                        see more times.
                      </p>
                    ) : null}
                    <p
                      id="booking-preferred-time-zone"
                      className="mt-3 text-xs text-muted"
                    >
                      Times shown in {rules.timezone}.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  Review your appointment
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Check your selections and add your contact details to confirm your booking.
                </p>
                <dl className="mt-6 divide-y divide-line rounded-xl border border-line px-4">
                  <ReviewRow label="Services" onEdit={() => goToStep(0)}>
                    {hasPrimarySelection ? (
                      <ul className="space-y-1.5">
                        {selectedPackagesList.map((pkg) => (
                          <li
                            key={pkg.id}
                            className="flex flex-wrap justify-end gap-x-2"
                          >
                            <span>
                              <span className="font-normal text-muted">
                                Package:{" "}
                              </span>
                              {pkg.name}
                            </span>
                            <span className="font-normal text-muted">
                              {formatDuration(pkg.durationMinutes)} ·{" "}
                              {formatPrice(pkg.priceCents)}
                            </span>
                          </li>
                        ))}
                        {selectedServicesList.map((service) => (
                          <li
                            key={service.id}
                            className="flex flex-wrap justify-end gap-x-2"
                          >
                            <span>{service.name}</span>
                            <span className="font-normal text-muted">
                              {formatDuration(service.durationMinutes)} ·{" "}
                              {formatPrice(service.priceCents)}
                            </span>
                          </li>
                        ))}
                        {selectedAddons.map((addon) => (
                          <li
                            key={addon.id}
                            className="flex flex-wrap justify-end gap-x-2"
                          >
                            <span>
                              <span className="font-normal text-muted">
                                Add-on:{" "}
                              </span>
                              {addon.name}
                            </span>
                            <span className="font-normal text-muted">
                              +{formatDuration(addon.durationMinutes)} · +
                              {formatPrice(addon.priceCents)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "Choose a service"
                    )}
                  </ReviewRow>
                  <ReviewRow label="Staff" onEdit={() => goToStep(1)}>
                    {selectedStaff?.fullName ?? "Any available staff member"}
                  </ReviewRow>
                  <ReviewRow label="Preferred date" onEdit={() => goToStep(2)}>
                    {formatSelectedDate(selectedDate)}
                  </ReviewRow>
                  <ReviewRow label="Preferred time" onEdit={() => goToStep(2)}>
                    {selectedSlot?.startTimeLabel ?? "Not selected"}
                  </ReviewRow>
                </dl>
                {hasPrimarySelection ? (
                  <div className="mt-3 flex flex-col gap-1 rounded-xl bg-burnt/5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-semibold text-ink">
                      Total
                    </span>
                    <span className="text-sm text-ink">
                      <span className="text-muted">
                        {formatDuration(totalMinutes)}
                      </span>
                      <span className="mx-2 text-muted" aria-hidden>
                        ·
                      </span>
                      <span className="text-base font-bold">
                        {formatPrice(totalCents)}
                      </span>
                    </span>
                  </div>
                ) : null}
                <BookingContactFields
                  contact={contact}
                  errors={contactErrors}
                  disabled={isBooking}
                  onChange={changeContact}
                />
                <p className="mt-2.5 text-xs/5 text-muted">
                  {formatBookingPolicySummary(rules)}
                </p>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-5 text-sm font-medium text-danger">
                {error}
              </p>
            ) : null}

            <div
              className={`mt-8 flex flex-col-reverse gap-3 border-t border-line sm:flex-row sm:justify-between ${
                step === 2 ? "pt-6 sm:items-center" : "pt-5"
              }`}
            >
              {step > 0 ? (
                <Button
                  variant="brand-outline"
                  size="md"
                  disabled={isCheckingConflict || isBooking}
                  onClick={() => goToStep(step - 1)}
                >
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step < 3 ? (
                <Button
                  variant="brand"
                  size="lg"
                  data-tour-avoid="booking-steps"
                  onClick={continueToNextStep}
                  data-tutorial-advance={step === 0 && selectedService ? "booking-specialist" : step === 1 ? "booking-schedule" : undefined}
                  disabled={
                    (step === 0 && services.length === 0 && packages.length === 0) ||
                    isCheckingConflict ||
                    (step === 2 && !hasDateAndTime)
                  }
                >
                  {isCheckingConflict
                    ? "Checking availability…"
                    : step === 2
                      ? "Review appointment"
                      : "Continue"}
                  <Icon name="arrow-right" className="size-4" />
                </Button>
              ) : (
                <Button
                  variant="brand"
                  size="lg"
                  onClick={() => void confirmBooking()}
                  disabled={!hasPrimarySelection || !hasDateAndTime || isCheckingConflict || isBooking}
                >
                  {isBooking ? "Confirming…" : "Confirm booking"}
                  <Icon name="arrow-right" className="size-4" />
                </Button>
              )}
            </div>
          </section>
          </>
          )}
        </div>
      </main>
    </StorefrontShell>
  );
}
