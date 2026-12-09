import "server-only";

import { getBookingBootstrapData } from "@/lib/booking/queries";
import type { ActionResult, BookingBootstrapDto, PublicBookingResultDto } from "@/lib/booking/dtos";
import { submitPublicBookingData } from "@/lib/booking/submission";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { getStorefrontTenant } from "@/lib/storefront/queries";
import { isSitePublic } from "@/lib/storefront/visibility";
import { loadPublicBranches } from "@/features/branches/service";
import { createPublicBookingInputSchema } from "@/lib/validations/booking";
import type { CustomerBookingOptionsInput, CustomerBookingSubmissionInput } from "./schema";
import { findCustomerBookingIdentity } from "./queries";

export type CustomerBookingOptions = {
  bootstrap: BookingBootstrapDto;
  branches: Awaited<ReturnType<typeof loadPublicBranches>>;
  customer: { phone: string | null };
};

function fail<T>(
  code: Extract<ActionResult<T>, { ok: false }>["error"]["code"],
  message: string,
  fieldErrors?: Record<string, string[]>
): ActionResult<T> {
  return {
    ok: false,
    error: {
      code,
      message,
      ...(fieldErrors && Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
    },
  };
}

async function resolveCustomer(input: {
  slug: string;
  userId: string;
  fallbackName: string;
  fallbackEmail: string;
}): Promise<{
  tenantId: string;
  tenantSlug: string;
  customer: { fullName: string; email: string; phone: string | null };
  branches: CustomerBookingOptions["branches"];
} | null> {
  const tenant = await getStorefrontTenant(input.slug);
  if (!tenant || tenant.status !== "active" || !isSitePublic(tenant.status, tenant.isPublished)) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user || user.id !== input.userId) return null;

  const identity = await findCustomerBookingIdentity(
    supabase,
    tenant.id,
    input.userId
  );
  if (!identity) return null;

  const fullName = identity.full_name.trim() || input.fallbackName.trim();
  const email = identity.email?.trim() || input.fallbackEmail.trim();
  if (!fullName || !email) return null;

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    customer: { fullName, email, phone: identity.phone },
    branches: await loadPublicBranches(tenant.id),
  };
}

export async function getCustomerBookingOptions(
  input: CustomerBookingOptionsInput & {
    userId: string;
    fallbackName: string;
    fallbackEmail: string;
  }
): Promise<ActionResult<CustomerBookingOptions>> {
  try {
    const resolved = await resolveCustomer(input);
    if (!resolved) {
      return fail("UNAVAILABLE", "Sign in with an active customer account to book with this business.");
    }

    if (input.branchId && !resolved.branches.some((branch) => branch.id === input.branchId)) {
      return fail("VALIDATION_ERROR", "Choose an active branch.");
    }

    const branchId =
      input.branchId ??
      (resolved.branches.length === 1 ? resolved.branches[0]?.id ?? null : null);
    const bootstrap = await getBookingBootstrapData(
      resolved.tenantSlug,
      undefined,
      undefined,
      false,
      branchId
    );
    if (!bootstrap) return fail("UNAVAILABLE", "This business is not accepting online bookings.");

    return {
      ok: true,
      data: {
        bootstrap,
        branches: resolved.branches,
        customer: { phone: resolved.customer.phone },
      },
    };
  } catch (error) {
    logError("customer-booking.options", error);
    return fail("INTERNAL_ERROR", "Unable to load booking options. Please try again.");
  }
}

export async function createCustomerBooking(
  input: CustomerBookingSubmissionInput & {
    userId: string;
    fallbackName: string;
    fallbackEmail: string;
  }
): Promise<ActionResult<PublicBookingResultDto>> {
  try {
    const resolved = await resolveCustomer(input);
    if (!resolved) {
      return fail("UNAVAILABLE", "Sign in with an active customer account to book with this business.");
    }

    if (input.branchId && !resolved.branches.some((branch) => branch.id === input.branchId)) {
      return fail("VALIDATION_ERROR", "Choose an active branch.", { branchId: ["Choose an active branch."] });
    }
    if (resolved.branches.length > 1 && !input.branchId) {
      return fail("VALIDATION_ERROR", "Choose a branch.", { branchId: ["Choose a branch."] });
    }

    const customerPhone = input.customerPhone?.trim() || resolved.customer.phone?.trim() || "";
    if (!customerPhone) {
      return fail("VALIDATION_ERROR", "Add a phone number to continue.", {
        customerPhone: ["Enter a phone number."],
      });
    }

    const parsed = createPublicBookingInputSchema.safeParse({
      ...input,
      slug: resolved.tenantSlug,
      customerName: resolved.customer.fullName,
      customerEmail: resolved.customer.email,
      customerPhone,
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const [key, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
        if (Array.isArray(messages) && messages.length > 0) fieldErrors[key] = messages;
      }
      return fail(
        "VALIDATION_ERROR",
        "Please check your booking details and try again.",
        fieldErrors
      );
    }

    return submitPublicBookingData(parsed.data);
  } catch (error) {
    logError("customer-booking.submit", error);
    return fail("INTERNAL_ERROR", "Unable to submit your appointment. Please try again.");
  }
}
