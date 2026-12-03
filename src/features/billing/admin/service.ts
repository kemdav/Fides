import "server-only";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import { manilaDateKey, manilaMidnight } from "@/lib/manila";
import { readPaged } from "@/lib/paging";
import { searchTerm } from "@/lib/search";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminActor } from "@/lib/admin/identity";
import {
  DUE_SOON_DAYS,
  EXPORT_LIMIT,
  INVOICE_PAGE_SIZE,
  PROOF_PAGE_SIZE,
  type BillingStats,
  type InvoiceFilters,
  type InvoiceItem,
  type InvoicePage,
  type ProofFilters,
  type ProofItem,
  type ProofPage,
} from "./model";
import {
  actorArgs,
  callBilling,
  countByState,
  countInvoiceRows,
  countProofs,
  readInvoiceRows,
  readProofs,
  readReceipt,
  sumVerified,
  type InvoiceRow,
  type ProofRow,
} from "./queries";

const RECEIPT_BUCKET = "subscription-receipts";

// what the database functions raise, in words an administrator can act on
const KNOWN: Record<string, [string, number]> = {
  SUBMISSION_NOT_FOUND: ["That payment no longer exists.", 404],
  NOT_PENDING: ["Someone already reviewed this payment.", 409],
  INVOICE_VOID: ["This invoice was voided.", 409],
  ALREADY_PAID: ["This invoice is already paid in full.", 409],
  AMOUNT_INVALID: ["The amount cannot be more than what is still owed.", 422],
  INVOICE_NOT_FOUND: ["That invoice no longer exists.", 404],
  INVOICE_CLOSED: ["This invoice is already closed.", 409],
  HAS_PAYMENTS: ["This invoice has verified payments, so it cannot be voided.", 409],
  DUE_NOT_LATER: ["Choose a date after the current due date.", 422],
};

function billingError(event: string, error: { message: string }): ServiceError {
  const known = KNOWN[error.message];
  if (known) return new ServiceError(known[0], known[1]);
  logError(`billing.${event}`, error);
  return new ServiceError("Could not complete that billing action. Please try again.", 500);
}

const toProof = (row: ProofRow): ProofItem => ({
  id: row.id,
  invoiceId: row.invoice_id,
  invoiceNumber: row.invoice_number,
  business: row.business_name ?? "A business",
  email: row.email ?? "",
  applicationId: row.application_id,
  plan: row.tier_name,
  kind: row.invoice_kind,
  reference: row.bank_transfer_reference,
  transferDate: row.transfer_date,
  amountCents: row.amount_cents,
  invoiceTotalCents: row.total_cents,
  invoicePaidCents: row.amount_paid_cents,
  invoiceStatus: row.invoice_status,
  hasReceipt: row.has_receipt === true,
  receiptName: row.receipt_file_name,
  status: row.status,
  notes: row.reviewer_notes,
  submittedAt: row.submitted_at,
  reviewedAt: row.reviewed_at,
});

const toInvoice = (row: InvoiceRow): InvoiceItem => ({
  id: row.id,
  number: row.invoice_number,
  business: row.business_name ?? "A business",
  email: row.email ?? "",
  applicationId: row.application_id,
  plan: row.tier_name,
  kind: row.invoice_kind,
  totalCents: row.total_cents,
  paidCents: row.amount_paid_cents,
  status: row.status,
  issuedAt: row.issued_at,
  dueAt: row.due_at,
  paidAt: row.paid_at,
  pendingProofs: row.pending_proofs,
});

// callers must have checked the admin first, as for every read here

export async function loadProofPage({ page, ...filters }: ProofFilters & { page: number }): Promise<ProofPage> {
  const admin = createAdminClient();
  const filter = { term: searchTerm(filters.query), status: filters.status };
  const result = await readPaged(
    page,
    PROOF_PAGE_SIZE,
    () => countProofs(admin, filter),
    (first, last) => readProofs(admin, filter, first, last)
  );
  return { ...result, rows: result.rows.map(toProof), now: new Date().toISOString() };
}

export async function loadInvoicePage({ page, ...filters }: InvoiceFilters & { page: number }): Promise<InvoicePage> {
  const admin = createAdminClient();
  const filter = { term: searchTerm(filters.query), status: filters.status };
  const result = await readPaged(
    page,
    INVOICE_PAGE_SIZE,
    () => countInvoiceRows(admin, filter),
    (first, last) => readInvoiceRows(admin, filter, first, last)
  );
  return { ...result, rows: result.rows.map(toInvoice), now: new Date().toISOString() };
}

export async function loadInvoiceExport(filters: InvoiceFilters): Promise<{ invoices: InvoiceItem[]; total: number }> {
  const admin = createAdminClient();
  const filter = { term: searchTerm(filters.query), status: filters.status };
  const total = await countInvoiceRows(admin, filter);
  const rows = total ? await readInvoiceRows(admin, filter, 0, Math.min(total, EXPORT_LIMIT) - 1) : [];
  return { invoices: rows.map(toInvoice), total };
}

export async function loadBillingStats(): Promise<BillingStats> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const soon = { column: "due_at", from: now, before: manilaMidnight(now, -(DUE_SOON_DAYS + 1)) };
  const monthStart = new Date(`${manilaDateKey(now).slice(0, 7)}-01T00:00:00+08:00`).toISOString();
  const [toReview, overdue, dueSoon, collectedCents] = await Promise.all([
    countByState(admin, "admin_payment_queue", "pending_verification"),
    countByState(admin, "admin_invoice_list", "overdue"),
    countByState(admin, "admin_invoice_list", "unpaid", soon),
    sumVerified(admin, monthStart),
  ]);
  return { toReview, overdue, dueSoon, collectedCents };
}

export function countPaymentsToReview(): Promise<number> {
  return countByState(createAdminClient(), "admin_payment_queue", "pending_verification");
}

function paidInFull(data: unknown): boolean {
  return typeof data === "object" && data !== null && "paid_in_full" in data && data.paid_in_full === true;
}

export async function verifyPayment(submissionId: string, amountCents: number, actor: AdminActor): Promise<{ message: string }> {
  const { data, error } = await callBilling(createAdminClient(), "verify_payment", {
    p_submission_id: submissionId,
    p_amount_cents: amountCents,
    ...actorArgs(actor),
  });
  if (error) throw billingError("verify", error);
  return { message: paidInFull(data) ? "Payment verified. The invoice is paid in full." : "Payment verified. A balance is still owed on the invoice." };
}

export async function rejectPayment(submissionId: string, reason: string, actor: AdminActor): Promise<{ message: string }> {
  const { error } = await callBilling(createAdminClient(), "reject_payment", { p_submission_id: submissionId, p_reason: reason, ...actorArgs(actor) });
  if (error) throw billingError("reject", error);
  return { message: "Payment rejected. The business can see the reason and send a new proof." };
}

export async function voidInvoice(invoiceId: string, reason: string, actor: AdminActor): Promise<{ message: string }> {
  const { error } = await callBilling(createAdminClient(), "void_invoice", { p_invoice_id: invoiceId, p_reason: reason, ...actorArgs(actor) });
  if (error) throw billingError("void", error);
  return { message: "Invoice voided." };
}

export async function extendInvoiceDue(invoiceId: string, dueDate: string, reason: string, actor: AdminActor): Promise<{ message: string }> {
  // the end of that day in manila, so the business keeps the whole day
  const due = new Date(`${dueDate}T23:59:59+08:00`);
  if (Number.isNaN(due.getTime())) throw new ServiceError("Choose a valid date.", 422);
  const { error } = await callBilling(createAdminClient(), "extend_invoice_due", {
    p_invoice_id: invoiceId,
    p_due: due.toISOString(),
    p_reason: reason,
    ...actorArgs(actor),
  });
  if (error) throw billingError("extend", error);
  return { message: "Due date extended." };
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export type ReceiptLink = { url: string; fileName: string; mimeType: string };

/** a short-lived private link to the proof of payment */
export async function createReceiptLink(submissionId: string, download: boolean): Promise<ReceiptLink> {
  const admin = createAdminClient();
  const receipt = await readReceipt(admin, submissionId);
  if (!receipt?.receipt_storage_path) throw new ServiceError("This payment has no receipt.", 404);
  const fileName = receipt.receipt_file_name ?? "receipt";
  const { data, error } = await admin.storage
    .from(RECEIPT_BUCKET)
    .createSignedUrl(receipt.receipt_storage_path, 300, download ? { download: fileName } : undefined);
  if (error || !data?.signedUrl) {
    logError("billing.receipt", error ?? new Error("no signed url"));
    throw new ServiceError("Could not open the receipt.", 500);
  }
  return { url: data.signedUrl, fileName, mimeType: MIME[fileName.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream" };
}
