import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";
import styles from "./login.module.css";

const highlights = ["Manage every booking", "Bring your team together", "Grow your online presence"];

export function LoginShell({ children }: { children: ReactNode }) {
  return (
    <main className={cn(styles.root, "min-h-dvh bg-powder p-4 sm:p-6 lg:p-(--login-gap)")}>
      <div className={styles.panels}>
        <aside className={cn(styles.brand, "relative hidden flex-col justify-between overflow-hidden bg-white px-(--login-pad-x) pb-16 pt-[70px] lg:flex")}>
          <span aria-hidden className={styles.glow} />
          <p className="relative font-display text-[32px] leading-10 text-burnt">Bella Vita</p>
          <div className="relative mt-2.5 flex flex-col">
            <p className="font-display text-[56px] leading-[1.25] text-body xl:text-[64px] xl:leading-[81px]">
              <span className="block">Your business.</span>
              <span className="block">One connected</span>
              <span className="block">workspace.</span>
            </p>
            <p className="mt-[26px] text-lg text-body">Bookings, customers, staff, and your website—together in Fides.</p>
            <ul className="mt-[52px] flex flex-col gap-3.5 text-base text-body">
              {highlights.map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Icon name="check" weight="bold" className="size-4" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-sm text-body">Built for the way you run your business.</p>
        </aside>

        <section className={cn(styles.main, "flex min-w-0 flex-col bg-white px-5 py-6 sm:px-10 lg:px-(--login-pad-x) lg:py-10")}>
          <header className="flex items-center justify-between gap-4">
            <p className="font-display text-2xl text-burnt lg:hidden">Bella Vita</p>
            <Link
              href="/"
              className="-mr-3 ml-auto inline-flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-xs text-burnt hover:text-burnt-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40"
            >
              Go to website.fides.app
              <Icon name="arrow-right" weight="medium" className="size-4" />
            </Link>
          </header>
          <div className="flex flex-1 flex-col items-center justify-center gap-5 py-8">{children}</div>
        </section>
      </div>
    </main>
  );
}
