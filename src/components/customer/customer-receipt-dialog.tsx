"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import type { JSX, ReactNode } from "react";
import { StatusPill } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { timezoneLabel } from "@/features/customer-appointments/model";
import { formatPeso, MANILA_TIMEZONE } from "@/lib/payments";
import { useTenant } from "@/providers/tenant-provider";
import { CustomerTenantLogo } from "./customer-tenant-logo";
import { receiptDateTime, receiptMethod, receiptStatuses } from "./customer-receipts-model";
import type { CustomerReceipt } from "./customer-receipts-model";
import styles from "./customer-receipt.module.css";

type ReceiptSelection = { receipt: CustomerReceipt; print: boolean };

export function CustomerReceiptDialog({ selection, customerName, onClose, onPrint }: {
  selection: ReceiptSelection | null;
  customerName: string;
  onClose: () => void;
  onPrint: () => void;
}): JSX.Element {
  const titleId = useId();
  const documentRef = useRef<HTMLDivElement>(null);
  const { slug } = useTenant();

  useEffect(() => {
    if (!selection?.print) return;
    let frame = 0;
    let cancelled = false;
    let timeout = 0;
    const print = (): void => {
      if (cancelled || frame) return;
      window.clearTimeout(timeout);
      frame = window.requestAnimationFrame(() => window.print());
    };
    const logo = documentRef.current?.querySelector("img");
    if (logo && !logo.complete) {
      // give a cold logo load time to finish before the browser captures the receipt
      timeout = window.setTimeout(print, 1500);
      void logo.decode().then(print, print);
    } else {
      print();
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.cancelAnimationFrame(frame);
    };
  }, [selection]);

  return (
    <DashboardModal open={selection !== null} onClose={onClose} labelledBy={titleId}
      closeOnBackdrop className={styles.receiptDialog}>
      <DashboardModalHeader titleId={titleId} title="Payment Receipt" onClose={onClose} />
      {selection && (
        <>
          <DashboardModalBody className="print:overflow-visible print:p-0">
            <div ref={documentRef}><ReceiptDocument receipt={selection.receipt} customerName={customerName} /></div>
          </DashboardModalBody>
          <DashboardModalFooter className="max-sm:[&>*]:flex-1">
            <Link href={`/${slug}/customer/services`} onClick={onClose} className={buttonClasses({ variant: "outline", size: "dialog" })}>
              Book Again
            </Link>
            <Button variant="brand" size="dialog" onClick={onPrint}>Print / Save as PDF</Button>
          </DashboardModalFooter>
        </>
      )}
    </DashboardModal>
  );
}

function ReceiptDocument({ receipt, customerName }: { receipt: CustomerReceipt; customerName: string }): JSX.Element {
  const { businessName, address, phone, email, show_contact_details } = useTenant();
  const { booking, payment } = receipt;
  const lineTotal = booking.lines.reduce((total, line) => total + line.priceCents, 0);
  const adjustment = booking.totalCents - lineTotal;
  const contact = show_contact_details === false ? [] : [phone, email].filter(Boolean);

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
      <dl className="grid gap-3 rounded-xl border border-hairline bg-mist p-4 sm:grid-cols-2">
        <ReceiptField label="Receipt #"><span className="font-mono">{receipt.number}</span></ReceiptField>
        <ReceiptField label="Booking ID"><span className="font-mono">{booking.reference}</span></ReceiptField>
        <ReceiptField label="Payment Date">
          <time dateTime={payment.paidAt}>{receiptDateTime(payment.paidAt)}</time>
          <span className="block text-xs font-normal text-muted">{timezoneLabel(MANILA_TIMEZONE)}</span>
        </ReceiptField>
        <ReceiptField label="Status"><StatusPill tone={receiptStatuses[receipt.status]}>{receipt.status}</StatusPill></ReceiptField>
        <ReceiptField label="Payment Method">{receiptMethod(payment.method)}</ReceiptField>
        <ReceiptField label="Payment Reference">{payment.reference}</ReceiptField>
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
          {booking.lines.length === 0 && <Amount label="Appointment Charges" cents={booking.totalCents} />}
          {booking.lines.map((line) => <Amount key={line.serviceId} label={line.name} cents={line.priceCents} />)}
          {booking.lines.length > 0 && adjustment !== 0 && (
            <Amount label={adjustment > 0 ? "Additional Charges" : "Price Adjustment"} cents={adjustment} />
          )}
          <Amount label="Subtotal" cents={booking.totalCents} />
          {receipt.previouslyPaid > 0 && <Amount label="Previous Payments" cents={receipt.previouslyPaid} />}
          <Amount label="Total Paid (This Payment)" cents={payment.amountCents} emphasized />
          <Amount label="Remaining Balance at Payment" cents={receipt.remaining} emphasized />
        </dl>
        <p className="text-xs text-muted">VAT / Tax details are unavailable in the payment record.</p>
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
