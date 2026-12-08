import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn, getInitials } from "@/lib/utils";
import { Button } from "./button";

type SidebarFooterProps = {
  notifications: ReactNode;
  actions?: ReactNode;
  logout: ReactNode;
  profile: { href: string; active: boolean; name: string; subtitle: string };
  onNavigate: () => void;
  variant?: "customer" | "merchant";
};

export function DashboardSidebarFooter({ notifications, actions, logout, profile, onNavigate, variant = "customer" }: SidebarFooterProps): JSX.Element {
  const merchant = variant === "merchant";

  return (
    <div className="mt-auto flex shrink-0 flex-col gap-1 border-t border-hairline pt-3">
      {notifications}
      {actions}
      <div className="flex items-center gap-1">
        <Link href={profile.href} onClick={onNavigate} aria-current={profile.active ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2.5 rounded-[9px] px-2 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2",
            merchant ? "focus-visible:ring-focus" : "focus-visible:ring-glyph",
            profile.active
              ? merchant ? "bg-sky/45 text-burnt-dark" : "bg-burnt/10 text-ink"
              : "text-ink hover:bg-mist",
          )}>
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt text-sm font-semibold text-on-burnt">
            {getInitials(profile.name)}
          </span>
          <span className="min-w-0">
            <span className={cn("block text-sm font-semibold", merchant ? "truncate" : "wrap-anywhere")}>{profile.name}</span>
            <span className={cn("block text-xs text-muted", merchant && "truncate")}>{profile.subtitle}</span>
          </span>
        </Link>
        {logout}
      </div>
    </div>
  );
}

export function DashboardSidebarLogoutButton({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <Button variant="ghost" aria-label="Log out" aria-haspopup="dialog" title="Log out"
      onClick={onClick} className="size-10 shrink-0 rounded-lg p-0! text-muted hover:text-burnt-dark">
      <Icon name="logout" className="size-5 -scale-x-100" />
    </Button>
  );
}
