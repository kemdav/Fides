"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTenant } from "@/providers/tenant-provider";

/** not found or an error inside the customer portal. It sits in the page so the sidebar and bell stay available */
export function CustomerStatusCard({ kind, reset }: { kind: "not-found" | "error"; reset?: () => void }): JSX.Element {
  const { slug } = useTenant();
  const base = `/${encodeURIComponent(slug)}/customer`;
  const missing = kind === "not-found";

  return (
    <Surface className="border border-hairline">
      <EmptyState
        icon={missing ? "search" : "alert"}
        title={missing ? "We can’t find that page" : "We couldn’t load this page"}
        description={missing
          ? "The link may be broken or the page may have moved. Head back to your dashboard."
          : "This is on our side, not yours. Try again, or head back to your dashboard."}
        action={
          <>
            {reset && (
              <button type="button" onClick={reset} className={buttonClasses({ variant: "brand", size: "form" })}>Try again</button>
            )}
            <Link href={`${base}/dashboard`} className={buttonClasses({ variant: reset ? "brand-outline" : "brand", size: "form" })}>
              Back to my dashboard
            </Link>
            {!reset && (
              <Link href={`${base}/appointments`} className={buttonClasses({ variant: "brand-outline", size: "form" })}>My bookings</Link>
            )}
          </>
        }
      />
    </Surface>
  );
}
