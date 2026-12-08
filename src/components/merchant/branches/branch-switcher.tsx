"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { selectBranchAction } from "@/app/actions/branches";
import { inputClasses } from "@/components/ui";
import type { SwitcherState } from "@/features/branches/service";

export function BranchSwitcher({
  state,
  onSelected,
}: {
  state: SwitcherState;
  onSelected: (branchId: string) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  if (!state.tenantId || state.branches.length < 2 || !state.selectedId) return null;

  async function change(branchId: string) {
    if (!state.tenantId) return;
    setError(null);
    const result = await selectBranchAction({ tenantId: state.tenantId, branchId });
    if (!result.ok) return setError(result.error);
    onSelected(result.value.selectedId);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs leading-[18px] tracking-[1.3px] text-glyph">
        BRANCH
      </label>
      <select
        id={id}
        value={state.selectedId}
        onChange={(event) => void change(event.target.value)}
        className={`${inputClasses(false)} h-10 cursor-pointer py-0 text-sm`}
      >
        {state.branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-xs text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
