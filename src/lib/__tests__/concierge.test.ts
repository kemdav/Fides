import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AvailableDayDto } from "../booking/dtos.ts";
import {
  buildConciergeGreeting,
  errorCodeToHttpStatus,
  extractDateKey,
  formatConciergeDateLabel,
  formatConciergePrice,
  mapBookingErrorCode,
  matchConciergeServices,
  matchTimePreference,
  resolveConciergeTurnDeterministic,
  resolveOptionTurn,
  type ConciergeEvaluationContext,
} from "../../features/concierge/model.ts";
import {
  buildConciergeSystemInstruction,
  parseGeminiConciergeOutput,
  reconcileAiTurnWithAvailability,
} from "../../features/concierge/prompt.ts";
import {
  buildConciergeHistory,
  buildConfirmBookingInput,
  buildConfirmedChatText,
  CONCIERGE_MAX_HISTORY_TEXT_LENGTH,
  requestedStaffId,
  type ConciergeChatMessage,
} from "../../components/storefront/concierge/concierge-types.ts";
import {
  CONCIERGE_MAX_HISTORY_TURNS,
  conciergeChatInputSchema,
  conciergeConfirmBookingInputSchema,
  conciergeContactValidationSchema,
  conciergeContextInputSchema,
  conciergePreviewBookingInputSchema,
} from "../../features/concierge/schema.ts";

const SERVICE_MASSAGE_ID = "11111111-1111-4111-8111-111111111111";
const SERVICE_FACIAL_ID = "22222222-2222-4222-8222-222222222222";
const STAFF_MIKA_ID = "33333333-3333-4333-8333-333333333333";
const BRANCH_MAIN_ID = "44444444-4444-4444-8444-444444444444";

const SAMPLE_DAYS: AvailableDayDto[] = [
  {
    date: "2026-12-10",
    isClosed: false,
    isWithinBookingWindow: true,
    hasAvailability: false,
    slots: [],
  },
  {
    date: "2026-12-11",
    isClosed: false,
    isWithinBookingWindow: true,
    hasAvailability: true,
    slots: [
      {
        startsAt: "2026-12-11T01:00:00.000Z",
        endsAt: "2026-12-11T02:00:00.000Z",
        startTimeLabel: "9:00 AM",
        endTimeLabel: "10:00 AM",
        available: true,
        availableStaffIds: [STAFF_MIKA_ID],
      },
      {
        startsAt: "2026-12-11T06:00:00.000Z",
        endsAt: "2026-12-11T07:00:00.000Z",
        startTimeLabel: "2:00 PM",
        endTimeLabel: "3:00 PM",
        available: true,
        availableStaffIds: [STAFF_MIKA_ID],
      },
      {
        startsAt: "2026-12-11T08:00:00.000Z",
        endsAt: "2026-12-11T09:00:00.000Z",
        startTimeLabel: "4:00 PM",
        endTimeLabel: "5:00 PM",
        available: false,
        availableStaffIds: [],
      },
    ],
  },
  {
    date: "2026-12-12",
    isClosed: true,
    isWithinBookingWindow: true,
    hasAvailability: false,
    slots: [],
  },
];

function makeContext(overrides: Partial<ConciergeEvaluationContext> = {}): ConciergeEvaluationContext {
  return {
    business: {
      slug: "bella-vita",
      name: "Bella Vita Studio",
      about: "Modern wellness and spa care in Cebu.",
      phone: "+63 917 555 0100",
      email: "hello@bellavita.com",
      address: "123 Mango Ave, Cebu City",
      hours: { monFri: "9:00 AM – 6:00 PM", sat: "10:00 AM – 5:00 PM", sun: "Closed" },
      showHours: true,
      timezone: "Asia/Manila",
      contactHref: "/bella-vita/contact",
      autoConfirm: true,
      cancellationPolicyNotes: "Cancel at least 24 hours before your visit.",
    },
    services: [
      {
        id: SERVICE_MASSAGE_ID,
        name: "Wellness Massage",
        category: "Massages",
        description: "Full-body relaxation massage.",
        durationMinutes: 60,
        duration: "60 min",
        priceCents: 145000,
        price: "₱1,450",
        bookHref: `/bella-vita/book?service=${SERVICE_MASSAGE_ID}`,
      },
      {
        id: SERVICE_FACIAL_ID,
        name: "Hydra Facial Treatment",
        category: "Facials",
        description: "Deep hydrating facial care.",
        durationMinutes: 55,
        duration: "55 min",
        priceCents: 125000,
        price: "₱1,250",
        bookHref: `/bella-vita/book?service=${SERVICE_FACIAL_ID}`,
      },
    ],
    staff: [{ id: STAFF_MIKA_ID, fullName: "Mika Reyes", title: "Senior Therapist" }],
    branches: [{ id: BRANCH_MAIN_ID, name: "Cebu Main" }],
    canBookOnline: true,
    todayDateKey: "2026-12-10",
    days: SAMPLE_DAYS,
    draft: {},
    ...overrides,
  };
}

describe("concierge schemas", () => {
  it("validates chat, preview, context, and confirmation inputs strictly", () => {
    assert.equal(conciergeContextInputSchema.safeParse({ slug: "Bella-Vita" }).success, true);
    assert.equal(conciergeContextInputSchema.safeParse({ slug: "../bad" }).success, false);

    assert.equal(
      conciergeChatInputSchema.safeParse({ slug: "bella-vita", message: "Book massage tomorrow" }).success,
      true
    );
    assert.equal(
      conciergeChatInputSchema.safeParse({ slug: "bella-vita", optionId: "book" }).success,
      true
    );
    // must supply either message or optionId
    assert.equal(conciergeChatInputSchema.safeParse({ slug: "bella-vita" }).success, false);
    // rejects unknown keys (like client-supplied tenantId)
    assert.equal(
      conciergeChatInputSchema.safeParse({ slug: "bella-vita", message: "hi", tenantId: SERVICE_MASSAGE_ID }).success,
      false
    );

    assert.equal(
      conciergePreviewBookingInputSchema.safeParse({
        slug: "bella-vita",
        serviceId: SERVICE_MASSAGE_ID,
        startsAt: "2026-12-11T06:00:00.000Z",
      }).success,
      true
    );
    assert.equal(
      conciergePreviewBookingInputSchema.safeParse({
        slug: "bella-vita",
        serviceId: "not-a-uuid",
        startsAt: "2026-12-11T06:00:00.000Z",
      }).success,
      false
    );

    assert.equal(
      conciergeConfirmBookingInputSchema.safeParse({
        slug: "bella-vita",
        serviceId: SERVICE_MASSAGE_ID,
        startsAt: "2026-12-11T06:00:00.000Z",
        customerName: "Hannah Cruz",
        customerEmail: "hannah@example.com",
        customerPhone: "+63 917 123 4567",
      }).success,
      true
    );
    assert.equal(
      conciergeContactValidationSchema.safeParse({
        customerName: "",
        customerEmail: "bad-email",
        customerPhone: "123",
      }).success,
      false
    );
  });
});

describe("concierge deterministic flow & live availability", () => {
  it("formats prices, date labels, and matches services, dates, and times", () => {
    assert.equal(formatConciergePrice(145000), "₱1,450");
    assert.equal(formatConciergePrice(145050), "₱1,450.50");
    assert.equal(formatConciergeDateLabel("2026-12-11"), "Fri, Dec 11");
    assert.equal(extractDateKey("tomorrow", "2026-12-10"), "2026-12-11");
    assert.equal(extractDateKey("friday", "2026-12-10"), "2026-12-11");
    assert.equal(extractDateKey("2026-12-15", "2026-12-10"), "2026-12-15");

    const ctx = makeContext();
    assert.equal(matchConciergeServices("I want a massage", ctx.services)[0]?.id, SERVICE_MASSAGE_ID);

    const openSlots = SAMPLE_DAYS[1]?.slots.filter((s) => s.available) ?? [];
    const exact = matchTimePreference("2pm", openSlots, false);
    assert.equal(exact?.kind, "slot");
    if (exact?.kind === "slot") assert.equal(exact.slot.startTimeLabel, "2:00 PM");

    const morning = matchTimePreference("morning", openSlots, false);
    assert.equal(morning?.kind, "period");
    if (morning?.kind === "period") assert.equal(morning.slots.length, 1);
  });

  it("walks through quick-reply booking options using real availability and never auto-books", () => {
    const ctx = makeContext();
    const greeting = buildConciergeGreeting(ctx.business, true);
    assert.ok(greeting.options?.some((o) => o.id === "book"));

    const step1 = resolveOptionTurn("book", ctx);
    assert.equal(step1.message.options?.length, 2);

    const step2 = resolveOptionTurn(`service:${SERVICE_MASSAGE_ID}`, ctx);
    assert.equal(step2.draft.serviceId, SERVICE_MASSAGE_ID);
    // only 2026-12-11 has availability; closed/empty days are omitted
    assert.deepEqual(
      step2.message.options?.map((o) => o.id),
      ["date:2026-12-11"]
    );

    const step3 = resolveOptionTurn("date:2026-12-11", makeContext({ draft: step2.draft }));
    assert.equal(step3.draft.dateKey, "2026-12-11");
    // unavailable 4:00 PM slot must not be offered
    assert.deepEqual(
      step3.message.options?.map((o) => o.id),
      ["time:2026-12-11T01:00:00.000Z", "time:2026-12-11T06:00:00.000Z"]
    );

    const step4 = resolveOptionTurn("time:2026-12-11T06:00:00.000Z", makeContext({ draft: step3.draft }));
    assert.equal(step4.draft.startsAt, "2026-12-11T06:00:00.000Z");
    assert.equal(step4.message.draft?.service.id, SERVICE_MASSAGE_ID);
    assert.equal(step4.message.draft?.staffName, "Mika Reyes");
    assert.equal(step4.review, undefined);

    // typing "yes" opens the Booking Confirmation Modal (`review`), never skips confirmation
    const step5 = resolveConciergeTurnDeterministic("yes", makeContext({ draft: step4.draft }));
    assert.equal(step5.review?.startsAt, "2026-12-11T06:00:00.000Z");

    // editing keeps previous snapshot and allows restoring via "keep"
    const editPrompt = resolveOptionTurn("edit", makeContext({ draft: step4.draft }));
    assert.ok(editPrompt.draft.previous);
    const kept = resolveOptionTurn("keep", makeContext({ draft: editPrompt.draft }));
    assert.equal(kept.message.draft?.startsAt, "2026-12-11T06:00:00.000Z");
  });

  it("refuses booking steps gracefully when monthly online booking limit is paused while keeping FAQs", () => {
    const ctx = makeContext({ canBookOnline: false });
    const bookAttempt = resolveOptionTurn("book", ctx);
    assert.match(bookAttempt.message.text, /paused/i);
    assert.equal(bookAttempt.review, undefined);

    const hours = resolveConciergeTurnDeterministic("What are your opening hours?", ctx);
    assert.match(hours.message.text, /9:00 AM/);
  });
});

describe("concierge Gemini grounding, JSON parsing, and anti-hallucination", () => {
  it("builds a tenant-grounded system prompt and strictly parses Gemini JSON", () => {
    const ctx = makeContext();
    const prompt = buildConciergeSystemInstruction(ctx);
    assert.match(prompt, /Bella Vita Studio/);
    assert.match(prompt, new RegExp(SERVICE_MASSAGE_ID));
    assert.match(prompt, /NEVER invent services/);
    assert.match(prompt, /Booking Confirmation Modal/);

    const fenced = '```json\n{"reply":"I can book Wellness Massage tomorrow at 2:00 PM.","intent":"book","serviceId":"11111111-1111-4111-8111-111111111111","dateKey":"2026-12-11","preferredTime":"2:00 PM","staffId":null,"editField":null}\n```';
    const parsed = parseGeminiConciergeOutput(fenced);
    assert.ok(parsed);
    assert.equal(parsed.intent, "book");
    assert.equal(parsed.serviceId, SERVICE_MASSAGE_ID);

    // malformed or extra-field LLM payloads are rejected safely
    assert.equal(parseGeminiConciergeOutput("not json"), null);
    assert.equal(parseGeminiConciergeOutput('{"reply":"hi","intent":"book","injected":true}'), null);
  });

  it("reconciles Gemini output against live availability and blocks hallucinated services or closed dates", () => {
    const ctx = makeContext();

    // valid AI extraction resolves to real draft slot
    const valid = reconcileAiTurnWithAvailability(
      {
        reply: "Let's book Wellness Massage on Fri, Dec 11 at 2:00 PM.",
        intent: "book",
        serviceId: SERVICE_MASSAGE_ID,
        dateKey: "2026-12-11",
        preferredTime: "2:00 PM",
      },
      ctx,
      "Book Wellness Massage tomorrow at 2pm"
    );
    assert.equal(valid.source, "ai");
    assert.equal(valid.draft.startsAt, "2026-12-11T06:00:00.000Z");
    assert.equal(valid.message.draft?.service.id, SERVICE_MASSAGE_ID);

    // hallucinated serviceId is rejected and prompts from real catalog
    const hallucinatedService = reconcileAiTurnWithAvailability(
      {
        reply: "Sure, let's book Quantum Spa!",
        intent: "book",
        serviceId: "99999999-9999-4999-8999-999999999999",
      },
      ctx,
      "Book Quantum Spa"
    );
    assert.equal(hallucinatedService.draft.serviceId, undefined);
    assert.equal(hallucinatedService.message.options?.length, 2);

    // unavailable / closed date falls back to real open dates
    const closedDate = reconcileAiTurnWithAvailability(
      {
        reply: "Saturday is wide open!",
        intent: "book",
        serviceId: SERVICE_MASSAGE_ID,
        dateKey: "2026-12-12",
        preferredTime: "2:00 PM",
      },
      ctx,
      "Book massage Saturday at 2pm"
    );
    assert.equal(closedDate.draft.startsAt, undefined);
    assert.deepEqual(
      closedDate.message.options?.map((o) => o.id),
      ["date:2026-12-11"]
    );
  });

  it("maps booking and action error codes to HTTP status codes consistently", () => {
    assert.equal(mapBookingErrorCode("CONFLICT"), "CONFLICT");
    assert.equal(mapBookingErrorCode("UNAVAILABLE"), "INVALID_STATE");
    assert.equal(mapBookingErrorCode("VALIDATION_ERROR"), "VALIDATION");
    assert.equal(errorCodeToHttpStatus("VALIDATION"), 422);
    assert.equal(errorCodeToHttpStatus("CONFLICT"), 409);
    assert.equal(errorCodeToHttpStatus("RATE_LIMITED"), 429);
    assert.equal(errorCodeToHttpStatus("NOT_FOUND"), 404);
  });
});

describe("concierge client payload helpers", () => {
  it("clamps history to schema limits and drops blank messages", () => {
    const messages: ConciergeChatMessage[] = [
      { id: "blank", role: "user", text: "   " },
      ...Array.from({ length: CONCIERGE_MAX_HISTORY_TURNS + 4 }, (_, index): ConciergeChatMessage => ({
        id: `m${index}`,
        role: index % 2 === 0 ? "assistant" : "user",
        text: index === CONCIERGE_MAX_HISTORY_TURNS + 3 ? "x".repeat(CONCIERGE_MAX_HISTORY_TEXT_LENGTH + 50) : `turn ${index}`,
      })),
    ];

    const history = buildConciergeHistory(messages);
    assert.equal(history.length, CONCIERGE_MAX_HISTORY_TURNS);
    assert.equal(history[0]?.text, "turn 4");
    assert.equal(history[history.length - 1]?.text.length, CONCIERGE_MAX_HISTORY_TEXT_LENGTH);
    assert.equal(
      conciergeChatInputSchema.safeParse({ slug: "bella-vita", message: "Book tomorrow", history, draft: {} }).success,
      true
    );
  });

  it("resolves explicit staff choices and produces strict confirm payloads", () => {
    assert.equal(requestedStaffId({}), null);
    assert.equal(requestedStaffId({ staffId: "any" }), null);
    assert.equal(requestedStaffId({ staffId: STAFF_MIKA_ID }), STAFF_MIKA_ID);

    const ctx = makeContext();
    const service = ctx.services[0];
    assert.ok(service);
    const payload = buildConfirmBookingInput({
      slug: "bella-vita",
      summary: {
        service,
        dateKey: "2026-12-11",
        dateLabel: "Fri, Dec 11",
        startsAt: "2026-12-11T06:00:00.000Z",
        endsAt: "2026-12-11T07:00:00.000Z",
        time: "2:00 PM",
        staffId: STAFF_MIKA_ID,
        staffName: "Mika Reyes",
        branchId: null,
        branchName: null,
        totalDurationMinutes: 60,
        totalPriceCents: 145000,
        totalPrice: "₱1,450",
        timezone: "Asia/Manila",
      },
      staffId: null,
      customerName: "  Hannah Cruz ",
      customerEmail: " hannah@example.com ",
      customerPhone: " +63 917 123 4567 ",
      notes: "   ",
    });

    assert.equal("branchId" in payload, false);
    assert.equal("notes" in payload, false);
    assert.equal(conciergeConfirmBookingInputSchema.safeParse(payload).success, true);

    const confirmedText = buildConfirmedChatText({
      appointmentId: "55555555-5555-4555-8555-555555555555",
      reference: "55555555",
      status: "confirmed",
      serviceName: "Wellness Massage",
      startsAt: "2026-12-11T06:00:00.000Z",
      endsAt: "2026-12-11T07:00:00.000Z",
      dateLabel: "Fri, Dec 11",
      timeLabel: "2:00 PM",
      timezone: "Asia/Manila",
      assignedStaffId: STAFF_MIKA_ID,
      assignedStaffName: "Mika Reyes",
      totalDurationMinutes: 60,
      totalPriceCents: 145000,
      totalPrice: "₱1,450",
      autoConfirmed: true,
      checkInCode: "55555555-5555-4555-8555-555555555555",
    });
    assert.match(confirmedText, /confirmed! Reference #55555555/);
    assert.match(confirmedText, /Wellness Massage/);
  });
});
