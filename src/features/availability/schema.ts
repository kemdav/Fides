import { z } from "zod";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const availabilityParamsSchema = z.object({
  slug: z.string().refine(isWorkspaceSlug),
});

export const scheduleFilterSchema = z.object({
  week: z.iso.date().optional().catch(undefined),
});

export type ScheduleFilter = z.infer<typeof scheduleFilterSchema>;
