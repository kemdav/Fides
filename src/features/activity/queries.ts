import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import { filterRules, type CategoryFilter } from "./model";

// the api returns at most 1000 rows per request
const PAGE = 1000;

type LogFilter = { term: string; category: CategoryFilter; from: string | null; before: string | null };

function logQuery(admin: AdminClient, filter: LogFilter, head: boolean) {
  let query = admin.from("admin_activity_log").select("*", { count: "exact", head });
  if (filter.category !== "all") {
    const rule = filterRules[filter.category];
    if (rule.category) query = query.eq("category", rule.category);
    if (rule.actions) query = query.in("action", rule.actions);
    for (const action of rule.exceptActions ?? []) query = query.neq("action", action);
  }
  if (filter.from) query = query.gte("created_at", filter.from);
  if (filter.before) query = query.lt("created_at", filter.before);
  if (filter.term) query = query.or(matchAny(["business_name", "actor", "action"], filter.term));
  return query;
}

export async function countLog(admin: AdminClient, filter: LogFilter): Promise<number> {
  const { error, count } = await logQuery(admin, filter, true);
  if (error) throw new Error(`could not count the activity log: ${error.message}`);
  return count ?? 0;
}

export async function readLog(admin: AdminClient, filter: LogFilter, first: number, last: number) {
  const { data, error } = await logQuery(admin, filter, false).order("created_at", { ascending: false }).order("id").range(first, last);
  if (error) throw new Error(`could not load the activity log: ${error.message}`);
  return data ?? [];
}

export async function readLogRange(admin: AdminClient, filter: LogFilter, limit: number) {
  const total = await countLog(admin, filter);
  const rows = [];
  for (let first = 0; first < Math.min(total, limit); first += PAGE) {
    rows.push(...(await readLog(admin, filter, first, Math.min(first + PAGE, total, limit) - 1)));
  }
  return { rows, total };
}

export async function readDecisions(admin: AdminClient, limit: number) {
  // decisions have an admin behind them. submissions and scheduled jobs do not
  const { data, error } = await admin
    .from("admin_activity_log")
    .select("*")
    .not("actor_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`could not load recent decisions: ${error.message}`);
  return data ?? [];
}

export async function readVerificationSince(admin: AdminClient, since: string) {
  const rows = [];
  for (let first = 0; ; first += PAGE) {
    const { data, error } = await admin
      .from("admin_activity_log")
      .select("action, created_at")
      .eq("category", "verification")
      .gte("created_at", since)
      .order("created_at")
      .range(first, first + PAGE - 1);
    if (error) throw new Error(`could not load verification activity: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}

export async function countUsers(admin: AdminClient) {
  const count = { count: "exact", head: true } as const;
  const [customers, merchants, administrators] = await Promise.all([
    admin.from("profiles").select("id", count).eq("role", "customer"),
    admin.from("profiles").select("id", count).in("role", ["owner", "admin", "receptionist", "staff"]).not("tenant_id", "is", null),
    admin.from("platform_admins").select("user_id", count).eq("active", true),
  ]);
  for (const result of [customers, merchants, administrators]) {
    if (result.error) throw new Error(`could not count users: ${result.error.message}`);
  }
  return { customers: customers.count ?? 0, merchants: merchants.count ?? 0, administrators: administrators.count ?? 0 };
}
