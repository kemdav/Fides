"use client";

import { useId, useRef } from "react";
import type { JSX, KeyboardEvent } from "react";
import { Icon } from "@/components/admin/icon";
import { Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import type {
  CustomerAppointmentDto,
  CustomerAppointmentStatusLabel,
} from "@/features/customer-appointments/mappers";
import { getManilaDateKey, MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  dateFromKey,
  longDayFormat,
  shiftDay,
} from "./customer-appointments-format";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthLabel = new Intl.DateTimeFormat("en-PH", {
  timeZone: MANILA_TIMEZONE,
  month: "long",
  year: "numeric",
});
const dotTones: Record<CustomerAppointmentStatusLabel, string> = {
  Confirmed: "bg-success",
  "Checked in": "bg-burnt",
  "In service": "bg-burnt",
  "Pending approval": "bg-burnt",
  Completed: "bg-glyph",
  "No-show": "bg-outline",
  Cancelled: "bg-danger",
  Declined: "bg-danger-dark",
  Expired: "bg-outline",
};
const arrowDays: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

export function CustomerAppointmentCalendar({
  selectedDay,
  today,
  bookings,
  onSelect,
}: {
  selectedDay: string;
  today: string;
  bookings: readonly CustomerAppointmentDto[];
  onSelect: (day: string) => void;
}): JSX.Element {
  const titleId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const month = selectedDay.slice(0, 7);
  const firstDay = `${month}-01`;
  const firstDate = dateFromKey(firstDay);
  const nextDate = dateFromKey(firstDay);
  nextDate.setUTCMonth(nextDate.getUTCMonth() + 1);
  const nextMonth = nextDate.toISOString().slice(0, 7);
  const days = new Date(nextDate.getTime() - 86_400_000).getUTCDate();
  const byDay = new Map<string, Set<CustomerAppointmentStatusLabel>>();
  for (const booking of bookings) {
    const date = getManilaDateKey(booking.startsAt);
    const statuses =
      byDay.get(date) ?? new Set<CustomerAppointmentStatusLabel>();
    statuses.add(booking.status);
    byDay.set(date, statuses);
  }

  function selectMonth(targetMonth: string): void {
    const booking = bookings.find(({ startsAt }) =>
      getManilaDateKey(startsAt).startsWith(targetMonth)
    );
    onSelect(booking ? getManilaDateKey(booking.startsAt) : `${targetMonth}-01`);
  }

  function handleDayKey(
    event: KeyboardEvent<HTMLButtonElement>,
    day: string
  ): void {
    const offset = arrowDays[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const target = shiftDay(day, offset);
    if (!target.startsWith(month)) return;
    onSelect(target);
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${target}"]`)
      ?.focus();
  }

  return (
    <Surface className="min-w-0 border border-hairline">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id={titleId}
          aria-live="polite"
          className="font-display text-xl text-ink"
        >
          {monthLabel.format(firstDate)}
        </h2>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="xs"
            className="w-11 p-0 sm:w-9"
            aria-label="Previous month"
            onClick={() => selectMonth(shiftDay(firstDay, -1).slice(0, 7))}
          >
            <Icon name="chevron-left" className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            className="w-11 p-0 sm:w-9"
            aria-label="Next month"
            onClick={() => selectMonth(nextMonth)}
          >
            <Icon name="chevron-right" className="size-4" />
          </Button>
        </div>
      </div>
      <div
        ref={gridRef}
        role="group"
        aria-labelledby={titleId}
        className="grid grid-cols-7 text-center"
      >
        {weekdays.map((day) => (
          <span
            key={day}
            aria-hidden="true"
            className="pb-2 text-xs font-semibold text-muted"
          >
            {day}
          </span>
        ))}
        {Array.from({ length: firstDate.getUTCDay() }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const number = index + 1;
          const day = `${month}-${String(number).padStart(2, "0")}`;
          const statuses = Array.from(byDay.get(day) ?? []);
          const selected = day === selectedDay;

          return (
            <Button
              key={day}
              variant="ghost"
              size="xs"
              data-day={day}
              aria-current={day === today ? "date" : undefined}
              aria-label={[
                longDayFormat.format(dateFromKey(day)),
                ...statuses,
              ].join(", ")}
              aria-pressed={selected}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(event) => handleDayKey(event, day)}
              onClick={() => onSelect(day)}
              className={cn(
                "h-11 flex-col gap-0.5 rounded-lg p-0 text-xs",
                selected &&
                  "bg-burnt/10! text-burnt! ring-1 ring-burnt/40 ring-inset hover:bg-burnt/15!",
                day === today && "underline underline-offset-2"
              )}
            >
              {number}
              <span
                aria-hidden="true"
                className="flex h-1.5 items-center gap-0.5"
              >
                {statuses.map((status) => (
                  <span
                    key={status}
                    className={cn("size-1.5 rounded-full", dotTones[status])}
                  />
                ))}
              </span>
            </Button>
          );
        })}
      </div>
    </Surface>
  );
}
