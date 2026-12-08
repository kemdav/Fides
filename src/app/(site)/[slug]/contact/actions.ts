"use server";

import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { isTenantOpen, SUSPENDED_MESSAGE } from "@/lib/merchant/tenant-status";
import { isSitePublic } from "@/lib/storefront/visibility";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ContactFormState = {
  success: boolean;
  message?: string;
  error?: string;
};

type GenericSupabaseClient = {
  from: (table: string) => {
    insert: (values: Record<string, unknown>) => Promise<{
      error: { message: string } | null;
    }>;
  };
};

export async function submitContactForm(
  _prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  const name = formData.get("name")?.toString().trim() ?? "";
  const email = formData.get("email")?.toString().trim() ?? "";
  const phone = formData.get("phone")?.toString().trim() || null;
  const topic = formData.get("topic")?.toString().trim() ?? "";
  const message = formData.get("message")?.toString().trim() ?? "";
  const tenantSlug = formData.get("tenantSlug")?.toString().trim();
  let tenantId = formData.get("tenantId")?.toString().trim() || null;

  if (formData.get("website")?.toString()) return { success: true, message: "Thanks for reaching out." };
  if (await limitByClient("storefront-contact", { limit: 5, windowMs: 10 * MINUTES })) {
    return { success: false, error: "Too many messages. Please wait a few minutes and try again." };
  }

  if (!name || !email || !topic || !message) {
    return {
      success: false,
      error: "Please fill in all required fields.",
    };
  }

  const supabase = await createClient();
  const reader = getAdminClient() ?? supabase;

  if (tenantId) {
    if (!(await isTenantOpen(reader, tenantId))) {
      return {
        success: false,
        error: SUSPENDED_MESSAGE,
      };
    }
  } else if (tenantSlug) {
    const { data: tenant } = await reader
      .from("tenants")
      .select("id, status")
      .eq("slug", tenantSlug)
      .maybeSingle();

    if (!tenant || tenant.status !== "active") {
      return {
        success: false,
        error: tenant?.status === "suspended" ? SUSPENDED_MESSAGE : "Business not found.",
      };
    }
    tenantId = tenant.id;
  }

  if (tenantId) {
    const { data: settings } = await reader
      .from("tenant_settings")
      .select("is_published")
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (!isSitePublic("active", settings?.is_published)) {
      const teamAccess = await resolveTenantAccess(supabase, tenantId);
      if (!teamAccess) {
        return {
          success: false,
          error: "This storefront is currently offline and not accepting inquiries.",
        };
      }
    }
  }

  const genericClient = supabase as unknown as GenericSupabaseClient;
  const { error } = await genericClient.from("inquiries").insert({
    tenant_id: tenantId,
    name,
    email,
    phone,
    topic,
    message,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  return {
    success: true,
    message: "Thank you for contacting us. We'll get back to you shortly.",
  };
}
