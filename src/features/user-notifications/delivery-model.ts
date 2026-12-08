// what an email says, built from the same words as the bell
import { z } from "zod";
import { toInboxItem } from "./model.ts";
import { audience } from "./schema.ts";

/** a send that failed this many times is given up on */
export const MAX_ATTEMPTS = 5;
export const DRAIN_LIMIT = 20;

export const delivery = z.object({
  id: z.string(),
  tenant_id: z.string(),
  audience,
  type: z.string(),
  payload: z.unknown(),
  attempts: z.number(),
  destination: z.string().nullable(),
  recipient_name: z.string().nullable(),
  business_name: z.string(),
  business_slug: z.string(),
  /** booked without an account */
  guest: z.boolean(),
});

export type Delivery = z.infer<typeof delivery>;

export const unsubscribeLink = z.object({ token: z.string(), topic: z.string() });

export type UnsubscribeLink = z.infer<typeof unsubscribeLink>;

/** the page a person opens, and the address a mail app posts to in one click */
export function unsubscribeUrls(siteUrl: string, link: UnsubscribeLink): { page: string; oneClick: string } {
  const site = siteUrl.replace(/\/$/, "");
  const query = new URLSearchParams({ token: link.token, topic: link.topic }).toString();
  return { page: `${site}/unsubscribe?${query}`, oneClick: `${site}/api/unsubscribe?${query}` };
}

export function appointmentIdOf(payload: unknown): string | null {
  const parsed = z.object({ appointmentId: z.guid() }).safeParse(payload);
  return parsed.success ? parsed.data.appointmentId : null;
}

export function wordsFor(row: Delivery): { title: string; description: string } {
  const { title, description } = toInboxItem(
    { id: row.id, type: row.type, payload: row.payload, read_at: null, created_at: new Date(0).toISOString() },
    row.audience,
  );
  return { title, description };
}

/** where the button in the email goes. a guest has nothing to sign in to */
export function workspacePath(row: Pick<Delivery, "audience" | "business_slug" | "guest">): string {
  if (row.guest) return `/${row.business_slug}`;
  return `/${row.business_slug}/${row.audience === "team" ? "dashboard" : "customer/dashboard"}`;
}
