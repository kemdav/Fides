import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AdminClient } from "@/lib/supabase/admin";
import { matchAny } from "@/lib/search";
import type { InvoiceFilters, ProofFilters } from "./model";

// the generated types lack the billing views and functions, so rows are parsed here instead
const untyped = (admin: AdminClient): SupabaseClient => admin;

const kind = z.enum(["renewal", "activation", "reactivation", "plan_change"]);
const invoiceStatus = z.enum(["unpaid", "overdue", "paid", "void"]);

const proofRow = z.object({
  id: z.string(),
  invoice_id: z.string(),
  bank_transfer_reference: z.string(),
  transfer_date: z.string(),
  amount_cents: z.number(),
  receipt_file_name: z.string().nullable(),
  has_receipt: z.boolean().nullable(),
  status: z.enum(["pending_verification", "verified", "rejected"]),
  reviewer_notes: z.string().nullable(),
  submitted_at: z.string(),
  reviewed_at: z.string().nullable(),
  invoice_number: z.string(),
  total_cents: z.number(),
  amount_paid_cents: z.number(),
  tier_name: z.string(),
  invoice_kind: kind,
  invoice_status: invoiceStatus,
  application_id: z.string().nullable(),
  business_name: z.string().nullable(),
  email: z.string().nullable(),
});

const invoiceRow = z.object({
  id: z.string(),
  invoice_number: z.string(),
  invoice_kind: kind,
  tier_name: z.string(),
  total_cents: z.number(),
  amount_paid_cents: z.number(),
  status: invoiceStatus,
  issued_at: z.string(),
  due_at: z.string(),
  paid_at: z.string().nullable(),
  application_id: z.string().nullable(),
  business_name: z.string().nullable(),
  email: z.string().nullable(),
  pending_proofs: z.number(),
});

export type ProofRow = z.infer<typeof proofRow>;
export type InvoiceRow = z.infer<typeof invoiceRow>;

function proofQuery(admin: AdminClient, { term, status }: { term: string; status: ProofFilters["status"] }, head: boolean) {
  let query = untyped(admin).from("admin_payment_queue").select(head ? "id" : "*", { count: "exact", head });
  if (status !== "all") query = query.eq("status", status);
  if (term) query = query.or(matchAny(["business_name", "email", "invoice_number", "bank_transfer_reference"], term));
  return query;
}

function invoiceQuery(admin: AdminClient, { term, status }: { term: string; status: InvoiceFilters["status"] }, head: boolean) {
  let query = untyped(admin).from("admin_invoice_list").select(head ? "id" : "*", { count: "exact", head });
  if (status !== "all") query = query.eq("status", status);
  if (term) query = query.or(matchAny(["business_name", "email", "invoice_number"], term));
  return query;
}

export async function countProofs(admin: AdminClient, filter: { term: string; status: ProofFilters["status"] }): Promise<number> {
  const { error, count } = await proofQuery(admin, filter, true);
  if (error) throw new Error(`could not count payments: ${error.message}`);
  return count ?? 0;
}

/** pending proofs come oldest first so none is forgotten, the rest newest first */
export async function readProofs(admin: AdminClient, filter: { term: string; status: ProofFilters["status"] }, first: number, last: number): Promise<ProofRow[]> {
  const oldestFirst = filter.status === "pending_verification";
  const { data, error } = await proofQuery(admin, filter, false).order("submitted_at", { ascending: oldestFirst }).order("id").range(first, last);
  if (error) throw new Error(`could not load payments: ${error.message}`);
  return z.array(proofRow).parse(data);
}

export async function countInvoiceRows(admin: AdminClient, filter: { term: string; status: InvoiceFilters["status"] }): Promise<number> {
  const { error, count } = await invoiceQuery(admin, filter, true);
  if (error) throw new Error(`could not count invoices: ${error.message}`);
  return count ?? 0;
}

export async function readInvoiceRows(admin: AdminClient, filter: { term: string; status: InvoiceFilters["status"] }, first: number, last: number): Promise<InvoiceRow[]> {
  const { data, error } = await invoiceQuery(admin, filter, false).order("issued_at", { ascending: false }).order("id").range(first, last);
  if (error) throw new Error(`could not load invoices: ${error.message}`);
  return z.array(invoiceRow).parse(data);
}

export async function countByState(admin: AdminClient, view: "admin_payment_queue" | "admin_invoice_list", state: string, range?: { column: string; from: string; before: string }): Promise<number> {
  let query = untyped(admin).from(view).select("id", { count: "exact", head: true }).eq("status", state);
  if (range) query = query.gte(range.column, range.from).lt(range.column, range.before);
  const { error, count } = await query;
  if (error) throw new Error(`could not count billing: ${error.message}`);
  return count ?? 0;
}

/** what was verified since `from`. a month holds far fewer payments than the row limit */
export async function sumVerified(admin: AdminClient, from: string): Promise<number> {
  const { data, error } = await untyped(admin)
    .from("subscription_payment_submissions")
    .select("amount_cents, verified_amount_cents")
    .eq("status", "verified")
    .gte("reviewed_at", from)
    .limit(1000);
  if (error) throw new Error(`could not total payments: ${error.message}`);
  const rows = z.array(z.object({ amount_cents: z.number(), verified_amount_cents: z.number().nullable() })).parse(data);
  return rows.reduce((sum, row) => sum + (row.verified_amount_cents ?? row.amount_cents), 0);
}

export async function readReceipt(admin: AdminClient, submissionId: string) {
  const { data, error } = await untyped(admin)
    .from("subscription_payment_submissions")
    .select("receipt_storage_path, receipt_file_name")
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw new Error(`could not load the receipt: ${error.message}`);
  return z.object({ receipt_storage_path: z.string().nullable(), receipt_file_name: z.string().nullable() }).nullable().parse(data);
}

type Actor = { id: string; displayName: string };

/** the billing functions raise their own error codes, which the service turns into messages */
export function callBilling(admin: AdminClient, fn: string, args: Record<string, unknown>) {
  return untyped(admin).rpc(fn, args);
}

export function actorArgs(actor: Actor) {
  return { p_actor_id: actor.id, p_actor_name: actor.displayName };
}
