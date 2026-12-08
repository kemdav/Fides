import { z } from "zod";
import { dateKey, id, instant, notes, optionalEmail, personName, phone, timeLabel } from "../../lib/validations/fields.ts";

const requiredPhone = phone.min(1, "Customer name and contact number are required.");
const optionalTenant = id.optional();

export const workspaceInput = optionalTenant;

export const assignableSlotsInput = z.object({
  tenantId: optionalTenant,
  staffId: id,
  date: dateKey,
  durationMinutes: z.number().int().min(1).max(1440),
  serviceBufferMinutes: z.number().int().min(0).max(480).optional(),
});

export const walkInInput = z.object({
  tenantId: optionalTenant,
  customerName: personName,
  customerEmail: optionalEmail.optional(),
  customerPhone: requiredPhone,
  serviceId: id,
  staffId: z.union([z.literal("any"), id]),
  date: z.union([z.literal(""), dateKey]),
  time: timeLabel,
  notes: notes.optional(),
});

export const waitlistInput = z.object({
  tenantId: optionalTenant,
  customerName: personName,
  customerEmail: optionalEmail.optional(),
  customerPhone: requiredPhone,
  serviceId: id.nullish(),
  staffId: z.union([z.literal("any"), id]).nullish(),
  notes: notes.optional(),
});

export const waitlistStatusInput = z.object({
  tenantId: optionalTenant,
  entryId: id,
  status: z.enum(["notified", "cancelled", "expired"]),
});

export const convertEntryInput = z
  .object({
    tenantId: optionalTenant,
    waitlistEntryId: id,
    staffId: id,
    startsAt: instant,
    endsAt: instant,
    notes: notes.optional(),
    notifyCustomer: z.boolean().optional(),
  })
  .refine((value) => Date.parse(value.endsAt) > Date.parse(value.startsAt), "The end time must be after the start time.");
