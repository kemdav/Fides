import { getManilaDateKey, getManilaWeekDays } from "@/lib/date-utils";
import { formatPeso } from "@/lib/payments";
import type { DateRange, ReportBranch } from "@/features/reports/model";

export type { DateRange };

/** "all" consolidates every branch the viewer can see */
export function branchOptions(branches: readonly ReportBranch[]): { value: string; label: string }[] {
  return [
    { value: "all", label: "All branches" },
    ...branches.map((branch) => ({ value: branch.id, label: branch.active ? branch.name : `${branch.name} (closed)` })),
  ];
}

export const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "lastMonth", label: "Last month" },
  { id: "quarter", label: "This quarter" },
] as const;

export type Preset = (typeof DATE_PRESETS)[number]["id"];

const shortDate = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" });
const pesoAmount = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en-PH", { style: "percent", maximumFractionDigits: 1 });

export function money(cents: number): string {
  return cents % 100 ? formatPeso(cents) : `₱${(cents / 100).toLocaleString("en-PH")}`;
}

export function decimalMoney(cents: number): string {
  return pesoAmount.format(cents / 100);
}

export function percentage(part: number, total: number): string {
  return percent.format(total ? part / total : 0);
}

export function dayLabel(day: string): string {
  return shortDate.format(new Date(day));
}

export function rangeLabel({ start, end }: DateRange): string {
  if (start === end) return `${dayLabel(start)}, ${start.slice(0, 4)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${dayLabel(start)}–${Number(end.slice(8))}, ${end.slice(0, 4)}`;
  }
  const startYear = start.slice(0, 4) !== end.slice(0, 4) ? `, ${start.slice(0, 4)}` : "";
  return `${dayLabel(start)}${startYear} – ${dayLabel(end)}, ${end.slice(0, 4)}`;
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function presetRange(preset: Preset, now = new Date()): DateRange {
  const today = getManilaDateKey(now);
  const anchor = new Date(today);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();
  if (preset === "today") return { start: today, end: today };
  if (preset === "week") {
    return { start: getManilaWeekDays(now).at(0)?.dateKey ?? today, end: today };
  }
  if (preset === "lastMonth") {
    return { start: dateKey(new Date(Date.UTC(year, month - 1, 1))), end: dateKey(new Date(Date.UTC(year, month, 0))) };
  }
  const startMonth = preset === "quarter" ? month - month % 3 : month;
  return { start: dateKey(new Date(Date.UTC(year, startMonth, 1))), end: today };
}

