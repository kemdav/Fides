"use client";

import { MobileMenu } from "@/components/ui/mobile-menu";
import { AdminAccount } from "./admin-account";
import { AdminNav } from "./admin-nav";

type AdminIdentity = {
  name: string;
  role: string;
};

export function AdminTopbar({ identity }: { identity: AdminIdentity }) {
  return (
    <MobileMenu
      until="md"
      brand={<p className="font-display text-4xl leading-[1.2] text-burnt">Fides.</p>}
      headerExtra={
        <div className="hidden min-w-0 md:block">
          <AdminAccount identity={identity} />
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
          <p className="text-xs leading-[18px] tracking-[1.3px] text-glyph">WORKSPACE</p>
          <AdminNav orientation="vertical" onNavigate={close} />
          <div className="mt-auto border-t border-hairline pt-3">
            <AdminAccount identity={identity} />
          </div>
        </>
      )}
    </MobileMenu>
  );
}
