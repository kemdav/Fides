"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { customerPhotoSchema, customerProfileSchema, requireCustomer, updatePhoto, updateProfile, workspaceSchema } from "@/features/customer-account";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, fieldErrorsFrom } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;
type Context = Extract<Awaited<ReturnType<typeof requireCustomer>>, { ok: true }>["value"];

async function accountAction<T>(
  rawSlug: unknown,
  schema: z.ZodType<T>,
  raw: unknown,
  work: (client: Client, ctx: Context, input: T) => Promise<ActionResult<null>>,
): Promise<ActionResult<null>> {
  return safely<ActionResult<null>>("customer-account", fail("INTERNAL", "Could not complete the request. Try again."), async () => {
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
