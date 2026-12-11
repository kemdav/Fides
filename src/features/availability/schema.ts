import { z } from "zod";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const availabilityParamsSchema = z.object({
  slug: z.string().refine(isWorkspaceSlug),
});

export const scheduleFilterSchema = z.object({
  week: z.iso.date().optional().catch(undefined),
  staff: z.uuid().optional().catch(undefined),
});

export type ScheduleFilter = z.infer<typeof scheduleFilterSchema>;

const id = z.uuid();
const date = z.iso.date().refine((value) => value >= "1900-01-01" && value <= "9998-12-31");
const localDateTime = z.iso.datetime({ local: true })
  .refine((value) => !value.endsWith("Z") && date.safeParse(value.slice(0, 10)).success);
const shiftRange = z.object({ start: localDateTime, end: localDateTime });
const clockRange = z.object({ start: z.iso.time({ precision: -1 }), end: z.iso.time({ precision: -1 }) });
const workingDays = z.array(z.number().int().min(0).max(6)).max(7);
const timeOffFields = { staffId: id, startDate: date, endDate: date, reason: z.string().trim().max(200) };
export const WEEKLY_SHIFT_WEEKS = 12;
export const managementMutationSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("saveResource"),
    id: id.optional(),
    name: z.string().trim().min(1).max(80),
    type: z.enum(["room", "chair", "equipment", "vehicle", "other"]),
    capacity: z.number().int().min(1).max(2147483647),
    serviceIds: z.array(id).min(1).max(1000),
  }),
  z.object({ operation: z.literal("archiveResource"), id }),
  z.object({
    operation: z.literal("saveClosure"),
    id: id.optional(),
    startDate: date,
    endDate: date,
    startTime: z.iso.time({ precision: -1 }),
    endTime: z.iso.time({ precision: -1 }),
    allDay: z.boolean(),
    reason: z.string().trim().max(200),
    /** blocks one resource instead of the whole business */
    resourceId: id.optional(),
  }),
  z.object({ operation: z.literal("removeClosure"), id, resourceId: id.optional() }),
  z.object({
    operation: z.literal("saveShift"),
    id: id.optional(),
    staffId: id,
    range: shiftRange,
    breaks: z.array(shiftRange).max(100),
  }),
  z.object({
    operation: z.literal("saveWeeklyShift"),
    staffId: id,
    monday: date,
    days: workingDays,
    range: clockRange,
    breaks: z.array(clockRange).max(100),
    original: z.object({ range: clockRange, days: workingDays.min(1) }).optional(),
    repeat: z.boolean(),
  }),
  z.object({ operation: z.literal("addTimeOff"), ...timeOffFields }),
  z.object({ operation: z.literal("editTimeOff"), id, ...timeOffFields }),
]);

export type ManagementMutation = z.infer<typeof managementMutationSchema>;
