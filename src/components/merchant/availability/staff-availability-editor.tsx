import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import type { ManagementMutation, ScheduleView, ShiftRange } from "@/features/availability";
import { WEEKLY_SHIFT_WEEKS } from "@/features/availability/schema";
import type { ManilaWeekDay } from "@/lib/date-utils";
import { weekdays } from "./availability-data";
import { AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";
import { TimeField } from "./time-field";

type StaffRow = ScheduleView["staff"][number];
type EditorProps = {
  member: StaffRow;
  monday: string;
  mutationError: string;
  onClose: () => void;
  onMutate: (input: ManagementMutation) => void;
};
type WeeklyEditorProps = EditorProps & { week: ManilaWeekDay[]; staff: StaffRow[] };
type Pattern = { range: ShiftRange; breaks: ShiftRange[]; days: string[] };

const dayOptions = weekdays.map(({ label }, index) => ({ label, value: String(index) }));
const defaultDays = ["0", "1", "2", "3", "4"];
const emptyBreak = { start: "", end: "" };

function workingDaysLabel(values: string[]): string {
  const selected = dayOptions.filter(({ value }) => values.includes(value));
  if (selected.map(({ value }) => value).join() === defaultDays.join()) return "Monday – Friday";
  if (selected.length === dayOptions.length) return "Every day";
  return selected.map(({ label }) => label.slice(0, 3)).join(", ");
}

function patternsFor(member: StaffRow, week: ManilaWeekDay[]): Pattern[] {
  const patterns = new Map<string, Pattern>();
  const atTime = ({ start, end }: ShiftRange): ShiftRange => ({ start: start.slice(11, 16), end: end.slice(11, 16) });
  for (const shift of member.shifts) {
    const day = week.findIndex(({ dateKey }) => dateKey === shift.start.slice(0, 10));
    if (day < 0) continue;
    const range = atTime(shift);
    const breaks = shift.breaks.map(atTime);
    const key = JSON.stringify([range, breaks]);
    const pattern = patterns.get(key) ?? { range, breaks, days: [] };
    if (!pattern.days.includes(String(day))) pattern.days.push(String(day));
    patterns.set(key, pattern);
  }
  return [...patterns.values()];
}

export function StaffShiftEditor(props: WeeklyEditorProps): React.JSX.Element {
  const [staffId, setStaffId] = useState(props.member.id);
  const member = props.staff.find(({ id }) => id === staffId) ?? props.member;
  const patterns = patternsFor(member, props.week);
  const [patternIndex, setPatternIndex] = useState("0");
  const pattern = patterns[Number(patternIndex)];
  return (
    <WeeklyFields key={member.id + patternIndex} {...props} member={member} pattern={pattern}
      staffId={staffId} onStaffChange={(id) => { setStaffId(id); setPatternIndex("0"); }}
      patterns={patterns} patternIndex={patternIndex} onPatternChange={setPatternIndex} />
  );
}

function WeeklyFields({ member, staff, monday, mutationError, onClose, onMutate, pattern, staffId, onStaffChange, patterns, patternIndex, onPatternChange }: WeeklyEditorProps & {
  pattern?: Pattern;
  staffId: string;
  onStaffChange: (value: string) => void;
  patterns: Pattern[];
  patternIndex: string;
  onPatternChange: (value: string) => void;
}): React.JSX.Element {
  const [days, setDays] = useState(pattern?.days ?? defaultDays);
  const [range, setRange] = useState(pattern?.range ?? { start: "09:00", end: "18:00" });
  const [breaks, setBreaks] = useState(pattern?.breaks.length ? pattern.breaks : [emptyBreak]);
  const [repeat, setRepeat] = useState(true);
  const [error, setError] = useState("");

  return (
    <AvailabilityDialog title="Edit Recurring Shift" description={`${member.name} · Weekly working hours`} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (!days.length) return setError("Select at least one working day.");
        if (breaks.some(({ start, end }) => Boolean(start) !== Boolean(end))) return setError("Enter both times for each break.");
        setError("");
        onMutate({
          operation: "saveWeeklyShift", staffId, monday, days: days.map(Number), range, repeat,
          breaks: breaks.filter(({ start }) => start), originalStart: pattern?.range.start,
        });
      }}
      footer={<DialogButtons onCancel={onClose} submit="Save shift" />}>
      <FormError message={error || mutationError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-weekly-staff">Staff*</label>
          <SelectField id="availability-weekly-staff" value={staffId} onChange={onStaffChange}
            options={staff.map(({ id, name }) => ({ value: id, label: name }))} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-working-days">Working days*</label>
          <SelectField id="availability-working-days" multiple value={days} onChange={setDays}
            options={dayOptions} formatSelection={workingDaysLabel} placeholder="Select working days" />
        </div>
      </div>
      {patterns.length > 1 && (
        <div>
          <label className={labelClass} htmlFor="availability-shift-pattern">Shift pattern</label>
          <SelectField id="availability-shift-pattern" value={patternIndex} onChange={onPatternChange}
            options={patterns.map(({ days, range }, index) => ({ value: String(index), label: `${workingDaysLabel(days)} · ${range.start}–${range.end}` }))} />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TimeField id="availability-weekly-start" label="Shift Starts*" value={range.start} onChange={(start) => setRange({ ...range, start })} />
        <TimeField id="availability-weekly-end" label="Shift Ends*" value={range.end} onChange={(end) => setRange({ ...range, end })} />
      </div>
      {breaks.map((pause, index) => (
        <div key={index} className="grid gap-4 sm:grid-cols-2">
          <TimeField id={`availability-break-start-${index}`} label="Break Starts" optional value={pause.start}
            onChange={(start) => setBreaks((current) => current.map((item, i) => i === index ? { ...item, start } : item))} />
          <TimeField id={`availability-break-end-${index}`} label="Break Ends" optional value={pause.end}
            onChange={(end) => setBreaks((current) => current.map((item, i) => i === index ? { ...item, end } : item))} />
        </div>
      ))}
      {breaks.every(({ start, end }) => start && end) && breaks.length < 100 && (
        <Button variant="outline" size="sm" onClick={() => setBreaks((current) => [...current, emptyBreak])}>Add another break</Button>
      )}
      <Checkbox label={`Repeat every week for ${WEEKLY_SHIFT_WEEKS} weeks`} checked={repeat} onChange={setRepeat} />
      <p className="text-xs leading-5 text-muted">Applies to the selected working days from this week. Other days keep their existing shifts.</p>
    </AvailabilityDialog>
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
