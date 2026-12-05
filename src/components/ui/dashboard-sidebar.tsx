"use client";

import type { JSX, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MobileMenu } from "./mobile-menu";

export const dashboardMobileBrandClasses = "truncate font-display text-2xl leading-[1.6] text-burnt";
export const dashboardNavListClasses = "flex w-full flex-col gap-[clamp(1px,0.4vh,5px)]";

export function dashboardNavLinkClasses(active: boolean): string {
  return cn(
    "flex min-h-[clamp(32px,4.2vh,40px)] items-center gap-3 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-sm font-semibold leading-[21px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
    active ? "bg-sky/45 text-burnt" : "text-body hover:bg-mist",
  );
}

type SidebarContent = (close: () => void, mobile: boolean) => ReactNode;

type SidebarProps = {
  mobileBrand: ReactNode;
  mobileHeaderExtra?: ReactNode;
  brand: ReactNode;
  children: SidebarContent;
  footer: SidebarContent;
};

function keepDesktopSidebarOpen(): void {}

export function DashboardSidebar({ mobileBrand, mobileHeaderExtra, brand, children, footer }: SidebarProps): JSX.Element {
  return (
    <>
      <MobileMenu brand={mobileBrand} headerExtra={mobileHeaderExtra}>
        {(close) => (
          <>
            {children(close, true)}
            {footer(close, true)}
          </>
        )}
      </MobileMenu>

      <aside className="sticky top-0 z-10 hidden h-dvh w-[248px] shrink-0 flex-col gap-[clamp(4px,1vh,12px)] overflow-hidden border-r border-hairline bg-white p-4 lg:flex">
        <div className="flex shrink-0 items-start justify-between gap-1 border-b border-hairline pb-4">
          <div className="min-w-0">{brand}</div>
        </div>
        <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1">{children(keepDesktopSidebarOpen, false)}</div>
        {footer(keepDesktopSidebarOpen, false)}
      </aside>
    </>
  );
}
