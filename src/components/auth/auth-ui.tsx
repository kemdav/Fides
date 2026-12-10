import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import { buttonClasses, inputClasses, PasswordInput } from "@/components/ui";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/admin/icon";
import { Spinner } from "@/components/ui/spinner";

export const authButtonClass = buttonClasses({ variant: "brand", size: "form", className: "w-full rounded-md" });

function AlertIcon({ tone }: { tone: "error" | "warning" }) {
  return <Icon name={tone === "error" ? "alert" : "warning"} className="mt-px size-5 shrink-0" />;
}

export function AuthCard({
  eyebrow,
  title,
  description,
  children,
  className,
  eyebrowClassName,
  headerClassName,
  plain = false,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  eyebrowClassName?: string;
  headerClassName?: string;
  /** drops the white card surface, for forms that sit directly on a page background */
  plain?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex w-full max-w-[520px] flex-col gap-4",
        !plain && "rounded-2xl border border-hairline bg-white p-6 shadow-card sm:p-9",
        className
      )}
    >
      {eyebrow ? <p className={cn("text-xs uppercase text-body", eyebrowClassName)}>{eyebrow}</p> : null}
      <div className={cn("flex flex-col gap-1", headerClassName)}>
        <h1 className="font-display text-[26px] leading-9 text-body sm:text-3xl sm:leading-[38px]">{title}</h1>
        {description ? <p className="text-sm text-subtle">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function AuthBanner({ tone = "error", title, children }: { tone?: "error" | "warning"; title: string; children?: ReactNode }) {
  return (
    <div role="alert" className={cn("flex gap-2.5 rounded-md p-3", tone === "error" ? "bg-danger-bg text-danger" : "bg-warn-bg text-warn-fg")}>
      <AlertIcon tone={tone} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm font-semibold">{title}</p>
        {children ? <p className="text-xs text-body">{children}</p> : null}
      </div>
    </div>
  );
}

function FieldShell({ id, label, error, optional, children }: { id: string; label: string; error?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        <span className="opacity-80">{label}</span>
        {!optional && <span aria-hidden className="text-danger-text opacity-80">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-center gap-1.5 text-[13px] text-danger-text">
          <span aria-hidden className="size-3.5 shrink-0 rounded-full bg-danger text-center text-xs font-bold leading-[14px] text-white">!</span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

type AuthFieldProps = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string };

export function AuthField({ id, label, error, className, prefixText, ...props }: AuthFieldProps & { prefixText?: string }) {
  const input = (
    <input id={id} aria-invalid={!!error}
      aria-describedby={[prefixText && `${id}-prefix`, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
      className={cn(inputClasses(!!error), className)} {...props} />
  );

  return (
    <FieldShell id={id} label={label} error={error} optional={props.required === false}>
      {prefixText ? (
        <div className="relative">
          <span id={`${id}-prefix`} className="pointer-events-none absolute inset-y-0 left-3 flex items-center border-r border-hairline pr-2 text-sm font-semibold text-muted">
            {prefixText}
          </span>
          {input}
        </div>
      ) : input}
    </FieldShell>
  );
}

export function AuthPasswordField({ id, label = "Password", error, "aria-describedby": helpId, ...props }: Omit<AuthFieldProps, "type" | "label"> & { label?: string }) {
  const description = [helpId, error ? `${id}-error` : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <FieldShell id={id} label={label} error={error}>
      <PasswordInput id={id} aria-invalid={!!error} aria-describedby={description} inputClassName={inputClasses(!!error)} {...props} />
    </FieldShell>
  );
}

/** while loading the button shows the spinner alone, or the loadingLabel when a form gives one */
export function AuthSubmit({ loading = false, loadingLabel, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingLabel?: string }) {
  return (
    <button type="submit" className={authButtonClass} {...props} aria-busy={loading || undefined} disabled={loading || props.disabled}>
      {loading ? (
        <>
          <Spinner className="size-[18px]" />
          {loadingLabel ?? <span className="sr-only">{children}</span>}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function AuthTextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="cursor-pointer rounded text-xs text-burnt hover:text-burnt-dark hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      {children}
    </Link>
  );
}

export function AuthFootnote({ children }: { children: ReactNode }) {
  return <p className="text-center text-xs text-subtle">{children}</p>;
}
