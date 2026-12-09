import { WebsiteMediaUploader, type SetupMediaUpload } from "./logo-uploader";
import { FIELD_CLASS, TEXTAREA_CLASS, type StepFields } from "./setup-data";
import { Checkbox } from "@/components/ui/checkbox";

export function StepHomepage({ data, onChange, uploadMedia }: StepFields & { uploadMedia?: SetupMediaUpload }) {
  return (
    <div className="space-y-5">
      <label className="block space-y-1.5 text-sm font-semibold">
        <span>Headline <span className="text-burnt">*</span></span>
        <input className={FIELD_CLASS} value={data.headline} maxLength={200} placeholder="A little time for yourself." onChange={(event) => onChange({ headline: event.target.value })} />
      </label>
      <label className="block space-y-1.5 text-sm font-semibold">
        <span>Supporting message</span>
        <textarea className={TEXTAREA_CLASS} rows={3} value={data.supportingMessage} maxLength={500} placeholder="Tell customers what makes a visit special." onChange={(event) => onChange({ supportingMessage: event.target.value })} />
      </label>
      <WebsiteMediaUploader
        label="Cover photo"
        asset="cover"
        required
        url={data.coverPhotoUrl}
        filename={data.coverPhotoName}
        uploadMedia={uploadMedia}
        onUpload={({ url, filename }) => onChange({ coverPhotoUrl: url, coverPhotoName: filename })}
        onRemove={() => onChange({ coverPhotoUrl: "", coverPhotoName: "" })}
      />
      <div className="space-y-3 border-t border-hairline pt-4">
        <Checkbox label="Show featured services" checked={data.showFeaturedServices} onChange={(showFeaturedServices) => onChange({ showFeaturedServices })} />
        <Checkbox label="Show contact details" checked={data.showContactDetails} onChange={(showContactDetails) => onChange({ showContactDetails })} />
      </div>
    </div>
  );
}
