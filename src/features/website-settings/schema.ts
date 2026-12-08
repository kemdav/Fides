import { z } from "zod";

export const websiteVisibilitySchema = z.object({
  tenantId: z.uuid(),
  isPublished: z.boolean(),
});
