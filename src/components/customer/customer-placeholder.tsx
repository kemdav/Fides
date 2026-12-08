"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import type { IconName } from "@/components/admin/icon";
import { PageHeading, Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { useTenant } from "@/providers/tenant-provider";

const sections = {
  receipts: { title: "Receipts", icon: "document", description: "Online receipts are coming soon. Ask the business for a copy of a past receipt." },
  account: { title: "My Account", icon: "user", description: "Profile details and supporting documents will be managed here." },
} satisfies Record<string, { title: string; icon: IconName; description: string }>;

export function CustomerPlaceholder({ section }: { section: keyof typeof sections }): JSX.Element {
  const { slug } = useTenant();
  const { title, description, icon } = sections[section];
  return (
    <>
      <PageHeading title={title} />
      <Surface className="max-w-2xl space-y-4 rounded-xl border border-hairline">
        <span className="grid size-10 place-items-center rounded-full bg-brand-tint text-ink">
          <Icon name={icon} className="size-5" />
        </span>
        <p className="text-sm leading-6 text-muted">{description}</p>
        <Link href={`/${slug}/customer/dashboard`} className={buttonClasses({ variant: "outline" })}>
          <Icon name="arrow-left" className="size-4" /> Back to Overview
        </Link>
      </Surface>
    </>
  );
}
