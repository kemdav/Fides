import "server-only";
import { loadBillingStats } from "@/features/billing/admin/service";
import { countNewMessages } from "@/features/support/service";
import { loadReviewStats } from "@/features/verification/service";
import { logError } from "@/lib/log";
import {
  sendAccountRestoredEmail,
  sendAccountRestrictedEmail,
  sendInvoiceIssuedEmail,
  sendPaymentRejectedEmail,
  sendPaymentVerifiedEmail,
  sendRenewalReminderEmail,
  sendRestrictionWarningEmail,
  sendTrialEndingEmail,
  type BillingMailTarget,
} from "@/lib/mail/billing-emails";
import { sendAppointmentEventEmail, sendPlanPriceEmail } from "@/lib/mail/emails";
import { getTenantSlugById } from "@/lib/supabase/queries";
import { isMailConfigured } from "@/lib/mail/mailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { attentionFrom, DRAIN_LIMIT, mailPayloads, MAX_ATTEMPTS, type AdminAttention, type OutboxRow, type QueuedMail } from "./model";
import { claimMail, enqueueMail, logGaveUp, markFailed, markSent } from "./queries";

const kindLabels: Record<OutboxRow["kind"], string> = {
  invoice_issued: "Invoice issued",
  payment_verified: "Payment verified",
  payment_rejected: "Payment rejected",
  restriction_warning: "Restriction warning",
  renewal_reminder: "Renewal reminder",
  trial_ending: "Trial ending",
  account_restricted: "Account restricted",
  account_restored: "Account restored",
  plan_price: "Plan price notice",
  appointment_event: "Appointment update",
};

async function deliver(row: OutboxRow): Promise<unknown> {
  const workspace = await getTenantSlugById(row.tenant_id);
  if (!workspace) throw new Error("mail: the business no longer exists");
  const target: BillingMailTarget = { to: row.recipient, ownerName: row.recipient_name, businessName: row.business_name ?? "your business", workspace };
  switch (row.kind) {
    case "invoice_issued": {
      const p = mailPayloads.invoice_issued.parse(row.payload);
      return sendInvoiceIssuedEmail(target, { invoiceNumber: p.invoice_number, plan: p.plan, totalCents: p.total_cents, dueAt: p.due_at });
    }
    case "payment_verified": {
      const p = mailPayloads.payment_verified.parse(row.payload);
      return sendPaymentVerifiedEmail(target, { invoiceNumber: p.invoice_number, verifiedCents: p.verified_cents, balanceCents: p.balance_cents, paidInFull: p.paid_in_full });
    }
    case "payment_rejected": {
      const p = mailPayloads.payment_rejected.parse(row.payload);
      return sendPaymentRejectedEmail(target, { invoiceNumber: p.invoice_number, reason: p.reason });
    }
    case "restriction_warning": {
      const p = mailPayloads.restriction_warning.parse(row.payload);
      return sendRestrictionWarningEmail(target, { invoiceNumber: p.invoice_number, balanceCents: p.balance_cents, restrictOn: p.restrict_on });
    }
    case "renewal_reminder": {
      const p = mailPayloads.renewal_reminder.parse(row.payload);
      return sendRenewalReminderEmail(target, { invoiceNumber: p.invoice_number, plan: p.plan, balanceCents: p.balance_cents, dueAt: p.due_at });
    }
    case "trial_ending": {
      const p = mailPayloads.trial_ending.parse(row.payload);
      return sendTrialEndingEmail(target, { plan: p.plan, endsAt: p.ends_at });
    }
    case "plan_price": {
      const p = mailPayloads.plan_price.parse(row.payload);
      return sendPlanPriceEmail({ workspace, to: target.to, ownerName: target.ownerName ?? "", businessName: target.businessName, planName: p.plan, oldPrice: p.old_price, newPrice: p.new_price, from: p.from });
    }
    case "account_restricted":
      return sendAccountRestrictedEmail(target);
    case "account_restored":
      return sendAccountRestoredEmail(target);
    case "appointment_event": {
      const p = mailPayloads.appointment_event.parse(row.payload);
      return sendAppointmentEventEmail({
        to: target.to,
        recipientName: target.ownerName,
        businessName: target.businessName,
        event: p.event,
        customerName: p.customer_name,
        staffName: p.staff_name,
        startsAt: p.starts_at,
        endsAt: p.ends_at,
        timezone: p.timezone,
      });
    }
  }
}

/** puts an email in the outbox. it is sent by the next drain, and tried again if it fails */
export function queueMail(mail: QueuedMail): Promise<boolean> {
  return enqueueMail(createAdminClient(), mail);
}

export type DrainResult = { sent: number; retrying: number; gaveUp: number; skipped: boolean };

/**
 * Sends the billing mail that is due. A failure waits and tries again (the database spaces the tries out),
 * and after MAX_ATTEMPTS it is given up on and logged for the administrators.
 */
export async function drainMail(limit: number = DRAIN_LIMIT): Promise<DrainResult> {
  const result: DrainResult = { sent: 0, retrying: 0, gaveUp: 0, skipped: false };
  if (!isMailConfigured()) return { ...result, skipped: true };

  const admin = createAdminClient();
  const rows = await claimMail(admin, limit);
  for (const row of rows) {
    try {
      await deliver(row);
      await markSent(admin, row.id);
      result.sent += 1;
    } catch (error) {
      const giveUp = row.attempts >= MAX_ATTEMPTS;
      logError("mail.drain", error);
      await markFailed(admin, row.id, error instanceof Error ? error.message : "send failed", giveUp).catch((markError) => logError("mail.mark", markError));
      if (giveUp) {
        result.gaveUp += 1;
        await logGaveUp(admin, row.tenant_id, kindLabels[row.kind]).catch((logErrorCause) => logError("mail.log", logErrorCause));
      } else {
        result.retrying += 1;
      }
    }
  }
  return result;
}

/** drains without ever failing the caller, for use right after a decision */
export async function drainMailQuietly(): Promise<void> {
  try {
    await drainMail();
  } catch (error) {
    logError("mail.drain", error);
  }
}

export async function loadAdminAttention(): Promise<AdminAttention> {
  const [billing, review, support] = await Promise.all([loadBillingStats(), loadReviewStats(), countNewMessages()]);
  return attentionFrom({ verification: review.pending, payments: billing.toReview, overdue: billing.overdue, support });
}
