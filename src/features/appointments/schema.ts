import { z } from "zod";

const filters = {
  tenantId: z.guid(),
  /** one staff member's schedule */
  staffId: z.guid().nullable(),
  query: z.string().max(80),
  status: z.enum(["All", "Confirmed", "Pending approval", "Check In"]),
};

export const appointmentPageInput = z.strictObject({
  ...filters,
  when: z.enum(["upcoming", "past", "all"]),
  page: z.number().int().min(1).max(100000),
});

export const appointmentCalendarInput = z.strictObject({ ...filters, from: z.iso.datetime(), to: z.iso.datetime() });
