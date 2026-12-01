"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/admin/icon";
import { DashboardSidebar } from "@/components/ui/dashboard-sidebar";
import { DashboardSidebarFooter } from "@/components/ui/dashboard-sidebar-footer";
import { cn } from "@/lib/utils";
import {
  canManageBookings,
  workspaceRoleFromLabel,
  staffRoleLabels,
  type WorkspaceRole,
} from "@/lib/merchant/workspace-roles";
import { merchantNameTypography } from "@/lib/brand-colors";
import { demoWorkspaceSlug } from "./inquiries/inquiry-fixtures";
import { useInquiries } from "./inquiries/inquiry-state";
import { MerchantSidebarLogout } from "./merchant-sidebar-logout";
import { MerchantSidebarNotifications } from "./merchant-sidebar-notifications";

interface MerchantSidebarProps {
  businessName?: string;
  userName?: string;
  userEmail?: string;
  userRole?: WorkspaceRole | string;
  basePath?: string;
}

type NavigationItem = {
  label: string;
  icon: IconName;
  suffix?: string;
  access?: "operations" | "management";
  workspace?: string;
};

const manageItems: NavigationItem[] = [
  { label: "Overview", icon: "grid", suffix: "" },
  { label: "Appointments", icon: "calendar", suffix: "/appointments" },
  {
    label: "Walk-ins",
    icon: "user-plus",
    suffix: "/walk-ins",
    access: "operations",
  },
  {
    label: "Customers",
    icon: "users",
    suffix: "/customers",
    access: "operations",
  },
  { label: "Inquiries", icon: "letter", suffix: "/inquiries", workspace: demoWorkspaceSlug },
  {
    label: "Services",
    icon: "layers",
    suffix: "/services",
    access: "operations",
  },
  {
    label: "Staff & permissions",
    icon: "shield",
    suffix: "/staff",
    access: "management",
  },
  {
    label: "Availability",
    icon: "clock",
    suffix: "/availability",
    access: "operations",
  },
  {
    label: "Payments",
    icon: "card",
    suffix: "/payments",
    access: "operations",
  },
  {
    label: "Reports",
    icon: "document",
    suffix: "/reports",
    access: "management",
  },
];

export function MerchantSidebar({
  businessName = "Bella Vita",
  userName,
  userEmail,
  userRole,
  basePath = "",
}: MerchantSidebarProps): JSX.Element {
  const pathname = usePathname();
  const workspace = basePath.slice(1);
  const inquiries = useInquiries(workspace);
  const unreadInquiries = inquiries.filter(({ status }) => status === "Unread").length;
  const dashboardPath = `${basePath}/dashboard`;
  const accountPath = `${dashboardPath}/account`;
  const accountActive = pathname === accountPath;
  const displayName = userName?.trim() || userEmail?.trim() || "My account";
  const role = workspaceRoleFromLabel(userRole);
  const managesTeam = role === "owner" || role === "admin";
  const visibleItems = manageItems.filter(
    (item) =>
      (!item.workspace || item.workspace === workspace) &&
      (!item.access || (item.access === "operations" ? canManageBookings(role) : managesTeam)),
  );

  const renderItem = (item: NavigationItem, close: () => void): JSX.Element => {
    if (item.suffix === undefined) {
      return (
        <button
          key={item.label}
          type="button"
          disabled
          className="flex min-h-[clamp(32px,4.2vh,40px)] cursor-not-allowed items-center gap-3 rounded-[9px] px-3 py-1.5 text-left text-sm leading-[21px] text-glyph"
        >
          <Icon name={item.icon} className="size-5" />
          <span>{item.label}</span>
        </button>
      );
    }
    const href = `${dashboardPath}${item.suffix}`;
    const active =
      pathname === href ||
      (item.suffix !== "" && pathname.startsWith(`${href}/`));

    return (
      <Link
        key={item.label}
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={close}
        className={cn(
          "flex min-h-[clamp(32px,4.2vh,40px)] items-center gap-3 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-sm font-semibold leading-[21px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-burnt",
          active ? "bg-sky/45 text-burnt" : "text-body hover:bg-mist",
        )}
      >
        <Icon
          name={item.icon}
          weight={active ? "fill" : "regular"}
          className="size-5"
        />
        {item.label}
        {item.suffix === "/inquiries" && unreadInquiries > 0 && (
          <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-blush px-1.5 py-0.5 text-xs font-semibold text-burnt-dark">
            {unreadInquiries}<span className="sr-only"> unread</span>
          </span>
        )}
      </Link>
    );
  };

  const profileSubtitle = role === "owner" ? "Business owner" : role ? staffRoleLabels[role] : "My account";

  return (
    <DashboardSidebar
      mobileVariant="full-screen"
      mobileBrand={<p className="truncate font-display text-2xl leading-[1.6] text-burnt">{businessName}</p>}
      brand={<h1 className={cn(merchantNameTypography, "text-burnt")}>{businessName}</h1>}
      footer={(close) => (
        <DashboardSidebarFooter
          variant="merchant"
          onNavigate={close}
          profile={{ href: accountPath, active: accountActive, name: displayName, subtitle: profileSubtitle }}
          notifications={
            <MerchantSidebarNotifications dashboardPath={dashboardPath} workspace={workspace}
              canViewPayments={canManageBookings(role)} onNavigate={close} />
          }
          logout={<MerchantSidebarLogout workspace={workspace} />}
        />
      )}>
      {(close) => (
        <div className="flex flex-col gap-3 lg:gap-[clamp(4px,1vh,12px)]">
          <p className="text-xs leading-[18px] tracking-[1.3px] text-glyph">
            WORKSPACE
          </p>
          <nav
            aria-label="Workspace navigation"
            className="flex w-full flex-col gap-[clamp(1px,0.4vh,5px)]"
          >
            {visibleItems.map((item) => renderItem(item, close))}
          </nav>
          {role === "owner" && (
            <>
              <p className="mt-2 text-xs leading-[18px] tracking-[1.3px] text-glyph">
                CONFIGURATION
              </p>
              <nav
                aria-label="Merchant configuration"
                className="flex w-full flex-col gap-[clamp(1px,0.4vh,5px)]"
              >
                {renderItem({
                  label: "Website settings",
                  icon: "settings",
                  suffix: "/settings/website",
                }, close)}
                {renderItem({
                  label: "Booking settings",
                  icon: "book-settings",
                  suffix: "/settings/booking",
                }, close)}
                {renderItem({
                  label: "Subscription",
                  icon: "card",
                  suffix: "/settings/subscription",
                }, close)}
              </nav>
            </>
          )}
        </div>
      )}
    </DashboardSidebar>
  );
}
