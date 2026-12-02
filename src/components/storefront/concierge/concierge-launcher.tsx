"use client";

import { useState, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { buttonClasses } from "@/components/ui";
import { ConciergeDrawer } from "./concierge-drawer";
import type { ConciergeService } from "./concierge-types";

export type ConciergeLauncherProps = {
  businessName: string;
  services: ConciergeService[];
  contactHref: string;
};

/** floating "ask our concierge" button that opens the chat drawer */
export function ConciergeLauncher({
  businessName,
  services,
  contactHref,
}: ConciergeLauncherProps): ReactElement {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={buttonClasses({
          variant: "brand",
          size: "pill",
          className: "fixed bottom-5 right-5 z-40 shadow-popover sm:bottom-8 sm:right-8",
        })}
      >
        <Icon name="sparkles" weight="bold" className="size-5" />
        <span className="max-sm:sr-only">Ask our concierge</span>
      </button>

      <ConciergeDrawer
        open={open}
        onClose={() => setOpen(false)}
        businessName={businessName}
        services={services}
        contactHref={contactHref}
      />
    </>
  );
}
