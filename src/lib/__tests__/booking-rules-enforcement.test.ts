import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateAppointmentConflict,
  type AvailabilityContext,
} from "../booking/availability.ts";
import {
  evaluateCustomerSelfServiceWindow,
  formatBookingPolicySummary,
  generateScheduleTimeSlots,
  hasBufferedIntervalOverlap,
  mapBookingRulesDto,
  resolveEffectiveBufferMinutes,
  resolveOnlineBookingStatus,
} from "../booking/policies.ts";
import {
  createPublicBookingInputSchema,
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  tenantBookingSettingsRowSchema,
} from "../validations/booking.ts";

const SERVICE_ID = "22222222-2222-4222-8222-222222222201";
const TENANT_ID = "11111111-1111-4111-8111-111111111101";
const APPT_ID = "44444444-4444-4444-8444-444444444401";
const BRANCH_ID = "55555555-5555-4555-8555-555555555501";
const STAFF_A = "33333333-3333-4333-8333-333333333301";
const STAFF_B = "33333333-3333-4333-8333-333333333302";

function makeContext(overrides: Partial<AvailabilityContext> = {}): AvailabilityContext {
  return {
    timezone: "Asia/Manila",
    rules: {
      timezone: "Asia/Manila",
      bookingLeadTimeMinutes: 60,
      maxAdvanceDays: 14,
      slotIntervalMinutes: 30,
      defaultBufferMinutes: 15,
      cancellationWindowHours: 24,
      rescheduleWindowHours: 12,
      cancellationPolicyNotes: "Same-day changes require front desk approval.",
      staffAssignmentMode: "any_available",
      autoConfirm: false,
    },
    services: [
      {
        id: SERVICE_ID,
        name: "Haircut",
        category: "Hair",
        description: null,
        durationMinutes: 45,
        bufferMinutes: 0,
        priceCents: 65000,
        eligibleStaffIds: [STAFF_A, STAFF_B],
      },
    ],
    addons: [],
    staff: [
      { id: STAFF_A, fullName: "Marco Reyes", title: "Stylist", bio: null, imageUrl: null },
      { id: STAFF_B, fullName: "Elena Cruz", title: "Stylist", bio: null, imageUrl: null },
    ],
    businessHours: [
      { dayOfWeek: 2, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: false },
    ],
    weeklyOpeningHoursFallback: {
      monFri: "9:00 AM - 6:00 PM",
      sat: "10:00 AM - 5:00 PM",
      sun: "Closed",
    },
    businessClosures: [],
    shifts: [],
    leaves: [],
    busyIntervals: [],
    ...overrides,
  };
}

describe("Tenant Booking Rule Enforcement Helpers", () => {
  it("enforces auto_confirm by resolving initial online status", () => {
    assert.equal(resolveOnlineBookingStatus(true), "confirmed");
    assert.equal(resolveOnlineBookingStatus(false), "pending_approval");
  });

  it("enforces default_buffer_minutes when service buffer is lower", () => {
    assert.equal(resolveEffectiveBufferMinutes(0, 15), 15);
    assert.equal(resolveEffectiveBufferMinutes(25, 15), 25);
    assert.equal(resolveEffectiveBufferMinutes(undefined, 10), 10);

    // 10:00-10:45 + 15m buffer blocks 10:45-11:30, allows 11:00-11:45
    const busyStart = Date.parse("2026-12-01T10:00:00+08:00");
    const busyEnd = Date.parse("2026-12-01T10:45:00+08:00");
    assert.equal(
      hasBufferedIntervalOverlap(
        Date.parse("2026-12-01T10:45:00+08:00"),
        Date.parse("2026-12-01T11:30:00+08:00"),
        busyStart,
        busyEnd,
        15
      ),
      true
    );
    assert.equal(
      hasBufferedIntervalOverlap(
        Date.parse("2026-12-01T11:00:00+08:00"),
        Date.parse("2026-12-01T11:45:00+08:00"),
        busyStart,
        busyEnd,
        15
      ),
      false
    );
  });

  it("rejects off-interval start times under slot_interval_minutes", () => {
    const now = new Date("2026-12-01T07:00:00+08:00");
    const context = makeContext(); // opens 09:00, interval 30m

    const unaligned = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_ID,
        staffId: STAFF_A,
        startsAt: "2026-12-01T10:15:00+08:00",
      },
      { now }
    );
    assert.equal(unaligned.hasConflict, true);
    assert.equal(unaligned.reasonCode, "INVALID_TIME");

    const aligned = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_ID,
        staffId: STAFF_A,
        startsAt: "2026-12-01T10:30:00+08:00",
      },
      { now }
    );
    assert.equal(aligned.hasConflict, false);
    assert.equal(aligned.assignedStaffId, STAFF_A);
  });

  it("honors staff_assignment_mode specific_staff vs any_available", () => {
    const now = new Date("2026-12-01T07:00:00+08:00");

    const specificCtx = makeContext({
      rules: {
        ...makeContext().rules,
        staffAssignmentMode: "specific_staff",
      },
    });
    const missingStaff = evaluateAppointmentConflict(
      specificCtx,
      {
        serviceId: SERVICE_ID,
        staffId: null,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(missingStaff.hasConflict, true);
    assert.equal(missingStaff.reasonCode, "STAFF_UNAVAILABLE");

    // In any_available, when STAFF_A is busy at 10:00, STAFF_B is auto-assigned.
    const anyCtx = makeContext({
      busyIntervals: [
        {
          staffId: STAFF_A,
          assignedStaffIds: [],
          startsAt: "2026-12-01T10:00:00+08:00",
          endsAt: "2026-12-01T10:45:00+08:00",
        },
      ],
    });
    const autoAssigned = evaluateAppointmentConflict(
      anyCtx,
      {
        serviceId: SERVICE_ID,
        staffId: null,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(autoAssigned.hasConflict, false);
    assert.equal(autoAssigned.assignedStaffId, STAFF_B);
  });

  it("enforces cancellation_window_hours and reschedule_window_hours with clear policy messaging", () => {
    const startsAt = "2026-12-02T14:00:00+08:00";

    // Exactly 24h before: allowed
    const cancelOk = evaluateCustomerSelfServiceWindow({
      action: "cancel",
      appointmentStartsAt: startsAt,
      cancellationWindowHours: 24,
      rescheduleWindowHours: 12,
      cancellationPolicyNotes: "Late cancels incur a fee.",
      now: new Date("2026-12-01T14:00:00+08:00"),
    });
    assert.equal(cancelOk.allowed, true);
    assert.equal(cancelOk.message, null);

    // 23h59m before (inside 24h window): blocked with policy note
    const cancelLate = evaluateCustomerSelfServiceWindow({
      action: "cancel",
      appointmentStartsAt: startsAt,
      cancellationWindowHours: 24,
      rescheduleWindowHours: 12,
      cancellationPolicyNotes: "Late cancels incur a fee.",
      now: new Date("2026-12-01T14:01:00+08:00"),
    });
    assert.equal(cancelLate.allowed, false);
    assert.match(cancelLate.message ?? "", /24 hours before the appointment/);
    assert.match(cancelLate.message ?? "", /Late cancels incur a fee\./);

    // Reschedule 10h before when window is 12h: blocked
    const rescheduleLate = evaluateCustomerSelfServiceWindow({
      action: "reschedule",
      appointmentStartsAt: startsAt,
      cancellationWindowHours: 24,
      rescheduleWindowHours: 12,
      now: new Date("2026-12-02T04:00:00+08:00"),
    });
    assert.equal(rescheduleLate.allowed, false);
    assert.match(rescheduleLate.message ?? "", /12 hours before the appointment/);

    // Zero-hour window still blocks appointments that have already started
    const started = evaluateCustomerSelfServiceWindow({
      action: "cancel",
      appointmentStartsAt: startsAt,
      cancellationWindowHours: 0,
      rescheduleWindowHours: 0,
      now: new Date("2026-12-02T14:00:00+08:00"),
    });
    assert.equal(started.allowed, false);
    assert.match(started.message ?? "", /already started/);
  });

  it("maps tenant_settings rows, formats policy summary, and generates slot intervals", () => {
    const parsed = tenantBookingSettingsRowSchema.parse({
      auto_confirm: true,
      booking_lead_time_minutes: 90,
      max_advance_days: 45,
      slot_interval_minutes: 60,
      default_buffer_minutes: 15,
      cancellation_window_hours: 48,
      reschedule_window_hours: 12,
      cancellation_policy_notes: "Call desk for emergencies.",
      staff_assignment_mode: "specific_staff",
    });
    const dto = mapBookingRulesDto("Asia/Manila", parsed);
    assert.equal(dto.autoConfirm, true);
    assert.equal(dto.cancellationWindowHours, 48);
    assert.equal(dto.rescheduleWindowHours, 12);
    assert.equal(dto.cancellationPolicyNotes, "Call desk for emergencies.");

    const summary = formatBookingPolicySummary(dto);
    assert.match(summary, /confirmed immediately/i);
    assert.match(summary, /48h/);
    assert.match(summary, /12h/);
    assert.match(summary, /Call desk for emergencies\./);

    const hourly = generateScheduleTimeSlots(60, 9 * 60, 12 * 60);
    assert.deepEqual(
      hourly.map((s) => s.label12),
      ["09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM"]
    );
  });

  it("validates public booking and customer self-service schemas", () => {
    const bookingOk = createPublicBookingInputSchema.safeParse({
      slug: "bella-vita",
      serviceId: SERVICE_ID,
      staffId: "any",
      branchId: BRANCH_ID,
      startsAt: "2026-12-01T10:00:00+08:00",
      customerName: "Maria Santos",
      customerEmail: "maria@example.com",
      customerPhone: "+639171234567",
    });
    assert.equal(bookingOk.success, true);
    if (bookingOk.success) {
      assert.equal(bookingOk.data.staffId, null);
      assert.equal(bookingOk.data.branchId, BRANCH_ID);
    }

    const cancelOk = customerCancelAppointmentInputSchema.safeParse({
      tenantId: TENANT_ID,
      appointmentId: APPT_ID,
      reason: "Schedule conflict",
    });
    assert.equal(cancelOk.success, true);

    const rescheduleOk = customerRescheduleAppointmentInputSchema.safeParse({
      tenantId: TENANT_ID,
      appointmentId: APPT_ID,
      startsAt: "2026-12-03T10:00:00+08:00",
      expectedStart: "2026-12-02T10:00:00+08:00",
    });
    assert.equal(rescheduleOk.success, true);
  });
});
