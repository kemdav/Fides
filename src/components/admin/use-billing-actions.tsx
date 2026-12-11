"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { extendInvoiceAction, rejectPaymentAction, verifyPaymentAction, voidInvoiceAction, type DecisionValue } from "@/app/actions/admin";
import type { InvoiceItem, ProofItem } from "@/features/billing/admin/model";
import type { ActionResult } from "@/lib/result";
import { ExtendDueDialog, ReceiptDialog, RejectPaymentDialog, VerifyDialog, VoidInvoiceDialog } from "./billing-dialogs";
import { Modal } from "@/components/ui/modal";
import { adminDialog, ResultDialog } from "./verification-dialogs";

type DialogState =
  | { type: "receipt"; proof: ProofItem }
  | { type: "verify"; proof: ProofItem }
  | { type: "reject"; proof: ProofItem }
  | { type: "void"; invoice: InvoiceItem }
  | { type: "extend"; invoice: InvoiceItem }
  | { type: "result"; title: string; message: string };

/** the dialogs and server calls behind every billing action */
export function useBillingActions(now: string) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open(next: DialogState) {
    setError(null);
    setDialog(next);
  }

  function close() {
    if (!busy) setDialog(null);
  }

  async function run(title: string, action: () => Promise<ActionResult<DecisionValue>>) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        // someone else already decided it: show what is true now
        if (result.code === "CONFLICT" || result.code === "NOT_FOUND") router.refresh();
        return;
      }
      setDialog({ type: "result", title, message: result.message ?? "Done." });
      router.refresh();
    } catch {
      setError("The request did not finish. Check your connection, then reload to see whether it went through.");
    } finally {
      setBusy(false);
    }
  }

  const common = { busy, error, onClose: close };

  const dialogs: ReactNode = (
    <Modal {...adminDialog} open={dialog !== null} onClose={close} size="wide">
      {dialog?.type === "receipt" ? <ReceiptDialog proof={dialog.proof} onClose={close} /> : null}
      {dialog?.type === "verify" ? (
        <VerifyDialog
          {...common}
          proof={dialog.proof}
          onConfirm={(amountCents) => void run("Payment verified", () => verifyPaymentAction({ submissionId: dialog.proof.id, amountCents }))}
        />
      ) : null}
      {dialog?.type === "reject" ? (
        <RejectPaymentDialog
          {...common}
          proof={dialog.proof}
          onConfirm={(reason) => void run("Payment rejected", () => rejectPaymentAction({ submissionId: dialog.proof.id, reason }))}
        />
      ) : null}
      {dialog?.type === "void" ? (
        <VoidInvoiceDialog
          {...common}
          invoice={dialog.invoice}
          onConfirm={(reason) => void run("Invoice voided", () => voidInvoiceAction({ invoiceId: dialog.invoice.id, reason }))}
        />
      ) : null}
      {dialog?.type === "extend" ? (
        <ExtendDueDialog
          {...common}
          invoice={dialog.invoice}
          now={now}
          onConfirm={(dueDate, reason) => void run("Due date extended", () => extendInvoiceAction({ invoiceId: dialog.invoice.id, dueDate, reason }))}
        />
      ) : null}
      {dialog?.type === "result" ? <ResultDialog title={dialog.title} message={dialog.message} onDone={close} /> : null}
    </Modal>
  );

  return {
    dialogs,
    viewReceipt: (proof: ProofItem) => open({ type: "receipt", proof }),
    verify: (proof: ProofItem) => open({ type: "verify", proof }),
    reject: (proof: ProofItem) => open({ type: "reject", proof }),
    voidInvoice: (invoice: InvoiceItem) => open({ type: "void", invoice }),
    extend: (invoice: InvoiceItem) => open({ type: "extend", invoice }),
  };
}
