"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type { WebsiteSetupState } from "@/features/website-setup/model";
import {
  checkSubdomainInput,
  dismissSetupInput,
  markSetupCompleteInput,
  publishSetupInput,
  saveSetupDraftInput,
  setupTenantInput,
  uploadSetupAssetTypeSchema,
} from "@/features/website-setup/schema";
import {
  checkSubdomainAvailability,
  dismissWebsiteSetup,
  getWebsiteSetupState,
  markWebsiteSetupComplete,
  publishWebsiteSetup,
  saveWebsiteSetupDraft,
  uploadWebsiteSetupMedia,
} from "@/features/website-setup/service";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { fail, type ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

const SUBDOMAIN_CHECK_LIMIT = { limit: 60, windowMs: 5 * MINUTES };

function revalidateSetupPaths(slug: string, previousSlug?: string): void {
  const slugs = new Set([slug, previousSlug].filter((value): value is string => Boolean(value)));
  for (const target of slugs) {
    revalidatePath(`/${target}`);
    revalidatePath(`/${target}/services`);
    revalidatePath(`/${target}/about`);
    revalidatePath(`/${target}/contact`);
    revalidatePath(`/${target}/dashboard`);
    revalidatePath(`/${target}/dashboard/onboarding`);
    revalidatePath(`/${target}/dashboard/settings/website`);
  }
}

async function runSetupAction<S extends z.ZodType, T>(
  name: string,
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<ActionResult<T>>
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", parsed.error.issues[0]?.message ?? "Check your website setup fields and try again.");
  }
  try {
    return await work(parsed.data);
  } catch (error) {
    logError(`website-setup.${name}`, error);
    return fail("INTERNAL", "Could not complete the website setup request. Please try again.");
  }
}

export async function getWebsiteSetupStateAction(input: unknown): Promise<ActionResult<WebsiteSetupState>> {
  return runSetupAction("state", setupTenantInput, input, async ({ tenantId }) =>
    getWebsiteSetupState(await createClient(), tenantId)
  );
}

export async function checkSubdomainAvailabilityAction(
  input: unknown
): Promise<ActionResult<{ subdomain: string; available: boolean; reason?: string }>> {
  if (await limitByClient("website-setup:subdomain", SUBDOMAIN_CHECK_LIMIT)) {
    return fail("RATE_LIMITED", "Too many address checks. Please wait a moment and try again.");
  }
  return runSetupAction("check-subdomain", checkSubdomainInput, input, async ({ tenantId, subdomain }) =>
    checkSubdomainAvailability(await createClient(), tenantId, subdomain)
  );
}

export async function saveWebsiteSetupDraftAction(
  input: unknown
): Promise<ActionResult<{ savedAt: string }>> {
  return runSetupAction("save-draft", saveSetupDraftInput, input, async (payload) =>
    saveWebsiteSetupDraft(await createClient(), payload)
  );
}

export async function uploadWebsiteSetupMediaAction(
  formData: FormData
): Promise<ActionResult<{ url: string; filename: string }>> {
  const tenantParsed = setupTenantInput.safeParse({ tenantId: formData.get("tenantId") });
  if (!tenantParsed.success) return fail("VALIDATION", "Invalid business workspace.");

  const assetParsed = uploadSetupAssetTypeSchema.safeParse(formData.get("assetType"));
  if (!assetParsed.success) return fail("VALIDATION", "Invalid asset type.");

  const file = formData.get("file");
  if (!(file instanceof File)) return fail("VALIDATION", "Please choose an image file to upload.");

  try {
    return await uploadWebsiteSetupMedia(
      await createClient(),
      tenantParsed.data.tenantId,
      assetParsed.data,
      file
    );
  } catch (error) {
    logError("website-setup.upload", error);
    return fail("INTERNAL", "Could not upload this image. Please try again.");
  }
}

export async function publishWebsiteSetupAction(
  input: unknown
): Promise<ActionResult<{ subdomain: string; previousSlug: string; publishedAt: string }>> {
  return runSetupAction("publish", publishSetupInput, input, async (payload) => {
    const result = await publishWebsiteSetup(await createClient(), payload);
    if (result.ok) {
      revalidateSetupPaths(result.value.subdomain, result.value.previousSlug);
    }
    return result;
  });
}

export async function dismissWebsiteSetupAction(
  input: unknown
): Promise<ActionResult<{ dismissedAt: string }>> {
  return runSetupAction("dismiss", dismissSetupInput, input, async ({ tenantId }) => {
    const result = await dismissWebsiteSetup(await createClient(), tenantId);
    if (!result.ok) return result;
    revalidateSetupPaths(result.value.slug);
    return { ok: true, value: { dismissedAt: result.value.dismissedAt } };
  });
}

export async function markWebsiteSetupCompleteAction(
  input: unknown
): Promise<ActionResult<{ setupCompletedAt: string }>> {
  return runSetupAction("complete", markSetupCompleteInput, input, async ({ tenantId }) => {
    const result = await markWebsiteSetupComplete(await createClient(), tenantId);
    if (!result.ok) return result;
    revalidateSetupPaths(result.value.slug);
    return { ok: true, value: { setupCompletedAt: result.value.setupCompletedAt } };
  });
}
