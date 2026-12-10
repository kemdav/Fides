import { z } from "zod";

/** the workspace slug and payment id a receipt address carries */
export const receiptParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  paymentId: z.guid(),
});

/** ?payment= or ?booking= on the receipts page opens that receipt. anything malformed is ignored */
export const receiptOpenSchema = z.object({
  payment: z.guid().optional().catch(undefined),
  booking: z.guid().optional().catch(undefined),
});

export type ReceiptOpen = z.infer<typeof receiptOpenSchema>;
