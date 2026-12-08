"use server";

import { revalidatePath } from "next/cache";
import { inquiryInput } from "@/features/inquiries/schema";
import { sendInquiry } from "@/features/inquiries/service";
import { deliverSoon } from "@/features/user-notifications/delivery";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { createClient } from "@/lib/supabase/server";
import { firstIssue } from "@/lib/validations/fields";

export type ContactFormState = {
  success: boolean;
  message?: string;
  error?: string;
};

const REFUSALS = {
  unavailable: "This business is not taking messages right now.",
  suspended: SUSPENDED_MESSAGE,
  offline: "This storefront is currently offline and not accepting inquiries.",
};

export async function submitContactForm(
  _prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  if (formData.get("website")) return { success: true, message: "Thanks for reaching out." };
  if (await limitByClient("storefront-contact", { limit: 5, windowMs: 10 * MINUTES })) {
    return { success: false, error: "Too many messages. Please wait a few minutes and try again." };
  }

  const field = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const parsed = inquiryInput.safeParse({
    slug: field("tenantSlug"),
    name: field("name"),
    email: field("email"),
    phone: field("phone"),
    topic: field("topic"),
    message: field("message"),
  });
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

  try {
    const outcome = await sendInquiry(await createClient(), parsed.data);
    if (outcome !== "sent") return { success: false, error: REFUSALS[outcome] };
  } catch (error) {
    logError("storefront.contact", error);
    return { success: false, error: "Your message could not be sent. Please try again." };
  }

  revalidatePath(`/${parsed.data.slug}/dashboard/inquiries`);
  deliverSoon();
  return {
    success: true,
    message: "Thank you for contacting us. We'll get back to you shortly.",
  };
}
