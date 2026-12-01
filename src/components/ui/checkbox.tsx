import type { InputHTMLAttributes, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "checked" | "onChange" | "className"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Text beside the box. For a box with no visible text, pass an `sr-only` span. */
  label: ReactNode;
  /** `start` keeps the box on the first line of a long or two-line label. */
  align?: "center" | "start";
  className?: string;
};

/** The one checkbox. Use it instead of a raw `<input type="checkbox">`. */
export function Checkbox({ checked, onChange, label, align = "center", className, ...input }: CheckboxProps) {
  return (
    <label
      className={cn(
        "flex w-fit cursor-pointer gap-[10px] text-sm leading-[21px] has-disabled:cursor-not-allowed has-disabled:opacity-50",
        align === "start" ? "items-start" : "items-center",
        className
      )}
    >
      <span className={cn("relative flex size-4 shrink-0", align === "start" && "mt-[3px]")}>
        <input
          {...input}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className={cn(
            "peer size-4 appearance-none rounded-[2px] border border-subtle bg-white checked:border-burnt checked:bg-burnt",
            "aria-invalid:border-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
          )}
        />
        <Icon
          name="check"
          weight="bold"
          className="pointer-events-none absolute inset-0 m-auto hidden size-3 text-white peer-checked:block"
        />
      </span>
      {label}
    </label>
  );
}
