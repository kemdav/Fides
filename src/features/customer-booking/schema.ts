import { z } from "zod";
import { createPublicBookingInputSchema, tenantSlugSchema } from "@/lib/validations/booking";

export const customerBookingOptionsSchema = z.object({
  slug: tenantSlugSchema,
  branchId: z.uuid("Choose a valid branch.").optional(),
});

export const customerBookingSubmissionSchema = createPublicBookingInputSchema
  .omit({ customerName: true, customerEmail: true, customerPhone: true })
  .extend({
    customerPhone: z.string().trim().max(40).optional(),
  });

export type CustomerBookingOptionsInput = z.infer<typeof customerBookingOptionsSchema>;
export type CustomerBookingSubmissionInput = z.infer<typeof customerBookingSubmissionSchema>;
