"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icon";

const navItems: { label: string; href: string; icon: IconName }[] = [
  { label: "Overview", href: "/admin", icon: "grid" },
  { label: "Verification", href: "/admin/verification", icon: "shield" },
  { label: "Business documents", href: "/admin/business-documents", icon: "document" },
  { label: "Tenants", href: "/admin/tenants", icon: "users" },
  { label: "Billing", href: "/admin/billing", icon: "card" },
  { label: "Support", href: "/admin/support", icon: "letter" },
  { label: "Subscription tiers", href: "/admin/subscription-tiers", icon: "layers" },
  { label: "Activity log", href: "/admin/activity", icon: "clock" },
];

export function AdminNav({
  orientation,
  onNavigate,
}: {
  orientation: "vertical" | "horizontal";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const vertical = orientation === "vertical";

  return (
    <nav
      aria-label="Admin"
      className={cn(vertical ? "flex w-full flex-col gap-[7px]" : "flex items-center gap-1 overflow-x-auto")}
    >
      {navItems.map((item) => {
        const active = item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "flex h-[45px] items-center whitespace-nowrap rounded-[9px] text-sm font-semibold leading-[21px] transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burnt/40",
              active ? "bg-burnt/10 text-burnt" : "text-ink hover:bg-mist",
              vertical ? "w-full gap-3 p-3" : "px-3 py-3"
            )}
          >
            {vertical ? <Icon name={item.icon} weight={active ? "fill" : "regular"} className="size-5" /> : null}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
