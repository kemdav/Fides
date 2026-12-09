import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import type { RowActionMenuItem } from "@/components/admin/row-action-menu";
import { Button } from "@/components/ui/button";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import type { Inquiry } from "./inquiry-fixtures";

const receivedFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: MANILA_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export const inquiryColumns = "xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.55fr)_8.5rem_5rem_4rem]";

export function InquiryTimestamp({ receivedAt }: { receivedAt: string }): JSX.Element {
  return <time dateTime={receivedAt}>{receivedFormatter.format(new Date(receivedAt))}</time>;
}

export function InquiryRow({
  inquiry,
  onView,
  onToggleResolution,
}: {
  inquiry: Inquiry;
  onView: () => void;
  onToggleResolution: () => void;
}): JSX.Element {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const unread = inquiry.status === "Unread";
  const resolved = inquiry.status === "Resolved";
  const menuItems: RowActionMenuItem[] = [
    { label: "View", onClick: onView },
    {
      label: resolved ? "Reopen" : "Mark Resolved",
      onClick: onToggleResolution,
    },
  ];
  if (inquiry.email) {
    menuItems.push({
      label: "Reply by email",
      href: `mailto:${encodeURIComponent(inquiry.email)}?subject=${encodeURIComponent(`Re: ${inquiry.subject}`)}`,
      dividerBefore: true,
    });
  }
  if (inquiry.phone) {
    menuItems.push({ label: "Call", href: `tel:${inquiry.phone.replace(/\s/g, "")}`, dividerBefore: !inquiry.email });
  }

  return (
    <li className={cn(
      "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 transition-colors hover:bg-mist/60 sm:px-6",
      inquiryColumns,
      unread && "bg-brand-tint/25",
    )}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread && "bg-burnt")} />
        <div className="min-w-0">
          <p className={cn("break-words text-sm text-ink", unread ? "font-bold" : "font-semibold")}>
            {inquiry.sender}
          </p>
          <div className="mt-0.5 break-words text-xs leading-5 text-muted">
            {inquiry.email && <p>{inquiry.email}</p>}
            {inquiry.phone && <p>{inquiry.phone}</p>}
          </div>
        </div>
      </div>
      <div className="col-span-2 min-w-0 xl:col-span-1">
        <button
          type="button"
          className="block cursor-pointer break-words text-left text-sm font-semibold text-ink after:absolute after:inset-0 after:rounded-md after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-burnt"
          onClick={onView}
          aria-label={`View ${inquiry.subject} from ${inquiry.sender}`}
        >
          {inquiry.subject}
        </button>
        <p className="mt-0.5 line-clamp-2 break-words text-sm leading-5 text-muted">{inquiry.message}</p>
      </div>
      <div className="text-xs leading-5 text-muted">
        <InquiryTimestamp receivedAt={inquiry.receivedAt} />
      </div>
      <div className="col-start-2 row-start-1 justify-self-end xl:col-auto xl:row-auto xl:justify-self-start">
        <StatusPill
          tone={resolved ? "success" : "neutral"}
          className={cn("rounded-full", unread && "bg-brand-tint! text-burnt-dark!")}
        >
          {inquiry.status}
        </StatusPill>
      </div>
      <div className="flex justify-end">
        <Button
          variant="ghost"
          className="relative z-10 size-10 rounded-lg! p-0! text-subtle! hover:text-ink!"
          aria-label={`Actions for ${inquiry.sender}`}
          aria-haspopup="menu"
          aria-expanded={menuAnchor !== null}
          onClick={(event) => setMenuAnchor(menuAnchor ? null : event.currentTarget)}
        >
          <Icon name="more" weight="fill" className="size-5" />
        </Button>
        <RowActionMenu
          label={`Actions for ${inquiry.sender}`}
          isOpen={menuAnchor !== null}
          anchorEl={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          items={menuItems}
        />
      </div>
    </li>
  );
}
