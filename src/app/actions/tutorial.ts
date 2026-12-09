"use server";

import { saveTourProgressInput } from "@/features/tutorial/schema";
import type { SaveTourProgressInput } from "@/features/tutorial/schema";
import { saveTourProgress } from "@/features/tutorial/service";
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
