import "server-only";
import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";
import type { ItemInput, StockChangeInput, SuppliesInput, TransferInput } from "./schema";

// the signed-in user's client throughout, so row security and the database guards apply.
// numeric columns can arrive as strings, so everything read here is parsed

type Supabase = Awaited<ReturnType<typeof createClient>>;

const amount = z.coerce.number();

const itemRow = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string().nullable(),
  unit: z.string(),
  unit_cost_cents: amount,
  reorder_level: amount,
});

const stockRow = z.object({ item_id: z.string(), quantity: amount });

const movementRow = z.object({
  id: z.string(),
  kind: z.enum(["receive", "adjust", "count", "transfer_out", "transfer_in", "service_use", "service_return"]),
  quantity: amount,
  balance_after: amount,
  note: z.string().nullable(),
  created_at: z.string(),
  inventory_items: z.object({ name: z.string(), unit: z.string() }).nullable(),
  profiles: z.object({ full_name: z.string().nullable() }).nullable(),
});

const serviceRow = z.object({
  id: z.string(),
  name: z.string(),
  service_supplies: z.array(z.object({ item_id: z.string(), quantity: amount })),
});

function failed(what: string, error: { message: string }): Error {
  return new Error(`could not load ${what}: ${error.message}`);
}

export async function readItems(supabase: Supabase, tenantId: string): Promise<z.output<typeof itemRow>[]> {
  const { data, error } = await supabase
    .from("inventory_items")
    .select("id, name, sku, unit, unit_cost_cents, reorder_level")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .order("name");
  if (error) throw failed("inventory items", error);
  return z.array(itemRow).parse(data);
}

export async function readStock(supabase: Supabase, tenantId: string, branchId: string): Promise<z.output<typeof stockRow>[]> {
  const { data, error } = await supabase.from("inventory_stock").select("item_id, quantity").eq("tenant_id", tenantId).eq("branch_id", branchId);
  if (error) throw failed("stock", error);
  return z.array(stockRow).parse(data);
}

export async function readMovements(supabase: Supabase, tenantId: string, branchId: string, limit: number): Promise<z.output<typeof movementRow>[]> {
  const { data, error } = await supabase
    .from("inventory_movements")
    .select("id, kind, quantity, balance_after, note, created_at, inventory_items!inventory_movements_tenant_id_item_id_fkey(name, unit), profiles!inventory_movements_created_by_fkey(full_name)")
    .eq("tenant_id", tenantId)
    .eq("branch_id", branchId)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw failed("stock movements", error);
  return z.array(movementRow).parse(data);
}

export async function readServiceSupplies(supabase: Supabase, tenantId: string): Promise<z.output<typeof serviceRow>[]> {
  const { data, error } = await supabase
    .from("services")
    .select("id, name, service_supplies(item_id, quantity)")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .eq("is_archived", false)
    .order("name");
  if (error) throw failed("services", error);
  return z.array(serviceRow).parse(data);
}

export function writeItem(supabase: Supabase, tenantId: string, input: ItemInput) {
  return supabase.rpc("save_inventory_item", {
    p_tenant_id: tenantId,
    p_name: input.name,
    p_unit: input.unit,
    p_unit_cost_cents: input.unitCostCents,
    p_reorder_level: input.reorderLevel,
    ...(input.sku ? { p_sku: input.sku } : {}),
    ...(input.id ? { p_item_id: input.id } : {}),
  });
}

export function archiveItem(supabase: Supabase, tenantId: string, id: string) {
  return supabase.rpc("archive_inventory_item", { p_tenant_id: tenantId, p_item_id: id });
}

export function writeStockChange(supabase: Supabase, tenantId: string, input: StockChangeInput) {
  return supabase.rpc("record_inventory_change", {
    p_tenant_id: tenantId,
    p_branch_id: input.branchId,
    p_item_id: input.itemId,
    p_kind: input.kind,
    p_quantity: input.quantity,
    ...(input.kind === "receive" && input.unitCostCents !== null ? { p_unit_cost_cents: input.unitCostCents } : {}),
    ...(input.note ? { p_note: input.note } : {}),
  });
}

export function writeTransfer(supabase: Supabase, tenantId: string, input: TransferInput) {
  return supabase.rpc("transfer_inventory", {
    p_tenant_id: tenantId,
    p_item_id: input.itemId,
    p_from_branch_id: input.fromBranchId,
    p_to_branch_id: input.toBranchId,
    p_quantity: input.quantity,
    ...(input.note ? { p_note: input.note } : {}),
  });
}

export function writeSupplies(supabase: Supabase, tenantId: string, input: SuppliesInput) {
  return supabase.rpc("set_service_supplies", {
    p_tenant_id: tenantId,
    p_service_id: input.serviceId,
    p_supplies: input.supplies.map((row) => ({ item_id: row.itemId, quantity: row.quantity })),
  });
}
