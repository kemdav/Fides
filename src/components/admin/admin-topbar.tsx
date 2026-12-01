"use client";

import { MobileMenu } from "@/components/ui/mobile-menu";
import { AdminLogoutButton } from "./admin-logout-button";
import { AdminNav } from "./admin-nav";

type AdminIdentity = {
  name: string;
  role: string;
};

function initialsOf(name: string) {
  return name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Identity({ identity }: { identity: AdminIdentity }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky text-xs font-semibold"
      >
        {initialsOf(identity.name)}
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="truncate text-sm font-semibold leading-[21px]">{identity.name}</p>
        <p className="truncate text-xs leading-[18px]">{identity.role}</p>
      </div>
    </div>
  );
}

export function AdminTopbar({ identity }: { identity: AdminIdentity }) {
  return (
    <MobileMenu
      until="md"
      brand={<p className="font-display text-4xl leading-[1.2] text-burnt">Fides.</p>}
      headerExtra={
        <div className="hidden min-w-0 items-center gap-4 md:flex">
          <Identity identity={identity} />
          <AdminLogoutButton />
        </div>
      }
      headerBelow={
        <div className="hidden px-4 pb-2 sm:px-6 md:block">
          <AdminNav orientation="horizontal" />
        </div>
      }
    >
      {(close) => (
        <>
          <p className="text-xs leading-[18px] tracking-[1.3px] text-muted">WORKSPACE</p>
          <AdminNav orientation="vertical" onNavigate={close} />
          <div className="mt-auto border-t border-line pt-4">
            <Identity identity={identity} />
            <div className="mt-3">
              <AdminLogoutButton />
            </div>
          </div>
        </>
      )}
    </MobileMenu>
  );
}
