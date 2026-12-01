import { z } from "zod";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const availabilityParamsSchema = z.object({
  slug: z.string().refine(isWorkspaceSlug),
});
