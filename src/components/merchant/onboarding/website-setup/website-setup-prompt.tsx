"use client";

import Link from "next/link";
import * as React from "react";
import { dismissWebsiteSetupAction, getWebsiteSetupStateAction } from "@/app/actions/website-setup";
import { Button, buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/admin/icon";
import { MerchantTutorialReady } from "@/features/tutorial";
import { loadSetupDraft } from "./draft-storage";

type PromptState = {
  confirmed: boolean;
  published: boolean;
  dismissed: boolean;
  step: number;
};

export function WebsiteSetupPrompt({ tenantId, userId, basePath }: { tenantId: string; userId: string; basePath: string }) {
  const [state, setState] = React.useState<PromptState | null>();
  const [dismissing, setDismissing] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const result = await getWebsiteSetupStateAction({ tenantId });
        if (!cancelled && result.ok) {
          setState({
            confirmed: true,
            published: result.value.published || Boolean(result.value.setupCompletedAt),
            dismissed: Boolean(result.value.dismissedAt),
            step: result.value.step,
          });
          return;
        }
      } catch {
        // fall back to local browser draft if unavailable
      }
      try {
        const local = await loadSetupDraft(`${tenantId}:${userId}`);
        if (!cancelled) {
          setState({
            confirmed: false,
            published: Boolean(local?.published),
            dismissed: false,
            step: local?.step ?? 0,
          });
        }
      } catch {
        if (!cancelled) setState({ confirmed: false, published: false, dismissed: false, step: 0 });
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [tenantId, userId]);

  if (!state) return null;
  if (state.published || state.dismissed) return state.confirmed ? <MerchantTutorialReady /> : null;
  const started = state.step > 0;

  async function handleDismiss() {
    setDismissing(true);
    try {
      const result = await dismissWebsiteSetupAction({ tenantId });
      if (result.ok) {
        setState((current) => (current ? { ...current, confirmed: true, dismissed: true } : current));
      }
    } finally {
      setDismissing(false);
    }
  }

  return (
    <section aria-labelledby="first-website-prompt" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-burnt/20 bg-white px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-powder text-burnt"><Icon name="document" className="size-5" /></span>
        <div>
          <h2 id="first-website-prompt" className="font-semibold text-ink">{started ? "Continue Setting Up Your Website" : "Create Your First Booking Website"}</h2>
          <p className="mt-0.5 text-sm text-muted">{started ? `Pick up where you left off at step ${state.step} of 6.` : "Choose your branding, add your business details, and preview your site before publishing."}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="xs" variant="ghost" disabled={dismissing} onClick={() => void handleDismiss()}>
          {dismissing ? "Dismissing…" : "Dismiss"}
        </Button>
        <Link href={`${basePath}/dashboard/onboarding`} className={buttonClasses({ variant: "brand", size: "xs" })}>{started ? "Continue website setup" : "Set up your website"}</Link>
      </div>
    </section>
  );
}
