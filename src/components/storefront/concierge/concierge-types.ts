import { CONCIERGE_MAX_HISTORY_TURNS } from "../../../features/concierge/schema.ts";
import type {
  ConciergeBookingConfirmationView,
  ConciergeBookingDraftView,
  ConciergeDraftStateView,
  ConciergeOptionView,
} from "../../../features/concierge/types.ts";

export const CONCIERGE_MAX_HISTORY_TEXT_LENGTH = 1000;

export type ConciergeChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  /** display time, e.g. "2:45 PM"; set in the browser so server and client html match */
  time?: string;
  /** quick replies, shown only under the latest assistant message */
  options?: ConciergeOptionView[];
  /** booking summary card with a "Review booking" action */
  draft?: ConciergeBookingDraftView;
};

export type ConciergeHistoryTurn = {
  role: "user" | "assistant";
  text: string;
};

export type ConciergeConfirmInputPayload = {
  slug: string;
  serviceId: string;
  staffId: string | null;
  branchId?: string;
  startsAt: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  notes?: string;
};

const timeFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

/** "2:45 PM"; call in browser handlers/effects so SSR and client HTML match */
export function formatMessageTime(date: Date): string {
  return timeFormat.format(date);
}

let messageCount = 0;

export function nextMessageId(): string {
  messageCount += 1;
  return `m${messageCount}`;
}

/**
 * Maps prior chat messages to the server action history schema.
 * Call before appending the current user turn (the server appends the current turn itself).
 */
export function buildConciergeHistory(
  messages: readonly ConciergeChatMessage[]
): ConciergeHistoryTurn[] {
  const turns: ConciergeHistoryTurn[] = [];
  for (const message of messages) {
    const trimmed = message.text.trim();
    if (!trimmed) continue;
    turns.push({
      role: message.role,
      text: trimmed.slice(0, CONCIERGE_MAX_HISTORY_TEXT_LENGTH),
    });
  }
  return turns.slice(-CONCIERGE_MAX_HISTORY_TURNS);
}

/**
 * Keeps only an explicit staff choice; auto-assigned staff stays null so
 * conflict checks can fall back to another open staff member.
 */
export function requestedStaffId(draft: ConciergeDraftStateView): string | null {
  return draft.staffId && draft.staffId !== "any" ? draft.staffId : null;
}

/** Builds a strict-schema payload for `confirmConciergeBookingAction`. */
export function buildConfirmBookingInput(params: {
  slug: string;
  summary: ConciergeBookingDraftView;
  staffId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
}): ConciergeConfirmInputPayload {
  const customerName = params.customerName.trim();
  const customerEmail = params.customerEmail.trim();
  const customerPhone = params.customerPhone.trim();
  const notes = params.notes.trim();

  return {
    slug: params.slug,
    serviceId: params.summary.service.id,
    staffId: params.staffId,
    ...(params.summary.branchId ? { branchId: params.summary.branchId } : {}),
    startsAt: params.summary.startsAt,
    ...(customerName ? { customerName } : {}),
    ...(customerEmail ? { customerEmail } : {}),
    ...(customerPhone ? { customerPhone } : {}),
    ...(notes ? { notes } : {}),
  };
}

/** Formats the assistant confirmation reply posted back into the chat log. */
export function buildConfirmedChatText(confirmation: ConciergeBookingConfirmationView): string {
  const intro =
    confirmation.status === "confirmed"
      ? `Your booking is confirmed! Reference #${confirmation.reference}.`
      : `Your booking request has been received! Reference #${confirmation.reference}.`;
  return [
    intro,
    `${confirmation.serviceName} on ${confirmation.dateLabel} at ${confirmation.timeLabel} with ${confirmation.assignedStaffName} (${confirmation.totalPrice}).`,
    "Confirmation details have been sent to your email.",
  ].join("\n");
}
