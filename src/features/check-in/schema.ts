import { z } from "zod";

export const invalidCheckInCodeMessage = "This check-in code is invalid. Copy the full code from Appointment Details and try again.";

export const checkInCodeSchema = z.string().trim().toLowerCase().uuid();

export const checkInSchema = z.object({
  tenantId: z.uuid(),
  code: checkInCodeSchema,
});
