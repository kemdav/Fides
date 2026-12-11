import { z } from "zod";

// quantities allow three decimals, e.g. 12.5 ml
const quantity = z
  .number()
  .finite()
  .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6, "Use at most three decimals.");

const note = z.string().trim().max(200, "Keep the note under 200 characters.");

export const itemInput = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, "Enter an item name.").max(80, "Keep the name under 80 characters."),
  sku: z.string().trim().max(40, "Keep the SKU under 40 characters.").nullable(),
  unit: z.string().trim().min(1, "Choose a unit.").max(20),
  unitCostCents: z.number().int().min(0, "Cost cannot be negative.").max(100_000_000),
  reorderLevel: quantity.pipe(z.number().min(0, "The reorder level cannot be negative.").max(1_000_000)),
});

export const archiveInput = z.object({ id: z.guid() });

export const stockChangeInput = z
  .object({
    branchId: z.guid(),
    itemId: z.guid(),
    kind: z.enum(["receive", "adjust", "count"]),
    quantity: quantity.pipe(z.number().min(-1_000_000).max(1_000_000)),
    unitCostCents: z.number().int().min(0).max(100_000_000).nullable(),
    note,
  })
  .superRefine((input, ctx) => {
    if (input.kind === "receive" && input.quantity <= 0) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: "Enter how many you received." });
    }
    if (input.kind === "adjust" && input.quantity === 0) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: "Enter how much to add or remove." });
    }
    if (input.kind === "adjust" && !input.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Add a reason for the adjustment." });
    }
    if (input.kind === "count" && input.quantity < 0) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: "A count cannot be negative." });
    }
  });

export const transferInput = z
  .object({
    itemId: z.guid(),
    fromBranchId: z.guid(),
    toBranchId: z.guid(),
    quantity: quantity.pipe(z.number().gt(0, "Enter how many to send.").max(1_000_000)),
    note,
  })
  .refine((input) => input.fromBranchId !== input.toBranchId, { path: ["toBranchId"], message: "Choose another branch." });

export const suppliesInput = z.object({
  serviceId: z.guid(),
  supplies: z
    .array(z.object({ itemId: z.guid(), quantity: quantity.pipe(z.number().gt(0, "Enter how much one service uses.").max(100_000)) }))
    .max(30, "Link at most 30 supplies to a service.")
    .refine((rows) => new Set(rows.map((row) => row.itemId)).size === rows.length, "List each item once."),
});

export type ItemInput = z.output<typeof itemInput>;
export type StockChangeInput = z.output<typeof stockChangeInput>;
export type TransferInput = z.output<typeof transferInput>;
export type SuppliesInput = z.output<typeof suppliesInput>;
