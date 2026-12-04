import { z } from "zod";
import { businessFieldKeys } from "./fields";

export const linkToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "This link is not valid.");

const receipt = z.strictObject({
  path: z.string().regex(/^staged\/[0-9a-f-]{36}\/[a-z_]+$/),
  name: z.string().min(1).max(255),
});

export const submitUpdateInput = z.strictObject({
  token: linkToken,
  documents: z.record(z.string().regex(/^[a-z][a-z0-9_]{1,59}$/), receipt),
  business: z.partialRecord(z.enum(businessFieldKeys), z.string().max(200)).default({}),
});

export const newLinkInput = z.strictObject({ token: linkToken });
