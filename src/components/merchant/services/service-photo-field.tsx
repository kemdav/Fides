"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { ServicePhoto } from "@/components/storefront/service-photo";
import { PHOTO_TYPES, servicePhotoSchema } from "@/features/services/schema";

export function ServicePhotoField({ existingUrl, photo, onChange, disabled }: {
  existingUrl?: string | null;
  photo?: File | null;
  onChange: (file: File | null | undefined) => void;
  disabled: boolean;
}): React.JSX.Element {
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!photo) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreview(reader.result);
    };
    reader.readAsDataURL(photo);
    return () => reader.abort();
  }, [photo]);

  const src = photo === undefined ? existingUrl : photo ? preview : null;
  return (
    <div className="space-y-2">
      <label htmlFor="service-photo" className="block text-sm font-semibold text-ink">Service photo</label>
      <p id="service-photo-help" className="text-xs text-muted">JPG, PNG, or WebP up to 3 MB. Photos are public.</p>
      {src && <ServicePhoto src={src} sizes="160px" className="h-24 w-40 rounded-lg" />}
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="service-photo"
          aria-describedby="service-photo-help"
          aria-invalid={Boolean(error)}
          type="file"
          accept={Object.keys(PHOTO_TYPES).join(",")}
          disabled={disabled}
          className={inputClasses(Boolean(error)) + " min-w-0 py-2.5 sm:flex-1"}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file) return;
            const parsed = servicePhotoSchema.safeParse(file);
            if (!parsed.success) {
              setError(parsed.error.issues[0]?.message ?? "Choose a valid photo.");
              return;
            }
            setError(undefined);
            setPreview(undefined);
            onChange(parsed.data);
          }}
        />
        {src && (
          <Button variant="secondary" size="sm" disabled={disabled} onClick={() => {
            setError(undefined);
            onChange(existingUrl ? null : undefined);
          }}>Remove photo</Button>
        )}
        {existingUrl && photo !== undefined && (
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => {
            setError(undefined);
            onChange(undefined);
          }}>Keep original</Button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
