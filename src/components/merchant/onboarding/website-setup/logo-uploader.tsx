"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/admin/icon";
import { validateSetupMediaFile } from "@/features/website-setup/model";
import { FIELD_CLASS, readSetupMedia, type StepFields } from "./setup-data";

export type SetupMediaUpload = (file: File, asset: "logo" | "cover") => Promise<{ url: string; filename: string }>;

export function WebsiteMediaUploader({ label, asset, url, filename, required = false, uploadMedia, onUpload, onRemove }: {
  label: string;
  asset: "logo" | "cover";
  url?: string;
  filename?: string;
  required?: boolean;
  uploadMedia?: SetupMediaUpload;
  onUpload: (media: { url: string; filename: string }) => void;
  onRemove: () => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState("");
  const [reading, setReading] = React.useState(false);
  const formats = asset === "logo" ? "PNG, JPEG, WebP or SVG · Up to 2 MB" : "PNG, JPEG or WebP · Up to 5 MB";

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const validationError = validateSetupMediaFile(file, asset);
    if (validationError) {
      setError(validationError);
      return;
    }
    setReading(true);
    setError("");
    try {
      const media = uploadMedia ? await uploadMedia(file, asset) : await readSetupMedia(file, asset);
      onUpload(media);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not upload this image.");
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">
        {label} {required && <span className="text-burnt">*</span>}
      </p>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-outline bg-mist/50 p-3">
        <div className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-md bg-white text-glyph">
          {url ? <Image src={url} fill unoptimized alt={label} className="object-contain" /> : <Icon name="upload" className="size-5" />}
        </div>
        <div className="min-w-40 flex-1">
          {filename && <p className="break-all text-xs font-semibold">{filename}</p>}
          <p className="text-xs text-muted">{formats}</p>
        </div>
        <input ref={input} type="file" aria-label={label} className="hidden" accept={asset === "logo" ? ".png,.jpg,.jpeg,.webp,.svg" : ".png,.jpg,.jpeg,.webp"} onChange={handleFile} />
        <Button size="xs" variant="secondary" disabled={reading} onClick={() => input.current?.click()}>
          {reading ? (uploadMedia ? "Uploading…" : "Reading…") : url ? "Replace" : "Upload"}
        </Button>
        {url && <button type="button" disabled={reading} className="text-xs font-semibold text-burnt underline-offset-4 hover:underline" onClick={() => { setError(""); onRemove(); }}>Remove</button>}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function LogoUploader({ data, onChange, uploadMedia }: StepFields & { uploadMedia?: SetupMediaUpload }) {
  return (
    <div className="space-y-3">
      <WebsiteMediaUploader label="Business logo" asset="logo" url={data.logoUrl} uploadMedia={uploadMedia} onUpload={({ url }) => onChange({ logoUrl: url })} onRemove={() => onChange({ logoUrl: "" })} />
      <label className="block space-y-1.5 text-sm font-semibold">
        <span className="block">Logo initials</span>
        <input className={`${FIELD_CLASS} max-w-32`} maxLength={4} value={data.logoInitials} placeholder="BV" onChange={(event) => onChange({ logoInitials: event.target.value.toUpperCase() })} />
        <span className="block text-xs font-normal text-muted">Used when you skip the logo upload.</span>
      </label>
    </div>
  );
}
