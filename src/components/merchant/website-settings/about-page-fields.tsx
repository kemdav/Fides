import Image from "next/image";
import type { ChangeEvent, JSX } from "react";
import { Surface } from "@/components/admin/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { ABOUT_EXPECTATION_COUNT, aboutPageFields, aboutPhotoFields } from "@/lib/validations/website-settings";
import type { AboutPageContent, AboutPhotoAssetType } from "@/lib/validations/website-settings";
import type { WebsiteSettingsData } from "./types";

const labelClass = "mb-1.5 block text-xs font-semibold text-ink";

function TextField({
  label, value, onChange, maxLength, rows, disabled,
}: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  maxLength: number;
  rows?: number;
  disabled: boolean;
}): JSX.Element {
  const props = {
    value: value ?? "",
    maxLength,
    disabled,
    className: inputClasses(false, Boolean(rows)),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {rows ? <textarea {...props} rows={rows} /> : <input {...props} />}
    </label>
  );
}

export function AboutPageFields({
  data, canEdit, onDescriptionChange, onContentChange, uploadDisabled, uploadingPhoto, onPhotoUpload,
}: {
  data: WebsiteSettingsData;
  canEdit: boolean;
  onDescriptionChange: (value: string) => void;
  onContentChange: (patch: Partial<AboutPageContent>) => void;
  uploadDisabled: boolean;
  uploadingPhoto: AboutPhotoAssetType | null;
  onPhotoUpload: (event: ChangeEvent<HTMLInputElement>, type: AboutPhotoAssetType) => Promise<void>;
}): JSX.Element {
  const content = data.aboutPage;
  const textField = (
    key: Exclude<keyof AboutPageContent, "expectationCards" | "heroPhotoUrl" | "missionPhotoUrl">,
    label: string,
    maxLength = 200,
    rows?: number,
  ) => (
    <TextField
      label={label}
      value={content?.[key]}
      onChange={(value) => onContentChange({ [key]: value })}
      maxLength={maxLength}
      rows={rows}
      disabled={!canEdit}
    />
  );

  const photoField = (type: AboutPhotoAssetType) => {
    const field = aboutPhotoFields[type];
    const url = content?.[field.url];
    const disabled = !canEdit || uploadDisabled;
    const inputId = `upload-${type}`;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {url && <Image src={url} alt="" width={96} height={64} unoptimized className="h-16 w-24 rounded-lg object-cover" />}
          <div className="min-w-0 space-y-1">
            <span className={labelClass}>{field.label}</span>
            <input
              type="file"
              id={inputId}
              aria-label={`Upload ${field.label.toLowerCase()}`}
              accept="image/png,image/jpeg,image/webp"
              disabled={disabled}
              className="peer sr-only"
              onChange={(event) => { void onPhotoUpload(event, type); }}
            />
            <div className="flex flex-wrap items-center gap-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              <label
                htmlFor={inputId}
                className={buttonClasses({ variant: "secondary", size: "sm", className: disabled ? "pointer-events-none opacity-50" : undefined })}
              >
                {uploadingPhoto === type ? "Uploading?" : url ? "Replace photo" : "Upload photo"}
              </label>
              {url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled}
                  onClick={() => onContentChange({ [field.url]: undefined, [field.alt]: undefined })}
                >
                  Remove photo
                </Button>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-muted">
          {type === "about-hero" ? "Uses your website cover photo when no hero photo is uploaded. " : ""}
          PNG, JPEG, or WebP up to 3 MB.
        </p>
        {url && textField(field.alt, `${field.label} description for screen readers`)}
      </div>
    );
  };

  const cards = Array.from({ length: ABOUT_EXPECTATION_COUNT }, (_, index) =>
    content?.expectationCards?.[index] ?? { title: "", description: "" },
  );

  return (
    <div className="space-y-5">
      <Surface className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Introduction</h2>
        {textField("heading", aboutPageFields.heading.label, aboutPageFields.heading.maxLength)}
        <TextField label="About your business" value={data.about} onChange={onDescriptionChange} maxLength={1000} rows={3} disabled={!canEdit} />
        <p className="text-xs text-muted">This description also appears on your homepage.</p>
        {photoField("about-hero")}
      </Surface>

      <Surface className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Our story</h2>
        {textField("storyHeading", "Story headline")}
        {textField("story", "Story", aboutPageFields.story.maxLength, aboutPageFields.story.rows)}
      </Surface>

      <Surface className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Our mission</h2>
        {textField("missionHeading", "Mission headline")}
        {textField("mission", "Mission", aboutPageFields.mission.maxLength, aboutPageFields.mission.rows)}
        {photoField("about-mission")}
      </Surface>

      <Surface className="space-y-4">
        <h2 className="text-base font-semibold text-ink">What customers can expect</h2>
        {textField("expectationsHeading", "Expectations headline")}
        {textField("expectations", "Expectations introduction", aboutPageFields.expectations.maxLength, aboutPageFields.expectations.rows)}
        {cards.map((card, index) => (
          <fieldset key={index} className="min-w-0 space-y-3 rounded-lg border border-hairline p-3">
            <legend className="px-1 text-xs font-semibold text-ink">Expectation {index + 1}</legend>
            <TextField
              label="Title" value={card.title} maxLength={120} disabled={!canEdit}
              onChange={(title) => onContentChange({ expectationCards: cards.map((item, position) => position === index ? { ...item, title } : item) })}
            />
            <TextField
              label="Description" value={card.description} maxLength={500} rows={3} disabled={!canEdit}
              onChange={(description) => onContentChange({ expectationCards: cards.map((item, position) => position === index ? { ...item, description } : item) })}
            />
          </fieldset>
        ))}
      </Surface>

      <Surface className="space-y-4">
        <h2 className="text-base font-semibold text-ink">Contact and booking section</h2>
        {textField("closingHeading", "Closing headline")}
        {textField("closingMessage", "Closing message", 500, 3)}
      </Surface>
    </div>
  );
}
