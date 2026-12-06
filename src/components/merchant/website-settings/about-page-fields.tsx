import type { JSX } from "react";
import { Surface } from "@/components/admin/primitives";
import { inputClasses } from "@/components/ui/input";
import { aboutPageFields } from "@/lib/validations/website-settings";
import type { WebsiteSettingsData } from "./types";

const labelClass = "mb-1.5 block text-xs font-semibold text-ink";
const textareaClass = `${inputClasses(false, true)} min-h-16`;

export function AboutPageFields({
  data,
  canEdit,
  onChange,
}: {
  data: WebsiteSettingsData;
  canEdit: boolean;
  onChange: <Key extends "about" | "aboutPage">(key: Key, value: WebsiteSettingsData[Key]) => void;
}): JSX.Element {
  const { heading, ...sections } = aboutPageFields;
  return (
    <Surface className="space-y-5">
      <div>
        <h2 className="text-base font-semibold leading-6 text-ink">About page content</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          The page uses your logo and cover photo from Branding &amp; homepage. It hides empty story, mission, and expectations sections.
        </p>
      </div>
      <div>
        <label htmlFor="about-page-heading" className={labelClass}>{heading.label}</label>
        <input
          id="about-page-heading"
          className={inputClasses()}
          value={data.aboutPage?.heading ?? ""}
          placeholder={`About ${data.businessName}`}
          maxLength={heading.maxLength}
          disabled={!canEdit}
          onChange={(event) => onChange("aboutPage", { ...data.aboutPage, heading: event.target.value })}
        />
      </div>
      <div>
        <label htmlFor="about-page-intro" className={labelClass}>About your business</label>
        <textarea
          id="about-page-intro"
          aria-describedby="about-page-intro-hint"
          className={textareaClass}
          rows={3}
          maxLength={1000}
          value={data.about}
          disabled={!canEdit}
          onChange={(event) => onChange("about", event.target.value)}
        />
        <p id="about-page-intro-hint" className="mt-1 text-xs text-muted">
          This description also appears on your homepage.
        </p>
      </div>
      {(["story", "mission", "expectations"] as const).map((key) => {
        const field = sections[key];
        return (
          <div key={key}>
            <label htmlFor={`about-page-${key}`} className={labelClass}>{field.label}</label>
            <textarea
              id={`about-page-${key}`}
              className={textareaClass}
              rows={field.rows}
              maxLength={field.maxLength}
              value={data.aboutPage?.[key] ?? ""}
              disabled={!canEdit}
              onChange={(event) => onChange("aboutPage", { ...data.aboutPage, [key]: event.target.value })}
            />
          </div>
        );
      })}
    </Surface>
  );
}
