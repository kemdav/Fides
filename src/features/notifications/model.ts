import { z } from "zod";

/** a send that failed this many times is given up on and shows to the administrators */
export const MAX_ATTEMPTS = 5;
export const DRAIN_LIMIT = 20;

const invoiceNumber = z.string().min(1);

export const mailPayloads = {
  invoice_issued: z.object({
    invoice_number: invoiceNumber,
    kind: z.string(),
    plan: z.string(),
    total_cents: z.number(),
    due_at: z.string(),
  }),
  payment_verified: z.object({
    invoice_number: invoiceNumber,
    verified_cents: z.number(),
    balance_cents: z.number(),
    paid_in_full: z.boolean(),
  }),
  payment_rejected: z.object({ invoice_number: invoiceNumber, reason: z.string() }),
  restriction_warning: z.object({ invoice_number: invoiceNumber, balance_cents: z.number(), restrict_on: z.string() }),
  renewal_reminder: z.object({ invoice_number: invoiceNumber, plan: z.string(), balance_cents: z.number(), due_at: z.string() }),
  trial_ending: z.object({ plan: z.string(), ends_at: z.string() }),
  account_restricted: z.object({}),
  account_restored: z.object({}),
  plan_price: z.object({ plan: z.string(), old_price: z.string(), new_price: z.string(), from: z.string().nullable() }),
  appointment_event: z.object({
    event: z.enum(["created", "rescheduled", "cancelled"]),
    appointment_id: z.string().uuid(),
    customer_name: z.string().min(1),
    staff_name: z.string().min(1),
    starts_at: z.iso.datetime({ offset: true }),
    ends_at: z.iso.datetime({ offset: true }),
    timezone: z.string().min(1),
  }),
} as const;

export type MailKind = keyof typeof mailPayloads;
export const mailKinds = Object.keys(mailPayloads) as MailKind[];

export type QueuedMail = { tenantId: string; kind: MailKind; key: string; payload: Record<string, unknown> };

export const outboxRow = z.object({
  id: z.string(),
  tenant_id: z.string(),
  kind: z.enum(mailKinds as [MailKind, ...MailKind[]]),
  recipient: z.string(),
  recipient_name: z.string().nullable(),
  business_name: z.string().nullable(),
  payload: z.unknown(),
  attempts: z.number(),
});

export type OutboxRow = z.infer<typeof outboxRow>;

export type AttentionItem = { key: string; label: string; detail: string; count: number; href: string };

/** what needs an administrator now, for the bell */
export type AdminAttention = { items: AttentionItem[]; total: number };

export function attentionFrom(counts: { verification: number; payments: number; overdue: number; support: number }): AdminAttention {
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const items: AttentionItem[] = [
    { key: "verification", label: "Verification", detail: `${plural(counts.verification, "business", "businesses")} waiting for review`, count: counts.verification, href: "/admin/verification" },
    { key: "payments", label: "Payments to review", detail: `${plural(counts.payments, "payment", "payments")} waiting for verification`, count: counts.payments, href: "/admin/billing" },
    { key: "support", label: "Support", detail: `${plural(counts.support, "message", "messages")} waiting for a reply`, count: counts.support, href: "/admin/support" },
    { key: "overdue", label: "Overdue invoices", detail: `${plural(counts.overdue, "invoice", "invoices")} past the due date`, count: counts.overdue, href: "/admin/billing?tab=invoices" },
  ].filter((item) => item.count > 0);
  return { items, total: items.reduce((sum, item) => sum + item.count, 0) };
}
