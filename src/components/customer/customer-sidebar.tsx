"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { DashboardSidebar, dashboardMobileBrandClasses, dashboardNavListClasses } from "@/components/ui/dashboard-sidebar";
import { DashboardSidebarFooter, DashboardSidebarLogoutButton } from "@/components/ui/dashboard-sidebar-footer";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { merchantNameTypography } from "@/lib/brand-colors";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

const navigation: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/services", label: "Services", icon: "layers" },
  { href: "/bookings", label: "My Bookings", icon: "calendar" },
  { href: "/receipts", label: "Receipts", icon: "document" },
];

<<<<<<< HEAD
export function CustomerSidebar({ customerName, onLogout, onOpenBooking }: {
  customerName: string;
  onOpenBooking: (id: string) => void;
=======
export function CustomerSidebar({ name, onLogout }: {
  name: string;
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
  onLogout: () => void;
}): JSX.Element {
  const tenant = useTenant();
  const pathname = usePathname();
  const storefront = `/${tenant.slug}`;
  const basePath = `${storefront}/customer`;
  const accountHref = `${basePath}/account`;

  return (
    <DashboardSidebar
      mobileBrand={<TenantBrand mobile />}
      brand={<TenantBrand />}
      mobileHeaderExtra={<div className="ml-auto shrink-0"><NotificationBell compact onOpenBooking={onOpenBooking} /></div>}
      footer={(closeMenu, mobile) => (
        <DashboardSidebarFooter
<<<<<<< HEAD
          profile={{ href: accountHref, active: pathname === accountHref, name: customerName, subtitle: "Customer" }}
=======
          profile={{ href: accountHref, active: pathname === accountHref, name, subtitle: "Customer" }}
>>>>>>> 90a1471a68a2d58190b3ee2c89b93a939372a577
          onNavigate={closeMenu}
          notifications={mobile ? null : <NotificationBell onNavigate={closeMenu} onOpenBooking={onOpenBooking} />}
          logout={<DashboardSidebarLogoutButton onClick={() => {
            closeMenu();
            onLogout();
          }} />}
        />
      )}>
      {(close, mobile) => (
        <nav aria-label="Customer navigation" className={mobile ? dashboardNavListClasses : "flex flex-col gap-1 py-1"}>
          {navigation.map((item) => {
            const href = `${basePath}${item.href}`;
            const active = pathname === href || (item.href === "/bookings" && pathname === `${basePath}/appointments`);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={close}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-[9px] px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-glyph",
                  active ? "bg-brand-tint text-ink" : "text-body hover:bg-mist",
                )}>
                <Icon name={item.icon} weight={active ? "fill" : "regular"} className="size-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </DashboardSidebar>
  );
}

function TenantBrand({ mobile = false }: { mobile?: boolean }): JSX.Element {
  const { businessName, slug } = useTenant();

  return (
    <Link href={`/${slug}`} aria-label={`${businessName} storefront`}
      className={cn(
        "block rounded-sm text-burnt decoration-1 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph",
        mobile ? dashboardMobileBrandClasses : merchantNameTypography,
      )}>
      {businessName}
    </Link>
  );
}
