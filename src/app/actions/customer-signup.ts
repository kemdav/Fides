"use server";

import { redirect } from "next/navigation";
import { signupCodeSchema, signupDetailsSchema } from "@/features/customer-signup/schema";
import type { SignupDetails, SignupInput } from "@/features/customer-signup/schema";
import { createCustomerAccount, sendSignupCode } from "@/features/customer-signup/service";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

async function read(input: SignupInput, limit: string): Promise<ActionResult<SignupDetails>> {
  const parsed = signupDetailsSchema.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", "Please check the highlighted fields.", fieldErrorsFrom(parsed.error.issues));
  if (
    await limitByClient(`${limit}-ip`, { limit: 10, windowMs: 15 * MINUTES }) ||
    await limitByClient(limit, { limit: 8, windowMs: 15 * MINUTES }, parsed.data.email)
  ) {
    return fail("RATE_LIMITED", "Too many attempts. Please try again later.");
  }
  return { ok: true, value: parsed.data };
}

export async function requestSignupCodeAction(input: SignupInput): Promise<ActionResult> {
  const details = await read(input, "customer-signup-code");
  return details.ok ? sendSignupCode(details.value) : details;
}

/** makes the account, signs in and opens the portal */
export async function confirmSignupAction(input: SignupInput, code: string): Promise<ActionResult> {
  const details = await read(input, "customer-signup");
  if (!details.ok) return details;
  const parsedCode = signupCodeSchema.safeParse(code);
  if (!parsedCode.success) return fail("VALIDATION", "Enter the six-digit code from your email.");

  const created = await createCustomerAccount(details.value, parsedCode.data);
  if (!created.ok) return created;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: details.value.email, password: details.value.password });
  if (error) return fail("INTERNAL", "Your account is ready. Sign in to continue.");
  redirect(`/${details.value.slug}/customer/dashboard`);
}
