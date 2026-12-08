import { z } from "zod";
import { tenantSlugSchema } from "@/lib/validations/booking";

export const customerNotificationReadSchema = z.object({
  slug: tenantSlugSchema,
  notificationIds: z.array(z.uuid()).min(1).max(100).optional(),
});

export type CustomerNotificationReadInput = z.infer<typeof customerNotificationReadSchema>;
