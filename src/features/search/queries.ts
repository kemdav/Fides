import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import { SEARCH_LIMIT } from "./model";

// the generated types lack the billing views, so those rows are parsed here
const untyped = (admin: AdminClient): SupabaseClient => admin;

export async function findBusinesses(admin: AdminClient, term: string) {
  const { data, error } = await admin
    .from("admin_tenant_list")
    .select("application_id, business_name, reference_code, owner_name, status")
    .or(matchAny(["business_name", "reference_code", "owner_name", "email"], term))
    .order("approved_at", { ascending: false })
    .limit(SEARCH_LIMIT);
  if (error) throw new Error(`could not search businesses: ${error.message}`);
  return data ?? [];
}

export async function findApplications(admin: AdminClient, term: string) {
  const { data, error } = await admin
    .from("admin_review_list")
    .select("id, business_name, reference_code, owner_name, tab, erased")
    .in("tab", ["pending", "changes_requested"])
    .or(matchAny(["business_name", "reference_code", "owner_name", "email"], term))
    .order("sort_at")
    .limit(SEARCH_LIMIT);
  if (error) throw new Error(`could not search applications: ${error.message}`);
  return (data ?? []).filter((row) => !row.erased);
}

const invoiceHit = z.object({
  invoice_number: z.string(),
  business_name: z.string().nullable(),
  status: z.string(),
  application_id: z.string().nullable(),
});

export async function findInvoices(admin: AdminClient, term: string) {
  const { data, error } = await untyped(admin)
    .from("admin_invoice_list")
    .select("invoice_number, business_name, status, application_id")
    .or(matchAny(["invoice_number", "business_name", "email"], term))
    .order("issued_at", { ascending: false })
    .limit(SEARCH_LIMIT);
  if (error) throw new Error(`could not search invoices: ${error.message}`);
  return z.array(invoiceHit).parse(data ?? []);
}
