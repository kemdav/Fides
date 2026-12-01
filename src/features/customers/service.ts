import "server-only";
import { manilaDateKey } from "@/lib/manila";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import type { createClient } from "@/lib/supabase/server";
import type { CustomerInviteDisplayStatus, CustomerRegistryItem } from "@/types/customers";
import { CUSTOMER_PAGE_SIZE, type CustomerListQuery, type CustomerPage, type CustomerRegistryStats } from "./model";
import { countCustomers, countCustomerStats, readCustomers } from "./queries";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = Awaited<ReturnType<typeof readCustomers>>[number];

const INVITE_STATUSES: CustomerInviteDisplayStatus[] = ["registered", "invite_sent", "invite_not_sent", "invite_expired"];

function toItem(row: Row): CustomerRegistryItem[] {
  if (!row.id || !row.created_at) return [];
  return [
    {
      id: row.id,
      fullName: row.full_name ?? "",
      email: row.email,
      phone: row.phone,
      birthday: row.birthday,
      marketingOptIn: row.marketing_opt_in ?? false,
      accountType: row.registered ? "registered" : "walk_in",
      inviteStatus: INVITE_STATUSES.find((status) => status === row.invite_status) ?? "invite_not_sent",
      archivedAt: row.archived_at,
      notesCount: row.notes_count ?? 0,
      lastVisitAt: row.last_visit_at,
      totalVisits: row.total_visits ?? 0,
      lifetimeSpendCents: row.lifetime_spend_cents ?? 0,
      createdAt: row.created_at,
    },
  ];
}

/** `tenantId` must come from the tenant guard */
export async function loadCustomerPage(supabase: Supabase, tenantId: string, { query, filter, page }: CustomerListQuery): Promise<CustomerPage> {
  const search = { tenantId, filter, term: searchTerm(query) };
  const result = await readPaged(
    page,
    CUSTOMER_PAGE_SIZE,
    () => countCustomers(supabase, search),
    (first, last) => readCustomers(supabase, search, first, last)
  );
  return { ...result, rows: result.rows.flatMap(toItem) };
}

export async function loadCustomerStats(supabase: Supabase, tenantId: string): Promise<CustomerRegistryStats> {
  const monthStart = new Date(`${manilaDateKey(new Date()).slice(0, 7)}-01T00:00:00+08:00`).toISOString();
  const counts = await countCustomerStats(supabase, tenantId, monthStart);
  return {
    totalCustomers: counts.total,
    newThisMonth: counts.newThisMonth,
    returningPercentage: counts.total > 0 ? Math.round((counts.returning / counts.total) * 100) : 0,
    invitesPending: counts.invitesPending,
  };
}
