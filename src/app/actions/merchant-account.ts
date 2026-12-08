"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { passwordChangeSchema, photoSchema, profileSchema, workspaceSchema } from "@/features/merchant-account/schema";
import { changePassword, endOtherSessions, requireAccount, updatePhoto, updateProfile } from "@/features/merchant-account/service";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";

async function accountAction<T>(
  rawSlug: unknown,
  schema: z.ZodType<T>,
  raw: unknown,
  work: (client: Awaited<ReturnType<typeof createClient>>, input: T, userId: string) => Promise<ActionResult<null>>,
): Promise<ActionResult<null>> {
  return safely<ActionResult<null>>("merchant-account", fail("INTERNAL", "Could not complete the request. Try again."), async () => {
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
    if (result.ok) revalidatePath(`/${access.value.workspace.slug}/dashboard/account`);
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
    return changePassword(client, values);
  });
}

export async function signOutAccountDevicesAction(slug: unknown): Promise<ActionResult<null>> {
  return accountAction(slug, workspaceSchema, slug, (client) => endOtherSessions(client));
}
