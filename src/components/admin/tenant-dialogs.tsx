"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { REASON_MAX, REASON_MIN } from "@/features/admin/schema";
import { daysUntil, formatDay, formatMoney, type TenantItem, type TenantList } from "@/features/tenants/model";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";
import { Select } from "./select";
import { ConfirmationCard, FormCard } from "./verification-dialogs";

function validReason(value: string): boolean {
  const length = value.trim().length;
  return length >= REASON_MIN && length <= REASON_MAX;
}

function Notice({ children }: { children: string }) {
  return (
    <div className="flex items-start gap-[10px] rounded-lg bg-mist p-3 text-xs leading-[18px]">
      <Icon name="alert" className="size-[18px] shrink-0" />
      <p>{children}</p>
    </div>
  );
}

function DialogError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-lg bg-danger-bg p-3 text-center text-xs leading-[18px] text-danger-dark">
      {message}
    </p>
  ) : null;
}

function ReasonField({
  value,
  onChange,
  showError,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  showError: boolean;
  disabled: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const errorId = useId();
  const invalid = showError && !validReason(value);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold leading-6">
        Reason for change <span className="text-danger">*</span>
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={REASON_MAX}
        rows={3}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={errorId}
        placeholder="Explain why this change is needed"
        className={inputClasses(invalid, true)}
      />
      <p id={errorId} role={invalid ? "alert" : undefined} className={cn("text-xs leading-[18px]", invalid ? "text-danger" : "text-muted")}>
        {invalid ? `Enter a clear reason between ${REASON_MIN} and ${REASON_MAX} characters.` : "Reason required · Stored with the change"}
      </p>
    </div>
  );
}

function useReason(onValid: (reason: string) => void) {
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validReason(reason)) {
      setShowError(true);
      return;
    }
    onValid(reason.trim());
  }
  return { reason, setReason, showError, submit };
}

export type AccessMode = "suspend" | "reactivate";

/** suspend or reactivate one business or many */
export function AccessDialog({
  mode,
  names,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  mode: AccessMode;
  names: string[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const { reason, setReason, showError, submit } = useReason(onConfirm);
  const suspending = mode === "suspend";
  const count = names.length;
  const many = `${count} businesses`;
  const who = count <= 2 ? names.join(" and ") : many;
  const label = `${suspending ? "Suspend" : "Reactivate"} ${count === 1 ? "business" : many}`;

  return (
    <form onSubmit={submit} noValidate>
      <ConfirmationCard icon={suspending ? "status-danger" : "status-info"} title={`${label}?`}>
        <p className="break-words text-center text-sm leading-[21px] text-muted">
          {suspending
            ? `${who} can no longer make changes, and their website is hidden. They can still open billing.`
            : `${who} can make changes again, and a published website becomes visible.`}
        </p>
        <ReasonField value={reason} onChange={setReason} showError={showError} disabled={busy} autoFocus />
        <DialogError message={error} />
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button size="form" variant={suspending ? "danger" : "brand"} type="submit" className="min-w-[147px]" disabled={busy}>
            {busy ? "Saving…" : label}
          </Button>
        </div>
      </ConfirmationCard>
    </form>
  );
}

/** what the database will do with this choice (change_tenant_plan) */
function planEffect(tenant: TenantItem, plan: TenantList["plans"][number], now: string): string {
  if (plan.code === tenant.planCode) {
    return tenant.scheduledPlan
      ? `Cancels the scheduled move to ${tenant.scheduledPlan.name}.`
      : "This is their current plan.";
  }
  if (tenant.billingStatus === "trialing") return "Applies immediately. Nothing is charged during the free trial.";
  const renewsLater = tenant.nextBilling !== null && daysUntil(tenant.nextBilling, now) > 0;
  if (plan.price < tenant.price && renewsLater) {
    return `Applies on ${formatDay(tenant.nextBilling)}. They keep ${tenant.planName} until then.`;
  }
  return "Applies immediately. The new price starts on the next invoice.";
}

export function PlanDialog({
  tenant,
  plans,
  now,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  tenant: TenantItem;
  plans: TenantList["plans"];
  now: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (planCode: string, reason: string) => void;
}) {
  const [planCode, setPlanCode] = useState(tenant.planCode);
  const { reason, setReason, showError, submit } = useReason((value) => onConfirm(planCode, value));
  const plan = plans.find((entry) => entry.code === planCode);
  const changes = planCode !== tenant.planCode || tenant.scheduledPlan !== null;

  return (
    <form onSubmit={submit} noValidate>
      <FormCard title="Change plan" onClose={onClose}>
        <p className="break-words text-sm leading-[21px] text-muted">
          {tenant.name} · {tenant.planName} ({formatMoney(tenant.price)}/month)
        </p>
        <Select
          label="Subscription plan"
          labelClassName="text-sm"
          value={planCode}
          onChange={setPlanCode}
          options={plans.map((entry) => ({ value: entry.code, label: entry.name, detail: `${formatMoney(entry.price)}/month` }))}
        />
        {plan ? <Notice>{planEffect(tenant, plan, now)}</Notice> : null}
        <ReasonField value={reason} onChange={setReason} showError={showError} disabled={busy} />
        <DialogError message={error} />
        <div className="flex flex-wrap items-center justify-end gap-[10px]">
          <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="form" variant="brand" type="submit" className="min-w-[124px]" disabled={busy || !changes}>
            {busy ? "Saving…" : planCode === tenant.planCode ? "Keep this plan" : "Change plan"}
          </Button>
        </div>
      </FormCard>
    </form>
  );
}
