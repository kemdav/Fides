import { z } from "zod";

const TENANT_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function uniqueUuidArray(max: number, invalidMessage: string, maxMessage: string) {
  return z
    .array(z.uuid(invalidMessage))
    .max(max, maxMessage)
    .transform((items) => Array.from(new Set(items)));
}

export const CONCIERGE_MAX_HISTORY_TURNS = 16;
export const CONCIERGE_MAX_MESSAGE_LENGTH = 600;
export const CONCIERGE_MAX_REPLY_LENGTH = 800;

export const conciergeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Business address is required.")
  .max(63, "Business address is too long.")
  .regex(TENANT_SLUG_REGEX, "Invalid business address.");

export const conciergeDateKeySchema = z
  .string()
  .trim()
  .refine(isValidDateKey, "Enter a valid calendar date (YYYY-MM-DD).");

export const conciergeStaffSelectionSchema = z
  .union([z.literal("any"), z.uuid("Invalid staff member identifier.")])
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "any" ? null : value));

export const conciergeDraftSnapshotSchema = z.strictObject({
  serviceId: z.uuid("Invalid service identifier."),
  staffId: z.union([z.literal("any"), z.uuid("Invalid staff identifier.")]).optional(),
  branchId: z.uuid("Invalid branch identifier.").optional(),
  dateKey: conciergeDateKeySchema,
  startsAt: z.iso.datetime({ offset: true, message: "Invalid appointment time." }),
});

export const conciergeDraftStateSchema = z.strictObject({
  serviceId: z.uuid("Invalid service identifier.").optional(),
  staffId: z.union([z.literal("any"), z.uuid("Invalid staff identifier.")]).optional(),
  branchId: z.uuid("Invalid branch identifier.").optional(),
  dateKey: conciergeDateKeySchema.optional(),
  startsAt: z.iso.datetime({ offset: true, message: "Invalid appointment time." }).optional(),
  previous: conciergeDraftSnapshotSchema.optional(),
});

export const conciergeHistoryTurnSchema = z.strictObject({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(1000),
});

export const conciergeContextInputSchema = z.strictObject({
  slug: conciergeSlugSchema,
  branchId: z.uuid("Choose a valid branch.").optional(),
});

export type ConciergeContextInput = z.infer<typeof conciergeContextInputSchema>;

export const conciergeChatInputSchema = z
  .strictObject({
    slug: conciergeSlugSchema,
    message: z
      .string()
      .trim()
      .min(1, "Enter a message.")
      .max(CONCIERGE_MAX_MESSAGE_LENGTH, "Message is too long.")
      .optional(),
    optionId: z.string().trim().min(1).max(120).optional(),
    history: z
      .array(conciergeHistoryTurnSchema)
      .max(CONCIERGE_MAX_HISTORY_TURNS, "Conversation history limit exceeded.")
      .default([]),
    draft: conciergeDraftStateSchema.default({}),
  })
  .superRefine((value, ctx) => {
    if (!value.message && !value.optionId) {
      ctx.addIssue({
        code: "custom",
        path: ["message"],
        message: "Send a message or choose an option.",
      });
    }
  });

export type ConciergeChatInput = z.infer<typeof conciergeChatInputSchema>;

export const conciergePreviewBookingInputSchema = z.strictObject({
  slug: conciergeSlugSchema,
  serviceId: z.uuid("Choose a valid service."),
  addonIds: uniqueUuidArray(20, "Invalid add-on identifier.", "Too many add-ons selected.").default([]),
  staffId: conciergeStaffSelectionSchema,
  branchId: z.uuid("Choose a valid branch.").optional(),
  startsAt: z.iso.datetime({ offset: true, message: "Choose a valid appointment time." }),
});

export type ConciergePreviewBookingInput = z.infer<typeof conciergePreviewBookingInputSchema>;

export const conciergeConfirmBookingInputSchema = z.strictObject({
  slug: conciergeSlugSchema,
  serviceId: z.uuid("Choose a valid service."),
  addonIds: uniqueUuidArray(20, "Invalid add-on identifier.", "Too many add-ons selected.").default([]),
  staffId: conciergeStaffSelectionSchema,
  branchId: z.uuid("Choose a valid branch.").optional(),
  startsAt: z.iso.datetime({ offset: true, message: "Choose a valid appointment time." }),
  customerName: z.string().trim().max(120, "Full name is too long.").optional(),
  customerEmail: z.string().trim().max(200, "Email address is too long.").optional(),
  customerPhone: z.string().trim().max(30, "Phone number is too long.").optional(),
  notes: z.string().trim().max(500, "Notes can be up to 500 characters.").optional(),
});

export type ConciergeConfirmBookingInput = z.infer<typeof conciergeConfirmBookingInputSchema>;

export const conciergeContactValidationSchema = z.strictObject({
  customerName: z.string().trim().min(1, "Full name is required.").max(120),
  customerEmail: z.string().trim().max(200).pipe(z.email("Enter a valid email address.")),
  customerPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(30, "Phone number is too long.")
    .regex(/^[0-9+() .-]+$/, "Enter a valid phone number."),
});

export const CONCIERGE_AI_INTENTS = [
  "book",
  "services",
  "service_detail",
  "hours",
  "location",
  "contact",
  "about",
  "cancel_or_reschedule",
  "edit_draft",
  "confirm_draft",
  "general",
] as const;

export type ConciergeAiIntent = (typeof CONCIERGE_AI_INTENTS)[number];

/** Strict parser for JSON returned by Gemini so unverified LLM payloads are never trusted. */
export const geminiConciergeOutputSchema = z.strictObject({
  reply: z.string().trim().min(1).max(CONCIERGE_MAX_REPLY_LENGTH),
  intent: z.enum(CONCIERGE_AI_INTENTS),
  serviceId: z.string().trim().min(1).max(80).nullable().optional(),
  dateKey: z.string().trim().regex(DATE_KEY_REGEX).nullable().optional(),
  preferredTime: z.string().trim().min(1).max(40).nullable().optional(),
  staffId: z.string().trim().min(1).max(80).nullable().optional(),
  editField: z.enum(["service", "date", "time", "staff"]).nullable().optional(),
});

export type GeminiConciergeOutput = z.infer<typeof geminiConciergeOutputSchema>;
