"use client";

import Image from "next/image";
import { useState } from "react";
import type { JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WebsitePhotoUpload({
  id, label, url, hint, disabled, uploading, onSelect, onRemove, stretch = false, fixedPreviewHeight = false,
}: {
  id: string;
  label: string;
  url?: string;
  hint: string;
  disabled: boolean;
  uploading: boolean;
  onSelect: (file: File) => void;
  onRemove?: () => void;
  stretch?: boolean;
  fixedPreviewHeight?: boolean;
}): JSX.Element {
  const [dragging, setDragging] = useState(false);
  const descriptionId = `${id}-description`;

  return (
    <div className={cn("min-w-0 space-y-2", stretch && "flex h-full flex-col")}>
      <p className="text-xs font-semibold text-ink">{label}</p>
      <div
        className={cn(
          "rounded-xl border bg-mist p-3 transition-colors sm:p-4",
          stretch && "flex-1",
          url ? "border-hairline" : "border-dashed border-outline",
          dragging && !disabled && "border-burnt bg-powder",
        )}
        aria-busy={uploading}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (!disabled && file) onSelect(file);
        }}
      >
        {url && (
          <div className={cn("relative mb-3 overflow-hidden rounded-lg bg-powder", fixedPreviewHeight ? "h-36" : "aspect-video")}>
            <Image src={url} alt={label} fill unoptimized className="object-cover" />
          </div>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {!url && (
            <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-hairline bg-white text-glyph">
              <Icon name="gallery" className="size-5" />
            </span>
          )}
          <div className="min-w-0 flex-1 basis-36">
            <p role="status" className="text-sm font-semibold text-ink">
              {uploading ? "Uploading photo..." : url ? "Photo added" : disabled ? "No photo uploaded" : "Drop a photo here"}
            </p>
            <p id={descriptionId} className="mt-0.5 text-xs text-muted">{hint}</p>
          </div>
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label={`Upload ${label.toLowerCase()}`}
            aria-describedby={descriptionId}
            disabled={disabled}
            className="peer sr-only"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) onSelect(file);
            }}
          />
          <label
            htmlFor={id}
            className={buttonClasses({
              variant: "secondary", size: "sm",
              className: cn("gap-2 peer-focus-visible:ring-2 peer-focus-visible:ring-focus", disabled && "pointer-events-none opacity-50"),
            })}
          >
            <Icon name="upload" className="size-4" />
            {url ? "Replace photo" : "Choose photo"}
          </label>
          {url && onRemove && (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onRemove}>
              Remove
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
