import { z } from "zod";

export const invalidCheckInCodeMessage = "This check-in code is invalid. Copy the full code from Appointment Details and try again.";

export const checkInCodeSchema = z.string().trim().toLowerCase().uuid();

export const checkInSchema = z.object({
  tenantId: z.uuid(),
  code: checkInCodeSchema,
});

export const checkInSyncBatchSize = 50;

export const checkInSyncEntrySchema = z.object({
  tenantId: z.uuid(),
  appointmentId: checkInCodeSchema,
});

export const checkInSyncSchema = z.object({
  entries: z.array(checkInSyncEntrySchema).min(1).max(checkInSyncBatchSize),
});

export type CheckInSyncEntry = z.infer<typeof checkInSyncEntrySchema>;

export type CheckInSyncResult = CheckInSyncEntry & (
  | { success: true }
  | { success: false; retry: boolean; error: string }
);
