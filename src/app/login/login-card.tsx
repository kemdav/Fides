import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./login.module.css";

export function LoginCard({
  eyebrow,
  title,
  description,
  top,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  top?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cn(styles.card, "flex w-full max-w-[520px] flex-col gap-5 rounded-2xl border border-hairline bg-white p-6 shadow-card sm:p-9")}>
      {top}
      {eyebrow ? <p className="text-xs uppercase text-burnt">{eyebrow}</p> : null}
      <div className="flex flex-col gap-0.5">
        <h1 className="font-display text-[26px] leading-9 text-body sm:text-3xl sm:leading-[38px]">{title}</h1>
        {description ? <p className="text-sm text-subtle">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
