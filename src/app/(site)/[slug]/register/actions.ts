"use server";

import { registerCustomer, sendCustomerCode } from "@/features/customer-registration";
import { customerRegistrationCodeSchema, customerRegistrationEmailSchema, customerRegistrationSchema } from "@/features/customer-registration/schema";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";
import type { ActionResult } from "@/lib/result";

// public registration is gated by the storefront and only links records after email verification
export async function sendCustomerRegistrationCode(raw: unknown): Promise<ActionResult<{ retryAt: number }>> {
  if (await limitByClient("customer-registration-send", { limit: 8, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many requests. Try again later.");
  }
  const input = customerRegistrationEmailSchema.safeParse(raw);
  if (!input.success) return fail("VALIDATION", "Check your details and try again.", fieldErrorsFrom(input.error.issues));
  return sendCustomerCode(input.data);
}

export async function completeCustomerRegistration(raw: unknown, rawCode: unknown): Promise<ActionResult> {
  if (await limitByClient("customer-registration-verify", { limit: 20, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Try again later.");
  }
  const input = customerRegistrationSchema.safeParse(raw);
  if (!input.success) return fail("VALIDATION", "Check your details and try again.", fieldErrorsFrom(input.error.issues));
  const code = customerRegistrationCodeSchema.safeParse(rawCode);
  if (!code.success) return fail("VALIDATION", "Enter the six-digit code from your email.", { code: "Enter the six-digit code from your email." });
  return registerCustomer(input.data, code.data);
}
