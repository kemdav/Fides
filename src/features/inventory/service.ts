import "server-only";
import { selectedBranchId, viewerBranches } from "@/features/branches/service";
import { hasPlanFeature } from "@/features/plans/limits";
import { ServiceError } from "@/lib/applications/errors";
import { logError } from "@/lib/log";
import type { TenantAccess } from "@/lib/merchant/access";
import type { createClient } from "@/lib/supabase/server";
import { INVENTORY_ERRORS, stockStatus, type InventoryWorkspace } from "./model";
import {
  archiveItem,
  readItems,
  readMovements,
  readServiceSupplies,
  readStock,
  writeItem,
  writeStockChange,
  writeSupplies,
  writeTransfer,
} from "./queries";
import type { ItemInput, StockChangeInput, SuppliesInput, TransferInput } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const MOVEMENT_LIMIT = 50;
const MANAGERS: readonly string[] = ["owner", "admin"];
const OPERATORS: readonly string[] = ["owner", "admin", "receptionist"];

/** inventory is front-desk work: owners, admins and receptionists. staff only see the counts through visits */
export function canUseInventory(access: TenantAccess): boolean {
  return OPERATORS.includes(access.role);
}

function serviceError(event: string, error: { message: string }): ServiceError {
  const known = Object.entries(INVENTORY_ERRORS).find(([key]) => error.message.includes(key));
  if (known) return new ServiceError(known[1][0], known[1][1]);
  logError(event, error);
  return new ServiceError("The change did not save. Please try again.", 500);
}

function assertOperator(access: TenantAccess): void {
  if (!canUseInventory(access)) throw new ServiceError("You do not have permission to change inventory.", 403);
}

function assertManager(access: TenantAccess): void {
  if (!MANAGERS.includes(access.role)) throw new ServiceError("Only the owner or an admin can change the item list.", 403);
}

/** the branch the workspace shows. a business with one branch, or an unlimited person in it, gets the main one */
async function currentBranch(access: TenantAccess): Promise<{ id: string; name: string; active: boolean } | null> {
  const [branches, selected] = await Promise.all([
    viewerBranches(access.tenantId, access.userId),
    selectedBranchId(access.tenantId, access.userId),
  ]);
  return branches.find((branch) => branch.id === selected) ?? branches.find((branch) => branch.active) ?? null;
}

export async function loadInventoryWorkspace(supabase: Supabase, access: TenantAccess): Promise<InventoryWorkspace> {
  const empty: InventoryWorkspace = {
    tenantId: access.tenantId,
    included: false,
    branch: null,
    transferTargets: [],
    stock: [],
    movements: [],
    services: [],
    canManageCatalog: MANAGERS.includes(access.role),
  };
  if (!(await hasPlanFeature(access.tenantId, "inventory"))) return empty;
  const branch = await currentBranch(access);
  if (!branch) return { ...empty, included: true };

  const [items, stock, movements, services, branches] = await Promise.all([
    readItems(supabase, access.tenantId),
    readStock(supabase, access.tenantId, branch.id),
    readMovements(supabase, access.tenantId, branch.id, MOVEMENT_LIMIT),
    MANAGERS.includes(access.role) ? readServiceSupplies(supabase, access.tenantId) : Promise.resolve([]),
    viewerBranches(access.tenantId, access.userId),
  ]);
  const onHand = new Map(stock.map((row) => [row.item_id, row.quantity]));

  return {
    ...empty,
    included: true,
    branch: { id: branch.id, name: branch.name },
    transferTargets: branches.filter((other) => other.active && other.id !== branch.id).map(({ id, name }) => ({ id, name })),
    stock: items.map((item) => {
      const quantity = onHand.get(item.id) ?? 0;
      return {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        unitCostCents: item.unit_cost_cents,
        reorderLevel: item.reorder_level,
        quantity,
        status: stockStatus(quantity, item.reorder_level),
      };
    }),
    movements: movements.map((row) => ({
      id: row.id,
      itemName: row.inventory_items?.name ?? "Removed item",
      unit: row.inventory_items?.unit ?? "",
      kind: row.kind,
      quantity: row.quantity,
      balanceAfter: row.balance_after,
      note: row.note,
      at: row.created_at,
      byName: row.profiles?.full_name?.trim() || null,
    })),
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      supplies: service.service_supplies.map((row) => ({ itemId: row.item_id, quantity: row.quantity })),
    })),
  };
}

/** how many items are at or below their reorder level at a branch, for the overview alert. null when not tracked */
export async function lowStockCount(supabase: Supabase, access: TenantAccess, branchId: string | null): Promise<number | null> {
  if (!canUseInventory(access) || !(await hasPlanFeature(access.tenantId, "inventory").catch(() => false))) return null;
  // an alert, never a reason for the overview to fail
  try {
    const branch = branchId ? { id: branchId } : await currentBranch(access);
    if (!branch) return null;
    const [items, stock] = await Promise.all([readItems(supabase, access.tenantId), readStock(supabase, access.tenantId, branch.id)]);
    const onHand = new Map(stock.map((row) => [row.item_id, row.quantity]));
    return items.filter((item) => stockStatus(onHand.get(item.id) ?? 0, item.reorder_level) !== "ok").length;
  } catch (error) {
    logError("inventory.low-stock", error);
    return null;
  }
}

export async function saveItem(access: TenantAccess, supabase: Supabase, input: ItemInput): Promise<{ message: string }> {
  assertManager(access);
  const { error } = await writeItem(supabase, access.tenantId, input);
  if (error) throw serviceError("inventory.save-item", error);
  return { message: input.id ? "Item updated." : "Item added." };
}

export async function removeItem(access: TenantAccess, supabase: Supabase, id: string): Promise<{ message: string }> {
  assertManager(access);
  const { error } = await archiveItem(supabase, access.tenantId, id);
  if (error) throw serviceError("inventory.archive-item", error);
  return { message: "Item archived. Its history is kept." };
}

export async function changeStock(access: TenantAccess, supabase: Supabase, input: StockChangeInput): Promise<{ message: string }> {
  assertOperator(access);
  const { error } = await writeStockChange(supabase, access.tenantId, input);
  if (error) throw serviceError("inventory.change", error);
  return { message: input.kind === "receive" ? "Stock received." : input.kind === "count" ? "Count saved." : "Stock adjusted." };
}

export async function transferStock(access: TenantAccess, supabase: Supabase, input: TransferInput): Promise<{ message: string }> {
  assertOperator(access);
  const { error } = await writeTransfer(supabase, access.tenantId, input);
  if (error) throw serviceError("inventory.transfer", error);
  return { message: "Stock sent to the other branch." };
}

export async function saveSupplies(access: TenantAccess, supabase: Supabase, input: SuppliesInput): Promise<{ message: string }> {
  assertManager(access);
  const { error } = await writeSupplies(supabase, access.tenantId, input);
  if (error) throw serviceError("inventory.supplies", error);
  return { message: input.supplies.length ? "Supplies saved." : "Supplies cleared." };
}
