import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { staffPasswordRequirements } from "@/lib/merchant/staff-password";
import { cn } from "@/lib/utils";

export function PasswordRequirements({ id, password }: { id: string; password: string }): JSX.Element | null {
  if (!password) return null;
  const titleId = `${id}-title`;
  const metCount = staffPasswordRequirements.filter(({ passes }) => passes(password)).length;

  return (
    <div className="space-y-2 rounded-lg bg-mist px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p id={titleId} className="text-xs font-semibold text-ink">Password requirements</p>
        <span className="shrink-0 text-xs text-muted">{metCount} of {staffPasswordRequirements.length} complete</span>
      </div>
      <ul id={id} aria-labelledby={titleId} className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs leading-4">
        {staffPasswordRequirements.map(({ label, passes }, index) => {
          const met = passes(password);
          return (
            <li key={label} className={cn("flex min-w-0 items-center gap-2", met ? "text-success" : "text-muted",
              index === staffPasswordRequirements.length - 1 && "col-span-2")}>
              <span role="img" aria-label={met ? "Requirement met" : "Requirement not met"}
                className={cn("grid size-4 shrink-0 place-items-center rounded-full",
                  met ? "bg-success text-white" : "border border-outline/60")}>
                {met && <Icon name="check" className="size-2.5" />}
              </span>
              <span className="min-w-0">{label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
