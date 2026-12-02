import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import type { EditableShift, ManagementMutation, ScheduleView, ShiftRange } from "@/features/availability";
import { AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";

type EditorProps = {
  member: ScheduleView["staff"][number];
  monday: string;
  mutationError: string;
  onClose: () => void;
  onMutate: (input: ManagementMutation) => void;
};

function rangeFields(range: ShiftRange, label: "Shift" | "Break", onChange: (range: ShiftRange) => void): React.JSX.Element {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["start", "end"] as const).map((field) => (
        <label key={field} className="min-w-0">
          <span className={labelClass}>{label} {field === "start" ? "starts" : "ends"}</span>
          <input className={inputClasses()} name={`${label.toLowerCase()}-${field}`} type="datetime-local" step="any" required value={range[field]}
            onChange={(event) => onChange({ ...range, [field]: event.target.value })} />
        </label>
      ))}
    </div>
  );
}

export function StaffShiftEditor({ member, monday, mutationError, onClose, onMutate }: EditorProps): React.JSX.Element {
  const [selected, setSelected] = useState(member.shifts.at(0)?.id ?? "new");
  return (
    <AvailabilityDialog title="Edit shift and break" description={`${member.name} · Manila time`} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const range = { start: String(fields.get("shift-start") ?? ""), end: String(fields.get("shift-end") ?? "") };
        const ends = fields.getAll("break-end");
        const breaks = fields.getAll("break-start").map((start, index) => ({ start: String(start), end: String(ends[index] ?? "") }));
        onMutate({ operation: "saveShift", staffId: member.id, id: selected === "new" ? undefined : selected, range, breaks });
      }}
      footer={<DialogButtons onCancel={onClose} submit="Save shift" />}>
      <FormError message={mutationError} />
      <label className={labelClass} htmlFor="availability-dated-shift">Shift</label>
      <SelectField id="availability-dated-shift" value={selected} onChange={setSelected}
        options={[...member.shifts.map((shift) => ({ value: shift.id, label: shift.start.slice(0, 16).replace("T", " · ") })), { value: "new", label: "Add a shift" }]} />
      <ShiftFields key={selected} shift={member.shifts.find(({ id }) => id === selected)} monday={monday} />
    </AvailabilityDialog>
  );
}

function ShiftFields({ shift, monday }: { shift?: EditableShift; monday: string }): React.JSX.Element {
  const [range, setRange] = useState<ShiftRange>(shift ?? { start: `${monday}T09:00`, end: `${monday}T18:00` });
  const [breaks, setBreaks] = useState(() => (shift?.breaks ?? []).map((item, index) => ({ ...item, key: index })));
  const [nextKey, setNextKey] = useState(breaks.length);
  return (
    <>
      {rangeFields(range, "Shift", setRange)}
      {breaks.map((pause) => (
        <fieldset key={pause.key} className="min-w-0 space-y-2 rounded-lg border border-line p-3">
          {rangeFields(pause, "Break", (updated) => setBreaks((current) =>
            current.map((item) => item.key === pause.key ? { ...updated, key: pause.key } : item)))}
          <Button size="sm" variant="outline" onClick={() => setBreaks((current) => current.filter(({ key }) => key !== pause.key))}>Remove break</Button>
        </fieldset>
      ))}
      <Button size="sm" variant="outline" onClick={() => {
        setBreaks((current) => [...current, { key: nextKey, start: "", end: "" }]);
        setNextKey((key) => key + 1);
      }}>Add break</Button>
    </>
  );
}

export function StaffTimeOffEditor({ member, monday, mutationError, onClose, onMutate }: EditorProps): React.JSX.Element {
  const [startDate, setStartDate] = useState(monday);
  const [endDate, setEndDate] = useState(monday);
  return (
    <AvailabilityDialog title="Add time off" description={`Record full-day approved leave for ${member.name}.`} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        const reason = String(new FormData(event.currentTarget).get("reason") ?? "");
        onMutate({ operation: "addTimeOff", staffId: member.id, startDate, endDate, reason });
      }}
      footer={<DialogButtons onCancel={onClose} submit="Save time off" />}>
      <FormError message={mutationError} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="availability-leave-start">Start date</label>
          <DatePicker id="availability-leave-start" value={startDate} onChange={(value) => {
            setStartDate(value);
            if (value > endDate) setEndDate(value);
          }} />
        </div>
        <div>
          <label className={labelClass} htmlFor="availability-leave-end">End date</label>
          <DatePicker id="availability-leave-end" min={startDate} value={endDate} onChange={setEndDate} />
        </div>
      </div>
      <label className="block">
        <span className={labelClass}>Reason (optional)</span>
        <textarea className={inputClasses(false, true)} name="reason" maxLength={200} rows={2} />
      </label>
    </AvailabilityDialog>
  );
}
