import type { ComponentPropsWithoutRef, JSX, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const interactiveRing =
  "ring-2 ring-transparent transition-shadow hover:ring-burnt/40 focus-visible:outline-none focus-visible:ring-burnt/40";

export function Surface({ className, children, ...props }: ComponentPropsWithoutRef<"section">): JSX.Element {
  return (
    <section className={cn("rounded-[10px] bg-white p-4 shadow-card sm:p-6", className)} {...props}>
      {children}
    </section>
  );
}

export function PageContent({ children, className, ...props }: ComponentPropsWithoutRef<"main">): JSX.Element {
  return <main className={cn("flex flex-col gap-5 p-4 sm:p-6 lg:p-8", className)} {...props}>{children}</main>;
}

export function PageHeading({
  eyebrow,
  title,
  description,
  badge,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** a status for the page, shown with the small heading so it never sits among the buttons */
  badge?: ReactNode;
  actions?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow || badge ? (
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow ? <p className="text-xs leading-[18px] tracking-[1.2px] text-muted">{eyebrow}</p> : null}
            {badge}
          </div>
        ) : null}
        <h1 className="font-display text-[28px] leading-[38px] sm:text-[32px] sm:leading-[42px]">{title}</h1>
        {description && <p className="max-w-[780px] wrap-anywhere text-sm leading-[21px] text-muted">{description}</p>}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto max-sm:[&>*]:flex-1 max-sm:[&>div]:grid max-sm:[&>div]:w-full max-sm:[&>div]:grid-cols-2 max-sm:[&>div>*]:w-full max-sm:[&>div>*:last-child:nth-child(odd)]:col-span-2">{actions}</div> : null}
    </div>
  );
}

export type PillTone = "neutral" | "warning" | "success" | "info" | "danger";

const pillTones: Record<PillTone, string> = {
  neutral: "bg-mist text-ink",
  warning: "bg-warn-bg text-warn-fg",
  success: "bg-wash text-success",
  info: "bg-info-bg text-info",
  danger: "bg-danger-bg text-danger-dark",
};

export function StatusPill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: PillTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold leading-[18px]",
        pillTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** one labelled value in a list row: label beside the value on phones, plain value in the desktop grid */
export function Cell({ label, className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", label && "grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-baseline gap-x-3 md:block", className)}>
      {label ? <span className="text-xs leading-[18px] text-muted md:hidden">{label}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
