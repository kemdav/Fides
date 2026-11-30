import Link from "next/link";
import type { JSX, ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { cn, getInitials } from "@/lib/utils";
import { Button } from "./button";

type SidebarFooterProps = {
  notifications: ReactNode;
  logout: ReactNode;
  profile: { href: string; active: boolean; name: string; subtitle: string };
  onNavigate: () => void;
};

export function DashboardSidebarFooter({ notifications, logout, profile, onNavigate }: SidebarFooterProps): JSX.Element {
  return (
    <div className="mt-auto flex shrink-0 flex-col gap-1 border-t border-hairline pt-3">
      {notifications}
      <div className="flex items-center gap-1">
        <Link href={profile.href} onClick={onNavigate} aria-current={profile.active ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2.5 rounded-[9px] px-2 py-2 text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glyph",
            profile.active ? "bg-burnt/10" : "hover:bg-mist",
          )}>
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt text-sm font-semibold text-on-burnt">
            {getInitials(profile.name)}
          </span>
          <span className="min-w-0">
            <span className="block wrap-anywhere text-sm font-semibold">{profile.name}</span>
            <span className="block text-xs text-muted">{profile.subtitle}</span>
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
