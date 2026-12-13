import { useState } from "react";
import type { FormEvent } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { defaultShift } from "./availability-data";
import type { BusinessClosure, ManagementMutation } from "@/features/availability";
import { DiscardChangesDialog } from "@/components/ui/discard-changes-dialog";
import { AvailabilityConfirmation, AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";
import { TimeField } from "./time-field";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";

const WHOLE_BUSINESS = "business";

const emptyClosure: BusinessClosure = {
  id: "",
  allDay: true, startDate: "", endDate: "", startTime: defaultShift.start, endTime: defaultShift.end, reason: "",
};

export function ClosureEditor({ block, resources, mutationError, onClose, onMutate }: {
  block?: BusinessClosure;
  /** resources that can be blocked on their own */
  resources: { id: string; name: string }[];
  mutationError: string;
  onClose: () => void;
  onMutate: (input: ManagementMutation) => void;
}): React.JSX.Element {
  const original = block ?? emptyClosure;
  const [draft, setDraft] = useState(original);
  const [scope, setScope] = useState(original.resourceId ?? WHOLE_BUSINESS);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"discard" | "remove" | null>(null);

  function requestClose() {
    const changed = draft.startDate !== original.startDate || draft.endDate !== original.endDate ||
      scope !== (original.resourceId ?? WHOLE_BUSINESS) || draft.allDay !== original.allDay || draft.reason.trim() !== original.reason.trim() ||
      (!draft.allDay && (draft.startTime !== original.startTime || draft.endTime !== original.endTime));
    if (changed) setConfirm("discard");
    else onClose();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.startDate || !draft.endDate) return setError("Select a start date and an end date.");
    if (draft.endDate < draft.startDate) return setError("End date must be on or after the start date.");
    if (!draft.allDay && (!draft.startTime || !draft.endTime || (draft.startDate === draft.endDate && draft.endTime <= draft.startTime))) {
      return setError("Enter a start and end time with the end after the start.");
    }
    setError("");
    onMutate({
      operation: "saveClosure", id: block?.id, startDate: draft.startDate, endDate: draft.endDate, startTime: draft.startTime,
      endTime: draft.endTime, allDay: draft.allDay, reason: draft.reason,
      resourceId: scope === WHOLE_BUSINESS ? undefined : scope,
    });
  }

  if (confirm === "discard") {
    return <DiscardChangesDialog onKeepEditing={() => setConfirm(null)} onDiscard={onClose} />;
  }

  if (block && confirm === "remove") {
    return <AvailabilityConfirmation title="Remove This Closure?"
      description="The blocked time will become available again, subject to staff and resource availability."
      error={mutationError} onClose={() => setConfirm(null)}
      action={{ label: "Remove closure", onSelect: () => onMutate({ operation: "removeClosure", id: block.id, resourceId: block.resourceId }) }} />;
  }

  return (
    <AvailabilityDialog title={block ? "Edit Closure" : "Add Closure"}
      description="Block bookings for the whole business, or for one resource, during these dates." onClose={requestClose} onSubmit={save}
      footer={<DialogButtons onCancel={requestClose} submit={block ? "Save changes" : "Save closure"}
        destructive={block ? { label: "Remove closure", onSelect: () => setConfirm("remove") } : undefined} />}>
      <FormError message={error || mutationError} />
      <div className="min-w-0">
        <label className={labelClass} htmlFor="availability-block-scope">Applies to</label>
        <SelectField id="availability-block-scope" value={scope} disabled={Boolean(block)} onChange={setScope}
          options={[{ value: WHOLE_BUSINESS, label: "Whole business" }, ...resources.map(({ id, name }) => ({ value: id, label: name }))]} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-block-start">Start date</label>
          <DatePicker id="availability-block-start" ariaLabel="Start date" dateFormat="long" value={draft.startDate} onChange={(startDate) => setDraft({
            ...draft, startDate, endDate: draft.endDate >= startDate ? draft.endDate : startDate,
          })} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-block-end">End date</label>
          <DatePicker id="availability-block-end" ariaLabel="End date" dateFormat="long" value={draft.endDate} min={draft.startDate || undefined}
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
