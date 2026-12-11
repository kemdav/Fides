"use client";

import { useState } from "react";
import { setMemberBranchesAction } from "@/app/actions/branches";
import { Button, Modal } from "@/components/ui";
import { Checkbox } from "@/components/ui/checkbox";
import type { Branch, MemberAccess } from "@/features/branches/model";

const ROLE_LABELS: Record<string, string> = { admin: "Admin", receptionist: "Receptionist", staff: "Staff" };

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export function MemberAccessModal({
  tenantId,
  member,
  branches,
  onClose,
  onSaved,
}: {
  tenantId: string;
  member: MemberAccess;
  branches: Branch[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const active = branches.filter((branch) => branch.active);
  const [everywhere, setEverywhere] = useState(member.branchIds.length === 0);
  const [chosen, setChosen] = useState<string[]>(member.branchIds.filter((id) => active.some((branch) => branch.id === id)));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggle(id: string, on: boolean) {
    setChosen((current) => (on ? [...current, id] : current.filter((value) => value !== id)));
  }

  async function submit() {
    if (!everywhere && chosen.length === 0) {
      setError("Choose at least one branch, or let them work in every branch.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await setMemberBranchesAction({ tenantId, profileId: member.profileId, branchIds: everywhere ? [] : chosen }).catch(() => null);
    setSaving(false);
    if (result?.ok) return onSaved(result.value.message);
    setError(result?.error ?? "The change did not save. Check your connection and try again.");
  }

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : onClose())}
      unstyled
      size="md"
      labelledBy="member-access-title"
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-6 text-ink shadow-2xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="flex flex-col gap-1">
          <h2 id="member-access-title" className="font-display text-2xl text-ink">
            Branch Access
          </h2>
          <p className="break-words text-sm text-muted">
            {member.name} · {roleLabel(member.role)}
          </p>
        </div>
        <p className="text-sm text-muted">
          They only see and change appointments, payments, staff, schedules and stock of the branches you choose. Customers and services stay shared.
        </p>
        {error ? (
          <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm font-medium text-danger-dark">
            {error}
          </p>
        ) : null}
        <fieldset className="flex flex-col gap-3" disabled={saving}>
          <legend className="sr-only">Branches</legend>
          <Checkbox checked={everywhere} onChange={setEverywhere} label={<span className="font-semibold">Every branch</span>} />
          <div className="flex flex-col gap-3 border-t border-hairline pt-3">
            {active.map((branch) => (
              <Checkbox
                key={branch.id}
                checked={everywhere || chosen.includes(branch.id)}
                disabled={everywhere}
                onChange={(on) => toggle(branch.id, on)}
                label={branch.name}
              />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="form" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="form" disabled={saving}>
            {saving ? "Saving…" : "Save access"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
