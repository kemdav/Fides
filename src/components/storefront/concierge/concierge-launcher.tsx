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
        aria-label="Chat with our AI concierge"
        title="Chat with our AI concierge"
        className={buttonClasses({
          variant: "brand",
          size: "md",
          // float-slow is the shared landing float (off for reduced motion); it pauses
          // on hover/focus so the button holds still while being clicked
          className:
            "float-slow fixed bottom-5 right-5 z-40 size-14! rounded-full! p-0! shadow-popover hover:[animation-play-state:paused] focus-visible:[animation-play-state:paused] sm:bottom-8 sm:right-8",
        })}
      >
        <Icon name="bot" weight="medium" className="size-7" />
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
