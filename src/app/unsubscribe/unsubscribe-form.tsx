"use client";

import { useState } from "react";
import type { JSX } from "react";
import { unsubscribeAction } from "@/app/actions/unsubscribe";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { UnsubscribeInput } from "@/features/user-notifications/schema";

const subjects: Record<UnsubscribeInput["topic"], string> = {
  bookings: "bookings",
  visits: "check-ins and the waiting list",
  inquiries: "storefront inquiries",
  reminders: "appointment reminders",
  payments: "payments",
  waitlist: "the waiting list",
};

export function UnsubscribeForm({ token, topic }: UnsubscribeInput): JSX.Element {
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function confirm(): Promise<void> {
    setState("saving");
    setError(null);
    const result = await unsubscribeAction({ token, topic }).catch(() => null);
    if (result?.ok) {
      setState("done");
      return;
    }
    setState("idle");
    setError(result?.error ?? "Check your connection and try again.");
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-[28px] leading-tight">{state === "done" ? "Emails stopped" : "Stop these emails?"}</h1>
      <p role="status" className="text-sm leading-relaxed text-muted">
        {state === "done"
          ? `You will no longer get emails about ${subjects[topic]} from this business. To turn them back on, sign in and open Notification settings under the bell.`
          : `You will no longer get emails about ${subjects[topic]} from this business. Notifications inside Fides stay as they are.`}
      </p>
      {error && <p role="alert" className="rounded-lg bg-danger-bg p-3 text-xs leading-[18px] text-danger-dark">{error}</p>}
      {state !== "done" && (
        <Button size="form" variant="brand" className="w-full" onClick={() => void confirm()} disabled={state === "saving"}>
          {state === "saving" && <Spinner />} Stop these emails
        </Button>
      )}
    </div>
  );
}
