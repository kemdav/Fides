"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { ServicePhoto } from "@/components/storefront/service-photo";
import { PHOTO_TYPES, servicePhotoSchema } from "@/features/services/schema";
import { cn } from "@/lib/utils";

const ACCEPTED_PHOTO_INPUT = [...Object.keys(PHOTO_TYPES), ".jpg", ".jpeg", ".png", ".webp"].join(",");

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function ServicePhotoField({
  existingUrl,
  photo,
  onChange,
  disabled,
}: {
  existingUrl?: string | null;
  photo?: File | null;
  onChange: (file: File | null | undefined) => void;
  disabled: boolean;
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const helpId = useId();
  const errorId = useId();

  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();

  // Revoke object URLs when replaced or unmounted so previews never leak memory.
  const previewUrl = preview?.url;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const activePreviewUrl = photo && preview?.file === photo ? preview.url : undefined;
  const src = photo === undefined ? existingUrl : photo ? activePreviewUrl : null;
  const removedOriginal = Boolean(existingUrl) && photo === null;

  function openPicker() {
    if (!disabled) inputRef.current?.click();
  }

  function handleFiles(files: FileList | null) {
    if (disabled || !files || files.length === 0) return;
    if (files.length > 1) {
      setError("Choose one photo for this service.");
      return;
    }

    const file = files.item(0);
    if (!file) return;

    const parsed = servicePhotoSchema.safeParse(file);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Choose a valid JPG, PNG, or WebP photo under 3 MB.");
      return;
    }

    setError(undefined);
    setPreview({ file: parsed.data, url: URL.createObjectURL(parsed.data) });
    onChange(parsed.data);
  }

  const dragHandlers = {
    onDragOver(event: React.DragEvent) {
      if (disabled || !event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setDragging(true);
    },
    onDragLeave(event: React.DragEvent) {
      if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
      setDragging(false);
    },
    onDrop(event: React.DragEvent) {
      event.preventDefault();
      setDragging(false);
      handleFiles(event.dataTransfer.files);
    },
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label id={labelId} className="text-sm font-semibold text-ink">
          Service photo <span className="font-normal text-muted">(optional)</span>
        </label>
        <span id={helpId} className="text-xs text-muted">
          JPG, PNG, or WebP · Max 3 MB
        </span>
      </div>

      <input
        ref={inputRef}
        id="service-photo"
        type="file"
        accept={ACCEPTED_PHOTO_INPUT}
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
        aria-invalid={Boolean(error)}
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />

      {src ? (
        <div
          {...dragHandlers}
          className={cn(
            "flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center sm:gap-4",
            dragging
              ? "border-burnt bg-burnt/5"
              : error
                ? "border-danger bg-danger-bg/20"
                : "border-hairline bg-mist/40",
          )}
        >
          <ServicePhoto
            src={src}
            sizes="128px"
            className="h-24 w-full shrink-0 rounded-lg border border-hairline bg-white sm:w-32"
          />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="min-w-0">
              {photo ? (
                <>
                  <p className="truncate text-sm font-semibold text-ink">{photo.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatFileSize(photo.size)} · Ready to save
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-ink">Current service photo</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Shown on your public booking menu. Drop a new image here to replace it.
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="xs" disabled={disabled} onClick={openPicker}>
                Replace photo
              </Button>
              <Button
                variant="ghost"
                size="xs"
                disabled={disabled}
                className="text-danger hover:bg-danger-bg hover:text-danger-dark"
                onClick={() => {
                  setError(undefined);
                  setPreview(null);
                  onChange(existingUrl ? null : undefined);
                }}
              >
                Remove
              </Button>
              {existingUrl && photo !== undefined && (
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={disabled}
                  onClick={() => {
                    setError(undefined);
                    setPreview(null);
                    onChange(undefined);
                  }}
                >
                  Keep original
                </Button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            disabled={disabled}
            aria-labelledby={labelId}
            aria-describedby={error ? `${helpId} ${errorId}` : helpId}
            onClick={openPicker}
            {...dragHandlers}
            className={cn(
              "flex w-full cursor-pointer flex-col items-start gap-3 rounded-xl border border-dashed px-4 py-4 text-left transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60",
              "sm:flex-row sm:items-center sm:justify-between",
              dragging
                ? "border-burnt bg-burnt/5"
                : error
                  ? "border-danger bg-danger-bg/20"
                  : "border-outline bg-mist/40 hover:border-burnt hover:bg-burnt/5",
            )}
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt-dark">
                <Icon name="upload" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  Click to upload <span className="font-normal text-muted">or drag and drop</span>
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Shown on your booking website and service menu.
                </p>
              </div>
            </div>
            <span className="inline-flex h-8 shrink-0 items-center rounded-lg border border-outline bg-white px-3 text-xs font-semibold text-ink">
              Choose photo
            </span>
          </button>

          {removedOriginal && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-mist px-3 py-2 text-xs text-muted">
              <span>Current photo will be removed when you save.</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setError(undefined);
                  onChange(undefined);
                }}
                className="font-semibold text-burnt underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Keep original
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger-dark">
          {error}
        </p>
      )}
    </div>
  );
}
