import type { JSX } from "react";
import { formatTimeManila, MANILA_TIMEZONE } from "@/lib/date-utils";

const longDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  month: "long",
  day: "numeric",
  year: "numeric",
});
const shortDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const longWeekdayFormat = new Intl.DateTimeFormat("en-US", { timeZone: MANILA_TIMEZONE, weekday: "long" });
const shortWeekdayFormat = new Intl.DateTimeFormat("en-US", { timeZone: MANILA_TIMEZONE, weekday: "short" });

export function CustomerResponsiveDateTimeText({
  value,
  includeTime = false,
  includeWeekday = false,
}: {
  value: string;
  includeTime?: boolean;
  includeWeekday?: boolean;
}): JSX.Element {
  const date = new Date(value);
  const time = includeTime ? ` · ${formatTimeManila(value)}` : "";

  const longWeekday = includeWeekday ? `${longWeekdayFormat.format(date)}, ` : "";
  const shortWeekday = includeWeekday ? `${shortWeekdayFormat.format(date)}, ` : "";

  return (
    <>
      <span className="hidden sm:inline">{`${longWeekday}${longDateFormat.format(date)}${time}`}</span>
      <span className="sm:hidden">{`${shortWeekday}${shortDateFormat.format(date)}${time}`}</span>
    </>
  );
}
