// shared by the billing screen and its server code. no server imports here.
import { toCsv } from "../../../lib/csv.ts";
import type { Paged } from "../../../lib/paging.ts";

export const PROOF_PAGE_SIZE = 10;
export const INVOICE_PAGE_SIZE = 20;
export const EXPORT_LIMIT = 5000;
export const DUE_SOON_DAYS = 7;

export type BillingTab = "proofs" | "invoices";
export type ProofStatusFilter = "pending_verification" | "verified" | "rejected" | "all";
export type InvoiceStatusFilter = "all" | "unpaid" | "overdue" | "paid" | "void";
export type InvoiceStatus = "unpaid" | "overdue" | "paid" | "void";
export type InvoiceKind = "renewal" | "activation" | "reactivation" | "plan_change";

export type ProofItem = {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  business: string;
  email: string;
  applicationId: string | null;
  plan: string;
  kind: InvoiceKind;
  reference: string;
  transferDate: string;
  /** centavos the business says it sent */
  amountCents: number;
  invoiceTotalCents: number;
  invoicePaidCents: number;
  invoiceStatus: InvoiceStatus;
  hasReceipt: boolean;
  receiptName: string | null;
  status: "pending_verification" | "verified" | "rejected";
  notes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
};

export type InvoiceItem = {
  id: string;
  number: string;
  business: string;
  email: string;
  applicationId: string | null;
  plan: string;
  kind: InvoiceKind;
  totalCents: number;
  paidCents: number;
  status: InvoiceStatus;
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
  pendingProofs: number;
};

export type BillingStats = {
  toReview: number;
  overdue: number;
  dueSoon: number;
  /** centavos verified since the start of this month in manila */
  collectedCents: number;
};

export type ProofFilters = { query: string; status: ProofStatusFilter };
export type InvoiceFilters = { query: string; status: InvoiceStatusFilter };
export type ProofPage = Paged<ProofItem> & { now: string };
export type InvoicePage = Paged<InvoiceItem> & { now: string };

export const kindLabels: Record<InvoiceKind, string> = {
  renewal: "Renewal",
  activation: "Activation",
  reactivation: "Reactivation",
  plan_change: "Plan change",
};

export const invoiceStatusLabels: Record<InvoiceStatus, string> = { unpaid: "Unpaid", overdue: "Overdue", paid: "Paid", void: "Void" };

export function formatCents(cents: number): string {
  const pesos = cents / 100;
  return `₱${pesos.toLocaleString("en-PH", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function balanceCents(item: { totalCents: number; paidCents: number }): number {
  return Math.max(0, item.totalCents - item.paidCents);
}

export function invoicesCsv(invoices: readonly InvoiceItem[]): string {
  return toCsv(
    ["Invoice", "Business", "Email", "Plan", "Type", "Total (PHP)", "Paid (PHP)", "Status", "Issued", "Due", "Paid on"],
    invoices.map((invoice) => [
      invoice.number,
      invoice.business,
      invoice.email,
      invoice.plan,
      kindLabels[invoice.kind],
      invoice.totalCents / 100,
      invoice.paidCents / 100,
      invoiceStatusLabels[invoice.status],
      invoice.issuedAt.slice(0, 10),
      invoice.dueAt.slice(0, 10),
      invoice.paidAt?.slice(0, 10) ?? "",
    ])
  );
}
