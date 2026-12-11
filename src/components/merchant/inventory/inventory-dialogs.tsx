"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  archiveInventoryItemAction,
  changeStockAction,
  saveInventoryItemAction,
  saveServiceSuppliesAction,
  transferStockAction,
} from "@/app/actions/inventory";
import { TextField } from "@/components/admin/fields";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { AvailabilityConfirmation, AvailabilityDialog, DialogButtons, FormError, labelClass } from "@/components/merchant/availability/availability-ui";
import { UNITS, formatQuantity, type InventoryItem, type ServiceSupplies, type StockChangeKind, type StockLine } from "@/features/inventory/model";
import type { ActionResult, FieldErrors } from "@/lib/result";

// the dialogs share the availability screen's dialog, buttons and error line, and the shared text field, so every
// message sits under the field it is about. no native required/min/step: the browser's own bubbles never show

type Saved = ActionResult<{ message: string }>;
type Done = (message: string) => void;

const unitOptions = UNITS.map((unit) => ({ value: unit, label: unit }));

/** a decimal typed into a text field. NaN when it is empty or not a number */
const toNumber = (value: string): number => (value.trim() === "" ? Number.NaN : Number(value.replace(/,/g, "")));

const decimal = { inputMode: "decimal" as const, autoComplete: "off", className: "tabular-nums" };

/** sends the change and reports back. field problems go under their fields; anything else above the form */
function useSubmit(onDone: Done): {
  errors: FieldErrors;
  formError: string;
  busy: boolean;
  check: (found: FieldErrors) => boolean;
  clear: (field: string) => void;
  run: (send: () => Promise<Saved>) => Promise<void>;
} {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  function check(found: FieldErrors): boolean {
    setErrors(found);
    setFormError("");
    return Object.keys(found).length === 0;
  }

  function clear(field: string): void {
    setErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function run(send: () => Promise<Saved>): Promise<void> {
    setBusy(true);
    setFormError("");
    const result = await send().catch(() => null);
    // on success the dialog stays busy until the screen has the new numbers and closes it
    if (result?.ok) return onDone(result.value.message);
    setBusy(false);
    if (result?.fieldErrors && Object.keys(result.fieldErrors).length) setErrors(result.fieldErrors);
    else setFormError(result?.error ?? "The change did not save. Check your connection and try again.");
  }

  return { errors, formError, busy, check, clear, run };
}

export function ItemEditor({ tenantId, item, onClose, onDone }: {
  tenantId: string;
  item?: InventoryItem;
  onClose: () => void;
  onDone: Done;
}): React.JSX.Element {
  const [name, setName] = useState(item?.name ?? "");
  const [sku, setSku] = useState(item?.sku ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "pcs");
  const [cost, setCost] = useState(item ? String(item.unitCostCents / 100) : "");
  const [reorder, setReorder] = useState(item ? String(item.reorderLevel) : "");
  const [archiving, setArchiving] = useState(false);
  const { errors, formError, busy, check, clear, run } = useSubmit(onDone);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    const pesos = cost.trim() === "" ? 0 : toNumber(cost);
    const level = reorder.trim() === "" ? 0 : toNumber(reorder);
    const found: FieldErrors = {};
    if (!name.trim()) found.name = "Enter an item name.";
    if (!Number.isFinite(pesos) || pesos < 0) found.unitCostCents = "Enter a cost of zero or more.";
    if (!Number.isFinite(level) || level < 0) found.reorderLevel = "Enter a reorder level of zero or more.";
    if (!check(found)) return;
    void run(() => saveInventoryItemAction({
      tenantId,
      ...(item && { id: item.id }),
      name,
      sku: sku.trim() || null,
      unit,
      unitCostCents: Math.round(pesos * 100),
      reorderLevel: level,
    }));
  }

  if (item && archiving) {
    return <AvailabilityConfirmation title="Archive item?"
      description="It leaves the stock list and the services that use it. Its movement history is kept."
      error={formError} onClose={() => setArchiving(false)}
      action={{ label: busy ? "Archiving…" : "Archive item", onSelect: () => void run(() => archiveInventoryItemAction({ tenantId, id: item.id })) }} />;
  }

  return (
    <AvailabilityDialog title={item ? "Edit Item" : "Add Item"} description="Supplies and products you keep on the shelf, counted per branch."
      onClose={onClose} onSubmit={save}
      footer={<DialogButtons onCancel={onClose} submit={busy ? "Saving…" : "Save item"}
        destructive={item ? { label: "Archive item", onSelect: () => setArchiving(true) } : undefined} />}>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField className="sm:col-span-2" label="Item name" required value={name} maxLength={80} placeholder="e.g. Hair colour cream"
          error={errors.name} onChange={(value) => { setName(value); clear("name"); }} />
        <TextField label="SKU (optional)" value={sku} maxLength={40} error={errors.sku} onChange={(value) => { setSku(value); clear("sku"); }} />
        <div className="min-w-0">
          <label className={labelClass} htmlFor="inventory-item-unit">Unit</label>
          <SelectField id="inventory-item-unit" value={unit} options={unitOptions} onChange={setUnit} floating />
        </div>
        <TextField label="Cost per unit (PHP)" {...decimal} value={cost} placeholder="0.00" error={errors.unitCostCents}
          onChange={(value) => { setCost(value); clear("unitCostCents"); }} />
        <div className="min-w-0">
          <TextField label="Reorder level" {...decimal} value={reorder} placeholder="0" error={errors.reorderLevel}
            onChange={(value) => { setReorder(value); clear("reorderLevel"); }} />
          <p className="mt-1.5 text-xs text-muted">Flagged as low stock at or below this. Leave 0 to never flag.</p>
        </div>
      </div>
    </AvailabilityDialog>
  );
}

const CHANGE_COPY: Record<StockChangeKind, { title: string; description: string; field: string; submit: string }> = {
  receive: { title: "Receive Stock", description: "Add a delivery to this branch.", field: "Quantity received", submit: "Receive stock" },
  adjust: { title: "Adjust Stock", description: "Add or remove stock with a reason, such as damage or a sample.", field: "Change (use − to remove)", submit: "Save adjustment" },
  count: { title: "Count Stock", description: "Set the quantity to what is on the shelf now.", field: "Counted quantity", submit: "Save count" },
};

export function StockChangeDialog({ tenantId, branch, line, kind, onClose, onDone }: {
  tenantId: string;
  branch: { id: string; name: string };
  line: StockLine;
  kind: StockChangeKind;
  onClose: () => void;
  onDone: Done;
}): React.JSX.Element {
  const copy = CHANGE_COPY[kind];
  const [quantity, setQuantity] = useState(kind === "count" ? String(Math.max(line.quantity, 0)) : "");
  const [cost, setCost] = useState(String(line.unitCostCents / 100));
  const [note, setNote] = useState("");
  const { errors, formError, busy, check, clear, run } = useSubmit(onDone);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    const amount = toNumber(quantity);
    const pesos = toNumber(cost);
    const found: FieldErrors = {};
    if (!Number.isFinite(amount)) found.quantity = "Enter a quantity.";
    else if (kind === "receive" && amount <= 0) found.quantity = "Enter how many you received.";
    else if (kind === "adjust" && amount === 0) found.quantity = "Enter how much to add or remove.";
    else if (kind === "count" && amount < 0) found.quantity = "A count cannot be negative.";
    else if (kind === "adjust" && line.quantity + amount < 0) found.quantity = `Only ${formatQuantity(Math.max(line.quantity, 0))} ${line.unit} on hand.`;
    if (kind === "adjust" && !note.trim()) found.note = "Add a reason for the adjustment.";
    if (kind === "receive" && (!Number.isFinite(pesos) || pesos < 0)) found.unitCostCents = "Enter a cost of zero or more.";
    if (!check(found)) return;
    void run(() => changeStockAction({
      tenantId,
      branchId: branch.id,
      itemId: line.id,
      kind,
      quantity: amount,
      unitCostCents: kind === "receive" ? Math.round(pesos * 100) : null,
      note,
    }));
  }

  return (
    <AvailabilityDialog title={copy.title} description={`${line.name} · ${branch.name}. ${copy.description}`}
      onClose={onClose} onSubmit={save} footer={<DialogButtons onCancel={onClose} submit={busy ? "Saving…" : copy.submit} />}>
      <FormError message={formError} />
      <p className="text-sm text-muted">On hand now: <span className="font-semibold tabular-nums text-ink">{formatQuantity(line.quantity)} {line.unit}</span></p>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={`${copy.field} (${line.unit})`} required {...decimal} value={quantity} error={errors.quantity}
          onChange={(value) => { setQuantity(value); clear("quantity"); }} />
        {kind === "receive" ? (
          <TextField label="Cost per unit (PHP)" {...decimal} value={cost} error={errors.unitCostCents}
            onChange={(value) => { setCost(value); clear("unitCostCents"); }} />
        ) : null}
        <TextField className="sm:col-span-2" label={kind === "adjust" ? "Reason" : "Note (optional)"} required={kind === "adjust"}
          value={note} maxLength={200} error={errors.note}
          placeholder={kind === "receive" ? "e.g. supplier invoice number" : kind === "adjust" ? "e.g. damaged in delivery" : ""}
          onChange={(value) => { setNote(value); clear("note"); }} />
      </div>
    </AvailabilityDialog>
  );
}

export function TransferDialog({ tenantId, branch, line, targets, onClose, onDone }: {
  tenantId: string;
  branch: { id: string; name: string };
  line: StockLine;
  targets: { id: string; name: string }[];
  onClose: () => void;
  onDone: Done;
}): React.JSX.Element {
  const [to, setTo] = useState(targets[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const { errors, formError, busy, check, clear, run } = useSubmit(onDone);

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    const amount = toNumber(quantity);
    const found: FieldErrors = {};
    if (!to) found.toBranchId = "Choose the branch to send to.";
    if (!Number.isFinite(amount) || amount <= 0) found.quantity = "Enter how many to send.";
    else if (amount > line.quantity) found.quantity = `Only ${formatQuantity(Math.max(line.quantity, 0))} ${line.unit} on hand here.`;
    if (!check(found)) return;
    void run(() => transferStockAction({ tenantId, itemId: line.id, fromBranchId: branch.id, toBranchId: to, quantity: amount, note }));
  }

  return (
    <AvailabilityDialog title="Transfer Stock" description={`Send ${line.name} from ${branch.name} to another branch.`}
      onClose={onClose} onSubmit={save} footer={<DialogButtons onCancel={onClose} submit={busy ? "Sending…" : "Send stock"} />}>
      <FormError message={formError} />
      <p className="text-sm text-muted">On hand here: <span className="font-semibold tabular-nums text-ink">{formatQuantity(line.quantity)} {line.unit}</span></p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="inventory-transfer-to">Send to</label>
          <SelectField id="inventory-transfer-to" value={to} invalid={Boolean(errors.toBranchId)}
            options={targets.map(({ id, name }) => ({ value: id, label: name }))} onChange={(value) => { setTo(value); clear("toBranchId"); }} floating />
          {errors.toBranchId ? <p role="alert" className="mt-2 text-xs leading-[18px] text-danger">{errors.toBranchId}</p> : null}
        </div>
        <TextField label={`Quantity (${line.unit})`} required {...decimal} value={quantity} error={errors.quantity}
          onChange={(value) => { setQuantity(value); clear("quantity"); }} />
        <TextField className="sm:col-span-2" label="Note (optional)" value={note} maxLength={200} error={errors.note}
          onChange={(value) => { setNote(value); clear("note"); }} />
      </div>
    </AvailabilityDialog>
  );
}

type SupplyRow = { key: number; itemId: string; quantity: string };

export function SuppliesEditor({ tenantId, service, items, onClose, onDone }: {
  tenantId: string;
  service: ServiceSupplies;
  items: InventoryItem[];
  onClose: () => void;
  onDone: Done;
}): React.JSX.Element {
  const [rows, setRows] = useState<SupplyRow[]>(service.supplies.map((supply, index) => ({ key: index, itemId: supply.itemId, quantity: String(supply.quantity) })));
  const [nextKey, setNextKey] = useState(service.supplies.length);
  const { errors, formError, busy, check, clear, run } = useSubmit(onDone);
  const options = items.map((item) => ({ value: item.id, label: `${item.name} (${item.unit})` }));

  function update(key: number, patch: Partial<SupplyRow>): void {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    clear(`row-${key}`);
    clear("supplies");
  }

  function add(): void {
    const unused = items.find((item) => !rows.some((row) => row.itemId === item.id));
    if (!unused) return void check({ supplies: "Every item is already listed." });
    setRows((current) => [...current, { key: nextKey, itemId: unused.id, quantity: "" }]);
    setNextKey((key) => key + 1);
  }

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    const found: FieldErrors = {};
    for (const row of rows) {
      const amount = toNumber(row.quantity);
      if (!Number.isFinite(amount) || amount <= 0) found[`row-${row.key}`] = "Enter how much one service uses.";
    }
    if (new Set(rows.map((row) => row.itemId)).size !== rows.length) found.supplies = "List each item once.";
    if (!check(found)) return;
    void run(() => saveServiceSuppliesAction({
      tenantId,
      serviceId: service.id,
      supplies: rows.map((row) => ({ itemId: row.itemId, quantity: toNumber(row.quantity) })),
    }));
  }

  return (
    <AvailabilityDialog wide title="Service Supplies" description={`What one ${service.name} uses. Completing the appointment takes it from the branch's stock.`}
      onClose={onClose} onSubmit={save} footer={<DialogButtons onCancel={onClose} submit={busy ? "Saving…" : "Save supplies"} />}>
      <FormError message={formError} />
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((row, index) => {
            const unit = items.find((item) => item.id === row.itemId)?.unit ?? "";
            return (
              <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <label className={labelClass} htmlFor={`supply-item-${row.key}`}>Item {index + 1}</label>
                  <SelectField id={`supply-item-${row.key}`} value={row.itemId} options={options} onChange={(itemId) => update(row.key, { itemId })} floating />
                </div>
                <TextField label={`Uses${unit && ` (${unit})`}`} {...decimal} value={row.quantity} error={errors[`row-${row.key}`]}
                  onChange={(quantity) => update(row.key, { quantity })} />
                <Button variant="ghost" size="md" className="mt-7 size-11 p-0! text-muted" aria-label={`Remove item ${index + 1}`}
                  onClick={() => { setRows((current) => current.filter((other) => other.key !== row.key)); clear(`row-${row.key}`); }}>
                  <Icon name="trash" className="size-5" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg bg-mist p-3 text-sm text-muted">No supplies yet. Completing this service does not change stock.</p>
      )}
      {errors.supplies ? <p role="alert" className="text-xs leading-[18px] text-danger">{errors.supplies}</p> : null}
      <Button variant="outline" onClick={add} disabled={!items.length}>Add item</Button>
    </AvailabilityDialog>
  );
}
