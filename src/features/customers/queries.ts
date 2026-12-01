import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { matchAny } from "@/lib/search";
import type { CustomerFilterOption } from "@/types/customers";

// the signed-in user's client, so row level security applies
type Supabase = Awaited<ReturnType<typeof createClient>>;
type Filter = { tenantId: string; term: string; filter: CustomerFilterOption };

function listQuery(supabase: Supabase, { tenantId, term, filter }: Filter, head: boolean) {
  let query = supabase.from("customer_registry").select("*", { count: "exact", head }).eq("tenant_id", tenantId);
  // archived records only show under their own filter
  query = filter === "archived" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filter === "registered") query = query.eq("registered", true);
  if (filter === "walk_in") query = query.eq("registered", false);
  if (filter === "invite_sent" || filter === "invite_not_sent" || filter === "invite_expired") query = query.eq("invite_status", filter);
  if (term) query = query.or(matchAny(["full_name", "email", "phone"], term));
  return query;
}

export async function countCustomers(supabase: Supabase, filter: Filter): Promise<number> {
  const { error, count } = await listQuery(supabase, filter, true);
  if (error) throw new Error(`could not count customers: ${error.message}`);
  return count ?? 0;
}

/** latest visit first, else when the record was made */
export async function readCustomers(supabase: Supabase, filter: Filter, first: number, last: number) {
  const { data, error } = await listQuery(supabase, filter, false).order("sort_at", { ascending: false }).order("id").range(first, last);
  if (error) throw new Error(`could not load customers: ${error.message}`);
  return data ?? [];
}

export async function countCustomerStats(supabase: Supabase, tenantId: string, monthStart: string) {
  const active = () => supabase.from("customer_registry").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).is("archived_at", null);
  const results = await Promise.all([
    active(),
    active().gte("created_at", monthStart),
    active().gt("total_visits", 1),
    active().eq("invite_status", "invite_sent"),
  ]);
  for (const result of results) {
    if (result.error) throw new Error(`could not count customers: ${result.error.message}`);
  }
  const [total, newThisMonth, returning, invitesPending] = results.map((result) => result.count ?? 0);
  return { total: total ?? 0, newThisMonth: newThisMonth ?? 0, returning: returning ?? 0, invitesPending: invitesPending ?? 0 };
}
