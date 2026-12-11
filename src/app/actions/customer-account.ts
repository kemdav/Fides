"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { customerPhotoSchema, customerProfileSchema, requireCustomer, updatePhoto, updateProfile, workspaceSchema } from "@/features/customer-account";
import { sessionIdSchema, signOutDevice, signOutOtherDevices } from "@/features/account-sessions";
import { confirmAuthenticatorSchema, disableAuthenticatorSchema } from "@/features/merchant-account/schema";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";
import { confirmAuthenticator, disableAuthenticator, startAuthenticatorSetup } from "@/features/merchant-account/service";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { codeForStatus, fail, fieldErrorsFrom, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";
import { passwordIsRight } from "@/lib/supabase/verify-password";
import { deleteOwnAccount } from "@/features/customer-privacy/service";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";

type Client = Awaited<ReturnType<typeof createClient>>;
type Context = Extract<Awaited<ReturnType<typeof requireCustomer>>, { ok: true }>["value"];

async function accountAction<T, R = null>(
  rawSlug: unknown,
  schema: z.ZodType<T>,
  raw: unknown,
  work: (client: Client, ctx: Context, input: T) => Promise<ActionResult<R>>,
): Promise<ActionResult<R>> {
  return safely<ActionResult<R>>("customer-account", fail("INTERNAL", "Could not complete the request. Try again."), async () => {
    const slug = workspaceSchema.safeParse(rawSlug);
    if (!slug.success) return fail("VALIDATION", "This business is unavailable.");
    const client = await createClient();
    const access = await requireCustomer(client, slug.data);
    if (!access.ok) return access;
    if (await limitByClient("customer-account", { limit: 20, windowMs: 15 * MINUTES }, access.value.userId)) {
      return fail("RATE_LIMITED", "Too many changes. Wait a few minutes and try again.");
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return fail("VALIDATION", "Check your input and try again.", fieldErrorsFrom(parsed.error.issues));
    const result = await work(client, access.value, parsed.data);
    // the sidebar name is read by the customer layout, so refresh the whole portal
    if (result.ok) revalidatePath(`/${access.value.workspace.slug}/customer`, "layout");
    return result;
  });
}

export async function updateCustomerProfileAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, customerProfileSchema, input, (client, ctx, values) => updateProfile(client, ctx, values));
}

export async function updateCustomerPhotoAction(slug: unknown, form: FormData): Promise<ActionResult<null>> {
  return accountAction(slug, customerPhotoSchema, form instanceof FormData ? form.get("photo") : null, (client, ctx, file) =>
    updatePhoto(client, ctx, file),
  );
}

const AUTHENTICATOR_LIMIT = { limit: 10, windowMs: 15 * MINUTES };
const tooMany = fail("RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");

// the authenticator rules (one factor, password check to turn off) are not tied to a role, so the merchant service is shared
export async function startCustomerAuthenticatorAction(slug: unknown): Promise<ActionResult<AuthenticatorSetup>> {
  return accountAction(slug, workspaceSchema, slug, async (client, ctx) => {
    if (await limitByClient("customer-account-authenticator", AUTHENTICATOR_LIMIT, ctx.userId)) return tooMany;
    return startAuthenticatorSetup(client, ctx.userId);
  });
}

export async function confirmCustomerAuthenticatorAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, confirmAuthenticatorSchema, input, async (client, ctx, values) => {
    if (await limitByClient("customer-account-authenticator", AUTHENTICATOR_LIMIT, ctx.userId)) return tooMany;
    return confirmAuthenticator(client, values.factorId, values.code);
  });
}

export async function disableCustomerAuthenticatorAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, disableAuthenticatorSchema, input, async (client, ctx, values) => {
    if (await limitByClient("customer-account-password", { limit: 5, windowMs: 15 * MINUTES }, ctx.userId)) return tooMany;
    return disableAuthenticator(client, ctx.userId, values.currentPassword);
  });
}

export async function signOutCustomerDeviceAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, sessionIdSchema, input, (client, _ctx, values) => signOutDevice(client, values.sessionId));
}

export async function signOutOtherCustomerDevicesAction(slug: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, workspaceSchema, slug, (client) => signOutOtherDevices(client));
}

const deleteAccountInput = z.object({ password: z.string().min(1, "Enter your password.").max(200) });

/** deletes the signed-in customer's login and their personal data at every business */
export async function deleteMyAccountAction(raw: unknown): Promise<ActionResult<{ message: string }>> {
  const parsed = deleteAccountInput.safeParse(raw);
  if (!parsed.success) return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Enter your password.");
  if (await limitByClient("customer-delete-account", { limit: 5, windowMs: 15 * MINUTES })) {
    return fail("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user?.email) return fail("UNAUTHENTICATED", "Your session has expired. Please log in again.");
    if (!(await passwordIsRight(user.email, parsed.data.password))) return fail("VALIDATION", "That password is not correct.", { password: "That password is not correct." });
    await deleteOwnAccount(user.id);
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    return ok({ message: "Your account was deleted." });
  } catch (error) {
    if (error instanceof ServiceError) return fail(codeForStatus(error.status), error.message);
    logError("customer.delete-account", error);
    return fail("INTERNAL", "Something went wrong. Please try again.");
  }
}
