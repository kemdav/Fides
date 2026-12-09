// what a customer types to make an account
import { z } from "zod";
import { tenantSlugSchema } from "../../lib/validations/booking.ts";

export const signupDetailsSchema = z
  .object({
    slug: tenantSlugSchema,
    fullName: z.string().trim().min(2, "Enter your full name.").max(120, "That name is too long."),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)),
    // the same rules as accepting an invitation
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(72, "Use 72 characters or fewer.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((value) => value.password === value.confirmPassword, { message: "Passwords do not match.", path: ["confirmPassword"] });

export const signupCodeSchema = z.string().regex(/^\d{6}$/, "Enter the six-digit code from your email.");

export type SignupDetails = z.infer<typeof signupDetailsSchema>;
export type SignupInput = z.input<typeof signupDetailsSchema>;
