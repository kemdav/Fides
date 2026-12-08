import { cn } from "@/lib/utils";

/** The one on/off switch. Use `Checkbox` for ticking items, this for turning a setting on or off. */
export function Switch({
  id,
  checked,
  onChange,
  label,
  disabled = false,
}: {
  id?: string;
  checked: boolean;
  onChange: () => void;
  /** read out to screen readers: the visible text sits beside the switch */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-burnt" : "bg-line"
      )}
    >
      <span
        aria-hidden
        className={cn("pointer-events-none inline-block size-5 rounded-full bg-white shadow transition duration-200", checked ? "translate-x-5" : "translate-x-0")}
      />
    </button>
  );
}
