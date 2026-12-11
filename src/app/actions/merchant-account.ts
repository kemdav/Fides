"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { sessionIdSchema, signOutDevice, signOutOtherDevices } from "@/features/account-sessions";
import { confirmAuthenticatorSchema, disableAuthenticatorSchema, passwordChangeSchema, photoSchema, profileSchema, workspaceSchema } from "@/features/merchant-account/schema";
import type { AuthenticatorSetup } from "@/features/merchant-account/service";
import { changePassword, confirmAuthenticatorWithCodes, disableAuthenticator, renewRecoveryCodes, startAuthenticatorSetup, requireAccount, updatePhoto, updateProfile } from "@/features/merchant-account/service";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";

async function accountAction<T, R = null>(
  rawSlug: unknown,
  schema: z.ZodType<T>,
  raw: unknown,
  work: (client: Awaited<ReturnType<typeof createClient>>, input: T, userId: string) => Promise<ActionResult<R>>,
): Promise<ActionResult<R>> {
  return safely<ActionResult<R>>("merchant-account", fail("INTERNAL", "Could not complete the request. Try again."), async () => {
    const slug = workspaceSchema.safeParse(rawSlug);
    if (!slug.success) return fail("VALIDATION", "Workspace unavailable.");
    const client = await createClient();
    const access = await requireAccount(client, slug.data);
    if (!access.ok) return access;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return fail("VALIDATION", "Check your input and try again.", fieldErrorsFrom(parsed.error.issues));
    }
    const result = await work(client, parsed.data, access.value.userId);
    // the name and photo also show in the sidebar of every workspace page
    if (result.ok) revalidatePath(`/${access.value.workspace.slug}/dashboard`, "layout");
    return result;
  });
}

export async function updateAccountProfileAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, profileSchema, input, updateProfile);
}

export async function updateAccountPhotoAction(slug: unknown, form: FormData): Promise<ActionResult<null>> {
  return accountAction(slug, photoSchema, form instanceof FormData ? form.get("photo") : null, (client, file, userId) =>
    updatePhoto(client, userId, file),
  );
}

export async function changeAccountPasswordAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, passwordChangeSchema, input, async (client, values, userId) => {
    if (await limitByClient("merchant-account-password", { limit: 5, windowMs: 15 * MINUTES }, userId)) {
      return fail("RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");
    }
    return changePassword(client, userId, values);
  });
}

export async function signOutAccountDevicesAction(slug: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, workspaceSchema, slug, (client) => signOutOtherDevices(client));
}

export async function signOutAccountDeviceAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, sessionIdSchema, input, (client, values) => signOutDevice(client, values.sessionId));
}

const AUTHENTICATOR_LIMIT = { limit: 10, windowMs: 15 * MINUTES };
const tooMany = fail("RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");

export async function startAuthenticatorAction(slug: unknown): Promise<ActionResult<AuthenticatorSetup>> {
  return accountAction(slug, workspaceSchema, slug, async (client, _slug, userId) => {
    if (await limitByClient("merchant-account-authenticator", AUTHENTICATOR_LIMIT, userId)) return tooMany;
    return startAuthenticatorSetup(client, userId);
  });
}

export async function confirmAuthenticatorAction(slug: unknown, input: unknown): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return accountAction(slug, confirmAuthenticatorSchema, input, async (client, values, userId) => {
    if (await limitByClient("merchant-account-authenticator", AUTHENTICATOR_LIMIT, userId)) return tooMany;
    return confirmAuthenticatorWithCodes(client, userId, values.factorId, values.code);
  });
}

export async function newRecoveryCodesAction(slug: unknown, input: unknown): Promise<ActionResult<{ recoveryCodes: string[] }>> {
  return accountAction(slug, disableAuthenticatorSchema, input, async (client, values, userId) => {
    if (await limitByClient("merchant-account-password", { limit: 5, windowMs: 15 * MINUTES }, userId)) return tooMany;
    return renewRecoveryCodes(client, userId, values.currentPassword);
  });
}

export async function disableAuthenticatorAction(slug: unknown, input: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, disableAuthenticatorSchema, input, async (client, values, userId) => {
    if (await limitByClient("merchant-account-password", { limit: 5, windowMs: 15 * MINUTES }, userId)) return tooMany;
    return disableAuthenticator(client, userId, values.currentPassword);
  });
}
