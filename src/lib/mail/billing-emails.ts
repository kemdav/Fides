import "server-only";
import { formatCents } from "@/features/billing/admin/model";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { loginUrl, renderActionEmail } from "./emails";
import { sendMail } from "./mailer";

const day = new Intl.DateTimeFormat("en-PH", { timeZone: MANILA_TIMEZONE, month: "long", day: "numeric", year: "numeric" });
const when = (iso: string) => day.format(new Date(iso));

export type BillingMailTarget = { to: string; ownerName: string | null; businessName: string; /** the business slug, for the sign-in link */ workspace: string };

type Content = {
  subject: string;
  heading: string;
  preheader: string;
  body: string[];
  closing?: string;
  step: string;
};

function send(target: BillingMailTarget, content: Content) {
  return sendMail({
    to: target.to,
    ...renderActionEmail({
      name: target.ownerName ?? undefined,
      label: "Subscription billing",
      subject: content.subject,
      heading: content.heading,
      preheader: content.preheader,
      body: content.body,
      action: { label: "Open your billing", url: loginUrl(target.workspace) },
      steps: [{ text: content.step }],
      closing: content.closing ?? "If you have any questions about your subscription, reply to this email.",
    }),
  });
}

export function sendInvoiceIssuedEmail(target: BillingMailTarget, input: { invoiceNumber: string; plan: string; totalCents: number; dueAt: string }) {
  return send(target, {
    subject: `Invoice ${input.invoiceNumber} for ${target.businessName}`,
    heading: "A new invoice is ready",
    preheader: `${formatCents(input.totalCents)} is due on ${when(input.dueAt)}.`,
    body: [
      `Invoice ${input.invoiceNumber} for the ${input.plan} plan of ${target.businessName} is ${formatCents(input.totalCents)}, VAT included. It is due on ${when(input.dueAt)}.`,
      "Pay by bank transfer and use the invoice number as your reference.",
    ],
    step: "Sign in, open Settings and Subscription, and send your proof of payment once you have paid.",
  });
}

export function sendPaymentVerifiedEmail(
  target: BillingMailTarget,
  input: { invoiceNumber: string; verifiedCents: number; balanceCents: number; paidInFull: boolean }
) {
  return send(target, {
    subject: input.paidInFull ? `Payment received for invoice ${input.invoiceNumber}` : `Partial payment received for invoice ${input.invoiceNumber}`,
    heading: input.paidInFull ? "We received your payment" : "We received part of your payment",
    preheader: input.paidInFull ? `Invoice ${input.invoiceNumber} is paid.` : `${formatCents(input.balanceCents)} is still owed on ${input.invoiceNumber}.`,
    body: input.paidInFull
      ? [`We confirmed ${formatCents(input.verifiedCents)} for invoice ${input.invoiceNumber}. The invoice is paid in full. Thank you.`]
      : [
          `We confirmed ${formatCents(input.verifiedCents)} for invoice ${input.invoiceNumber}.`,
          `${formatCents(input.balanceCents)} is still owed. Send another proof of payment once you have paid the rest.`,
        ],
    step: input.paidInFull ? "Sign in to see your updated invoice." : "Sign in, open Settings and Subscription, and send your next proof of payment.",
  });
}

export function sendPaymentRejectedEmail(target: BillingMailTarget, input: { invoiceNumber: string; reason: string }) {
  return send(target, {
    subject: `We could not accept your payment for invoice ${input.invoiceNumber}`,
    heading: "Your payment proof was not accepted",
    preheader: `Please check the proof you sent for ${input.invoiceNumber}.`,
    body: [
      `We could not accept the proof of payment you sent for invoice ${input.invoiceNumber}.`,
      ...(input.reason ? [`Reason: ${input.reason}`] : []),
      "The invoice is still open, so you can send a new proof.",
    ],
    step: "Sign in, open Settings and Subscription, and send a new proof of payment.",
  });
}

export function sendRestrictionWarningEmail(target: BillingMailTarget, input: { invoiceNumber: string; balanceCents: number; restrictOn: string }) {
  return send(target, {
    subject: `Pay invoice ${input.invoiceNumber} to keep ${target.businessName} running`,
    heading: "Your account will be restricted soon",
    preheader: `${formatCents(input.balanceCents)} is overdue. Access is restricted on ${when(input.restrictOn)}.`,
    body: [
      `Invoice ${input.invoiceNumber} is overdue and ${formatCents(input.balanceCents)} is still owed.`,
      `If it is not paid by ${when(input.restrictOn)}, ${target.businessName} will be restricted: your website is hidden and your team cannot make changes. Access returns once we verify your payment.`,
    ],
    step: "Pay the invoice by bank transfer, then send your proof of payment in Settings and Subscription.",
  });
}

export function sendRenewalReminderEmail(target: BillingMailTarget, input: { invoiceNumber: string; plan: string; balanceCents: number; dueAt: string }) {
  return send(target, {
    subject: `Reminder: invoice ${input.invoiceNumber} is due ${when(input.dueAt)}`,
    heading: "Your renewal is coming up",
    preheader: `${formatCents(input.balanceCents)} is due on ${when(input.dueAt)}.`,
    body: [
      `The ${input.plan} plan for ${target.businessName} renews soon.`,
      `Invoice ${input.invoiceNumber} has ${formatCents(input.balanceCents)} to pay by ${when(input.dueAt)}.`,
    ],
    step: "Pay by bank transfer, then send your proof of payment in Settings and Subscription.",
  });
}

export function sendTrialEndingEmail(target: BillingMailTarget, input: { plan: string; endsAt: string }) {
  return send(target, {
    subject: `The free trial for ${target.businessName} ends ${when(input.endsAt)}`,
    heading: "Your free trial is ending",
    preheader: `Choose to continue before ${when(input.endsAt)}.`,
    body: [
      `The free trial of the ${input.plan} plan for ${target.businessName} ends on ${when(input.endsAt)}.`,
      "To keep going, convert your trial to a paid plan. If you do not, the trial expires and the account is restricted a week later.",
    ],
    step: "Sign in, open Settings and Subscription, and choose Convert trial to paid.",
  });
}

export function sendAccountRestrictedEmail(target: BillingMailTarget) {
  return send(target, {
    subject: `${target.businessName} is restricted`,
    heading: "Your account is restricted",
    preheader: "An invoice is overdue or your plan ended.",
    body: [
      `${target.businessName} is restricted because a payment is overdue or the plan ended. Your website is hidden and your team cannot make changes.`,
      "Pay the open invoice and send your proof of payment. Access returns once we verify it.",
    ],
    step: "Sign in, open Settings and Subscription, and send your proof of payment.",
  });
}

export function sendAccountRestoredEmail(target: BillingMailTarget) {
  return send(target, {
    subject: `${target.businessName} is active again`,
    heading: "Your account is active again",
    preheader: "Access has been restored.",
    body: [`Your payment is confirmed and ${target.businessName} is active again. Your website is back online and your team can work as usual.`],
    step: "Sign in to carry on where you left off.",
  });
}
