import { z } from "zod";

export const ERASE_CONFIRMATION = "ERASE";

export const exportInput = z.object({ customerId: z.uuid(), format: z.enum(["json", "csv"]) });
export const eraseInput = z.object({
  customerId: z.uuid(),
  confirmation: z.literal(ERASE_CONFIRMATION, { error: `Type ${ERASE_CONFIRMATION} to confirm.` }),
});
