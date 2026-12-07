import Link from "next/link";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import type { GroupView } from "@/features/business-verification/model";

export function AccountVerificationSummary({ slug, groups }: {
  slug: string;
  groups: GroupView[] | null;
}): JSX.Element {
  const documents = groups?.flatMap((group) => group.documents) ?? [];
  const unlocked = groups?.filter((group) => group.unlocked).length ?? 0;
  const verified = documents.filter(({ status }) => status === "approved").length;
  const pending = documents.filter(({ status }) => status === "pending").length;
  const complete = groups && groups.length > 0 && unlocked === groups.length;

  return (
    <Surface className="w-full min-w-0 self-start border border-hairline">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-tint text-burnt-dark">
          <Icon name="shield-check" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold">Business Verification</h2>
          <p className="mt-1 text-sm text-muted">
            {groups ? `${unlocked} of ${groups.length} capability groups unlocked` : "Verification status is temporarily unavailable."}
          </p>
        </div>
        {groups && (
          <StatusPill tone={complete ? "success" : pending ? "warning" : "neutral"} className="rounded-full!">
            {complete ? "Verified" : pending ? "Review pending" : "Documents needed"}
          </StatusPill>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
        {groups && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <dt className="order-2">Verified</dt>
              <dd className="font-semibold text-ink">{verified}</dd>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <dt className="order-2">Pending review</dt>
              <dd className="font-semibold text-ink">{pending}</dd>
            </div>
          </dl>
        )}
        <Link href={`/${slug}/dashboard/settings/verification`} className={buttonClasses({ variant: "brand-outline", size: "xs", className: "w-full sm:ml-auto sm:w-auto" })}>
          Manage Verification <Icon name="arrow-right" className="size-4" />
        </Link>
      </div>
    </Surface>
  );
}
