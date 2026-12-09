"use client";

import { useEffect, useState, useTransition } from "react";
import { getAvailableSlots, submitPublicBooking } from "@/app/(site)/[slug]/book/actions";
import type { PortalBranch, PortalCatalog } from "@/features/customer-appointments/model";
import { addDaysToDateKey } from "@/lib/booking/availability";
import type { AvailableDayDto, BookingAddonDto, BookingServiceDto, PublicBookingResultDto, TimeSlotDto } from "@/lib/booking/dtos";
import { bookingContactSchema } from "@/lib/validations/booking";

const SHOWN_DAYS = 60;
// one availability request covers at most this many days
const CHUNK_DAYS = 31;

export type NewBookingDraft = {
  branchIndex: number;
  branch: PortalBranch;
  services: BookingServiceDto[];
  addons: BookingAddonDto[];
  compatibleAddons: BookingAddonDto[];
  staff: PortalBranch["bootstrap"]["staff"];
  staffId: string;
  staffName: string;
  day: string;
  startsAt: string;
  notes: string;
  name: string;
  email: string;
  phone: string;
  needsName: boolean;
  needsEmail: boolean;
  needsPhone: boolean;
  today: string;
  lastDay: string;
  timezone: string;
  minutes: number;
  cents: number;
  slots: readonly TimeSlotDto[];
  loading: boolean;
  /** what still stops the booking from being sent, empty when ready */
  hint: string;
  error: string;
  pending: boolean;
  isDayAvailable: (date: string) => boolean;
  setBranchIndex: (index: number) => void;
  toggleService: (id: string) => void;
  setOnlyService: (id: string) => void;
  toggleAddon: (id: string, checked: boolean) => void;
  setStaffId: (id: string) => void;
  setDay: (date: string) => void;
  setStartsAt: (iso: string) => void;
  setNotes: (value: string) => void;
  setName: (value: string) => void;
  setEmail: (value: string) => void;
  setPhone: (value: string) => void;
  reset: () => void;
  submit: (onBooked: (result: PublicBookingResultDto) => void) => void;
};

type Loaded = { key: string; days: AvailableDayDto[]; error: string };

/** one booking being put together, with times the business can really take */
export function useNewBooking(slug: string, catalog: PortalCatalog, initialServiceIds: readonly string[] = []): NewBookingDraft | null {
  const [branchIndex, setBranch] = useState(0);
  const [serviceIds, setServiceIds] = useState<readonly string[]>(initialServiceIds);
  const [addonIds, setAddonIds] = useState<readonly string[]>([]);
  const [staffId, setStaff] = useState("any");
  const [day, setDayValue] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [notes, setNotes] = useState("");
  const [name, setName] = useState(catalog.contact.name);
  const [email, setEmail] = useState(catalog.contact.email);
  const [phone, setPhone] = useState(catalog.contact.phone);
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pending, startTransition] = useTransition();

  const branch = catalog.branches[branchIndex] ?? catalog.branches[0];
  const bootstrap = branch?.bootstrap;
  const services = serviceIds.flatMap((id) => bootstrap?.services.find((service) => service.id === id) ?? []);
  const compatibleAddons = bootstrap?.addons.filter((addon) => addon.linkedServiceIds.some((id) => services.some((service) => service.id === id))) ?? [];
  const addons = compatibleAddons.filter((addon) => addonIds.includes(addon.id));
  const primary = services[0];
  const request = primary && bootstrap
    ? {
        slug,
        serviceId: primary.id,
        extraServiceIds: services.slice(1).map((service) => service.id),
        addonIds: addons.map((addon) => addon.id),
        staffId: staffId === "any" ? null : staffId,
        branchId: branch?.id ?? undefined,
      }
    : null;
  const key = request ? JSON.stringify([request, reloads]) : "";
  const today = bootstrap?.todayDateKey ?? "";
  const lastDay = bootstrap ? addDaysToDateKey(today, Math.min(bootstrap.rules.maxAdvanceDays, SHOWN_DAYS)) : "";

  useEffect(() => {
    if (!key) return;
    let live = true;
    const [input] = JSON.parse(key) as [NonNullable<typeof request>, number];
    const ranges: { fromDate: string; toDate: string }[] = [];
    for (let from = today; from <= lastDay; from = addDaysToDateKey(from, CHUNK_DAYS)) {
      const to = addDaysToDateKey(from, CHUNK_DAYS - 1);
      ranges.push({ fromDate: from, toDate: to < lastDay ? to : lastDay });
    }
    void Promise.all(ranges.map((range) => getAvailableSlots({ ...input, ...range })))
      .then((results) => {
        if (!live) return;
        const failed = results.find((result) => !result.ok);
        setLoaded({
          key,
          days: results.flatMap((result) => (result.ok ? result.data.days : [])),
          error: failed && !failed.ok ? failed.error.message : "",
        });
      })
      .catch(() => {
        if (live) setLoaded({ key, days: [], error: "Unable to load available times. Please try again." });
      });
    return () => { live = false; };
  }, [key, today, lastDay]);

  if (!branch || !bootstrap) return null;

  const current = loaded?.key === key ? loaded : null;
  const slots = current?.days.find((item) => item.date === day)?.slots.filter((slot) => slot.available) ?? [];
  const chosen = slots.some((slot) => slot.startsAt === startsAt) ? startsAt : "";
  const needsName = !catalog.contact.name;
  const needsEmail = !catalog.contact.email;
  const needsPhone = !catalog.contact.phone;
  const nameValid = bookingContactSchema.shape.customerName.safeParse(name).success;
  const emailValid = bookingContactSchema.shape.customerEmail.safeParse(email).success;
  const phoneValid = bookingContactSchema.shape.customerPhone.safeParse(phone).success;

  let hint = "";
  if (!catalog.open) hint = "Online booking is paused for this month. Please contact the business.";
  else if (!primary) hint = "Select a service to get started.";
  else if (!day) hint = "Choose an appointment date to continue.";
  else if (!chosen) hint = "Choose an available time to continue.";
  else if (!nameValid) hint = "Add your full name to continue.";
  else if (!emailValid) hint = "Add a valid email address for your booking confirmation.";
  else if (!phoneValid) hint = "Add a phone number so the business can reach you.";

  function change(apply: () => void): void {
    apply();
    setStartsAt("");
    setError("");
  }

  function reset(): void {
    change(() => {
      setServiceIds([]);
      setAddonIds([]);
      setStaff("any");
      setDayValue("");
      setNotes("");
    });
  }

  return {
    branchIndex,
    branch,
    services,
    addons,
    compatibleAddons,
    staff: bootstrap.staff.filter((member) => services.every((service) => service.eligibleStaffIds.includes(member.id))),
    staffId,
    staffName: bootstrap.staff.find((member) => member.id === staffId)?.fullName ?? "Any available specialist",
    day,
    startsAt: chosen,
    notes,
    name,
    email,
    phone,
    needsName,
    needsEmail,
    needsPhone,
    today,
    lastDay,
    timezone: bootstrap.rules.timezone,
    minutes: [...services, ...addons].reduce((sum, item) => sum + item.durationMinutes, 0),
    cents: [...services, ...addons].reduce((sum, item) => sum + item.priceCents, 0),
    slots,
    loading: Boolean(key) && !current,
    hint,
    error: error || (current?.error ?? ""),
    pending,
    isDayAvailable: (date) => current?.days.some((item) => item.date === date && item.hasAvailability) ?? false,
    setBranchIndex: (index) => change(() => { setBranch(index); setStaff("any"); setDayValue(""); }),
    toggleService: (id) => change(() => {
      setServiceIds((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
      setStaff("any");
    }),
    setOnlyService: (id) => change(() => { setServiceIds(id ? [id] : []); setStaff("any"); }),
    toggleAddon: (id, checked) => change(() => setAddonIds((list) => (checked ? [...list, id] : list.filter((item) => item !== id)))),
    setStaffId: (id) => change(() => setStaff(id)),
    setDay: (date) => change(() => setDayValue(date)),
    setStartsAt: (iso) => { setStartsAt(iso); setError(""); },
    setNotes,
    setName: (value) => { setName(value); setError(""); },
    setEmail: (value) => { setEmail(value); setError(""); },
    setPhone: (value) => { setPhone(value); setError(""); },
    reset,
    submit: (onBooked) => {
      if (hint || !request) return;
      startTransition(async () => {
        const result = await submitPublicBooking({
          ...request,
          startsAt: chosen,
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          notes: notes.trim() || undefined,
        });
        if (result.ok) {
          reset();
          onBooked(result.data);
          return;
        }
        setError(result.error.message);
        setStartsAt("");
        // someone may have taken the time, so the list is read again
        setReloads((count) => count + 1);
      });
    },
  };
}
