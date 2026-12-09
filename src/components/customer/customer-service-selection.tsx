"use client";

import { useId, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { ServicePhoto } from "@/components/storefront/service-photo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClasses } from "@/components/ui/input";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { BookingCalendar } from "./customer-booking-calendar";
import { timezoneLabel } from "@/features/customer-appointments/model";
import type { BookingAddonDto, BookingServiceDto, TimeSlotDto } from "@/lib/booking/dtos";
import { formatPeso } from "@/lib/payments";
import { getServicePhotoFallback } from "@/lib/service-photo-fallback";
import { useTenant } from "@/providers/tenant-provider";

// categories are whatever the business typed, so the icon is matched loosely
function categoryIcon(category: string): IconName {
  if (/package/i.test(category)) return "layers";
  return /hair|scalp/i.test(category) ? "user" : "sparkles";
}

export function ServiceCatalog({ catalog, selectedServices, onToggle }: {
  catalog: readonly BookingServiceDto[];
  selectedServices: readonly BookingServiceDto[];
  onToggle: (id: string) => void;
}): JSX.Element {
  const { slug } = useTenant();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const categories = [...new Set(catalog.map((item) => item.category).filter(Boolean))];
  const services = catalog.filter((item) =>
    (category === "All" || item.category === category) && item.name.toLowerCase().includes(query)
  );

  return (
    <BookingSection step={1} title="Choose Services" description="Select the treatments and packages you’d like to book in one visit.">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Service categories" className="flex min-w-0 flex-wrap gap-2">
          {["All", ...categories].map((item) => (
            <Button key={item} size="sm" variant={category === item ? "brand" : "outline"}
              className="rounded-full!" aria-pressed={category === item} onClick={() => setCategory(item)}>
              {item}
            </Button>
          ))}
        </div>
        <SearchField aria-label="Search services by name" placeholder="Search services" className="sm:w-52!"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      {services.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {services.map((item) => {
            const selected = selectedServices.some((service) => service.id === item.id);
            return (
              <li key={item.id} className={cn(
                "flex min-w-0 flex-col overflow-hidden rounded-xl border transition-colors",
                selected ? "border-burnt bg-brand-tint" : "border-hairline bg-white",
              )}>
                <ServicePhoto
                  src={item.imageUrl}
                  fallbackSrc={getServicePhotoFallback(slug, item.name)}
                  className="aspect-[2.4/1] w-full"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-9 place-items-center rounded-lg bg-burnt/10 text-burnt">
                      <Icon name={categoryIcon(item.category)} className="size-5" />
                    </span>
                    <StatusPill className="rounded-full!">{item.category}</StatusPill>
                    <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-muted">
                      <Icon name="clock" className="size-4" /> {item.durationMinutes} min
                    </span>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-ink">{item.name}</h3>
                    {item.description && <p className="mt-1 text-sm leading-5 text-muted">{item.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
                    <p className="font-semibold tabular-nums">{formatPeso(item.priceCents)}</p>
                    <Button size="sm" variant={selected ? "brand" : "outline"} aria-pressed={selected}
                      aria-label={`${selected ? "Selected" : "Select"} ${item.name}`}
                      onClick={() => onToggle(item.id)}>
                      {selected ? <>Selected <Icon name="check" weight="bold" className="size-4" /></> : "Select"}
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState compact title="No services found" description="Try a different search or category." />
      )}
    </BookingSection>
  );
}

export function BookingOptions({ compatibleAddOns, addOns, onToggleAddOn, branches, branchIndex, onSelectBranch, specialists, specialistId, onSelectSpecialist }: {
  compatibleAddOns: readonly BookingAddonDto[];
  addOns: readonly BookingAddonDto[];
  onToggleAddOn: (id: string, checked: boolean) => void;
  branches: readonly { name: string }[];
  branchIndex: number;
  onSelectBranch: (index: number) => void;
  specialists: readonly { id: string; fullName: string }[];
  specialistId: string;
  onSelectSpecialist: (id: string) => void;
}): JSX.Element {
  const branchId = useId();
  return (
    <>
      <BookingSection step={2} title="Customize With Add-Ons" description="Optional extras for your selected services.">
        {compatibleAddOns.length === 0 && <p className="text-sm text-muted">No add-ons for these services.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {compatibleAddOns.map((item) => (
            <Checkbox key={item.id} align="start" checked={addOns.some((addon) => addon.id === item.id)}
              onChange={(checked) => onToggleAddOn(item.id, checked)}
              className="w-full rounded-lg border border-hairline p-3 transition-colors hover:bg-mist has-checked:border-burnt has-checked:bg-brand-tint"
              label={(
                <span className="min-w-0">
                  <span className="block font-semibold">{item.name}</span>
                  <span className="block text-xs text-muted">+{formatPeso(item.priceCents)} · +{item.durationMinutes} min</span>
                </span>
              )} />
          ))}
        </div>
      </BookingSection>
      <BookingSection step={3} title="Branch & Specialist">
        <div className="space-y-2 sm:max-w-xs">
          <label id={`${branchId}-label`} htmlFor={branchId} className="block text-sm font-semibold">Branch</label>
          <SelectField id={branchId} labelledBy={`${branchId}-label`} value={String(branchIndex)} onChange={(value) => onSelectBranch(Number(value))}
            options={branches.map((branch, index) => ({ label: branch.name, value: String(index) }))} compact />
        </div>
        <fieldset className="@container min-w-0">
          <legend className="mb-2 text-sm font-semibold">Specialist</legend>
          <div className="grid gap-2 @min-[36rem]:grid-cols-3">
            {[{ id: "any", fullName: "Any available specialist" }, ...specialists].map((item) => (
              <label key={item.id} className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-hairline p-3 transition-colors hover:bg-mist has-checked:border-burnt has-checked:bg-brand-tint has-focus-visible:ring-2 has-focus-visible:ring-focus">
                <input type="radio" name={branchId} value={item.id} checked={specialistId === item.id}
                  onChange={() => onSelectSpecialist(item.id)} className="size-4 shrink-0 accent-burnt" />
                <span className="min-w-0 text-sm font-semibold">{item.fullName}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </BookingSection>
    </>
  );
}

export function BookingSchedule({ day, today, timezone, loading, startsAt, slots, notes, isDayAvailable, onDayChange, onTimeChange, onNotesChange }: {
  day: string;
  today: string;
  timezone: string;
  loading: boolean;
  startsAt: string;
  slots: readonly TimeSlotDto[];
  notes: string;
  isDayAvailable: (day: string) => boolean;
  onDayChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  onNotesChange: (value: string) => void;
}): JSX.Element {
  const id = useId();
  return (
    <BookingSection step={4} title="Date & Time">
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <BookingCalendar today={today} day={day} isDayAvailable={isDayAvailable} onDayChange={onDayChange} />
        <section aria-labelledby={`${id}-times`} aria-describedby={`${id}-timezone`}
          className="@container flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-hairline p-4 lg:col-span-6">
          <div className="space-y-3">
            <h3 id={`${id}-times`} className="text-sm font-semibold">Available Times</h3>
            <div className="grid max-w-xs grid-cols-2 gap-2.5 sm:@min-[15rem]:grid-cols-3">
              {slots.map((slot) => (
                <Button key={slot.startsAt} size="md" variant={startsAt === slot.startsAt ? "brand" : "outline"}
                  aria-pressed={startsAt === slot.startsAt}
                  className="min-w-0 rounded-lg! px-1! tabular-nums"
                  onClick={() => onTimeChange(slot.startsAt)}>
                  {slot.startTimeLabel}
                </Button>
              ))}
            </div>
            {loading && <p role="status" className="text-sm text-muted">Loading open times…</p>}
            {!loading && !day && <p className="text-sm text-muted">Choose a date to see available times.</p>}
            {!loading && day && slots.length === 0 && (
              <p className="text-sm text-muted">No times available for this date. Choose another day.</p>
            )}
          </div>
          <p id={`${id}-timezone`} className="border-t border-hairline pt-3 text-xs text-muted">Times shown in {timezoneLabel(timezone)}</p>
        </section>
      </div>
      <div className="mt-6 space-y-2 border-t border-hairline pt-5">
        <label htmlFor={`${id}-notes`} className="block text-sm font-semibold">
          Special Requests / Notes <span className="text-xs font-normal text-muted">· Optional</span>
        </label>
        <textarea id={`${id}-notes`} rows={3} maxLength={500} value={notes}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="For example, pressure preferences or allergies"
          className={cn(inputClasses(false, true), "min-h-24 font-normal")} />
      </div>
    </BookingSection>
  );
}

function BookingSection({ step, title, description, children }: {
  step: number;
  title: string;
  description?: string;
  children: ReactNode;
}): JSX.Element {
  const id = useId();
  return (
    <Surface aria-labelledby={id} className="min-w-0 space-y-4 rounded-xl border border-hairline">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-semibold text-burnt">
          {step}
        </span>
        <div className="min-w-0">
          <h2 id={id} className="font-display text-2xl leading-tight">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {children}
    </Surface>
  );
}
