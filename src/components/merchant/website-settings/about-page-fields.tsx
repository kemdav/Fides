import type { ChangeEvent, JSX } from "react";
import { Surface } from "@/components/admin/primitives";
import { WebsitePhotoUpload } from "./website-photo-upload";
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
  onPhotoUpload: (file: File, type: AboutPhotoAssetType) => Promise<void>;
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
    return (
      <div className="space-y-3">
        <WebsitePhotoUpload
          id={`upload-${type}`}
          label={field.label}
          url={url}
          hint="PNG, JPEG, or WebP up to 3 MB."
          disabled={!canEdit || uploadDisabled}
          uploading={uploadingPhoto === type}
          onSelect={(file) => { void onPhotoUpload(file, type); }}
          onRemove={() => onContentChange({ [field.url]: undefined, [field.alt]: undefined })}
        />
        {type === "about-hero" && !url && (
          <p className="text-xs text-muted">Uses your homepage cover photo until you add an About hero photo.</p>
        )}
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
