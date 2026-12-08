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

export function CustomerResponsiveDateTimeText({
  value,
  includeTime = false,
}: {
  value: string;
  includeTime?: boolean;
}): JSX.Element {
  const date = new Date(value);
  const time = includeTime ? ` · ${formatTimeManila(value)}` : "";

  return (
    <>
      <span className="hidden sm:inline">{`${longDateFormat.format(date)}${time}`}</span>
      <span className="sm:hidden">{`${shortDateFormat.format(date)}${time}`}</span>
    </>
  );
}
