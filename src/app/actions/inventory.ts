"use server";

import { archiveInput, itemInput, stockChangeInput, suppliesInput, transferInput } from "@/features/inventory/schema";
import { changeStock, removeItem, saveItem, saveSupplies, transferStock } from "@/features/inventory/service";
import { merchantAction } from "@/lib/merchant/action";
import type { ActionResult } from "@/lib/result";

// thin entry points for the inventory screen. the database checks role, plan and branch again on every change

type Saved = { message: string };

export async function saveInventoryItemAction(raw: unknown): Promise<ActionResult<Saved>> {
  return merchantAction("inventory-item", itemInput, raw, (input, access, supabase) => saveItem(access, supabase, input));
}

export async function archiveInventoryItemAction(raw: unknown): Promise<ActionResult<Saved>> {
  return merchantAction("inventory-archive", archiveInput, raw, (input, access, supabase) => removeItem(access, supabase, input.id));
}

export async function changeStockAction(raw: unknown): Promise<ActionResult<Saved>> {
  return merchantAction("inventory-change", stockChangeInput, raw, (input, access, supabase) => changeStock(access, supabase, input));
}

export async function transferStockAction(raw: unknown): Promise<ActionResult<Saved>> {
  return merchantAction("inventory-transfer", transferInput, raw, (input, access, supabase) => transferStock(access, supabase, input));
}

export async function saveServiceSuppliesAction(raw: unknown): Promise<ActionResult<Saved>> {
  return merchantAction("inventory-supplies", suppliesInput, raw, (input, access, supabase) => saveSupplies(access, supabase, input));
}
