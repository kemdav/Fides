import { z } from "zod";
import { staffPasswordSchema } from "@/lib/merchant/staff-password";
import { REGISTRATION_CODE_LENGTH } from "@/lib/registration/options";
import { tenantSlugSchema } from "@/lib/validations/booking";
import { normalizeWebsitePhone } from "@/lib/website-phone";

export const customerRegistrationEmailSchema = z.object({
  slug: tenantSlugSchema,
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  acceptTerms: z.literal(true, { error: "Accept the Terms of Service and Privacy Policy to continue." }),
});

export const customerRegistrationSchema = customerRegistrationEmailSchema.extend({
  fullName: z.string().trim().min(1, "Enter your full name.").max(120, "Use 120 characters or fewer."),
  phone: z.string().max(40).transform(normalizeWebsitePhone)
    .refine((phone) => !phone || /^\+63[0-9]{10}$/.test(phone), "Enter a valid Philippine phone number."),
  password: staffPasswordSchema,
  confirmPassword: z.string().min(1, "Confirm your password."),
}).refine(({ password, confirmPassword }) => password === confirmPassword, {
  path: ["confirmPassword"], message: "Passwords do not match.",
});

export const customerRegistrationCodeSchema = z.string().trim().length(REGISTRATION_CODE_LENGTH)
  .regex(/^\d+$/, "Enter the six-digit code from your email.");

export type CustomerRegistrationInput = z.infer<typeof customerRegistrationSchema>;
export type CustomerRegistrationEmailInput = z.infer<typeof customerRegistrationEmailSchema>;
