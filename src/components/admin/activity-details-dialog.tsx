"use client";

import { Button } from "@/components/ui/button";
import { formatEventTime, type ActivityEvent } from "@/features/activity/model";
import { cn } from "@/lib/utils";
import { DIALOG_TITLE_ID, dialogSurface } from "./verification-dialogs";

export function ActivityDetailsDialog({ event, now, onClose }: { event: ActivityEvent; now: string; onClose: () => void }) {
  return (
    <div className={cn(dialogSurface, "flex flex-col gap-4 p-5 sm:p-7")}>
      <h2 id={DIALOG_TITLE_ID} className="font-display text-[26px] leading-[38px]">
        Activity details
      </h2>
      <p className="break-words text-xl font-semibold leading-[29px]">{event.action}</p>
      <p className="break-words text-sm font-semibold leading-[21px]">{event.business}</p>
      <p className="text-xs leading-[18px]">{formatEventTime(event.at, now)}</p>
      <div className="flex flex-col gap-4 rounded-lg bg-mist p-4 font-semibold sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-xs leading-4">BEFORE</p>
          <p className="break-words text-base leading-6">{event.before}</p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-xs leading-4">AFTER</p>
          <p className="break-words text-base leading-6">{event.after}</p>
        </div>
      </div>
      <p className="text-[13px] font-semibold leading-[19px]">Reason / details</p>
      <p className="break-words text-sm leading-[21px]">{event.reason}</p>
      <p className="break-words text-xs leading-[18px]">By {event.actor}</p>
      <div className="flex justify-end">
        <Button variant="secondary" size="formLg" className="min-w-[100px]" onClick={onClose} autoFocus>
          Close
        </Button>
      </div>
    </div>
  );
}
