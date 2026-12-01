"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { DashboardSidebar } from "@/components/ui/dashboard-sidebar";
import { DashboardSidebarFooter, DashboardSidebarLogoutButton } from "@/components/ui/dashboard-sidebar-footer";
import { SidebarNotifications } from "@/components/ui/sidebar-notifications";
import { cn } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";
import { previewCustomer } from "./customer-preview-data";
import type { PreviewAlert } from "./customer-preview-data";
import { CustomerTenantLogo } from "./customer-tenant-logo";

const navigation: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/services", label: "Services", icon: "layers" },
  { href: "/bookings", label: "My Bookings", icon: "calendar" },
  { href: "/receipts", label: "Receipts", icon: "document" },
];

export function CustomerSidebar({ alerts, onMarkAll, onAlert, onLogout }: {
  alerts: readonly PreviewAlert[];
  onMarkAll: () => void;
  onAlert: (alert: PreviewAlert) => void;
  onLogout: () => void;
}): JSX.Element {
  const tenant = useTenant();
  const pathname = usePathname();
  const storefront = `/${tenant.slug}`;
  const basePath = `${storefront}/customer`;
  const accountHref = `${basePath}/account`;

  return (
    <DashboardSidebar
      mobileBrand={<TenantBrand />}
      brand={<TenantBrand subtitle />}
      footer={(close) => (
        <DashboardSidebarFooter
          profile={{ href: accountHref, active: pathname === accountHref, name: previewCustomer.name, subtitle: previewCustomer.role }}
          onNavigate={close}
          notifications={
            <SidebarNotifications alerts={alerts} onMarkAll={onMarkAll}
              renderAlert={(alert, { body, className, close }) => (
                <button type="button" className={className} onClick={() => {
                  close();
                  onAlert(alert);
                }}>{body}</button>
              )} />
          }
          logout={<DashboardSidebarLogoutButton onClick={onLogout} />}
        />
      )}>
      {(close) => (
        <nav aria-label="Customer navigation" className="flex flex-col gap-1 py-1">
          {navigation.map((item) => {
            const href = `${basePath}${item.href}`;
            const active = pathname === href;
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={close}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-[9px] px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-glyph",
                  active ? "bg-blush text-ink" : "text-body hover:bg-mist",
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

function TenantBrand({ subtitle = false }: { subtitle?: boolean }): JSX.Element {
  const { businessName, slug } = useTenant();
  const indicator = (
    <Icon name="external-link" className="size-3.5 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none" />
  );

  return (
    <Link href={`/${slug}`} aria-label={`${businessName} storefront`} title={businessName}
      className="group flex min-h-10 min-w-0 items-center gap-1.5 rounded-lg px-0.5 py-1 text-left transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glyph">
      <CustomerTenantLogo compact />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base leading-5 font-semibold whitespace-nowrap text-ink">{businessName}</p>
        {subtitle && <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">Customer Portal{indicator}</p>}
      </div>
      {!subtitle && indicator}
    </Link>
  );
}
