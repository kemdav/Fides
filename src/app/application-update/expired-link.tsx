"use client";

import { useState } from "react";
import { requestNewUpdateLinkAction } from "@/app/actions/application-update";
import { Button } from "@/components/ui/button";

export function ExpiredLink({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    const result = await requestNewUpdateLinkAction({ token }).catch(() => null);
    if (result?.ok) {
      setState("sent");
      return;
    }
    setState("idle");
    setError(result?.error ?? "Check your connection and try again.");
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-[28px] leading-tight">{state === "sent" ? "Check your email" : "This link has expired"}</h1>
      <p role="status" className="text-sm leading-relaxed text-muted">
        {state === "sent"
          ? "We sent a new link to the email address on your application. The old link no longer works."
          : "Your application is still saved. We can email a new link to the address you applied with."}
      </p>
      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-xs leading-[18px] text-danger-dark">
          {error}
        </p>
      ) : null}
      {state === "sent" ? null : (
        <Button size="form" variant="brand" className="w-full" onClick={() => void send()} disabled={state === "sending"}>
          {state === "sending" ? "Sending..." : "Email me a new link"}
        </Button>
      )}
    </div>
  );
}
