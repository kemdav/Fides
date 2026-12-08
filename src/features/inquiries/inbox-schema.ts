import { z } from "zod";
import { INQUIRY_NOTE_MAX_LENGTH } from "./inbox-model.ts";

export const workspaceInquiryScopeInput = z.strictObject({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,80}$/, "Invalid workspace address."),
});

export const markInquiryNotificationsReadInput = z.strictObject({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,80}$/, "Invalid workspace address."),
  notificationIds: z.array(z.guid()).max(50).optional(),
});

export const storefrontInquiryInput = z.strictObject({
  tenantSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,80}$/, "Business not found."),
  name: z
    .string()
    .trim()
    .min(1, "Please fill in all required fields.")
    .max(120, "Name can be up to 120 characters."),
  email: z
    .string()
    .trim()
    .max(254, "Email address is too long.")
    .pipe(z.email("Please enter a valid email address.")),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .optional()
    .default(""),
  topic: z
    .string()
    .trim()
    .min(1, "Please fill in all required fields.")
    .max(150, "Topic can be up to 150 characters."),
  message: z
    .string()
    .trim()
    .min(1, "Please fill in all required fields.")
    .max(2000, "Message can be up to 2,000 characters."),
});

export type StorefrontInquiryInput = z.output<typeof storefrontInquiryInput>;

export const listInquiriesInput = z.strictObject({
  tenantId: z.guid(),
});

export const markInquiryReadInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
});

export const updateInquiryStatusInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
  status: z.enum(["Read", "Resolved"]),
});

export const saveInquiryNoteInput = z.strictObject({
  tenantId: z.guid(),
  inquiryId: z.guid(),
  note: z.string().max(INQUIRY_NOTE_MAX_LENGTH, `Notes can be up to ${INQUIRY_NOTE_MAX_LENGTH.toLocaleString()} characters.`),
});
