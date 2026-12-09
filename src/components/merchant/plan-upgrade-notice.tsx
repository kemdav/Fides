import Link from "next/link";
import type { ReactElement, ReactNode } from "react";

/** what the plan stopped, and the way past it. only the owner can change the plan */
export function PlanUpgradeNotice({
  children,
  basePath,
  canChangePlan,
}: {
  children: ReactNode;
  basePath: string;
  canChangePlan: boolean;
}): ReactElement {
  return (
    <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm text-warn-fg">
      {children}{" "}
      {canChangePlan ? (
        <Link
          href={`${basePath}/dashboard/settings/subscription`}
          className="font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-burnt"
        >
          View plans
        </Link>
      ) : (
        "Ask the business owner to change the plan."
      )}
    </p>
  );
}
