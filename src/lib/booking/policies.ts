import type { TenantBookingSettingsRecord } from "../validations/booking.ts";
import { normalizeTimezone } from "./availability.ts";
import type { BookingRulesDto } from "./dtos.ts";

export function mapBookingRulesDto(
  tenantTimezone: string | null | undefined,
  settings: TenantBookingSettingsRecord
): BookingRulesDto {
  return {
    timezone: normalizeTimezone(tenantTimezone, settings.time_zone),
    bookingLeadTimeMinutes: settings.booking_lead_time_minutes,
    maxAdvanceDays: settings.max_advance_days,
    slotIntervalMinutes: settings.slot_interval_minutes,
    defaultBufferMinutes: settings.default_buffer_minutes,
    cancellationWindowHours: settings.cancellation_window_hours,
    rescheduleWindowHours: settings.reschedule_window_hours,
    cancellationPolicyNotes: settings.cancellation_policy_notes ?? null,
    staffAssignmentMode: settings.staff_assignment_mode,
    autoConfirm: settings.auto_confirm,
  };
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export interface SelfServiceWindowEvaluation {
  allowed: boolean;
  cutoffHours: number;
  deadlineIso: string;
  message: string | null;
}

export interface ScheduleTimeOption {
  value: string;
  label24: string;
  label12: string;
}

/**
 * Resolves initial DB status for online self-service bookings from `tenant_settings.auto_confirm`.
 */
export function resolveOnlineBookingStatus(
  autoConfirm: boolean
): "confirmed" | "pending_approval" {
  return autoConfirm ? "confirmed" : "pending_approval";
}

/**
 * Uses the greater of the service-level cleanup buffer and the merchant default buffer.
 */
export function resolveEffectiveBufferMinutes(
  serviceBufferMinutes: number | null | undefined,
  defaultBufferMinutes: number | null | undefined
): number {
  const serviceBuffer = Math.max(0, serviceBufferMinutes ?? 0);
  const tenantDefault = Math.max(0, defaultBufferMinutes ?? 0);
  return Math.max(serviceBuffer, tenantDefault);
}

/**
 * Symmetrical buffer check: neither appointment may intrude into the other's post-service buffer.
 */
export function hasBufferedIntervalOverlap(
  candidateStartMs: number,
  candidateEndMs: number,
  existingStartMs: number,
  existingEndMs: number,
  bufferMinutes: number
): boolean {
  const bufferMs = Math.max(0, bufferMinutes) * MINUTE_MS;
  return (
    candidateStartMs < existingEndMs + bufferMs &&
    candidateEndMs + bufferMs > existingStartMs
  );
}

function formatCutoffWindow(hours: number): string {
  if (hours <= 0) return "the appointment start time";
  return `${hours} ${hours === 1 ? "hour" : "hours"} before the appointment`;
}

/**
 * Enforces `cancellation_window_hours` / `reschedule_window_hours` for customer self-service
 * actions and returns clear, merchant-policy-aware messaging when blocked.
 */
export function evaluateCustomerSelfServiceWindow(params: {
  action: "cancel" | "reschedule";
  appointmentStartsAt: string | Date;
  cancellationWindowHours: number | null | undefined;
  rescheduleWindowHours: number | null | undefined;
  cancellationPolicyNotes?: string | null;
  now?: Date;
}): SelfServiceWindowEvaluation {
  const startsAtMs =
    params.appointmentStartsAt instanceof Date
      ? params.appointmentStartsAt.getTime()
      : Date.parse(params.appointmentStartsAt);
  const nowMs = (params.now ?? new Date()).getTime();

  const rawHours =
    params.action === "cancel"
      ? params.cancellationWindowHours
      : params.rescheduleWindowHours;
  const cutoffHours = Math.max(0, rawHours ?? 24);

  if (!Number.isFinite(startsAtMs)) {
    return {
      allowed: false,
      cutoffHours,
      deadlineIso: new Date(nowMs).toISOString(),
      message: "This appointment has an invalid start time.",
    };
  }

  const deadlineMs = startsAtMs - cutoffHours * HOUR_MS;
  const deadlineIso = new Date(deadlineMs).toISOString();

  if (startsAtMs <= nowMs) {
    return {
      allowed: false,
      cutoffHours,
      deadlineIso,
      message:
        params.action === "cancel"
          ? "Appointments that have already started cannot be cancelled online. Please contact the business directly."
          : "Appointments that have already started cannot be rescheduled online. Please contact the business directly.",
    };
  }

  // Strictly inside cutoff when cutoffHours > 0; at exactly 0 hours, allowed until start time.
  const isBlocked = cutoffHours > 0 && nowMs > deadlineMs;
  if (!isBlocked) {
    return {
      allowed: true,
      cutoffHours,
      deadlineIso,
      message: null,
    };
  }

  const verb = params.action === "cancel" ? "Cancellations" : "Rescheduling";
  const baseMessage = `${verb} must be made at least ${formatCutoffWindow(cutoffHours)}. Please contact the business directly for assistance.`;
  const policyNote = params.cancellationPolicyNotes?.trim();

  return {
    allowed: false,
    cutoffHours,
    deadlineIso,
    message: policyNote ? `${baseMessage} Policy: ${policyNote}` : baseMessage,
  };
}

/**
 * Formats minutes since midnight ("09:30 AM" / "09:30").
 */
export function formatMinutesLabel(minutesFromMidnight: number): {
  label12: string;
  label24: string;
} {
  const safe = ((Math.floor(minutesFromMidnight) % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour24 = Math.floor(safe / 60);
  const minute = safe % 60;
  const meridiem = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
  return {
    label12: `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${meridiem}`,
    label24: `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

/**
 * Generates uniform time options spaced by `slot_interval_minutes`.
 */
export function generateScheduleTimeSlots(
  intervalMinutes: number,
  startMinutes = 9 * 60,
  endMinutes = 17 * 60
): ScheduleTimeOption[] {
  const step = Math.max(5, Math.min(240, Math.round(intervalMinutes)));
  const options: ScheduleTimeOption[] = [];
  for (let mins = startMinutes; mins <= endMinutes; mins += step) {
    const { label12, label24 } = formatMinutesLabel(mins);
    options.push({ value: label12, label24, label12 });
  }
  return options;
}

export function formatBookingPolicySummary(rules: BookingRulesDto): string {
  const cancelHours = Math.max(0, rules.cancellationWindowHours ?? 24);
  const rescheduleHours = Math.max(0, rules.rescheduleWindowHours ?? 24);
  const confirmationNote = rules.autoConfirm
    ? "Bookings are confirmed immediately."
    : "New online bookings require staff confirmation.";
  const cancelPart =
    cancelHours > 0
      ? `Free cancellation up to ${cancelHours}h before`
      : "Cancellations allowed up to start time";
  const reschedulePart =
    rescheduleHours > 0
      ? `rescheduling up to ${rescheduleHours}h before.`
      : "rescheduling up to start time.";
  const policyNotes = rules.cancellationPolicyNotes?.trim();
  const base = `${confirmationNote} ${cancelPart} and ${reschedulePart}`;
  return policyNotes ? `${base} ${policyNotes}` : base;
}
