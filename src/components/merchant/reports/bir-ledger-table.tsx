import type { ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { BIR_DISCLAIMER, type LedgerRow, type TaxClass } from "@/features/reports/model";
import { dayLabel, decimalMoney } from "./report-data";
import { numeric, ReportTable } from "./report-ui";

export type LedgerSort = "newest" | "oldest";
const baseHeaders = ["Date / time", "Customer", "Receipt ref.", "Service / qty", "Method"];
const grossColumn = "Gross (PHP)";
const vatHeaders = ["Net Sales (PHP)", "VAT (PHP)", grossColumn];
const nonVatHeaders = [grossColumn, "Tax"];

function receiptCells(row: LedgerRow): string[] {
  return [`${dayLabel(row.day)} · ${row.time}`, row.customer, row.reference, `${row.service} × ${row.quantity}`, row.method];
}

export function ledgerCsvRows(rows: readonly LedgerRow[], tax: TaxClass): (string | number)[][] {
  const grossTotal = rows.reduce((sum, row) => sum + row.grossCents, 0);
  const vatTotal = tax === "vat" ? rows.reduce((sum, row) => sum + row.vatCents, 0) : 0;
  const totalRow: (string | number)[] = tax === "vat"
    ? ["Period total", "", "", "", "", ((grossTotal - vatTotal) / 100).toFixed(2), (vatTotal / 100).toFixed(2), (grossTotal / 100).toFixed(2)]
    : ["Period total", "", "", "", "", (grossTotal / 100).toFixed(2), "0.00"];

  return [
    [BIR_DISCLAIMER],
    [],
    [...baseHeaders, ...(tax === "vat" ? vatHeaders : nonVatHeaders)],
    ...rows.map((row) => {
      const gross = (row.grossCents / 100).toFixed(2);
      return tax === "vat"
        ? [...receiptCells(row), ((row.grossCents - row.vatCents) / 100).toFixed(2), (row.vatCents / 100).toFixed(2), gross]
        : [...receiptCells(row), gross, "Non-VAT"];
    }),
    totalRow,
  ];
}

export function BirLedgerTable({ rows, totals, label, tax, sort, onSort, onReceipt }: {
  /** the page on screen, or every matching entry while printing */
  rows: readonly LedgerRow[];
  /** for the whole period, not only the rows shown */
  totals: { gross: number; vat: number };
  label: string;
  tax: TaxClass;
  sort: LedgerSort;
  onSort: () => void;
  onReceipt: (row: LedgerRow, trigger: HTMLButtonElement) => void;
}): ReactElement {
  const isVat = tax === "vat";
  const taxHeaders = isVat ? vatHeaders : nonVatHeaders;
  return (
    <div className="mt-4">
      <Button variant="ghost" className="mb-2 min-[54rem]:hidden print:hidden" onClick={onSort}>
        {sort === "newest" ? "Newest first" : "Oldest first"}
        <Icon name="chevron-down" className={cn("size-4", sort === "oldest" && "rotate-180")} />
      </Button>
      <ReportTable label={`${label} ledger`} stack>
        <thead><tr>
          <th scope="col" aria-sort={sort === "newest" ? "descending" : "ascending"}>
            <span className="hidden max-[53.99rem]:inline print:hidden">Date / time</span>
            <button type="button" className="flex min-h-10 items-center gap-1 text-left focus-visible:outline-2 focus-visible:outline-focus max-[53.99rem]:hidden" onClick={onSort}>
              Date / time <Icon name="chevron-down" className={cn("size-3.5 print:hidden", sort === "oldest" && "rotate-180")} />
            </button>
          </th>
          {baseHeaders.slice(1).map((header) => <th scope="col" key={header}>{header}</th>)}
          {taxHeaders.map((header) => <th scope="col" key={header} className={numeric}>{header}</th>)}
          <th scope="col" className="text-center" data-action>Action</th>
        </tr></thead>
        <tbody>
          {rows.map((row) => {
            const cells = receiptCells(row);
            const taxCells = isVat
              ? [decimalMoney(row.grossCents - row.vatCents), decimalMoney(row.vatCents), decimalMoney(row.grossCents)]
              : [decimalMoney(row.grossCents), "Non-VAT"];
            return (
              <tr key={row.id} className="hover:bg-mist">
                {cells.map((cell, cellIndex) => (
                  <td key={baseHeaders[cellIndex]} data-label={baseHeaders[cellIndex]} className={cellIndex === 2 ? "font-mono text-xs" : undefined}>{cell}</td>
                ))}
                {taxCells.map((cell, cellIndex) => <td key={taxHeaders[cellIndex]} data-label={taxHeaders[cellIndex]} className={numeric}>{cell}</td>)}
                <td data-label="Action" className="text-center" data-action>
                  <Button variant="ghost" aria-label={`View receipt ${row.reference}`} className="size-10 rounded-lg p-0 text-glyph" onClick={(event) => onReceipt(row, event.currentTarget)}>
                    <Icon name="eye" className="size-5" />
                  </Button>
                </td>
              </tr>
            );
          })}
          {!rows.length && <tr><td colSpan={baseHeaders.length + taxHeaders.length + 1}><EmptyState compact title="No entries" description="Nothing matches the selected period and filters." /></td></tr>}
        </tbody>
        <tfoot className="bg-info-bg"><tr>
          <th scope="row" colSpan={baseHeaders.length}>Period total</th>
          {(isVat ? [totals.gross - totals.vat, totals.vat, totals.gross] : [totals.gross, 0]).map((value, index) =>
            <td key={taxHeaders[index]} data-label={taxHeaders[index]} className={numeric}>{decimalMoney(value)}</td>,
          )}
          <td data-action className="max-[53.99rem]:hidden" />
        </tr></tfoot>
      </ReportTable>
    </div>
  );
}
