"use server";

import { revalidatePath } from "next/cache";
import { storefrontInquiryInput } from "@/features/inquiries/inbox-schema";
import { submitStorefrontInquiry } from "@/features/inquiries/inbox-service";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

export type ContactFormState = {
  success: boolean;
  message?: string;
  error?: string;
};

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function submitContactForm(
  _prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  if (readField(formData, "website")) return { success: true, message: "Thanks for reaching out." };
  if (await limitByClient("storefront-contact", { limit: 5, windowMs: 10 * MINUTES })) {
    return { success: false, error: "Too many messages. Please wait a few minutes and try again." };
  }

  const parsed = storefrontInquiryInput.safeParse({
    tenantSlug: readField(formData, "tenantSlug"),
    name: readField(formData, "name"),
    email: readField(formData, "email"),
    phone: readField(formData, "phone"),
    topic: readField(formData, "topic"),
    message: readField(formData, "message"),
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please fill in all required fields.",
    };
  }

  try {
    const result = await submitStorefrontInquiry(await createClient(), parsed.data);
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    revalidatePath(`/${result.value.slug}/dashboard/inquiries`);
    return {
      success: true,
      message: "Thank you for contacting us. We'll get back to you shortly.",
    };
  } catch (error) {
    logError("storefront.contact", error);
    return {
      success: false,
      error: "Your message could not be sent right now. Please try again.",
    };
  }
}
