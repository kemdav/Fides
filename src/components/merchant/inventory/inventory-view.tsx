"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MetricCard } from "@/components/admin/metric-card";
import { PageContent, PageHeading, StatusPill, Surface, type PillTone } from "@/components/admin/primitives";
import { RowActions, surfaceClass, tableHeaderClass, tableRowClass } from "@/components/merchant/availability/availability-ui";
import { PlanUpgradeNotice } from "@/components/merchant/plan-upgrade-notice";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricGrid } from "@/components/ui/metric-grid";
import { StackTable } from "@/components/ui/stack-table";
import { formatTimeManila } from "@/lib/date-utils";
import { formatDateManila, formatPeso } from "@/lib/payments";
import { cn } from "@/lib/utils";
import {
  MOVEMENT_LABELS,
  formatQuantity,
  signedQuantity,
  stockValueCents,
  type InventoryWorkspace,
  type StockChangeKind,
  type StockLine,
  type StockStatus,
} from "@/features/inventory/model";
import { ItemEditor, StockChangeDialog, SuppliesEditor, TransferDialog } from "./inventory-dialogs";

const headSpace = "px-3 py-3 sm:px-5";
const cellSpace = "px-3 py-3.5 sm:px-5";

const STATUS: Record<StockStatus, { label: string; tone: PillTone }> = {
  ok: { label: "In stock", tone: "success" },
  low: { label: "Low stock", tone: "warning" },
  short: { label: "Short", tone: "danger" },
};

// ids, not rows: a refresh after the last change must show in the next dialog
type Dialog =
  | { type: "item"; itemId?: string }
  | { type: "change"; itemId: string; kind: StockChangeKind }
  | { type: "transfer"; itemId: string }
  | { type: "supplies"; serviceId: string };

export function InventoryView({ workspace, basePath, canChangePlan }: {
  workspace: InventoryWorkspace;
  basePath: string;
  canChangePlan: boolean;
}): React.JSX.Element {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState("");
  const [, startRefresh] = useTransition();
  const { branch, stock, movements, services, canManageCatalog, tenantId, transferTargets } = workspace;
  const attention = stock.filter((line) => line.status !== "ok");
  const chosen = dialog && "itemId" in dialog ? stock.find((line) => line.id === dialog.itemId) : undefined;
  const chosenService = dialog?.type === "supplies" ? services.find((service) => service.id === dialog.serviceId) : undefined;

  // the dialog closes with the refreshed numbers, so the next one never opens on a count from before the change
  function done(message: string): void {
    startRefresh(() => {
      router.refresh();
      setDialog(null);
      setNotice(message);
    });
  }

  const heading = (
    <PageHeading
      title="Inventory"
      description={branch ? `Stock at ${branch.name}. Completed appointments use the supplies their services list.` : "Supplies and products, counted per branch."}
      actions={workspace.included && branch && canManageCatalog ? (
        <Button variant="brand" className="rounded-lg" onClick={() => setDialog({ type: "item" })}>Add item</Button>
      ) : undefined}
    />
  );

  if (!workspace.included) {
    return (
      <PageContent>
        {heading}
        <PlanUpgradeNotice basePath={basePath} canChangePlan={canChangePlan}>Inventory tracking is not part of your plan.</PlanUpgradeNotice>
      </PageContent>
    );
  }

  if (!branch) {
    return (
      <PageContent>
        {heading}
        <EmptyState title="No Open Branch" description="Open a branch to start counting stock." />
      </PageContent>
    );
  }

  const actionsFor = (line: StockLine) => [
    { label: "Receive stock", onSelect: () => setDialog({ type: "change", itemId: line.id, kind: "receive" }) },
    { label: "Count stock", onSelect: () => setDialog({ type: "change", itemId: line.id, kind: "count" }) },
    { label: "Adjust stock", onSelect: () => setDialog({ type: "change", itemId: line.id, kind: "adjust" }) },
    ...(transferTargets.length ? [{ label: "Transfer to branch", onSelect: () => setDialog({ type: "transfer", itemId: line.id }) }] : []),
    ...(canManageCatalog ? [{ label: "Edit item", onSelect: () => setDialog({ type: "item", itemId: line.id }) }] : []),
  ];

  return (
    <PageContent>
      {heading}
      {notice ? <p role="status" className="rounded-lg bg-wash p-3 text-sm text-success">{notice}</p> : null}
      <MetricGrid columns={3}>
        <MetricCard label="Items Tracked" value={stock.length} caption={`At ${branch.name}`} icon="box" featured />
        <MetricCard label="Need Attention" value={attention.length} caption="At or below reorder level" icon="warning" />
        <MetricCard label="Stock Value" value={formatPeso(stockValueCents(stock))} caption="On hand, at cost" icon="card" />
      </MetricGrid>

      {attention.length ? (
        <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm text-warn-fg">
          <strong>Reorder soon:</strong> {attention.map((line) => `${line.name} (${formatQuantity(line.quantity)} ${line.unit})`).join(", ")}.
        </p>
      ) : null}

      <Surface className={surfaceClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Stock on Hand</h2>
        </div>
        {stock.length ? (
          <StackTable className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Stock on hand at {branch.name}</caption>
            <thead>
              <tr className={tableHeaderClass}>
                <th scope="col" className={cn(headSpace, "w-[30%]")}>Item</th>
                <th scope="col" className={headSpace}>On Hand</th>
                <th scope="col" className={headSpace}>Reorder At</th>
                <th scope="col" className={headSpace}>Unit Cost</th>
                <th scope="col" className="w-28 px-2 py-3">Status</th>
                <th scope="col" className="w-19 px-2 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {stock.map((line) => (
                <tr key={line.id} className={tableRowClass}>
                  <th scope="row" className={cn(cellSpace, "wrap-anywhere font-semibold text-ink")}>
                    {line.name}
                    {line.sku ? <span className="mt-0.5 block text-xs font-normal text-muted">SKU {line.sku}</span> : null}
                  </th>
                  <td className={cn(cellSpace, "font-semibold tabular-nums text-ink")} data-label="On hand">{formatQuantity(line.quantity)} {line.unit}</td>
                  <td className={cn(cellSpace, "tabular-nums text-muted")} data-label="Reorder at">{line.reorderLevel > 0 ? `${formatQuantity(line.reorderLevel)} ${line.unit}` : "—"}</td>
                  <td className={cn(cellSpace, "tabular-nums text-muted")} data-label="Unit cost">{formatPeso(line.unitCostCents)}</td>
                  <td className="px-2 py-3.5" data-label="Status"><StatusPill tone={STATUS[line.status].tone}>{STATUS[line.status].label}</StatusPill></td>
                  <td className="px-2 text-center"><RowActions label={`Actions for ${line.name}`} actions={actionsFor(line)} /></td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        ) : (
          <EmptyState compact title="No Items Yet"
            description={canManageCatalog ? "Add the supplies and products you keep, then receive your first delivery." : "The owner or an admin adds the items you keep."} />
        )}
      </Surface>

      {canManageCatalog ? (
        <Surface className={surfaceClass}>
          <div className="border-b border-hairline p-4 sm:px-6">
            <h2 className="text-base font-semibold leading-6 text-ink">Service Supplies</h2>
            <p className="mt-1 text-sm text-muted">What each service uses. It is taken from stock when the appointment is completed, and put back if it is reopened.</p>
          </div>
          {services.length ? (
            <ul className="divide-y divide-hairline">
              {services.map((service) => {
                const names = service.supplies.map((supply) => {
                  const item = stock.find((line) => line.id === supply.itemId);
                  return item ? `${item.name} ${formatQuantity(supply.quantity)} ${item.unit}` : null;
                }).filter((name): name is string => Boolean(name));
                return (
                  <li key={service.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                    <div className="min-w-0">
                      <p className="wrap-anywhere text-sm font-semibold text-ink">{service.name}</p>
                      <p className="mt-0.5 wrap-anywhere text-xs text-muted">{names.length ? names.join(" · ") : "No supplies"}</p>
                    </div>
                    <Button variant="outline" disabled={!stock.length} onClick={() => setDialog({ type: "supplies", serviceId: service.id })}>Edit supplies</Button>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState compact title="No Services Yet" description="Services you offer show up here." />}
        </Surface>
      ) : null}

      <Surface className={surfaceClass}>
        <div className="border-b border-hairline p-4 sm:px-6">
          <h2 className="text-base font-semibold leading-6 text-ink">Recent Movements</h2>
          <p className="mt-1 text-sm text-muted">The last 50 changes at {branch.name}. Every change is kept.</p>
        </div>
        {movements.length ? (
          <StackTable className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Recent stock movements at {branch.name}</caption>
            <thead>
              <tr className={tableHeaderClass}>
                <th scope="col" className={cn(headSpace, "w-[22%]")}>When</th>
                <th scope="col" className={headSpace}>Item</th>
                <th scope="col" className={headSpace}>Type</th>
                <th scope="col" className={headSpace}>Change</th>
                <th scope="col" className={headSpace}>Balance</th>
                <th scope="col" className={headSpace}>Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {movements.map((movement) => (
                <tr key={movement.id} className={tableRowClass}>
                  <th scope="row" className={cn(cellSpace, "font-medium text-ink")}>
                    {formatDateManila(movement.at)}
                    <span className="mt-0.5 block text-xs font-normal tabular-nums text-muted">{formatTimeManila(movement.at)}</span>
                  </th>
                  <td className={cn(cellSpace, "wrap-anywhere text-ink")} data-label="Item">{movement.itemName}</td>
                  <td className={cn(cellSpace, "text-body")} data-label="Type">{MOVEMENT_LABELS[movement.kind]}</td>
                  <td className={cn(cellSpace, "font-semibold tabular-nums", movement.quantity < 0 ? "text-danger-dark" : "text-success")} data-label="Change">
                    {signedQuantity(movement.quantity)} {movement.unit}
                  </td>
                  <td className={cn(cellSpace, "tabular-nums text-muted")} data-label="Balance">{formatQuantity(movement.balanceAfter)} {movement.unit}</td>
                  <td className={cn(cellSpace, "wrap-anywhere text-muted")} data-label="Note">
                    {movement.note ?? "—"}
                    {movement.byName ? <span className="mt-0.5 block text-xs">by {movement.byName}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </StackTable>
        ) : <EmptyState compact title="No Movements Yet" description="Deliveries, counts, transfers and completed services show up here." />}
      </Surface>

      {dialog?.type === "item" ? (
        <ItemEditor key={dialog.itemId ?? "new"} tenantId={tenantId} item={chosen} onClose={() => setDialog(null)} onDone={done} />
      ) : dialog?.type === "change" && chosen ? (
        <StockChangeDialog key={`${chosen.id}-${dialog.kind}`} tenantId={tenantId} branch={branch} line={chosen} kind={dialog.kind} onClose={() => setDialog(null)} onDone={done} />
      ) : dialog?.type === "transfer" && chosen ? (
        <TransferDialog key={chosen.id} tenantId={tenantId} branch={branch} line={chosen} targets={transferTargets} onClose={() => setDialog(null)} onDone={done} />
      ) : dialog?.type === "supplies" && chosenService ? (
        <SuppliesEditor key={chosenService.id} tenantId={tenantId} service={chosenService} items={stock} onClose={() => setDialog(null)} onDone={done} />
      ) : null}
    </PageContent>
  );
}
