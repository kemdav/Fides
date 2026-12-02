import { z } from "zod";
import { registrationPasswordRules } from "@/lib/registration/schema";

export const profileInput = z.strictObject({
  displayName: z.string().trim().min(2, "Enter your name.").max(80, "Use 80 characters or fewer."),
});

export const passwordInput = z
  .strictObject({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    newPassword: z
      .string()
      .max(200, "Use 200 characters or fewer.")
      .refine((value) => registrationPasswordRules.every((rule) => rule.passes(value)), "Use 8 or more characters with an uppercase letter, a number and a special character."),
    confirmPassword: z.string().max(200),
  })
  .refine((input) => input.newPassword === input.confirmPassword, { path: ["confirmPassword"], message: "The passwords do not match." })
  .refine((input) => input.newPassword !== input.currentPassword, { path: ["newPassword"], message: "Choose a password you are not using now." });
