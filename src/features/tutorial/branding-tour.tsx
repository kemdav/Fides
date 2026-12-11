"use client";

import { useCallback, useId, useState } from "react";
import type { JSX } from "react";
import { saveMerchantTourProgressAction } from "@/app/actions/tutorial";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TourSpotlight } from "./booking-tour-spotlight";
import { clampStep } from "./model";
import type { TourProgress, TourStatus } from "./model";
import { BRANDING_TOUR } from "./tour-steps";

const { steps } = BRANDING_TOUR;

/** where the guide opens: the first visit starts it, an unfinished one resumes, a closed one waits for the replay button */
function openingStep(saved: TourProgress | null): number | null {
  if (!saved) return 0;
  return saved.status === "in_progress" ? clampStep(saved.step, steps.length) : null;
}

/**
 * the "Brand your website" guide on the brand identity step of the website setup.
 * the place is kept in the merchant's account (when there is one), so a closed guide stays closed on every device.
 */
export function useBrandingTour({ tenantId, saved }: { tenantId?: string; saved: TourProgress | null }): {
  start: () => void;
  running: boolean;
  spotlight: JSX.Element | null;
} {
  const titleId = useId();
  const [index, setIndex] = useState<number | null>(() => openingStep(saved));

  // a failed save is not worth interrupting the guide for
  const persist = useCallback((progress: TourProgress): void => {
    if (tenantId) void saveMerchantTourProgressAction({ tenantId, tour: "branding", ...progress }).catch(() => undefined);
  }, [tenantId]);

  function goTo(position: number): void {
    setIndex(position);
    persist({ status: "in_progress", step: position });
  }

  function finish(status: Exclude<TourStatus, "in_progress">): void {
    persist({ status, step: index ?? 0 });
    setIndex(null);
  }

  const step = index === null ? undefined : steps[index];
  const spotlight = step && index !== null ? (
    <TourSpotlight key={step.key} target={step.target} titleId={titleId} title={step.title} closeLabel="Close branding guide"
      progress={`${BRANDING_TOUR.label} · Step ${index + 1} of ${steps.length}`} onClose={() => finish("dismissed")}
      footer={
        <>
          <Button variant="ghost" size="sm" className="mr-auto" onClick={() => finish("dismissed")}>Skip</Button>
          {index > 0 && <Button variant="secondary" size="sm" onClick={() => goTo(index - 1)}>Back</Button>}
          {index + 1 < steps.length
            ? <Button variant="brand" size="sm" onClick={() => goTo(index + 1)}>Next</Button>
            : <Button variant="brand" size="sm" onClick={() => finish("completed")}>Done</Button>}
        </>
      }>
      <p className="text-sm leading-6 text-body">{step.text}</p>
      <ol className="flex items-center gap-1.5" aria-label="Progress">
        {steps.map((item, position) => (
          <li key={item.key} aria-current={position === index ? "step" : undefined}
            className={cn("h-1.5 rounded-full transition-all", position === index ? "w-6 bg-burnt" : "w-1.5 bg-hairline")}>
            <span className="sr-only">{item.title}</span>
          </li>
        ))}
      </ol>
    </TourSpotlight>
  ) : null;

  return { start: () => goTo(0), running: spotlight !== null, spotlight };
}

/** replays the guide from the first step */
export function BrandingTourButton({ onStart, disabled }: { onStart: () => void; disabled?: boolean }): JSX.Element {
  return (
    <Button variant="ghost" size="xs" className="gap-1.5 text-burnt" aria-haspopup="dialog" disabled={disabled} onClick={onStart}>
      <Icon name="help" className="size-4" />
      Show me around
    </Button>
  );
}
