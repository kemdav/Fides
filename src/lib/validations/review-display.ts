import { z } from "zod";

export const MAX_SELECTED_REVIEWS = 100;

export const reviewDisplaySchema = z.object({
  visible: z.boolean().default(true),
  selection: z.enum(["all", "selected"]).default("all"),
  reviewIds: z.array(z.string().min(1).max(120)).max(MAX_SELECTED_REVIEWS).default([])
    .transform((ids) => ids.filter((id) => !/^demo-review-\d+$/.test(id))),
  sort: z.enum(["newest", "oldest", "highest", "lowest", "manual"]).default("newest"),
  layout: z.enum(["grid", "list"]).default("grid"),
});

export type ReviewDisplay = z.infer<typeof reviewDisplaySchema>;

export const defaultReviewDisplay = reviewDisplaySchema.parse({});

export function readReviewDisplay(value: unknown): ReviewDisplay {
  const result = reviewDisplaySchema.safeParse(value);
  return result.success ? result.data : defaultReviewDisplay;
}
