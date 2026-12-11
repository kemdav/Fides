import "server-only";
import { readPaged, type Paged } from "@/lib/paging";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { SubscriptionInvoice } from "@/types/subscription";

// the signed-in user's client, so row level security applies. `tenantId` must come from the caller's guard.
// kind and status are text columns in the database, so rows are parsed here to their known values

export const INVOICE_PAGE_SIZE = 5;

const COLUMNS =
  "id, invoice_number, invoice_kind, tier_name, billing_period_start, billing_period_end, issued_at, due_at, paid_at, subtotal_cents, vat_cents, total_cents, amount_paid_cents, status, billed_to_name, billed_to_address, billed_to_tin, billed_to_branch, billed_to_email";

function invoicesOf(supabase: SupabaseClient, tenantId: string) {
  return supabase.from("subscription_invoices").select(COLUMNS).eq("tenant_id", tenantId).order("issued_at", { ascending: false }).order("id");
}

const invoiceRow = z.object({
  id: z.string(),
  invoice_number: z.string(),
  invoice_kind: z.enum(["renewal", "activation", "reactivation", "plan_change"]),
  tier_name: z.string(),
  billing_period_start: z.string(),
  billing_period_end: z.string(),
  issued_at: z.string(),
  due_at: z.string(),
  paid_at: z.string().nullable(),
  subtotal_cents: z.number(),
  vat_cents: z.number(),
  total_cents: z.number(),
  amount_paid_cents: z.number(),
  status: z.enum(["paid", "unpaid", "overdue", "void"]),
  billed_to_name: z.string(),
  billed_to_address: z.string(),
  billed_to_tin: z.string().nullable(),
  billed_to_branch: z.string().nullable(),
  billed_to_email: z.string(),
});

const submissionRow = z.object({
  id: z.string(),
  invoice_id: z.string(),
  bank_transfer_reference: z.string(),
  transfer_date: z.string(),
  amount_cents: z.number(),
  receipt_storage_path: z.string().nullable(),
  receipt_file_name: z.string().nullable(),
  status: z.enum(["pending_verification", "verified", "rejected"]),
  reviewer_notes: z.string().nullable(),
  submitted_at: z.string(),
});

type Row = z.infer<typeof invoiceRow>;

/** adds each invoice's latest payment submission */
async function withSubmissions(supabase: SupabaseClient, tenantId: string, rows: Row[]): Promise<SubscriptionInvoice[]> {
  if (!rows.length) return [];
  const { data, error } = await supabase
    .from("subscription_payment_submissions")
    .select("id, invoice_id, bank_transfer_reference, transfer_date, amount_cents, receipt_storage_path, receipt_file_name, status, reviewer_notes, submitted_at")
    .eq("tenant_id", tenantId)
    .in(
      "invoice_id",
      rows.map((row) => row.id)
    )
    .order("submitted_at", { ascending: false });
  if (error) throw new Error(`could not load payment submissions: ${error.message}`);

  const submissions = z.array(submissionRow).parse(data);

  return rows.map((row) => {
    const submission = submissions.find((item) => item.invoice_id === row.id);
    return {
      id: row.id,
      invoiceNumber: row.invoice_number,
      invoiceKind: row.invoice_kind,
      tierName: row.tier_name,
      billingPeriodStart: row.billing_period_start,
      billingPeriodEnd: row.billing_period_end,
      issuedAt: row.issued_at,
      dueAt: row.due_at,
      paidAt: row.paid_at,
      subtotalCents: row.subtotal_cents,
      vatCents: row.vat_cents,
      totalCents: row.total_cents,
      amountPaidCents: row.amount_paid_cents,
      balanceDueCents: Math.max(0, row.total_cents - row.amount_paid_cents),
      status: row.status,
      billedToName: row.billed_to_name,
      billedToAddress: row.billed_to_address,
      billedToTin: row.billed_to_tin,
      billedToBranch: row.billed_to_branch,
      billedToEmail: row.billed_to_email,
      latestPaymentSubmission: submission
        ? {
            id: submission.id,
            invoiceId: submission.invoice_id,
            bankTransferReference: submission.bank_transfer_reference,
            transferDate: submission.transfer_date,
            amountCents: submission.amount_cents,
            receiptStoragePath: submission.receipt_storage_path,
            receiptFileName: submission.receipt_file_name,
            status: submission.status,
            reviewerNotes: submission.reviewer_notes,
            submittedAt: submission.submitted_at,
          }
        : null,
    };
  });
}

export async function loadInvoicePage(supabase: SupabaseClient, tenantId: string, page: number): Promise<Paged<SubscriptionInvoice>> {
  const result = await readPaged(
    page,
    INVOICE_PAGE_SIZE,
    async () => {
      const { error, count } = await supabase.from("subscription_invoices").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
      if (error) throw new Error(`could not count invoices: ${error.message}`);
      return count ?? 0;
    },
    async (first, last) => {
      const { data, error } = await invoicesOf(supabase, tenantId).range(first, last);
      if (error) throw new Error(`could not load invoices: ${error.message}`);
      return z.array(invoiceRow).parse(data);
    }
  );
  return { ...result, rows: await withSubmissions(supabase, tenantId, result.rows) };
}

/** one invoice for the pdf download, with its business. row level security limits it to the caller's businesses */
export async function readInvoiceForPdf(
  supabase: SupabaseClient,
  invoiceId: string
): Promise<{ tenantId: string; timeZone: string; invoice: SubscriptionInvoice } | null> {
  const { data, error } = await supabase.from("subscription_invoices").select(`tenant_id, ${COLUMNS}`).eq("id", invoiceId).maybeSingle();
  if (error) throw new Error(`could not load the invoice: ${error.message}`);
  if (!data) return null;
  const row = invoiceRow.extend({ tenant_id: z.string() }).parse(data);
  const [invoice] = await withSubmissions(supabase, row.tenant_id, [row]);
  if (!invoice) return null;
  const { data: settings } = await supabase.from("tenant_settings").select("time_zone").eq("tenant_id", row.tenant_id).maybeSingle();
  return { tenantId: row.tenant_id, timeZone: settings?.time_zone?.trim() || "Asia/Manila", invoice };
}

/** the newest invoice still to be paid, which may not be on the first page */
export async function loadLatestUnpaidInvoice(supabase: SupabaseClient, tenantId: string): Promise<SubscriptionInvoice | null> {
  const { data, error } = await invoicesOf(supabase, tenantId).in("status", ["overdue", "unpaid"]).limit(1);
  if (error) throw new Error(`could not load the unpaid invoice: ${error.message}`);
  return (await withSubmissions(supabase, tenantId, z.array(invoiceRow).parse(data)))[0] ?? null;
}
