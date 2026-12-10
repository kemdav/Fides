"use server";

import { revalidatePath } from "next/cache";
import { eraseInput, exportInput } from "@/features/customer-privacy/schema";
import type { ErasureSummary, ExportFile } from "@/features/customer-privacy/model";
import { eraseCustomerData, exportCustomerData } from "@/features/customer-privacy/service";
import { merchantAction } from "@/lib/merchant/action";
import { fail, type ActionResult } from "@/lib/result";
import { limitByClient, MINUTES } from "@/lib/rate-limit";

const RULE = { limit: 20, windowMs: 10 * MINUTES };

export async function exportCustomerDataAction(raw: unknown): Promise<ActionResult<ExportFile>> {
  if (await limitByClient("customer-export", RULE)) return fail("RATE_LIMITED", "Too many requests. Please wait a few minutes and try again.");
  const result = await merchantAction("customer-export", exportInput, raw, (input, access, supabase) =>
    exportCustomerData(supabase, access, input.customerId, input.format)
  );
  if (result.ok) revalidatePath("/[slug]/dashboard/customers/[customerId]", "page");
  return result;
}

export async function eraseCustomerDataAction(raw: unknown): Promise<ActionResult<ErasureSummary>> {
  if (await limitByClient("customer-erase", RULE)) return fail("RATE_LIMITED", "Too many requests. Please wait a few minutes and try again.");
  const result = await merchantAction("customer-erase", eraseInput, raw, (input, access, supabase) =>
    eraseCustomerData(supabase, access, input.customerId)
  );
  if (result.ok) {
    revalidatePath("/[slug]/dashboard/customers/[customerId]", "page");
    revalidatePath("/[slug]/dashboard/customers", "page");
    revalidatePath("/dashboard/customers");
  }
  return result;
}
