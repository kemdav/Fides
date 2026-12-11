"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { changeTenantPlanAction, sendBillingRemindersAction, setTenantAccessAction, type DecisionValue } from "@/app/actions/admin";
import type { PlanOption, TenantItem } from "@/features/tenants/model";
import type { ActionResult } from "@/lib/result";
import { AccessDialog, PlanDialog, type AccessMode } from "./tenant-dialogs";
import { Modal } from "@/components/ui/modal";
import { adminDialog, ResultDialog } from "./verification-dialogs";

type DialogState =
  | { type: "access"; mode: AccessMode; tenants: TenantItem[]; done?: () => void }
  | { type: "plan"; tenant: TenantItem }
  | { type: "result"; title: string; message: string };

/** the dialogs and server calls behind every tenant action */
export function useTenantActions(plans: PlanOption[], now: string) {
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

  async function run(title: string, action: () => Promise<ActionResult<DecisionValue>>, done?: () => void) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        // a failed action without a dialog (a reminder) still needs to be seen
        setDialog((current) => current ?? { type: "result", title: "That did not work", message: result.error });
        if (result.code === "CONFLICT" || result.code === "NOT_FOUND") router.refresh();
        return;
      }
      done?.();
      setDialog({ type: "result", title, message: [result.message, result.value.warning].filter(Boolean).join(" ") });
      router.refresh();
    } catch {
      const message = "The request did not finish. Check your connection, then reload to see whether it went through.";
      setError(message);
      setDialog((current) => current ?? { type: "result", title: "That did not work", message });
    } finally {
      setBusy(false);
    }
  }

  const dialogs: ReactNode = (
    <Modal {...adminDialog} open={dialog !== null} onClose={close} size="form">
      {dialog?.type === "access" ? (
        <AccessDialog
          mode={dialog.mode}
          names={dialog.tenants.map((tenant) => tenant.name)}
          busy={busy}
          error={error}
          onCancel={close}
          onConfirm={(reason) =>
            void run(
              "Changes saved",
              () =>
                setTenantAccessAction({
                  applicationIds: dialog.tenants.map((tenant) => tenant.id),
                  access: dialog.mode === "suspend" ? "suspended" : "active",
                  reason,
                }),
              dialog.done
            )
          }
        />
      ) : null}
      {dialog?.type === "plan" ? (
        <PlanDialog
          tenant={dialog.tenant}
          plans={plans}
          now={now}
          busy={busy}
          error={error}
          onClose={close}
          onConfirm={(planCode, reason) =>
            void run("Plan updated", () => changeTenantPlanAction({ applicationId: dialog.tenant.id, planCode, reason }))
          }
        />
      ) : null}
      {dialog?.type === "result" ? <ResultDialog title={dialog.title} message={dialog.message} onDone={close} /> : null}
    </Modal>
  );

  return {
    busy,
    dialogs,
    openAccess: (mode: AccessMode, tenants: TenantItem[], done?: () => void) => open({ type: "access", mode, tenants, done }),
    openPlan: (tenant: TenantItem) => open({ type: "plan", tenant }),
    sendReminders: (tenants: TenantItem[], done?: () => void) =>
      void run("Reminders sent", () => sendBillingRemindersAction({ applicationIds: tenants.map((tenant) => tenant.id) }), done),
  };
}
