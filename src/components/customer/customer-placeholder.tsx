"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { TutorialReplayButton } from "@/features/tutorial";
import { BookingTourTrigger } from "@/features/tutorial/booking-tour";
import { useTenant } from "@/providers/tenant-provider";

const sections = {
  bookings: { title: "My Bookings", icon: "calendar", description: "Your full booking history is coming soon. View and manage upcoming appointments in Overview." },
  receipts: { title: "Receipts", icon: "document", description: "Your full receipt history is coming soon. Open receipts for recent visits in Overview." },
  account: { title: "My Account", icon: "user", description: "Profile details and supporting documents will be managed here." },
} satisfies Record<string, { title: string; icon: IconName; description: string }>;

export function CustomerPlaceholder({ section }: { section: keyof typeof sections }): JSX.Element {
  const { slug } = useTenant();
  const { title, description, icon } = sections[section];
  return (
    <>
      <PageHeading title={title} actions={section === "account" ? <BookingTourTrigger /> : undefined} />
      <Surface className="max-w-2xl space-y-4 rounded-xl border border-hairline">
        <span className="grid size-10 place-items-center rounded-full bg-brand-tint text-ink">
          <Icon name={icon} className="size-5" />
        </span>
        <p className="text-sm leading-6 text-muted">{description}</p>
        <Link href={`/${slug}/customer/dashboard`} className={buttonClasses({ variant: "outline" })}>
          <Icon name="arrow-left" className="size-4" /> Back to Overview
        </Link>
      </Surface>
      {section === "account" && (
        <Surface className="mt-4 max-w-2xl rounded-xl border border-hairline">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt">
              <Icon name="sparkles" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink">Guided Tour</h2>
              <p className="mt-1 text-sm leading-5 text-muted">
                Replay the booking walkthrough whenever you need a refresher.
              </p>
              <div className="mt-4">
                <TutorialReplayButton />
              </div>
            </div>
          </div>
        </Surface>
      )}
    </>
  );
}
