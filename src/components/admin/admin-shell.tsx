import type { ReactNode } from "react";
import { AdminAccount } from "./admin-account";
import type { AdminAttention } from "@/features/notifications/model";
import { AdminNav } from "./admin-nav";
import { AdminSearch } from "./admin-search";
import { AdminNotifications } from "./admin-notifications";
import { AdminTopbar } from "./admin-topbar";

type AdminIdentity = {
  name: string;
  role: string;
};

export function AdminShell({ identity, attention, children }: { identity: AdminIdentity; attention: AdminAttention; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-powder text-ink lg:flex-row">
      <aside className="sticky top-0 z-10 hidden h-dvh w-[248px] shrink-0 flex-col gap-3 overflow-hidden border-r border-hairline bg-white p-4 lg:flex">
        <div className="flex shrink-0 flex-col border-b border-hairline pb-4">
          <p className="font-display text-[40px] leading-[58px] text-burnt">Fides.</p>
          <p className="text-xs font-semibold leading-[18px] tracking-[1.3px]">ADMINISTRATION</p>
        </div>
        <div className="-mx-1 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-1">
          <p className="text-xs leading-[18px] tracking-[1.3px] text-glyph">WORKSPACE</p>
          <AdminNav orientation="vertical" />
        </div>
        <div className="mt-auto flex shrink-0 flex-col gap-2 border-t border-hairline pt-3">
          <AdminSearch variant="row" />
          <AdminNotifications initial={attention} variant="row" />
          <AdminAccount identity={identity} />
        </div>
      </aside>

      <AdminTopbar identity={identity} attention={attention} />

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
