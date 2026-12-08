import { z } from "zod";

/** the same lengths the table enforces */
export const inquiryInput = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/, "This business could not be found."),
  name: z.string().trim().min(1, "Please fill in all required fields.").max(120, "Names can be up to 120 characters."),
  email: z.string().trim().max(254).pipe(z.email("Enter a valid email address.")),
  phone: z.string().trim().max(30, "Phone number is too long."),
  topic: z.string().trim().min(1, "Please fill in all required fields.").max(150),
  message: z.string().trim().min(1, "Please fill in all required fields.").max(2000, "Messages can be up to 2,000 characters."),
});

export type InquiryInput = z.infer<typeof inquiryInput>;
