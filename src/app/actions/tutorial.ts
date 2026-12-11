"use server";

import { saveMerchantTourProgressInput, saveTourProgressInput } from "@/features/tutorial/schema";
import type { SaveMerchantTourProgressInput, SaveTourProgressInput } from "@/features/tutorial/schema";
import { saveMerchantTourProgress, saveTourProgress } from "@/features/tutorial/service";
import { fail } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { safely } from "@/lib/safe-action";
import { createClient } from "@/lib/supabase/server";
import { firstIssue } from "@/lib/validations/fields";

/** remembers the customer's place in the "How booking works" guide */
export async function saveTourProgressAction(input: SaveTourProgressInput): Promise<ActionResult> {
  const parsed = saveTourProgressInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", firstIssue(parsed.error));
  return safely<ActionResult>("tutorial.save", fail("INTERNAL", "Your progress could not be saved."), async () =>
    saveTourProgress(await createClient(), parsed.data),
  );
}

/** remembers the merchant's place in the "Brand your website" guide */
export async function saveMerchantTourProgressAction(input: SaveMerchantTourProgressInput): Promise<ActionResult> {
  const parsed = saveMerchantTourProgressInput.safeParse(input);
  if (!parsed.success) return fail("VALIDATION", firstIssue(parsed.error));
  return safely<ActionResult>("tutorial.merchant-save", fail("INTERNAL", "Your progress could not be saved."), async () =>
    saveMerchantTourProgress(await createClient(), parsed.data),
  );
}
