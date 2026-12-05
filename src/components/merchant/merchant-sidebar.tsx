"use client";

import type { JSX } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/admin/icon";
import { reviewsWorkspace } from "@/components/reviews/review-data";
import { useReviews } from "@/components/reviews/reviews-context";
import { DashboardSidebar, dashboardMobileBrandClasses, dashboardNavLinkClasses, dashboardNavListClasses } from "@/components/ui/dashboard-sidebar";
import { DashboardSidebarFooter } from "@/components/ui/dashboard-sidebar-footer";
import { UnreadCountBadge } from "@/components/ui/unread-count-badge";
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
import { BranchSwitcher } from "./branches/branch-switcher";
import { useBranchNav } from "./branches/use-branch-nav";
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
    label: "Walk-Ins",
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
  { label: "Reviews", icon: "verified", suffix: "/reviews", workspace: reviewsWorkspace, access: "management" },
  {
    label: "Services",
    icon: "layers",
    suffix: "/services",
    access: "operations",
  },
  {
    label: "Staff & Permissions",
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
  const [branchNav, selectBranch] = useBranchNav(workspace);
  const unreadInquiries = inquiries.filter(({ status }) => status === "Unread").length;
  const pendingReviews = useReviews()?.reviews.filter(({ status }) => status === "pending").length ?? 0;
  const dashboardPath = `${basePath}/dashboard`;
  const accountPath = `${dashboardPath}/account`;
  const accountActive = pathname === accountPath;
  const displayName = userName?.trim() || userEmail?.trim() || "My Account";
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
        className={dashboardNavLinkClasses(active)}
      >
        <Icon
          name={item.icon}
          weight={active ? "fill" : "regular"}
          className="size-5"
        />
        {item.label}
        {item.suffix === "/inquiries" && unreadInquiries > 0 && (
          <UnreadCountBadge count={unreadInquiries} />
        )}
        {item.suffix === "/reviews" && pendingReviews > 0 && (
          <UnreadCountBadge count={pendingReviews} description="pending" />
        )}
      </Link>
    );
  };

  const profileSubtitle = role === "owner" ? "Business owner" : role ? staffRoleLabels[role] : "My Account";

  return (
    <DashboardSidebar
      mobileBrand={<p className={dashboardMobileBrandClasses}>{businessName}</p>}
      mobileHeaderExtra={
        <div className="ml-auto shrink-0">
          <MerchantSidebarNotifications dashboardPath={dashboardPath} workspace={workspace}
            canViewPayments={canManageBookings(role)} onNavigate={() => undefined} compact />
        </div>
      }
      brand={<h1 className={cn(merchantNameTypography, "text-burnt")}>{businessName}</h1>}
      footer={(close, mobile) => (
        <DashboardSidebarFooter
          variant="merchant"
          onNavigate={close}
          profile={{ href: accountPath, active: accountActive, name: displayName, subtitle: profileSubtitle }}
          notifications={mobile ? null : (
            <MerchantSidebarNotifications dashboardPath={dashboardPath} workspace={workspace}
              canViewPayments={canManageBookings(role)} onNavigate={close} />
          )}
          logout={<MerchantSidebarLogout workspace={workspace} />}
        />
      )}>
      {(close) => (
        <div className="flex flex-col gap-3 lg:gap-[clamp(4px,1vh,12px)]">
          <BranchSwitcher state={branchNav} onSelected={selectBranch} />
          <p className="text-xs leading-[18px] tracking-[1.3px] text-glyph">
            WORKSPACE
          </p>
          <nav
            aria-label="Workspace navigation"
            className={dashboardNavListClasses}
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
                className={dashboardNavListClasses}
              >
                {renderItem({
                  label: "Website Settings",
                  icon: "settings",
                  suffix: "/settings/website",
                }, close)}
                {renderItem({
                  label: "Booking Settings",
                  icon: "book-settings",
                  suffix: "/settings/booking",
                }, close)}
                {renderItem({
                  label: "Subscription",
                  icon: "card",
                  suffix: "/settings/subscription",
                }, close)}
                {branchNav.manage ? renderItem({
                  label: "Branches",
                  icon: "layers",
                  suffix: "/settings/branches",
                }, close) : null}
                {renderItem({
                  label: "Business Verification",
                  icon: "shield-check",
                  suffix: "/settings/verification",
                }, close)}
              </nav>
            </>
          )}
        </div>
      )}
    </DashboardSidebar>
  );
}
