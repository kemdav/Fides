// inventory: what a business keeps on its shelves, per branch. pure helpers, shared by the server and the screen

export type MovementKind = "receive" | "adjust" | "count" | "transfer_out" | "transfer_in" | "service_use" | "service_return";
export type StockChangeKind = "receive" | "adjust" | "count";

export type InventoryItem = {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  unitCostCents: number;
  reorderLevel: number;
};

export type StockStatus = "ok" | "low" | "short";

export type StockLine = InventoryItem & {
  quantity: number;
  status: StockStatus;
};

export type Movement = {
  id: string;
  itemName: string;
  unit: string;
  kind: MovementKind;
  quantity: number;
  balanceAfter: number;
  note: string | null;
  at: string;
  byName: string | null;
};

export type ServiceSupplies = {
  id: string;
  name: string;
  supplies: { itemId: string; quantity: number }[];
};

export type InventoryWorkspace = {
  tenantId: string;
  /** false when the plan does not include inventory; nothing else is loaded then */
  included: boolean;
  branch: { id: string; name: string } | null;
  /** other open branches this person can move stock to */
  transferTargets: { id: string; name: string }[];
  stock: StockLine[];
  movements: Movement[];
  services: ServiceSupplies[];
  canManageCatalog: boolean;
};

export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  receive: "Received",
  adjust: "Adjusted",
  count: "Stock count",
  transfer_out: "Sent to branch",
  transfer_in: "From branch",
  service_use: "Used in service",
  service_return: "Service reopened",
};

export const UNITS = ["pcs", "ml", "l", "g", "kg", "bottle", "box", "pack", "pair", "set"] as const;

// database errors the screen can explain. anything else is logged and answered generically
export const INVENTORY_ERRORS: Record<string, readonly [string, number]> = {
  inventory_not_in_plan: ["Inventory is not part of your plan.", 403],
  inventory_item_exists: ["An item with this name already exists.", 409],
  inventory_item_not_found: ["That item no longer exists. Refresh and try again.", 404],
  inventory_insufficient: ["There is not enough stock for that.", 409],
  inventory_note_required: ["Add a reason for the adjustment.", 400],
  inventory_invalid: ["Check the quantities and try again.", 400],
  branch_access_denied: ["You do not have access to that branch.", 403],
  branch_not_found: ["That branch is closed or no longer exists.", 404],
  service_not_found: ["That service no longer exists.", 404],
  FORBIDDEN: ["You do not have permission to change inventory.", 403],
};

/** low once it reaches the reorder level; short when completed visits used more than was counted */
export function stockStatus(quantity: number, reorderLevel: number): StockStatus {
  if (quantity < 0) return "short";
  return reorderLevel > 0 && quantity <= reorderLevel ? "low" : "ok";
}

/** what the stock on hand cost. a shortage counts as nothing, not as a negative value */
export function stockValueCents(lines: readonly Pick<StockLine, "quantity" | "unitCostCents">[]): number {
  return Math.round(lines.reduce((sum, line) => sum + Math.max(line.quantity, 0) * line.unitCostCents, 0));
}

/** up to three decimals, without trailing zeros: 2, 2.5, 0.125 */
export function formatQuantity(value: number): string {
  return Number(value.toFixed(3)).toLocaleString("en-PH", { maximumFractionDigits: 3 });
}

export function signedQuantity(value: number): string {
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatQuantity(Math.abs(value))}`;
}
