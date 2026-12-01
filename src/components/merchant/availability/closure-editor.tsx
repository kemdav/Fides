import { useState } from "react";
import type { FormEvent } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { defaultShift } from "./availability-data";
import type { BusinessClosure, ManagementMutation } from "@/features/availability";
import { AvailabilityConfirmation, AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";
import { TimeField } from "./time-field";
import { Checkbox } from "@/components/ui/checkbox";

export function ClosureEditor({ block, mutationError, onClose, onMutate }: {
  block?: BusinessClosure;
  mutationError: string;
  onClose: () => void;
  onMutate: (input: ManagementMutation) => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState<BusinessClosure>(() => block ?? ({
    id: "",
    allDay: true, startDate: "", endDate: "", startTime: defaultShift.start, endTime: defaultShift.end, reason: "",
  }));
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.startDate || !draft.endDate) return setError("Select a start date and an end date.");
    if (draft.endDate < draft.startDate) return setError("End date must be on or after the start date.");
    if (!draft.allDay && (!draft.startTime || !draft.endTime || (draft.startDate === draft.endDate && draft.endTime <= draft.startTime))) {
      return setError("Enter a start and end time with the end after the start.");
    }
    setError("");
    onMutate({ ...draft, operation: "saveClosure", id: block?.id });
  }

  if (block && confirm) {
    return <AvailabilityConfirmation title="Remove this closure?"
      description="The blocked time will become available again, subject to staff and resource availability."
      error={mutationError} onClose={() => setConfirm(false)}
      action={{ label: "Remove closure", onSelect: () => onMutate({ operation: "removeClosure", id: block.id }) }} />;
  }

  return (
    <AvailabilityDialog title={block ? "Edit business closure" : "Add business closure"}
      description="Block bookings for the whole business during these dates." onClose={onClose} onSubmit={save}
      footer={<DialogButtons onCancel={onClose} submit={block ? "Save changes" : "Save closure"}
        destructive={block ? { label: "Remove closure", onSelect: () => setConfirm(true) } : undefined} />}>
      <FormError message={error || mutationError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-block-start">Start date</label>
          <DatePicker id="availability-block-start" ariaLabel="Start date" value={draft.startDate} onChange={(startDate) => setDraft({
            ...draft, startDate, endDate: draft.endDate >= startDate ? draft.endDate : startDate,
          })} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-block-end">End date</label>
          <DatePicker id="availability-block-end" ariaLabel="End date" value={draft.endDate} min={draft.startDate || undefined}
            onChange={(endDate) => setDraft({ ...draft, endDate })} />
        </div>
      </div>
      <Checkbox label="All day" className="min-h-10" checked={draft.allDay} onChange={(allDay) => setDraft({ ...draft, allDay })} />
      {!draft.allDay && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {([["startTime", "Start time"], ["endTime", "End time"]] as const).map(([key, label]) => (
          <TimeField key={key} id={`availability-block-${key}`} label={label} value={draft[key]}
            onChange={(value) => setDraft({ ...draft, [key]: value })} />
        ))}
      </div>}
      <label className="block">
        <span className={labelClass}>Reason (optional)</span>
        <textarea value={draft.reason} className={inputClasses(false, true)} rows={2} maxLength={200}
          placeholder="e.g. Holiday closure" onChange={(event) => setDraft({ ...draft, reason: event.target.value })} />
      </label>
    </AvailabilityDialog>
  );
}
