"use client";

import { useState } from "react";
import { createBranchAction, updateBranchAction } from "@/app/actions/branches";
import { TextField } from "@/components/admin/fields";
import { Button, Modal } from "@/components/ui";
import type { Branch } from "@/features/branches/model";

type Values = { name: string; address: string; phone: string; email: string };

export function BranchFormModal({
  tenantId,
  branch,
  open,
  onClose,
  onSaved,
}: {
  tenantId: string;
  branch: Branch | null;
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<Values>({
    name: branch?.name ?? "",
    address: branch?.address ?? "",
    phone: branch?.phone ?? "",
    email: branch?.email ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof Values) => (value: string) => setValues((current) => ({ ...current, [key]: value }));

  async function submit() {
    setSaving(true);
    setErrors({});
    setFormError(null);
    const payload = { tenantId, ...values, ...(branch ? { id: branch.id } : {}) };
    const result = await (branch ? updateBranchAction(payload) : createBranchAction(payload));
    setSaving(false);
    if (result.ok) return onSaved(result.value.message);
    if (result.fieldErrors && Object.keys(result.fieldErrors).some((key) => key in values)) setErrors(result.fieldErrors);
    else setFormError(result.error);
  }

  return (
    <Modal
      open={open}
      onClose={() => (saving ? undefined : onClose())}
      unstyled
      labelledBy="branch-form-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 id="branch-form-title" className="font-display text-2xl text-ink">
          {branch ? "Edit Branch" : "Add Branch"}
        </h2>
        {formError ? (
          <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm font-medium text-danger-dark">
            {formError}
          </p>
        ) : null}
        <TextField label="Branch name" required value={values.name} onChange={set("name")} error={errors.name} maxLength={80} disabled={saving} />
        <TextField label="Address" value={values.address} onChange={set("address")} error={errors.address} maxLength={300} disabled={saving} />
        <TextField label="Phone number" type="tel" value={values.phone} onChange={set("phone")} error={errors.phone} maxLength={40} disabled={saving} />
        <TextField label="Email" type="email" value={values.email} onChange={set("email")} error={errors.email} maxLength={254} disabled={saving} />
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="form" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="form" disabled={saving}>
            {saving ? "Saving…" : branch ? "Save changes" : "Add branch"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
