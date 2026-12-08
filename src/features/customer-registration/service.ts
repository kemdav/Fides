import "server-only";

import { RegistrationEmailError, sendRegistrationCode, verifyRegistrationCode } from "@/lib/auth/registration-email";
import { canDeliverVerificationLinks } from "@/lib/mail/mailer";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { getStorefrontTenant } from "@/lib/storefront";
import { isSitePublic } from "@/lib/storefront/visibility";
import { createVerifiedCustomer } from "./queries";
import type { CustomerRegistrationEmailInput, CustomerRegistrationInput } from "./schema";

async function registrationIsOpen(slug: string): Promise<boolean> {
  const tenant = await getStorefrontTenant(slug);
  return Boolean(tenant && isSitePublic(tenant.status, tenant.isPublished));
}

export async function sendCustomerCode(input: CustomerRegistrationEmailInput): Promise<ActionResult<{ retryAt: number }>> {
  try {
    const tenant = await getStorefrontTenant(input.slug);
    if (!tenant || !isSitePublic(tenant.status, tenant.isPublished)) return fail("NOT_FOUND", "Registration is unavailable for this business.");
    if (!canDeliverVerificationLinks()) return fail("INTERNAL", "We can’t send a verification code right now. Try again later.");
    return ok(await sendRegistrationCode(input.email, {
      merchant: tenant.displayName?.trim() || tenant.name,
      logoUrl: tenant.logoUrl,
      logoInitials: tenant.logoInitials,
      typography: tenant.typography,
      colors: { brand: tenant.brandColor, secondary: tenant.secondaryColor, accent: tenant.accentColor },
    }));
  } catch (error) {
    return error instanceof RegistrationEmailError
      ? fail("INVALID_STATE", error.message)
      : fail("INTERNAL", "We couldn’t send your verification code. Try again.");
  }
}

export async function registerCustomer(input: CustomerRegistrationInput, code: string): Promise<ActionResult> {
  try {
    if (!(await registrationIsOpen(input.slug))) return fail("NOT_FOUND", "Registration is unavailable for this business.");
    await verifyRegistrationCode(input.email, code, "customer");
    const outcome = await createVerifiedCustomer(input);
    if (outcome === "created") return ok(undefined);
    if (outcome === "duplicate") return fail("CONFLICT", "An account already exists for this email. Sign in or reset your password.");
    return fail("INTERNAL", "We couldn’t create your account. Request a new code to try again, or contact the business for help with an existing customer record.");
  } catch (error) {
    return error instanceof RegistrationEmailError
      ? fail("VALIDATION", error.message, { code: error.message })
      : fail("INTERNAL", "We couldn’t create your account. Request a new code to try again.");
  }
}
