"use client";

import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { toIsoDate } from "@/components/ui/date-picker";
import { cn } from "@/lib/utils";

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
});

export function BookingCalendar({ today, day, isDayAvailable, onDayChange }: {
  today: string;
  day: string;
  isDayAvailable: (date: string) => boolean;
  onDayChange: (date: string) => void;
}): JSX.Element {
  const earliestMonth = today.slice(0, 7);
  const [visibleMonth, setVisibleMonth] = useState(() => (day || today).slice(0, 7));
  const monthKey = visibleMonth < earliestMonth ? earliestMonth : visibleMonth;
  const start = new Date(`${monthKey}-01T00:00:00Z`);
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const caption = monthLabel.format(start);

  function changeMonth(offset: number): void {
    const target = new Date(Date.UTC(year, month + offset, 1));
    setVisibleMonth(target.toISOString().slice(0, 7));
  }

  return (
    <div className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-hairline p-4 lg:col-span-6">
      <div>
        <h3 className="mb-3 text-sm font-semibold">Appointment Date</h3>
        <div className="mb-3 grid grid-cols-[auto_1fr_auto] items-center gap-1">
          <Button variant="ghost" size="sm" aria-label="Previous month" className="size-10 p-0!"
            disabled={monthKey === earliestMonth} onClick={() => changeMonth(-1)}>
            <Icon name="chevron-left" className="size-4" />
          </Button>
          <p aria-live="polite" className="text-center text-sm font-semibold">{caption}</p>
          <Button variant="ghost" size="sm" aria-label="Next month" className="size-10 p-0!" onClick={() => changeMonth(1)}>
            <Icon name="chevron-right" className="size-4" />
          </Button>
        </div>
        <div aria-hidden="true" className="mb-2 grid grid-cols-7 gap-x-0.5 rounded-md bg-mist py-2 text-center text-xs font-semibold text-muted">
          {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
        </div>
        <div role="group" aria-label={caption} className="grid grid-cols-7 gap-x-0.5 gap-y-1">
          {Array.from({ length: start.getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const date = toIsoDate(year, month, index + 1);
            const selected = date === day;
            const available = date >= today && isDayAvailable(date);
            return (
              <Button key={date} size="sm" variant={selected ? "brand" : "ghost"} data-booking-date={date}
                aria-label={dateLabel.format(new Date(`${date}T00:00:00Z`))}
                aria-current={date === today ? "date" : undefined} aria-pressed={selected} disabled={!available}
                className={cn("min-h-10 px-0! tabular-nums", !available && "line-through")}
                onClick={() => onDayChange(date)}>
                {index + 1}
              </Button>
            );
          })}
        </div>
      </div>
      <ul aria-label="Calendar legend" className="flex flex-wrap gap-x-3 gap-y-1 border-t border-hairline pt-3 text-xs text-muted">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full border border-outline" />Available</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-burnt" />Selected</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="w-2.5 border-t border-muted opacity-50" />Unavailable</li>
      </ul>
    </div>
  );
}
