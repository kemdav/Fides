// what an email says, built from the same words as the bell
import { z } from "zod";
import { toInboxItem } from "./model.ts";
import { audience } from "./schema.ts";

/** a send that failed this many times is given up on */
export const MAX_ATTEMPTS = 5;
export const DRAIN_LIMIT = 20;

export const delivery = z.object({
  id: z.string(),
  audience,
  type: z.string(),
  payload: z.unknown(),
  attempts: z.number(),
  destination: z.string().nullable(),
  recipient_name: z.string().nullable(),
  business_name: z.string(),
  business_slug: z.string(),
});

export type Delivery = z.infer<typeof delivery>;

export function wordsFor(row: Delivery): { title: string; description: string } {
  const { title, description } = toInboxItem(
    { id: row.id, type: row.type, payload: row.payload, read_at: null, created_at: new Date(0).toISOString() },
    row.audience,
  );
  return { title, description };
}

/** where the button in the email goes */
export function workspacePath(row: Pick<Delivery, "audience" | "business_slug">): string {
  return `/${row.business_slug}/${row.audience === "team" ? "dashboard" : "customer/dashboard"}`;
}
