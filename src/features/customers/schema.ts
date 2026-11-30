import { z } from "zod";

export const customerPageInput = z.strictObject({
  tenantId: z.guid(),
  query: z.string().max(80),
  filter: z.enum(["all", "registered", "walk_in", "invite_sent", "invite_not_sent", "invite_expired", "archived"]),
  page: z.number().int().min(1).max(100000),
});
