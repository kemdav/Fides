import { z } from "zod";
import { generatedTopicOf } from "../../lib/plans/catalog.ts";

// used by the form and the server, so both explain a mistake the same way

const code = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?$/, "Choose a valid plan.");

const limit = (max: number) =>
  z
    .number({ error: "Use a whole number, or leave it empty for unlimited." })
    .int("Use a whole number, or leave it empty for unlimited.")
    .min(1, "Use 1 or more, or leave it empty for unlimited.")
    .max(max, "That limit is too high.")
    .nullable();

export const planInput = z.strictObject({
  /** absent when creating a new plan */
  code: code.optional(),
  name: z.string().trim().min(1, "Enter a plan name.").max(60, "Keep the name under 60 characters."),
  price: z
    .number({ error: "Enter a monthly price above zero." })
    .positive("Enter a monthly price above zero.")
    .max(1000000, "That price is too high.")
    .multipleOf(0.01, "Use at most two decimals."),
  eyebrow: z.string().trim().max(40, "Keep the label under 40 characters."),
  description: z.string().trim().max(300, "Keep the description under 300 characters."),
  features: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(80, "Keep each feature under 80 characters.")
        .superRefine((line, ctx) => {
          const source = generatedTopicOf(line);
          if (source) ctx.addIssue({ code: "custom", message: `Remove “${line}”: the pricing page already shows ${source}.` });
        })
    )
    .max(20, "List 20 features or fewer."),
  staffLimit: limit(100000),
  branchLimit: limit(1000),
  appointmentLimit: limit(1000000),
  customDomain: z.boolean(),
  commissions: z.boolean(),
  inventory: z.boolean(),
});

export type PlanInput = z.infer<typeof planInput>;

export const planActiveInput = z.strictObject({ code, active: z.boolean() });
