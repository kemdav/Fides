"use client";

import Link from "next/link";
import { useId } from "react";
import type { JSX, ReactNode } from "react";
import { StatusPill } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { timezoneLabel } from "@/features/customer-appointments/model";
import { formatPeso, MANILA_TIMEZONE } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerTenantLogo } from "./customer-tenant-logo";
import { receiptCharges, receiptDateTime, receiptMethod, receiptStatuses } from "@/features/customer-receipts/model";
import type { CustomerReceipt } from "@/features/customer-receipts/model";
import styles from "./customer-receipt.module.css";

export function CustomerReceiptDialog({ receipt, customerName, downloading, error, onClose, onDownload, onPreview }: {
  receipt: CustomerReceipt | null;
  customerName: string;
  downloading: boolean;
  error: string | null;
  onClose: () => void;
  onDownload: () => void;
  onPreview: () => void;
}): JSX.Element {
  const titleId = useId();
  const { slug } = useTenant();

  return (
    <DashboardModal open={receipt !== null} onClose={onClose} labelledBy={titleId}
      closeOnBackdrop className={styles.receiptDialog}>
      <DashboardModalHeader titleId={titleId} title="Payment Receipt" onClose={onClose} />
      {receipt && (
        <>
          <DashboardModalBody className="print:overflow-visible print:p-0">
            <ReceiptDocument receipt={receipt} customerName={customerName} />
            {error && <p role="alert" className="mt-3 text-sm text-danger-dark">{error}</p>}
          </DashboardModalBody>
          <DashboardModalFooter className="max-sm:[&>*]:flex-1">
            <Link href={`/${slug}/customer/services`} onClick={onClose} className={buttonClasses({ variant: "outline", size: "dialog" })}>
              Book Again
            </Link>
            <Button variant="outline" size="dialog" onClick={onPreview}>Preview PDF</Button>
            <Button variant="brand" size="dialog" disabled={downloading} onClick={onDownload}>
              {downloading ? "Preparing PDF..." : "Download as PDF"}
            </Button>
          </DashboardModalFooter>
        </>
      )}
    </DashboardModal>
  );
}

function ReceiptDocument({ receipt, customerName }: { receipt: CustomerReceipt; customerName: string }): JSX.Element {
  const { businessName, address, phone, email, show_contact_details } = useTenant();
  const { booking } = receipt;
  const contact = show_contact_details === false ? [] : [phone, email].filter(Boolean);
  const inactive = receipt.status === "Refunded" || receipt.status === "Voided";

  return (
    <article className="printable-receipt space-y-5 text-sm">
      <div className="flex items-start gap-3">
        <CustomerTenantLogo eager />
        <div className="min-w-0 wrap-anywhere">
          <p className="hidden font-display text-2xl print:block">Payment Receipt</p>
          <h3 className="text-base font-semibold">{businessName}</h3>
          <address className="text-muted not-italic">
            <span className="block">{booking.address || address || "Address Unavailable"}</span>
            {contact.length > 0 && <span className="block">{contact.join(" · ")}</span>}
          </address>
        </div>
      </div>
      {inactive && (
        <p role="note" className="rounded-xl bg-danger-bg p-3 text-danger-dark">
          {receipt.status === "Refunded"
            ? `This payment was refunded${receipt.refundedAt ? ` on ${receiptDateTime(receipt.refundedAt)}` : ""}.`
            : `This payment was voided${receipt.voidedAt ? ` on ${receiptDateTime(receipt.voidedAt)}` : ""}.`}
          {" "}It is not counted as money paid.
        </p>
      )}
      <dl className="grid gap-3 rounded-xl border border-hairline bg-mist p-4 sm:grid-cols-2">
        <ReceiptField label="Receipt #"><span className="font-mono">{receipt.number}</span></ReceiptField>
        <ReceiptField label="Booking ID"><span className="font-mono">{booking.reference}</span></ReceiptField>
        <ReceiptField label="Payment Date">
          <time dateTime={receipt.paidAt}>{receiptDateTime(receipt.paidAt)}</time>
          <span className="block text-xs font-normal text-muted">{timezoneLabel(MANILA_TIMEZONE)}</span>
        </ReceiptField>
        <ReceiptField label="Status"><StatusPill tone={receiptStatuses[receipt.status]}>{receipt.status}</StatusPill></ReceiptField>
        <ReceiptField label="Payment Method">{receiptMethod(receipt.method)}</ReceiptField>
        <ReceiptField label="Reference Number">{receipt.reference}</ReceiptField>
      </dl>
      <section className="space-y-2">
        <h3 className="font-semibold">Appointment Summary</h3>
        <dl className="grid gap-3 rounded-xl border border-hairline p-4 sm:grid-cols-2">
          <ReceiptField label="Customer">{customerName}</ReceiptField>
          <ReceiptField label="Appointment Date"><time dateTime={booking.startsAt}>{receiptDateTime(booking.startsAt)}</time></ReceiptField>
          <ReceiptField label="Branch">{booking.branchName || "Main Branch"}</ReceiptField>
          <ReceiptField label="Specialist">{booking.staffName || "Unassigned"}</ReceiptField>
        </dl>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Service Breakdown</h3>
        <dl className="divide-y divide-hairline rounded-xl border border-hairline px-4">
          {receiptCharges(booking).map((charge) => <Amount key={charge.label} label={charge.label} cents={charge.cents} />)}
          <Amount label="Booking Total" cents={booking.totalCents} />
          {receipt.previouslyPaid > 0 && <Amount label="Previous Payments" cents={receipt.previouslyPaid} />}
          {receipt.netCents > 0 && <Amount label="Net Amount" cents={receipt.netCents} />}
          {receipt.vatCents > 0 && <Amount label="VAT" cents={receipt.vatCents} />}
          <Amount label="Total Paid (This Payment)" cents={receipt.amountCents} emphasized />
          <Amount label="Remaining Balance at Payment" cents={receipt.remaining} emphasized />
        </dl>
        <p className="text-xs text-muted">
          Operational receipt issued through Fides. It is not a tax invoice or an official BIR receipt.
          {receipt.vatCents === 0 && " VAT details are not recorded for this payment."}
        </p>
      </section>
    </article>
  );
}

function ReceiptField({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 wrap-anywhere font-semibold">{children}</dd>
    </div>
  );
}

function Amount({ label, cents, emphasized }: { label: string; cents: number; emphasized?: boolean }): JSX.Element {
  return (
    <div className={`flex justify-between gap-4 py-2.5 break-inside-avoid ${emphasized ? "font-bold" : ""}`}>
      <dt className="min-w-0 wrap-anywhere">{label}</dt>
      <dd className="shrink-0 tabular-nums">{formatPeso(cents)}</dd>
    </div>
  );
}
