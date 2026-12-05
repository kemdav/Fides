// field rules shared by the merchant schemas
import { z } from "zod";

export const id = z.guid("That record could not be found.");

export const personName = z.string().trim().min(1, "Customer name is required.").max(120, "Names can be up to 120 characters.");

export const phone = z.string().trim().max(30, "Phone number is too long.");

export const optionalEmail = z.union([z.literal(""), z.string().trim().max(254).pipe(z.email("Enter a valid email address."))]);

export const notes = z.string().trim().max(1000, "Notes can be up to 1,000 characters.");

export const dateKey = z.iso.date("Choose a valid date.");

/** "14:30" or "2:30 PM" */
export const timeLabel = z
  .string()
  .trim()
  .regex(/^(?:(?:[01]?\d|2[0-3]):[0-5]\d|(?:0?[1-9]|1[0-2]):[0-5]\d\s*[AaPp][Mm])$/, "Choose a valid time.");

export const instant = z.iso.datetime({ offset: true, message: "Choose a valid time." });

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the details and try again.";
}
