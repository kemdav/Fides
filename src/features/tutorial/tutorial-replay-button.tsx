"use client";

import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { useTutorial } from "./tutorial-provider";

export function TutorialReplayButton({
  sidebar = false,
  startLabel,
  compact = false,
  onReplay,
}: {
  sidebar?: boolean;
  startLabel?: string;
  compact?: boolean;
  onReplay?: () => void;
}): JSX.Element | null {
  const tutorial = useTutorial();
  if (!tutorial) return null;

  return (
    <Button
      variant={sidebar || startLabel ? "ghost" : "brand-outline"}
      size="sm"
      aria-haspopup="dialog"
      data-tutorial-replay
      title={compact ? startLabel : undefined}
      className={
        sidebar
          ? "w-full justify-start! text-body"
          : startLabel
            ? `whitespace-nowrap text-body${compact ? " px-2!" : ""}`
            : undefined
      }
      onClick={(event) => {
        onReplay?.();
        tutorial.replay(event.currentTarget);
      }}
    >
      <Icon name="sparkles" className="size-4" />
      <span className={compact ? "sr-only xl:not-sr-only" : undefined}>
        {startLabel ?? "Replay Tutorial"}
      </span>
    </Button>
  );
}
