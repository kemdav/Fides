import { z } from "zod";
import { dateKey, id, notes, optionalEmail, personName, phone, timeLabel } from "../../lib/validations/fields.ts";

/** what the screens call a status, and what the database stores */
const STATUS_BY_LABEL = {
  confirmed: "confirmed",
  "check in": "checked_in",
  "checked in": "checked_in",
  checked_in: "checked_in",
  "pending approval": "pending_approval",
  pending: "pending_approval",
  pending_approval: "pending_approval",
  "in service": "in_service",
  in_service: "in_service",
  completed: "completed",
  cancelled: "cancelled",
  canceled: "cancelled",
  rejected: "rejected",
  "no show": "no_show",
  no_show: "no_show",
} as const;

function isStatusLabel(value: string): value is keyof typeof STATUS_BY_LABEL {
  return Object.hasOwn(STATUS_BY_LABEL, value);
}

const statusLabel = z
  .string()
  .max(40)
  .transform((value, context) => {
    const key = value.trim().toLowerCase();
    if (isStatusLabel(key)) return STATUS_BY_LABEL[key];
    context.addIssue({ code: "custom", message: "That status is not recognised." });
    return z.NEVER;
  });

export const statusUpdateInput = z.object({
  appointmentId: id,
  newStatus: statusLabel,
  reason: z.string().trim().max(500, "The reason can be up to 500 characters.").optional(),
  tenantIdParam: id.optional(),
  expectedStatus: z.enum(["pending_approval", "confirmed", "checked_in", "in_service", "completed", "cancelled", "rejected", "no_show"]).optional(),
});

const optionalName = z.string().trim().max(150).optional();

export const bookingInput = z.object({
  customerName: personName,
  customerId: id.optional(),
  customerEmail: optionalEmail.optional(),
  customerPhone: phone.optional(),
  serviceName: optionalName,
  staffName: optionalName,
  serviceId: id.optional(),
  staffId: id.optional(),
  date: z.union([z.literal(""), dateKey]).optional(),
  time: z.union([z.literal(""), timeLabel]).optional(),
  source: z.enum(["online", "phone", "walk_in"]).default("phone"),
  notes: notes.optional(),
  // the database refuses a branch of another business
  branchId: id.optional(),
  tenantIdParam: id.optional(),
});
