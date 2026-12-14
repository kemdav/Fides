import "server-only";

import { generateConciergeReply, type ConciergeTurn } from "@/lib/ai/gemini";
import {
  addDaysToDateKey,
  computeAvailableSlots,
  evaluateAppointmentConflict,
  getDateKeyInTimezone,
} from "@/lib/booking/availability";
import type { AvailableDayDto } from "@/lib/booking/dtos";
import { submitPublicBookingData } from "@/lib/booking/submission";
import { getServerEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { fail, fieldErrorsFrom, ok, type ActionResult } from "@/lib/result";
import {
  buildBookingDraftView,
  buildConciergeGreeting,
  formatConciergeDateFromIso,
  formatConciergeDateLabel,
  formatConciergePrice,
  formatConciergeTimeLabel,
  getOpenSlotsForDate,
  mapBookingErrorCode,
  matchConciergeServices,
  matchConciergeStaff,
  resolveConciergeTurnDeterministic,
  resolveOptionTurn,
  slotOption,
  type ConciergeEvaluationContext,
} from "./model";
import {
  buildConciergeSystemInstruction,
  parseGeminiConciergeOutput,
  reconcileAiTurnWithAvailability,
} from "./prompt";
import {
  CONCIERGE_AVAILABILITY_DAYS,
  loadConciergeAlternativeDays,
  loadConciergeConflictContext,
  loadConciergeTenant,
} from "./queries";
import {
  conciergeContactValidationSchema,
  type ConciergeChatInput,
  type ConciergeConfirmBookingInput,
  type ConciergeContextInput,
  type ConciergePreviewBookingInput,
} from "./schema";
import type {
  ConciergeBookingConfirmationView,
  ConciergeBookingDraftView,
  ConciergeBookingPreviewView,
  ConciergeContextView,
  ConciergeOptionView,
  ConciergeTurnResultView,
} from "./types";

function resolveTargetServiceId(
  input: ConciergeChatInput,
  serviceIds: readonly string[],
  services: ConciergeEvaluationContext["services"]
): string | null {
  if (input.optionId?.startsWith("service:")) {
    const candidate = input.optionId.slice("service:".length);
    if (serviceIds.includes(candidate)) return candidate;
  }
  if (input.draft.serviceId && serviceIds.includes(input.draft.serviceId)) {
    return input.draft.serviceId;
  }
  if (input.draft.previous?.serviceId && serviceIds.includes(input.draft.previous.serviceId)) {
    return input.draft.previous.serviceId;
  }
  if (input.message) {
    const matches = matchConciergeServices(input.message, services);
    if (matches.length === 1 && matches[0]) return matches[0].id;
  }
  return services[0]?.id ?? null;
}

function computeDaysForService(
  availabilityContext: Parameters<typeof computeAvailableSlots>[0],
  serviceId: string | null,
  staffId: string | undefined,
  todayDateKey: string
): AvailableDayDto[] {
  if (!serviceId) return [];
  const toDate = addDaysToDateKey(todayDateKey, CONCIERGE_AVAILABILITY_DAYS);
  const computed = computeAvailableSlots(availabilityContext, {
    serviceId,
    staffId: staffId && staffId !== "any" ? staffId : null,
    fromDate: todayDateKey,
    toDate,
  });
  return computed?.days ?? [];
}

function toGeminiTurns(input: ConciergeChatInput): ConciergeTurn[] {
  const prior: ConciergeTurn[] = input.history.slice(-10).map((turn) => ({
    role: turn.role === "user" ? "user" : "model",
    text: turn.text,
  }));
  const latest = input.message ?? input.optionId ?? "";
  return [...prior, { role: "user", text: latest }];
}

export async function getConciergeContext(
  input: ConciergeContextInput
): Promise<ActionResult<ConciergeContextView>> {
  const loaded = await loadConciergeTenant(input.slug, input.branchId);
  if (!loaded) {
    return fail("NOT_FOUND", "This business storefront is unavailable.");
  }

  return ok({
    enabled: loaded.tenant.aiConciergeEnabled,
    canBookOnline: loaded.canBookOnline,
    business: loaded.business,
    services: loaded.services,
    staff: loaded.staff,
    branches: loaded.branches,
    greeting: buildConciergeGreeting(loaded.business, loaded.canBookOnline),
    signedInContact: loaded.signedInContact,
  });
}

export async function handleConciergeChatTurn(
  input: ConciergeChatInput
): Promise<ActionResult<ConciergeTurnResultView>> {
  const loaded = await loadConciergeTenant(input.slug, input.draft.branchId);
  if (!loaded) {
    return fail("NOT_FOUND", "This business storefront is unavailable.");
  }
  if (!loaded.tenant.aiConciergeEnabled) {
    return fail("INVALID_STATE", "The AI concierge is currently disabled for this business.");
  }

  const serviceIds = loaded.services.map((item) => item.id);
  const initialServiceId = resolveTargetServiceId(input, serviceIds, loaded.services);
  const mentionedStaff = input.message ? matchConciergeStaff(input.message, loaded.staff) : undefined;
  const initialStaffId = mentionedStaff?.id ?? input.draft.staffId;
  const initialDays = computeDaysForService(
    loaded.availabilityContext,
    initialServiceId,
    initialStaffId,
    loaded.todayDateKey
  );

  const evalCtx: ConciergeEvaluationContext = {
    business: loaded.business,
    services: loaded.services,
    staff: loaded.staff,
    branches: loaded.branches,
    canBookOnline: loaded.canBookOnline,
    todayDateKey: loaded.todayDateKey,
    days: initialDays,
    draft: { ...input.draft, staffId: initialStaffId },
  };

  let turnResult: ConciergeTurnResultView;

  if (input.optionId) {
    turnResult = resolveOptionTurn(input.optionId, evalCtx);
  } else {
    const message = input.message ?? "";
    const env = getServerEnv();
    if (env.GEMINI_API_KEY) {
      try {
        const rawReply = await generateConciergeReply(toGeminiTurns(input), {
          systemInstruction: buildConciergeSystemInstruction(evalCtx),
          temperature: 0.2,
          responseMimeType: "application/json",
        });
        const parsedAi = parseGeminiConciergeOutput(rawReply);
        if (parsedAi) {
          // recompute real availability whenever Gemini changes the target service or staff member
          const aiServiceId =
            parsedAi.serviceId && serviceIds.includes(parsedAi.serviceId)
              ? parsedAi.serviceId
              : null;
          const targetServiceId = aiServiceId ?? initialServiceId;
          const targetStaffId =
            mentionedStaff?.id ??
            (parsedAi.staffId && loaded.staff.some((member) => member.id === parsedAi.staffId)
              ? parsedAi.staffId
              : initialStaffId);
          const activeDays =
            targetServiceId !== initialServiceId || targetStaffId !== initialStaffId
              ? computeDaysForService(
                  loaded.availabilityContext,
                  targetServiceId,
                  targetStaffId,
                  loaded.todayDateKey
                )
              : initialDays;
          turnResult = reconcileAiTurnWithAvailability(
            parsedAi,
            { ...evalCtx, days: activeDays, draft: { ...evalCtx.draft, staffId: targetStaffId } },
            message
          );
        } else {
          turnResult = resolveConciergeTurnDeterministic(message, evalCtx, "fallback");
        }
      } catch (error) {
        logError("concierge.gemini", error);
        turnResult = resolveConciergeTurnDeterministic(message, evalCtx, "fallback");
      }
    } else {
      turnResult = resolveConciergeTurnDeterministic(message, evalCtx, "fallback");
    }
  }

  // double-check conflict-free status before presenting any review draft to the Booking Confirmation Modal
  const candidateReview = turnResult.review ?? turnResult.message.draft;
  if (candidateReview) {
    const conflict = evaluateAppointmentConflict(loaded.availabilityContext, {
      serviceId: candidateReview.service.id,
      staffId: candidateReview.staffId,
      startsAt: candidateReview.startsAt,
    });
    if (conflict.hasConflict) {
      const refreshedDays = computeDaysForService(
        loaded.availabilityContext,
        candidateReview.service.id,
        candidateReview.staffId ?? undefined,
        loaded.todayDateKey
      );
      const openSlots = getOpenSlotsForDate(refreshedDays, candidateReview.dateKey);
      return ok({
        source: turnResult.source,
        draft: {
          serviceId: candidateReview.service.id,
          staffId: input.draft.staffId,
          branchId: input.draft.branchId,
          dateKey: candidateReview.dateKey,
        },
        message: {
          role: "assistant",
          text:
            conflict.message ??
            "That time slot is no longer available. Please pick another open time:",
          options: openSlots.slice(0, 8).map(slotOption),
        },
      });
    }

    const assignedStaff = conflict.assignedStaffId
      ? loaded.staff.find((member) => member.id === conflict.assignedStaffId)
      : undefined;
    const verifiedDraft: ConciergeBookingDraftView = {
      ...candidateReview,
      endsAt: conflict.endsAt,
      staffId: conflict.assignedStaffId,
      staffName: assignedStaff?.fullName ?? candidateReview.staffName,
      totalDurationMinutes: conflict.totalDurationMinutes,
      totalPriceCents: conflict.totalPriceCents,
      totalPrice: formatConciergePrice(conflict.totalPriceCents),
    };
    return ok({
      ...turnResult,
      message: {
        ...turnResult.message,
        ...(turnResult.message.draft ? { draft: verifiedDraft } : {}),
      },
      ...(turnResult.review ? { review: verifiedDraft } : {}),
    });
  }

  return ok(turnResult);
}

export async function previewConciergeBooking(
  input: ConciergePreviewBookingInput
): Promise<ActionResult<ConciergeBookingPreviewView>> {
  const loaded = await loadConciergeConflictContext(input.slug, input.startsAt, input.branchId);
  if (!loaded) {
    return fail("NOT_FOUND", "This business storefront is unavailable.");
  }
  if (!loaded.tenant.aiConciergeEnabled) {
    return fail("INVALID_STATE", "The AI concierge is currently disabled for this business.");
  }
  if (!loaded.canBookOnline) {
    return ok({
      ready: false,
      reasonCode: "BOOKING_PAUSED",
      message: "Online booking is paused for this month. Please contact the business directly.",
      alternatives: [],
    });
  }

  const service = loaded.context.services.find((item) => item.id === input.serviceId);
  if (!service) {
    return fail("NOT_FOUND", "The selected service is no longer available.");
  }

  const preview = evaluateAppointmentConflict(loaded.context, {
    serviceId: input.serviceId,
    addonIds: input.addonIds,
    staffId: input.staffId ?? null,
    startsAt: input.startsAt,
  });

  const dateKey = getDateKeyInTimezone(new Date(input.startsAt), loaded.context.timezone);

  if (preview.hasConflict) {
    const alternatives: ConciergeOptionView[] = [];
    const altContext = await loadConciergeAlternativeDays(
      loaded.tenant.slug,
      dateKey,
      addDaysToDateKey(dateKey, 3),
      input.branchId
    );
    if (altContext) {
      const computed = computeAvailableSlots(altContext, {
        serviceId: input.serviceId,
        addonIds: input.addonIds,
        staffId: input.staffId ?? null,
        fromDate: dateKey,
        toDate: addDaysToDateKey(dateKey, 3),
      });
      const sameDay = computed?.days.find((day) => day.date === dateKey);
      const openSlots = sameDay?.slots.filter((slot) => slot.available) ?? [];
      for (const slot of openSlots.slice(0, 6)) {
        alternatives.push(slotOption(slot));
      }
    }

    return ok({
      ready: false,
      reasonCode: preview.reasonCode ?? "SLOT_TAKEN",
      message: preview.message ?? "That time slot is no longer available. Please choose another time.",
      alternatives,
    });
  }

  const serviceView = {
    id: service.id,
    name: service.name,
    category: service.category,
    description: service.description,
    durationMinutes: service.durationMinutes,
    duration: `${service.durationMinutes} min`,
    priceCents: service.priceCents,
    price: formatConciergePrice(service.priceCents),
    bookHref: `/${loaded.tenant.slug}/book?service=${encodeURIComponent(service.id)}`,
  };
  const staffViews = loaded.context.staff.map((member) => ({
    id: member.id,
    fullName: member.fullName,
    title: member.title,
  }));

  const summary = buildBookingDraftView(
    {
      business: {
        slug: loaded.tenant.slug,
        name: loaded.tenant.displayName?.trim() || loaded.tenant.name,
        about: loaded.tenant.about,
        phone: loaded.tenant.phone,
        email: loaded.tenant.email,
        address: loaded.tenant.address,
        hours: {
          monFri: loaded.tenant.hoursMonFri,
          sat: loaded.tenant.hoursSat,
          sun: loaded.tenant.hoursSun,
        },
        showHours: loaded.tenant.showOpeningHours,
        timezone: loaded.context.timezone,
        contactHref: `/${loaded.tenant.slug}/contact`,
        autoConfirm: loaded.context.rules.autoConfirm,
        cancellationPolicyNotes: loaded.context.rules.cancellationPolicyNotes ?? null,
      },
      services: [serviceView],
      staff: staffViews,
      branches: loaded.branches,
    },
    {
      serviceId: service.id,
      staffId: input.staffId ?? undefined,
      branchId: input.branchId,
      dateKey,
      startsAt: preview.startsAt,
    },
    {
      startsAt: preview.startsAt,
      endsAt: preview.endsAt,
      startTimeLabel: formatConciergeTimeLabel(preview.startsAt, loaded.context.timezone),
      endTimeLabel: formatConciergeTimeLabel(preview.endsAt, loaded.context.timezone),
      available: true,
      availableStaffIds: preview.assignedStaffId ? [preview.assignedStaffId] : [],
    },
    preview.assignedStaffId
  );

  if (!summary) {
    return fail("NOT_FOUND", "The selected service is no longer available.");
  }

  const enrichedSummary: ConciergeBookingDraftView = {
    ...summary,
    dateLabel: formatConciergeDateLabel(dateKey),
    totalDurationMinutes: preview.totalDurationMinutes,
    totalPriceCents: preview.totalPriceCents,
    totalPrice: formatConciergePrice(preview.totalPriceCents),
  };

  return ok({
    ready: true,
    summary: enrichedSummary,
    autoConfirm: loaded.context.rules.autoConfirm,
    cancellationPolicyNotes: loaded.context.rules.cancellationPolicyNotes ?? null,
    requiresContactFields: {
      name: !loaded.signedInContact?.name,
      email: !loaded.signedInContact?.email,
      phone: !loaded.signedInContact?.phone,
    },
  });
}

export async function confirmConciergeBooking(
  input: ConciergeConfirmBookingInput
): Promise<ActionResult<ConciergeBookingConfirmationView>> {
  const loaded = await loadConciergeConflictContext(input.slug, input.startsAt, input.branchId);
  if (!loaded) {
    return fail("NOT_FOUND", "This business storefront is unavailable.");
  }
  if (!loaded.tenant.aiConciergeEnabled) {
    return fail("INVALID_STATE", "The AI concierge is currently disabled for this business.");
  }
  if (!loaded.canBookOnline) {
    return fail(
      "INVALID_STATE",
      "Online booking is paused for this month. Please contact the business directly."
    );
  }

  const service = loaded.context.services.find((item) => item.id === input.serviceId);
  if (!service) {
    return fail("NOT_FOUND", "The selected service is no longer available.");
  }

  // signed-in account name and email take precedence; phone can still be supplied if missing on profile
  const mergedContact = {
    customerName: loaded.signedInContact?.name || input.customerName?.trim() || "",
    customerEmail: loaded.signedInContact?.email || input.customerEmail?.trim() || "",
    customerPhone: input.customerPhone?.trim() || loaded.signedInContact?.phone || "",
  };
  const checkedContact = conciergeContactValidationSchema.safeParse(mergedContact);
  if (!checkedContact.success) {
    return fail(
      "VALIDATION",
      "Please complete your contact details to confirm your booking.",
      fieldErrorsFrom(checkedContact.error.issues)
    );
  }

  const submitted = await submitPublicBookingData({
    slug: loaded.tenant.slug,
    serviceId: input.serviceId,
    extraServiceIds: [],
    packageIds: [],
    addonIds: input.addonIds,
    staffId: input.staffId ?? null,
    branchId: input.branchId,
    startsAt: input.startsAt,
    customerName: checkedContact.data.customerName,
    customerEmail: checkedContact.data.customerEmail,
    customerPhone: checkedContact.data.customerPhone,
    notes: input.notes || undefined,
  });

  if (!submitted.ok) {
    const flattenedErrors = submitted.error.fieldErrors
      ? Object.fromEntries(
          Object.entries(submitted.error.fieldErrors).map(([key, messages]) => [key, messages[0] ?? "Invalid value."])
        )
      : undefined;
    return fail(mapBookingErrorCode(submitted.error.code), submitted.error.message, flattenedErrors);
  }

  const created = submitted.data;
  const reference = created.appointmentId.slice(0, 8).toUpperCase();

  return ok({
    appointmentId: created.appointmentId,
    reference,
    status: created.status,
    serviceName: service.name,
    startsAt: created.startsAt,
    endsAt: created.endsAt,
    dateLabel: formatConciergeDateFromIso(created.startsAt, created.timezone),
    timeLabel: formatConciergeTimeLabel(created.startsAt, created.timezone),
    timezone: created.timezone,
    assignedStaffId: created.assignedStaffId,
    assignedStaffName: created.assignedStaffName,
    totalDurationMinutes: created.totalDurationMinutes,
    totalPriceCents: created.totalPriceCents,
    totalPrice: formatConciergePrice(created.totalPriceCents),
    autoConfirmed: created.autoConfirmed,
    checkInCode: created.status === "confirmed" ? created.appointmentId : null,
  });
}
