import { z } from "zod";
import { id } from "../../lib/validations/fields.ts";

export const PAGE_SIZE = 20;
export const MAX_LOADED = 200;

export const audience = z.enum(["team", "customer"]);

export const scopeInput = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, "This business could not be found."),
  audience,
});

export const inboxInput = scopeInput.extend({ limit: z.number().int().min(1).max(MAX_LOADED).default(PAGE_SIZE) });

export const recordInput = scopeInput.extend({ id });

const topic = z.enum(["bookings", "visits", "inquiries", "reminders", "payments", "waitlist"]);

export const preferencesInput = scopeInput.extend({
  choices: z.array(z.object({ topic, inApp: z.boolean(), email: z.boolean() })).min(1).max(topic.options.length),
});

export const unsubscribeInput = z.object({ token: z.guid("This link is not valid."), topic });

export type UnsubscribeInput = z.infer<typeof unsubscribeInput>;
export type PreferencesInput = z.infer<typeof preferencesInput>;
export type Audience = z.infer<typeof audience>;
export type ScopeInput = z.infer<typeof scopeInput>;
export type InboxInput = z.input<typeof inboxInput>;
export type RecordInput = z.infer<typeof recordInput>;
