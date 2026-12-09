import { z } from "zod";
import { getManilaTodayKey } from "@/lib/date-utils";
import { FILE_LIMITS } from "@/lib/registration/options";
import { normalizeWebsitePhone } from "@/lib/website-phone";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

// optional, kept as +63 and ten digits like the merchant account and customer sign-up phone fields
const phone = z.string().trim().max(40).transform(normalizeWebsitePhone)
  .refine((value) => !value || /^\+63[0-9]{10}$/.test(value), "Enter 10 digits after +63.");

const birthday = z.string().trim()
  .refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Choose a valid date.")
  // keys are yyyy-mm-dd, so they compare as text. the picker also stops at today, but the server must not rely on it
  .refine((value) => !value || value <= getManilaTodayKey(), "Choose a date that is not in the future.");

export const workspaceSchema = z.string().max(100).refine(isWorkspaceSlug);

export const customerProfileSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(120, "Use 120 characters or fewer."),
  phone,
  birthday,
  address: z.string().trim().max(200, "Use 200 characters or fewer."),
});

export const customerPhotoSchema = z.file().min(1).max(FILE_LIMITS.logoBytes).mime([...FILE_LIMITS.logoTypes]);

export const sessionIdSchema = z.object({ sessionId: z.uuid("Choose a device from the list.") });

export type CustomerProfileInput = z.infer<typeof customerProfileSchema>;
