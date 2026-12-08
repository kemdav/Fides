"use client";

import { useEffect, useState, type JSX, type ReactNode } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import type { AccountView } from "@/features/merchant-account/service";
import { AccountInformation } from "./account-information";
import { AccountSecurity } from "./account-security";
import { AccountSessions } from "./account-sessions";

export function AccountPanels({ verificationSummary, account }: {
  account: AccountView;
  verificationSummary: ReactNode;
}): JSX.Element {
  const [toast, setToast] = useState<{ message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function notify(message: string): void {
    setToast({ message });
  }

  return (
    <div className="grid w-full min-w-0 grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
      <div className="grid min-w-0 gap-6 lg:col-span-7 lg:row-span-2 lg:grid-rows-subgrid">
        <AccountInformation account={account} onNotify={notify} />
        {verificationSummary}
      </div>
      <div className="grid min-w-0 gap-6 lg:col-span-5 lg:row-span-2 lg:grid-rows-subgrid">
        <AccountSecurity slug={account.slug} authenticatorEnabled={account.authenticatorEnabled} onNotify={notify} />
        <AccountSessions slug={account.slug} onNotify={notify} />
      </div>
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end">
        {toast && (
          <div className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl bg-ink py-1.5 pr-1.5 pl-4 text-sm font-semibold text-white shadow-popover">
            <Icon name="check-circle" className="size-5 shrink-0" />
            <p>{toast.message}</p>
            <Button variant="ghost" aria-label="Dismiss notification" onClick={() => setToast(null)}
              className="size-10 shrink-0 p-0! text-white! hover:bg-white/15!">
              <Icon name="close" className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
