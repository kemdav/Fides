"use client";

import { useState, type ReactElement } from "react";
import { Icon } from "@/components/admin/icon";
import { buttonClasses } from "@/components/ui";
import { ConciergeDrawer } from "./concierge-drawer";
import { formatMessageTime } from "./concierge-script";
import type { ConciergeService } from "./concierge-types";

export type ConciergeLauncherProps = {
  businessName: string;
  services: ConciergeService[];
  contactHref: string;
};

/** floating robot button that opens the chat drawer */
export function ConciergeLauncher({
  businessName,
  services,
  contactHref,
}: ConciergeLauncherProps): ReactElement {
  const [open, setOpen] = useState(false);
  // first-open time labels the greeting; taken on click so it never runs on the server
  const [openedAt, setOpenedAt] = useState<string | undefined>();

  function handleOpen(): void {
    setOpenedAt((current) => current ?? formatMessageTime(new Date()));
    setOpen(true);
  }

  return (
    <>
      {/* the bob and ring come from globals.css and are off for reduced motion;
          both pause while hovered or focused so the button holds still to click */}
      <div className="concierge-bob group fixed bottom-5 right-5 z-40 hover:[animation-play-state:paused] has-focus-visible:[animation-play-state:paused] sm:bottom-8 sm:right-8">
        <span
          aria-hidden
          className="concierge-ring pointer-events-none absolute inset-0 rounded-full bg-burnt group-hover:[animation-play-state:paused] group-has-focus-visible:[animation-play-state:paused]"
        />
        <button
          type="button"
          onClick={handleOpen}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label="Chat with our AI concierge"
          title="Chat with our AI concierge"
          className={buttonClasses({
            variant: "brand",
            size: "md",
            className: "relative size-14! rounded-full! p-0! shadow-popover",
          })}
        >
          <Icon name="bot" weight="medium" className="size-7" />
        </button>
      </div>

      <ConciergeDrawer
        open={open}
        openedAt={openedAt}
        onClose={() => setOpen(false)}
        businessName={businessName}
        services={services}
        contactHref={contactHref}
      />
    </>
  );
}
