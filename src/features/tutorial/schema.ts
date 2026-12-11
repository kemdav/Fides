import { z } from "zod";
import { MERCHANT_TOUR_KEYS, TOUR_KEYS, TOUR_STATUSES } from "./model.ts";

export const saveTourProgressInput = z.object({
  expectedProfileId: z.guid(),
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/, "Business not found."),
  tour: z.enum(TOUR_KEYS),
  status: z.enum(TOUR_STATUSES),
  step: z.number().int().min(0).max(9),
});

export type SaveTourProgressInput = z.infer<typeof saveTourProgressInput>;

export const saveMerchantTourProgressInput = z.object({
  tenantId: z.guid("Business not found."),
  tour: z.enum(MERCHANT_TOUR_KEYS),
  status: z.enum(TOUR_STATUSES),
  step: z.number().int().min(0).max(9),
});

export type SaveMerchantTourProgressInput = z.infer<typeof saveMerchantTourProgressInput>;
