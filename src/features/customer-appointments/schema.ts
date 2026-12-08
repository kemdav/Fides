// what the browser may say about which booking it means
import { z } from "zod";
import { tenantSlugSchema } from "../../lib/validations/booking.ts";

/** an email link proves itself with its token. a signed-in customer names the booking and is checked */
export const bookingTargetSchema = z.union([
  z.strictObject({ slug: tenantSlugSchema, token: z.uuid() }),
  z.strictObject({ slug: tenantSlugSchema, appointmentId: z.uuid() }),
]);

export type BookingTarget = z.infer<typeof bookingTargetSchema>;

export const newTimeSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  /** what the screen showed, so a booking changed meanwhile is not moved blindly */
  expectedStart: z.iso.datetime({ offset: true }),
});

export type NewTime = z.infer<typeof newTimeSchema>;
