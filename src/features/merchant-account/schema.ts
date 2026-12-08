import { z } from "zod";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { FILE_LIMITS } from "@/lib/registration/options";
import { registrationPasswordRules } from "@/lib/registration/schema";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const timezoneOptions = [
  { value: MANILA_TIMEZONE, label: "Asia/Manila (UTC+8)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+8)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+9)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC+4)" },
  { value: "UTC", label: "UTC (UTC+0)" },
] as const;

const timezone = z.enum(timezoneOptions.map(({ value }) => value));
const phone = z.string().trim().max(32).refine((value) => {
  const digits = value.replace(/\D/g, "").length;
  return !value || (/^\+?[\d ()-]+$/.test(value) && digits >= 7 && digits <= 15);
}, "Enter a phone number with 7 to 15 digits.");

export const workspaceSchema = z.string().max(100).refine(isWorkspaceSlug);
export const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(120, "Use 120 characters or fewer."),
  phone,
  timezone,
});
export const profileMetadataSchema = z.object({
  name: profileSchema.shape.name.optional().catch(undefined),
  phone: phone.catch(""),
  timezone: timezone.catch(MANILA_TIMEZONE),
}).catch({ phone: "", timezone: MANILA_TIMEZONE });

export const photoSchema = z.file().min(1).max(FILE_LIMITS.logoBytes).mime([...FILE_LIMITS.logoTypes]);

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(1024),
  newPassword: z.string().max(1024).refine(
    (value) => registrationPasswordRules.every((rule) => rule.passes(value)),
    "Your new password must meet the requirements below.",
  ),
  confirmPassword: z.string().min(1, "Confirm your new password.").max(1024),
}).refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
  path: ["newPassword"],
  message: "Choose a password different from your current one.",
}).refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export type EditableProfile = z.infer<typeof profileSchema>;
export type PasswordChange = z.infer<typeof passwordChangeSchema>;
