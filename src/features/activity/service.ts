import "server-only";
import { manilaMidnight } from "@/lib/manila";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActivityCategory, AdminActivityRow } from "@/types/database.helpers";
import {
  ACTIVITY_PAGE_SIZE,
  EXPORT_LIMIT,
  rangeBounds,
  weekActivity,
  type ActivityEvent,
  type ActivityFilters,
  type ActivityPage,
  type OverviewActivity,
} from "./model";
import { countLog, countUsers, readDecisions, readLog, readLogRange, readVerificationSince } from "./queries";

function activityCategory(value: string): ActivityCategory {
  if (value === "verification" || value === "account" || value === "pricing") return value;
  throw new Error(`Unknown admin activity category: ${value}`);
}

function toEvent(row: AdminActivityRow): ActivityEvent {
  return {
    id: row.id,
    business: row.business_name,
    actor: row.actor,
    action: row.action,
    category: activityCategory(row.category),
    at: row.created_at,
    before: row.before_value || "—",
    after: row.after_value || "—",
    reason: row.reason || "No additional details recorded.",
  };
}

function logFilter(filters: ActivityFilters, now: string) {
  return { term: searchTerm(filters.query), category: filters.category, ...rangeBounds(filters.range, now) };
}

/** callers must have checked the admin first, as for every read here */
export async function loadActivityPage(filters: ActivityFilters, page: number): Promise<ActivityPage> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const filter = logFilter(filters, now);
  const result = await readPaged(
    page,
    ACTIVITY_PAGE_SIZE,
    () => countLog(admin, filter),
    (first, last) => readLog(admin, filter, first, last)
  );
  return { now, events: result.rows.map(toEvent), total: result.total, page: result.page, pages: result.pages };
}

export async function loadActivityExport(filters: ActivityFilters): Promise<{ events: ActivityEvent[]; total: number }> {
  const result = await readLogRange(createAdminClient(), logFilter(filters, new Date().toISOString()), EXPORT_LIMIT);
  return { events: result.rows.map(toEvent), total: result.total };
}

export async function loadOverviewActivity(): Promise<OverviewActivity> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const [verification, decisions, users] = await Promise.all([
    readVerificationSince(admin, manilaMidnight(now, 6)),
    readDecisions(admin, 4),
    countUsers(admin),
  ]);
  return { now, week: weekActivity(verification, now), recent: decisions.map(toEvent), users };
}
