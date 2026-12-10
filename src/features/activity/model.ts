import { toCsv } from "../../lib/csv.ts";
import { manilaDateKey, manilaMidnight } from "../../lib/manila.ts";
import type { ActivityCategory } from "@/types/database.helpers";

export const ACTIVITY_PAGE_SIZE = 20;
export const EXPORT_LIMIT = 5000;

export const categoryOptions = [
  { value: "all", label: "All actions" },
  { value: "approvals", label: "Approvals" },
  { value: "rejections", label: "Rejections" },
  { value: "suspensions", label: "Suspensions" },
  { value: "plans", label: "Plan changes" },
  { value: "tiers", label: "Tier edits" },
  { value: "billing", label: "Billing" },
  { value: "security", label: "Security" },
] as const;

/** what each filter matches: a whole category, or particular actions inside one */
export const filterRules: Record<Exclude<(typeof categoryOptions)[number]["value"], "all">, { category?: "pricing" | "billing" | "security"; actions?: string[]; exceptActions?: string[] }> = {
  approvals: { actions: ["Verification completed"] },
  rejections: { actions: ["Application rejected"] },
  suspensions: { actions: ["Account suspended", "Account reactivated"] },
  plans: { actions: ["Plan changed"] },
  tiers: { category: "pricing", exceptActions: ["Plan changed"] },
  billing: { category: "billing" },
  security: { category: "security" },
};

export const rangeOptions = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
] as const;

export type CategoryFilter = (typeof categoryOptions)[number]["value"];
export type RangeFilter = (typeof rangeOptions)[number]["value"];
export type ActivityFilters = { query: string; category: CategoryFilter; range: RangeFilter };

export function parseActivityCategory(value: string): ActivityCategory {
  if (value === "verification" || value === "account" || value === "pricing" || value === "billing" || value === "security") {
    return value;
  }
  throw new Error(`Unknown admin activity category: ${value}`);
}

export type ActivityEvent = {
  id: string;
  business: string;
  actor: string;
  action: string;
  category: ActivityCategory;
  at: string;
  before: string;
  after: string;
  reason: string;
};

export type ActivityPage = { now: string; events: ActivityEvent[]; total: number; page: number; pages: number };

/** log actions that count on the overview chart */
export const SUBMITTED_ACTIONS = ["Application submitted", "Application resubmitted", "Documents resubmitted"];
export const REVIEWED_ACTIONS = ["Verification completed", "Application rejected", "Changes requested"];

const DAY = 86_400_000;

export function rangeBounds(range: RangeFilter, now: string): { from: string | null; before: string | null } {
  if (range === "today") return { from: manilaMidnight(now), before: null };
  if (range === "yesterday") return { from: manilaMidnight(now, 1), before: manilaMidnight(now) };
  // "last 7 days" is today and the six before it
  if (range === "week") return { from: manilaMidnight(now, 6), before: null };
  if (range === "month") return { from: manilaMidnight(now, 29), before: null };
  return { from: null, before: null };
}

export function formatEventTime(at: string, now: string): string {
  const time = new Date(at).toLocaleTimeString("en-PH", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const days = Math.round((Date.parse(manilaMidnight(now)) - Date.parse(manilaMidnight(at))) / DAY);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${new Date(at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" })}, ${time}`;
}

export function eventsCsv(events: readonly ActivityEvent[]): string {
  return toCsv(
    ["Business", "Action", "By", "Date and time (Asia/Manila)", "Before", "After", "Reason"],
    events.map((event) => [
      event.business,
      event.action,
      event.actor,
      new Date(event.at).toLocaleString("en-PH", { timeZone: "Asia/Manila" }),
      event.before,
      event.after,
      event.reason,
    ])
  );
}

export type DayCount = { day: string; label: string; submitted: number; reviewed: number };

/** the last seven manila days, oldest first, including quiet ones */
export function weekActivity(rows: readonly { action: string; created_at: string }[], now: string): DayCount[] {
  const days = Array.from({ length: 7 }, (_, index) => {
    const start = manilaMidnight(now, 6 - index);
    return {
      day: manilaDateKey(start),
      label: new Date(start).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "short" }),
      submitted: 0,
      reviewed: 0,
    };
  });
  const byDay = new Map(days.map((day) => [day.day, day]));
  for (const row of rows) {
    const day = byDay.get(manilaDateKey(row.created_at));
    if (!day) continue;
    if (SUBMITTED_ACTIONS.includes(row.action)) day.submitted += 1;
    if (REVIEWED_ACTIONS.includes(row.action)) day.reviewed += 1;
  }
  return days;
}

/** a round number at or above `max` that splits into four even steps */
export function chartCeiling(max: number): number {
  const step = Math.max(1, Math.ceil(max / 4));
  return step * 4;
}

export type UserCounts = { customers: number; merchants: number; administrators: number };

export type OverviewActivity = { now: string; week: DayCount[]; recent: ActivityEvent[]; users: UserCounts };
