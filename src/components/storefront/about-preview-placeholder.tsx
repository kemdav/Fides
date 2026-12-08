import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

export function AboutPreviewPlaceholder({ label, photo = false, className }: {
  label: string;
  photo?: boolean;
  className?: string;
}): JSX.Element {
  return (
    <div className={cn(
      "rounded-lg border border-dashed border-outline bg-mist p-3 text-xs text-muted",
      photo && "grid content-center justify-items-center gap-3 text-center",
      className,
    )}>
      {photo && <Icon name="gallery" className="size-8 text-glyph" />}
      <div>
        <p className="font-semibold text-ink">{label}</p>
        <p className="mt-1">Preview placeholder</p>
      </div>
    </div>
  );
}
