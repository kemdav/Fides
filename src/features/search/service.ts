import "server-only";
import { searchTerm } from "@/lib/search";
import { createAdminClient } from "@/lib/supabase/admin";
import { SEARCH_MIN, type SearchHit } from "./model";
import { findApplications, findBusinesses, findInvoices } from "./queries";

const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** one box for businesses, open verification submissions and invoices */
export async function searchAdmin(query: string): Promise<SearchHit[]> {
  const term = searchTerm(query);
  if (term.length < SEARCH_MIN) return [];
  const admin = createAdminClient();
  const [businesses, applications, invoices] = await Promise.all([findBusinesses(admin, term), findApplications(admin, term), findInvoices(admin, term)]);

  return [
    ...businesses.flatMap((row): SearchHit[] =>
      row.application_id
        ? [{ key: `b:${row.application_id}`, group: "businesses", title: row.business_name ?? "Business", detail: `${row.reference_code ?? ""} · ${row.owner_name ?? ""} · ${row.status === "suspended" ? "Suspended" : "Active"}`, href: `/admin/tenants/${row.application_id}` }]
        : []
    ),
    ...applications.map((row): SearchHit => ({ key: `a:${row.id}`, group: "applications", title: row.business_name ?? "Application", detail: `${row.reference_code ?? ""} · ${row.owner_name ?? ""} · ${row.tab === "pending" ? "Waiting for review" : "Changes requested"}`, href: `/admin/verification?submission=${row.id}` })),
    ...invoices.map((row): SearchHit => ({ key: `i:${row.invoice_number}`, group: "invoices", title: row.invoice_number, detail: `${row.business_name ?? "Business"} · ${sentence(row.status)}`, href: row.application_id ? `/admin/tenants/${row.application_id}` : "/admin/billing?tab=invoices" })),
  ];
}
