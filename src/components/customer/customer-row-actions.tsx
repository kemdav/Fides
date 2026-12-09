"use client";

import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { Button } from "@/components/ui/button";

type CustomerRowActionsProps = {
  primary?: { label: string; variant: "brand" | "outline"; icon?: IconName; onClick: () => void };
  menuLabel: string;
  items: RowActionMenuItem[];
};

export function CustomerRowActions({ primary, menuLabel, items }: CustomerRowActionsProps): JSX.Element {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <div className="flex items-center gap-1.5">
      {primary && (
        <Button variant={primary.variant} size="xs" aria-haspopup="dialog" onClick={primary.onClick}
          className="px-3.5! text-xs! max-sm:h-10">
          {primary.icon && <Icon name={primary.icon} className="hidden size-4 @min-[27rem]:block" />}
          {primary.label}
        </Button>
      )}
      {items.length > 0 && <Button variant="ghost" aria-label={menuLabel} aria-haspopup="menu" aria-expanded={menuAnchor !== null}
        className="size-10 shrink-0 p-0! text-muted aria-expanded:bg-mist"
        onClick={(event) => setMenuAnchor(menuAnchor ? null : event.currentTarget)}>
        <Icon name="more" weight="fill" className="size-5" />
      </Button>}
      <RowActionMenu label={menuLabel} isOpen={menuAnchor !== null} anchorEl={menuAnchor}
        onClose={() => setMenuAnchor(null)} items={items} />
    </div>
  );
}
