// a customer account is made only after the email address is proved with a code
import "server-only";
import { existingAccountId } from "@/features/customer-invites/service";
import { RegistrationEmailError, sendRegistrationCode, verifyRegistrationCode } from "@/lib/auth/registration-email";
import { logError } from "@/lib/log";
import { sendCustomerSignupCodeEmail } from "@/lib/mail/emails";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAccount, linkCustomer, readSignupBusiness } from "./queries";
import type { SignupDetails } from "./schema";

const CLOSED = "This business is not taking new accounts right now.";

/** the same answer whether or not the email has an account, so nobody can look addresses up */
export async function sendSignupCode(details: SignupDetails): Promise<ActionResult> {
  try {
    const business = await readSignupBusiness(createAdminClient(), details.slug);
    if (!business) return fail("INVALID_STATE", CLOSED);
    await sendRegistrationCode(details.email, (mail) => sendCustomerSignupCodeEmail({ ...mail, businessName: business.name }));
    return ok(undefined);
  } catch (error) {
    if (error instanceof RegistrationEmailError) return fail("VALIDATION", error.message);
    logError("signup.code", error);
    return fail("INTERNAL", "We couldn’t send the code. Please try again in a moment.");
  }
}

export async function createCustomerAccount(details: SignupDetails, code: string): Promise<ActionResult> {
  try {
    const admin = createAdminClient();
    const business = await readSignupBusiness(admin, details.slug);
    if (!business) return fail("INVALID_STATE", CLOSED);
    await verifyRegistrationCode(details.email, code);

    const created = await createAccount(admin, details);
    // an existing account is only added to this business by someone who knows its password
    const accountId = created === "exists" ? await existingAccountId(details.email, details.password) : created.id;
    if (!accountId) {
      return fail("CONFLICT", "This email already has a Fides account. Sign up with that account’s password to add it here, or reset the password first.");
    }
    await linkCustomer(admin, business.id, accountId, details);
    return ok(undefined);
  } catch (error) {
    if (error instanceof RegistrationEmailError) return fail("VALIDATION", error.message);
    logError("signup.account", error);
    return fail("INTERNAL", "Unable to create your account right now. Please try again.");
  }
}
