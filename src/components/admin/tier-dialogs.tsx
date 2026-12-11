"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { draftOf, inputFromDraft, subscribersLabel, type Plan, type PlanDraft } from "@/features/plans/model";
import { planInput, type PlanInput } from "@/features/plans/schema";
import { fieldErrorsFrom, type FieldErrors } from "@/lib/result";
import { TextField } from "./fields";
import { Icon } from "./icon";
import { ConfirmationCard, FormCard } from "./verification-dialogs";

function Problem({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="text-xs leading-[18px] text-danger">
      {message}
    </p>
  ) : null;
}

function TextBox({ label, value, onChange, hint, error, rows }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  rows: number;
}) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold leading-5 text-ink">
        {label}
      </label>
      {hint ? <p className="text-xs leading-[18px] text-muted">{hint}</p> : null}
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={inputClasses(Boolean(error), true)}
      />
      <Problem id={errorId} message={error} />
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-5">{label}</p>
        <p className="text-xs leading-[18px] text-muted">{hint}</p>
      </div>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

export function PlanFormDialog({
  plan,
  busy,
  error,
  onClose,
  onSave,
  onArchive,
}: {
  plan?: Plan;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: PlanInput) => void;
  onArchive?: () => void;
}) {
  const [draft, setDraft] = useState<PlanDraft>(() => draftOf(plan));
  const [errors, setErrors] = useState<FieldErrors>({});
  const featuresError = Object.entries(errors).find(([key]) => key.startsWith("features"))?.[1];

  function set<K extends keyof PlanDraft>(key: K, value: PlanDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !name.startsWith(key))));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = planInput.safeParse(inputFromDraft(draft, plan?.code));
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error.issues));
      return;
    }
    onSave(parsed.data);
  }

  const priceChanges = plan && Number(draft.price) > 0 && Number(draft.price) !== plan.price;

  return (
    <form onSubmit={submit} noValidate>
      <FormCard title={plan ? `Edit ${plan.name}` : "Create plan"} onClose={onClose}>
        <TextField label="Plan name" required value={draft.name} onChange={(value) => set("name", value)} error={errors.name} placeholder="e.g. Studio" autoFocus />
        <TextField label="Monthly price (PHP)" required value={draft.price} onChange={(value) => set("price", value)} error={errors.price} inputMode="decimal" placeholder="999" />
        {priceChanges && plan.subscribers > 0 ? (
          <p role="status" className="rounded-lg bg-warn-bg p-3 text-xs leading-[18px] text-warn-fg">
            {subscribersLabel(plan.subscribers)}: they pay the new price from their next invoice, and are emailed about it now.
          </p>
        ) : null}
        <TextField label="Small heading" value={draft.eyebrow} onChange={(value) => set("eyebrow", value)} error={errors.eyebrow} placeholder="e.g. GROWING TEAMS" />
        <TextBox label="Description" rows={2} value={draft.description} onChange={(value) => set("description", value)} error={errors.description} />
        <TextBox
          label="Features on the pricing page"
          hint="One per line. Start with “Everything in Basic” to build on another plan. The limits and options below are added to the pricing page for you, so do not repeat them."
          rows={5}
          value={draft.features}
          onChange={(value) => set("features", value)}
          error={featuresError}
        />

        <fieldset className="flex flex-col gap-3 border-t border-hairline pt-3">
          <legend className="text-sm font-semibold">Limits</legend>
          <p className="text-xs leading-[18px] text-muted">Leave a box empty for unlimited.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField label="Staff" value={draft.staffLimit} onChange={(value) => set("staffLimit", value)} error={errors.staffLimit} inputMode="numeric" placeholder="Unlimited" />
            <TextField label="Locations" value={draft.branchLimit} onChange={(value) => set("branchLimit", value)} error={errors.branchLimit} inputMode="numeric" placeholder="Unlimited" />
            <TextField
              label="Bookings a month"
              value={draft.appointmentLimit}
              onChange={(value) => set("appointmentLimit", value)}
              error={errors.appointmentLimit}
              inputMode="numeric"
              placeholder="Unlimited"
            />
          </div>
        </fieldset>

        <div className="flex flex-col gap-3 border-t border-hairline pt-3">
          <Toggle label="Custom domain" hint="Use their own web address" checked={draft.customDomain} onChange={() => set("customDomain", !draft.customDomain)} />
          <Toggle label="Commission reports" hint="Commission figures in Reports" checked={draft.commissions} onChange={() => set("commissions", !draft.commissions)} />
          <Toggle label="Inventory" hint="Stock per location, transfers and supplies used by services" checked={draft.inventory} onChange={() => set("inventory", !draft.inventory)} />
        </div>

        <div className="flex items-center gap-[10px] rounded-lg bg-mist p-3 text-xs leading-[18px]">
          <Icon name="alert" className="size-[18px] shrink-0" />
          <p>Changes apply to everyone on this plan and are recorded in the activity log.</p>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {onArchive ? (
            <Button size="form" variant="secondary" className="mr-auto" onClick={onArchive} disabled={busy}>
              Archive plan
            </Button>
          ) : null}
          <Button size="form" variant="secondary" className="min-w-[100px]" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="form" variant="brand" type="submit" className="min-w-[101px]" disabled={busy}>
            {busy ? "Saving…" : plan ? "Save changes" : "Create plan"}
          </Button>
        </div>
      </FormCard>
    </form>
  );
}

export function ArchivePlanDialog({
  plan,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  plan: Plan;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmationCard icon="status-danger" title="Archive plan?">
      <p className="text-center text-sm leading-6 text-muted">
        {plan.name} will no longer be offered at sign-up or when changing plans. Businesses already on it keep it (
        {subscribersLabel(plan.subscribers)}). You can restore it later.
      </p>
      {error ? (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button variant="secondary" size="formLg" className="min-w-[120px]" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" size="formLg" className="min-w-[147px]" onClick={onConfirm} disabled={busy} autoFocus>
          {busy ? "Archiving…" : "Archive plan"}
        </Button>
      </div>
    </ConfirmationCard>
  );
}
