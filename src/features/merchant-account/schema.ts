import { z } from "zod";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { FILE_LIMITS } from "@/lib/registration/options";
import { staffPasswordSchema } from "@/lib/merchant/staff-password";
import { normalizeWebsitePhone } from "@/lib/website-phone";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const timezoneOptions = [
  { value: MANILA_TIMEZONE, label: "Asia/Manila (UTC+8)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+8)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+9)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (UTC+4)" },
  { value: "UTC", label: "UTC (UTC+0)" },
] as const;

const timezone = z.enum(timezoneOptions.map(({ value }) => value));
// optional, kept as +63 and ten digits like the website settings and customer sign-up phone fields
const phone = z.string().trim().max(40).transform(normalizeWebsitePhone)
  .refine((value) => !value || /^\+63[0-9]{10}$/.test(value), "Enter 10 digits after +63.");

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
  newPassword: z.string().max(1024).pipe(staffPasswordSchema),
  confirmPassword: z.string().min(1, "Confirm your new password.").max(1024),
}).refine(({ currentPassword, newPassword }) => currentPassword !== newPassword, {
  path: ["newPassword"],
  message: "Choose a password different from your current one.",
}).refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export const confirmAuthenticatorSchema = z.object({
  factorId: z.string().min(1).max(100),
  code: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6 digits shown in your app."),
});
export const disableAuthenticatorSchema = z.object({ currentPassword: z.string().min(1, "Enter your current password.").max(1024) });

export type EditableProfile = z.infer<typeof profileSchema>;
export type PasswordChange = z.infer<typeof passwordChangeSchema>;
