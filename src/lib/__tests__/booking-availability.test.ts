import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAvailableSlots,
  evaluateAppointmentConflict,
  resolvePreselectedServiceId,
  type AvailabilityContext,
} from "../booking/availability.ts";
import type { BookingServiceDto } from "../booking/dtos.ts";
import {
  getAvailableSlotsInputSchema,
  parseBookingServiceQueryParam,
  previewAppointmentConflictInputSchema,
} from "../validations/booking.ts";

const SERVICE_HAIRCUT_ID = "22222222-2222-4222-8222-222222222201";
const SERVICE_MASSAGE_ID = "22222222-2222-4222-8222-222222222204";
const OTHER_TENANT_SERVICE_ID = "99999999-9999-4999-8999-999999999999";
const ADDON_SCALP_ID = "aaaaaaaa-1111-4111-8111-111111111101";
const STAFF_MARCO_ID = "33333333-3333-4333-8333-333333333301";
const STAFF_ELENA_ID = "33333333-3333-4333-8333-333333333302";
const STAFF_SOFIA_ID = "33333333-3333-4333-8333-333333333303";

function createBaseContext(
  overrides: Partial<AvailabilityContext> = {}
): AvailabilityContext {
  return {
    timezone: "Asia/Manila",
    rules: {
      timezone: "Asia/Manila",
      bookingLeadTimeMinutes: 60,
      maxAdvanceDays: 14,
      slotIntervalMinutes: 30,
      defaultBufferMinutes: 0,
      staffAssignmentMode: "any_available",
      autoConfirm: false,
    },
    services: [
      {
        id: SERVICE_HAIRCUT_ID,
        name: "Signature haircut",
        category: "Style & Care",
        description: null,
        durationMinutes: 45,
        bufferMinutes: 15,
        priceCents: 65000,
        eligibleStaffIds: [STAFF_MARCO_ID, STAFF_ELENA_ID],
      },
      {
        id: SERVICE_MASSAGE_ID,
        name: "Wellness massage",
        category: "Rest & Recover",
        description: null,
        durationMinutes: 60,
        bufferMinutes: 0,
        priceCents: 120000,
        eligibleStaffIds: [STAFF_SOFIA_ID],
      },
    ],
    addons: [
      {
        id: ADDON_SCALP_ID,
        name: "Scalp massage",
        description: null,
        durationMinutes: 15,
        priceCents: 30000,
        linkedServiceIds: [SERVICE_HAIRCUT_ID],
      },
    ],
    staff: [
      {
        id: STAFF_MARCO_ID,
        fullName: "Marco Reyes",
        title: "Senior Stylist",
        bio: null,
        imageUrl: null,
      },
      {
        id: STAFF_ELENA_ID,
        fullName: "Elena Cruz",
        title: "Color Specialist",
        bio: null,
        imageUrl: null,
      },
      {
        id: STAFF_SOFIA_ID,
        fullName: "Sofia Lim",
        title: "Nail & Skin Therapist",
        bio: null,
        imageUrl: null,
      },
    ],
    businessHours: [
      { dayOfWeek: 0, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: true },
      { dayOfWeek: 1, opensAt: "09:00:00", closesAt: "12:00:00", isClosed: false },
      { dayOfWeek: 2, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: false },
      { dayOfWeek: 3, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: false },
      { dayOfWeek: 4, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: false },
      { dayOfWeek: 5, opensAt: "09:00:00", closesAt: "18:00:00", isClosed: false },
      { dayOfWeek: 6, opensAt: "10:00:00", closesAt: "17:00:00", isClosed: false },
    ],
    weeklyOpeningHoursFallback: {
      monFri: "9:00 AM – 6:00 PM",
      sat: "10:00 AM – 5:00 PM",
      sun: "Closed",
    },
    businessClosures: [],
    shifts: [],
    leaves: [],
    busyIntervals: [],
    ...overrides,
  };
}

describe("Booking Availability Engine", () => {
  it("generates slots respecting service duration, buffer minutes, and slot intervals", () => {
    // 2026-11-30 is Monday (09:00 - 12:00). Service is 45m + 15m buffer.
    // "now" is 07:00 Manila, lead time 60m -> all morning slots >= 08:00 pass lead time.
    const now = new Date("2026-11-30T07:00:00+08:00");
    const context = createBaseContext({
      busyIntervals: [
        {
          staffId: STAFF_MARCO_ID,
          assignedStaffIds: [],
          // Marco is booked 10:00 - 10:45 (+15m buffer = busy until 11:00).
          startsAt: "2026-11-30T10:00:00+08:00",
          endsAt: "2026-11-30T10:45:00+08:00",
        },
      ],
    });

    const result = computeAvailableSlots(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        fromDate: "2026-11-30",
        toDate: "2026-11-30",
      },
      { now }
    );

    assert.ok(result);
    assert.equal(result.totalDurationMinutes, 45);
    assert.equal(result.bufferMinutes, 15);
    assert.equal(result.days.length, 1);

    const labels = result.days[0].slots.map((slot) => slot.startTimeLabel);
    // 09:00 (09:00-09:45 + 15m buffer = 10:00, fits before 10:00!)
    // 09:30 blocked (09:30-10:15 overlaps 10:00)
    // 10:00 blocked
    // 10:30 blocked
    // 11:00 allowed (starts at 10:45 + 15m buffer)
    // 11:30 blocked (11:30 + 45m = 12:15 > 12:00 close)
    assert.deepEqual(labels, ["9:00 AM", "11:00 AM"]);
  });

  it("includes add-on duration in total slot length", () => {
    const now = new Date("2026-11-30T07:00:00+08:00");
    const context = createBaseContext();

    // 45m haircut + 15m scalp add-on = 60m total in 09:00 - 12:00 window
    const result = computeAvailableSlots(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        addonIds: [ADDON_SCALP_ID],
        staffId: STAFF_MARCO_ID,
        fromDate: "2026-11-30",
        toDate: "2026-11-30",
      },
      { now }
    );

    assert.ok(result);
    assert.equal(result.totalDurationMinutes, 60);
    assert.equal(result.totalPriceCents, 95000);
    const labels = result.days[0].slots.map((slot) => slot.startTimeLabel);
    assert.deepEqual(labels, [
      "9:00 AM",
      "9:30 AM",
      "10:00 AM",
      "10:30 AM",
      "11:00 AM",
    ]);
  });

  it("respects staff shifts, breaks, approved leaves, business closures, and 'any available'", () => {
    // 2026-12-01 is Tuesday (09:00 - 18:00)
    const now = new Date("2026-12-01T07:00:00+08:00");
    const context = createBaseContext({
      shifts: [
        {
          id: "shift-marco",
          staffId: STAFF_MARCO_ID,
          startsAt: "2026-12-01T09:00:00+08:00",
          endsAt: "2026-12-01T13:00:00+08:00",
          breaks: [
            {
              startsAt: "2026-12-01T11:00:00+08:00",
              endsAt: "2026-12-01T12:00:00+08:00",
            },
          ],
        },
      ],
      leaves: [
        {
          staffId: STAFF_ELENA_ID,
          startsOn: "2026-12-01",
          endsOn: "2026-12-01",
        },
      ],
      businessClosures: [
        {
          startsAt: "2026-12-01T12:00:00+08:00",
          endsAt: "2026-12-01T13:00:00+08:00",
        },
      ],
    });

    // With "any available", Elena is on leave so only Marco's shift (09:00-11:00)
    // is open (11:00-12:00 is break, 12:00-13:00 is business closure).
    const result = computeAvailableSlots(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: null,
        fromDate: "2026-12-01",
        toDate: "2026-12-01",
      },
      { now, shiftMode: "strict_shifts" }
    );

    assert.ok(result);
    const labels = result.days[0].slots.map((slot) => slot.startTimeLabel);
    assert.deepEqual(labels, ["9:00 AM", "9:30 AM", "10:00 AM"]);
    assert.deepEqual(result.days[0].slots[0].availableStaffIds, [STAFF_MARCO_ID]);
  });

  it("enforces tenant booking lead time and max advance booking window", () => {
    // 2026-11-30 09:15 Manila, lead time 90m -> earliest allowed start is 10:45.
    // maxAdvanceDays = 2 -> 2026-11-30, 12-01, 12-02 allowed; 12-03 outside window.
    const now = new Date("2026-11-30T09:15:00+08:00");
    const context = createBaseContext({
      rules: {
        timezone: "Asia/Manila",
        bookingLeadTimeMinutes: 90,
        maxAdvanceDays: 2,
        slotIntervalMinutes: 30,
        defaultBufferMinutes: 0,
        staffAssignmentMode: "any_available",
        autoConfirm: false,
      },
    });

    const result = computeAvailableSlots(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        fromDate: "2026-11-29", // past Sunday
        toDate: "2026-12-03", // +3 days (outside maxAdvanceDays=2)
      },
      { now }
    );

    assert.ok(result);
    assert.equal(result.days.length, 5);

    const [pastDay, today, plus1, plus2, plus3] = result.days;
    assert.equal(pastDay.isWithinBookingWindow, false);
    assert.equal(pastDay.slots.length, 0);

    // On today (09:00-12:00), 9:00, 9:30, 10:00, 10:30 are < 10:45 lead time;
    // only 11:00 AM passes lead time & fits before 12:00 close.
    assert.equal(today.isWithinBookingWindow, true);
    assert.deepEqual(
      today.slots.map((slot) => slot.startTimeLabel),
      ["11:00 AM"]
    );

    assert.equal(plus1.isWithinBookingWindow, true);
    assert.equal(plus1.hasAvailability, true);
    assert.equal(plus2.isWithinBookingWindow, true);
    assert.equal(plus2.hasAvailability, true);

    assert.equal(plus3.isWithinBookingWindow, false);
    assert.equal(plus3.hasAvailability, false);
    assert.equal(plus3.slots.length, 0);
  });
});

describe("Conflict Preview Reason Codes", () => {
  const now = new Date("2026-12-01T08:00:00+08:00");

  it("returns no conflict and assigns an eligible available staff member", () => {
    const context = createBaseContext();
    const preview = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: null,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );

    assert.equal(preview.hasConflict, false);
    assert.equal(preview.reasonCode, null);
    assert.equal(preview.assignedStaffId, STAFF_MARCO_ID);
  });

  it("returns SLOT_TAKEN when all scheduled eligible staff overlap an appointment or buffer", () => {
    const context = createBaseContext({
      busyIntervals: [
        {
          staffId: STAFF_MARCO_ID,
          assignedStaffIds: [],
          startsAt: "2026-12-01T10:00:00+08:00",
          endsAt: "2026-12-01T10:45:00+08:00",
        },
      ],
    });

    // Requesting Marco at 10:45 fails because service has 15m buffer after 10:45 -> 11:00.
    const preview = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-12-01T10:45:00+08:00",
      },
      { now }
    );

    assert.equal(preview.hasConflict, true);
    assert.equal(preview.reasonCode, "SLOT_TAKEN");
  });

  it("returns STAFF_UNAVAILABLE when staff is on leave, ineligible, or outside business hours", () => {
    const context = createBaseContext({
      leaves: [
        {
          staffId: STAFF_ELENA_ID,
          startsOn: "2026-12-01",
          endsOn: "2026-12-01",
        },
      ],
    });

    const onLeave = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_ELENA_ID,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(onLeave.hasConflict, true);
    assert.equal(onLeave.reasonCode, "STAFF_UNAVAILABLE");

    // Sofia is not in Signature haircut's eligibleStaffIds
    const ineligible = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_SOFIA_ID,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(ineligible.hasConflict, true);
    assert.equal(ineligible.reasonCode, "STAFF_UNAVAILABLE");

    // 17:30 + 45m = 18:15 > 18:00 close
    const afterHours = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-12-01T17:30:00+08:00",
      },
      { now }
    );
    assert.equal(afterHours.hasConflict, true);
    assert.equal(afterHours.reasonCode, "STAFF_UNAVAILABLE");
  });

  it("returns LEAD_TIME_VIOLATION when slot starts within minimum advance notice", () => {
    const context = createBaseContext(); // leadTime = 60m, now = 08:00
    const preview = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-12-01T08:30:00+08:00",
      },
      { now }
    );

    assert.equal(preview.hasConflict, true);
    assert.equal(preview.reasonCode, "LEAD_TIME_VIOLATION");
  });

  it("returns OUTSIDE_BOOKING_WINDOW for past dates or dates beyond maxAdvanceDays", () => {
    const context = createBaseContext(); // maxAdvanceDays = 14 from 2026-12-01 -> 2026-12-15
    const past = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-11-30T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(past.hasConflict, true);
    assert.equal(past.reasonCode, "OUTSIDE_BOOKING_WINDOW");

    const tooFar = evaluateAppointmentConflict(
      context,
      {
        serviceId: SERVICE_HAIRCUT_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-12-20T10:00:00+08:00",
      },
      { now }
    );
    assert.equal(tooFar.hasConflict, true);
    assert.equal(tooFar.reasonCode, "OUTSIDE_BOOKING_WINDOW");
  });

  it("returns SERVICE_UNAVAILABLE for unknown or inactive services", () => {
    const context = createBaseContext();
    const preview = evaluateAppointmentConflict(
      context,
      {
        serviceId: OTHER_TENANT_SERVICE_ID,
        staffId: STAFF_MARCO_ID,
        startsAt: "2026-12-01T10:00:00+08:00",
      },
      { now }
    );

    assert.equal(preview.hasConflict, true);
    assert.equal(preview.reasonCode, "SERVICE_UNAVAILABLE");
  });
});

describe("Safe Deep-Link & Zod Schema Validation", () => {
  const tenantServices: BookingServiceDto[] = [
    {
      id: SERVICE_HAIRCUT_ID,
      name: "Signature haircut",
      category: "Style & Care",
      description: null,
      durationMinutes: 45,
      bufferMinutes: 0,
      priceCents: 65000,
      eligibleStaffIds: [],
    },
  ];

  it("safely falls back to null for missing, array, malformed, or cross-tenant ?service= values", () => {
    assert.equal(parseBookingServiceQueryParam(undefined), null);
    assert.equal(parseBookingServiceQueryParam(""), null);
    assert.equal(parseBookingServiceQueryParam("   "), null);
    assert.equal(parseBookingServiceQueryParam("not-a-uuid"), null);
    assert.equal(
      parseBookingServiceQueryParam([SERVICE_HAIRCUT_ID, SERVICE_MASSAGE_ID]),
      null
    );

    const validParsed = parseBookingServiceQueryParam(` ${SERVICE_HAIRCUT_ID} `);
    assert.equal(validParsed, SERVICE_HAIRCUT_ID);
    assert.equal(
      resolvePreselectedServiceId(validParsed, tenantServices),
      SERVICE_HAIRCUT_ID
    );

    // Cross-tenant or inactive service UUID falls back cleanly to null
    assert.equal(
      resolvePreselectedServiceId(OTHER_TENANT_SERVICE_ID, tenantServices),
      null
    );
  });

  it("validates slot range cap (<= 31 days) and conflict input schemas", () => {
    const okRange = getAvailableSlotsInputSchema.safeParse({
      slug: "bella-vita",
      serviceId: SERVICE_HAIRCUT_ID,
      staffId: "any",
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
    });
    assert.equal(okRange.success, true);
    if (okRange.success) {
      assert.equal(okRange.data.staffId, null);
    }

    const tooWide = getAvailableSlotsInputSchema.safeParse({
      slug: "bella-vita",
      serviceId: SERVICE_HAIRCUT_ID,
      fromDate: "2026-12-01",
      toDate: "2027-01-05",
    });
    assert.equal(tooWide.success, false);

    const validConflict = previewAppointmentConflictInputSchema.safeParse({
      slug: "bella-vita",
      serviceId: SERVICE_HAIRCUT_ID,
      staffId: STAFF_MARCO_ID,
      startsAt: "2026-12-01T10:00:00+08:00",
    });
    assert.equal(validConflict.success, true);
  });
});

describe("Resource capacity", () => {
  const now = new Date("2026-11-30T07:00:00+08:00");
  const chair = { id: "chair-a", capacity: 1, serviceIds: [SERVICE_HAIRCUT_ID] };
  const hold = {
    resourceId: "chair-a",
    startsAt: "2026-11-30T10:00:00+08:00",
    endsAt: "2026-11-30T10:45:00+08:00",
  };
  const slotLabels = (context: AvailabilityContext): string[] => {
    const result = computeAvailableSlots(
      context,
      { serviceId: SERVICE_HAIRCUT_ID, fromDate: "2026-11-30", toDate: "2026-11-30" },
      { now }
    );
    return result?.days[0]?.slots.map((slot) => slot.startTimeLabel) ?? [];
  };

  it("hides slots where every resource for the service is full", () => {
    const open = slotLabels(createBaseContext());
    const full = slotLabels(createBaseContext({ resources: [chair], resourceHolds: [hold] }));
    assert.ok(open.length > full.length);
    assert.ok(!full.includes("10:00 AM"));
  });

  it("keeps a slot while another resource, a free place or a service without resources remains", () => {
    const base = slotLabels(createBaseContext());
    const second = { id: "chair-b", capacity: 1, serviceIds: [SERVICE_HAIRCUT_ID] };
    assert.deepEqual(slotLabels(createBaseContext({ resources: [chair, second], resourceHolds: [hold] })), base);
    const shared = { ...chair, capacity: 2 };
    assert.deepEqual(slotLabels(createBaseContext({ resources: [shared], resourceHolds: [hold] })), base);
    const unrelated = { ...chair, serviceIds: [SERVICE_MASSAGE_ID] };
    assert.deepEqual(slotLabels(createBaseContext({ resources: [unrelated], resourceHolds: [hold] })), base);
  });

  it("hides slots while the only resource is blocked", () => {
    const blocked = slotLabels(createBaseContext({
      resources: [chair],
      resourceClosures: [{ resourceId: "chair-a", startsAt: "2026-11-30T09:00:00+08:00", endsAt: "2026-11-30T11:00:00+08:00" }],
    }));
    assert.ok(!blocked.includes("9:00 AM") && !blocked.includes("10:00 AM"));
    assert.ok(blocked.includes("11:00 AM"));
  });

  it("refuses a full resource when a time is checked directly", () => {
    const result = evaluateAppointmentConflict(
      createBaseContext({ resources: [chair], resourceHolds: [hold] }),
      { serviceId: SERVICE_HAIRCUT_ID, staffId: STAFF_MARCO_ID, startsAt: "2026-11-30T10:00:00+08:00" },
      { now }
    );
    assert.equal(result.hasConflict, true);
    assert.equal(result.reasonCode, "SLOT_TAKEN");
  });
});
