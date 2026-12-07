import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { hasSelectionChanged, useDiscardChanges } from "@/components/ui/discard-changes-dialog";
import { inputClasses } from "@/components/ui/input";
import type { ApprovedLeave, ManagementMutation, ScheduleView, ShiftRange } from "@/features/availability";
import { WEEKLY_SHIFT_WEEKS } from "@/features/availability/schema";
import type { ManilaWeekDay } from "@/lib/date-utils";
import { weekdays } from "./availability-data";
import { AvailabilityDialog, DialogButtons, FormError, labelClass } from "./availability-ui";
import { TimeField } from "./time-field";
import { ShiftPatternFields } from "./shift-pattern-fields";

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
  const patternId = patterns.length ? patternIndex : "new";
  const pattern = patterns[Number(patternId)];
  return (
    <WeeklyFields key={member.id + patternId} {...props} member={member} pattern={pattern}
      staffId={staffId} onStaffChange={(id) => { setStaffId(id); setPatternIndex("0"); }}
      patterns={patterns} patternIndex={patternId} onPatternChange={setPatternIndex} />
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
  const occupied = new Set(patterns.flatMap(({ days }) => days));
  const initialDays = pattern?.days ?? defaultDays.filter((day) => !occupied.has(day));
  const initialRange = pattern?.range ?? { start: "09:00", end: "18:00" };
  const initialBreaks = pattern?.breaks ?? [];
  const [days, setDays] = useState(initialDays);
  const [range, setRange] = useState(initialRange);
  const [breaks, setBreaks] = useState(initialBreaks.length ? initialBreaks : [emptyBreak]);
  const [repeat, setRepeat] = useState(true);
  const [error, setError] = useState("");
  const dirty = hasSelectionChanged(days, initialDays) || range.start !== initialRange.start || range.end !== initialRange.end ||
    JSON.stringify(breaks.filter(({ start, end }) => start || end)) !== JSON.stringify(initialBreaks) || !repeat;
  const { requestClose, confirmation } = useDiscardChanges(dirty, onClose);
  const patternOptions = patterns.map(({ days: patternDays, range: hours }, index) => ({
    value: String(index),
    label: `${weekdays.filter((_, day) => patternDays.includes(String(day))).map(({ value }) => value).join(", ")} · ${hours.start}–${hours.end}`,
  }));
  if (occupied.size < dayOptions.length) patternOptions.push({ value: "new", label: "Add working days" });

  return (
    <>
    <AvailabilityDialog title="Edit Recurring Shift" description={`${member.name} · Weekly working hours`} onClose={requestClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (!days.length && !pattern) return setError("Select at least one working day.");
        if (breaks.some(({ start, end }) => Boolean(start) !== Boolean(end))) return setError("Enter both times for each break.");
        setError("");
        onMutate({
          operation: "saveWeeklyShift", staffId, monday, days: days.map(Number), range, repeat,
          breaks: breaks.filter(({ start }) => start),
          original: pattern ? { range: pattern.range, days: pattern.days.map(Number) } : undefined,
        });
      }}
      footer={<DialogButtons onCancel={requestClose} submit="Save shift" />}>
      <FormError message={error || mutationError} />
      <ShiftPatternFields staff={staff.map(({ id, name }) => ({ value: id, label: name }))} staffId={staffId} onStaffChange={onStaffChange}
        patterns={patternOptions} patternId={patternIndex} onPatternChange={onPatternChange}
        days={dayOptions} selectedDays={days} occupiedDays={[...occupied].filter((day) => !pattern?.days.includes(day))}
        onDayChange={(day, selected) => setDays((current) => selected ? [...current, day] : current.filter((value) => value !== day))} />
      {breaks.map((pause, index) => (
        <div key={index} className="grid gap-4 sm:grid-cols-2">
          {index === 0 && <>
            <TimeField id="availability-weekly-start" label="Shift starts" value={range.start} onChange={(start) => setRange({ ...range, start })} />
            <TimeField id="availability-weekly-end" label="Shift ends" value={range.end} onChange={(end) => setRange({ ...range, end })} />
          </>}
          <TimeField id={`availability-break-start-${index}`} label="Break starts" optional value={pause.start}
            onChange={(start) => setBreaks((current) => current.map((item, i) => i === index ? { ...item, start } : item))} />
          <TimeField id={`availability-break-end-${index}`} label="Break ends" optional value={pause.end}
            onChange={(end) => setBreaks((current) => current.map((item, i) => i === index ? { ...item, end } : item))} />
        </div>
      ))}
      {breaks.every(({ start, end }) => start && end) && breaks.length < 100 && (
        <Button variant="outline" size="sm" onClick={() => setBreaks((current) => [...current, emptyBreak])}>Add another break</Button>
      )}
      <Checkbox label={`Repeat every week for ${WEEKLY_SHIFT_WEEKS} weeks`} checked={repeat} onChange={setRepeat} />
      <p className="text-xs leading-5 text-muted">Unchecking a day removes that shift pattern for the period you save.</p>
    </AvailabilityDialog>
    {confirmation}
    </>
  );
}

export function StaffTimeOffEditor({ member, monday, leave, mutationError, onClose, onMutate }: Omit<EditorProps, "member"> & {
  member: Pick<StaffRow, "id" | "name">;
  leave?: ApprovedLeave;
}): React.JSX.Element {
  const [startDate, setStartDate] = useState(leave?.startDate ?? monday);
  const [endDate, setEndDate] = useState(leave?.endDate ?? monday);
  const [reason, setReason] = useState(leave?.reason ?? "");
  const { requestClose, confirmation } = useDiscardChanges(
    startDate !== (leave?.startDate ?? monday) || endDate !== (leave?.endDate ?? monday) || reason !== (leave?.reason ?? ""),
    onClose,
  );
  return (
    <>
    <AvailabilityDialog title={leave ? "Edit Approved Leave" : "Add Time Off"} description={`Full-day approved leave for ${member.name}.`} onClose={requestClose}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = { staffId: member.id, startDate, endDate, reason };
        onMutate(leave ? { operation: "editTimeOff", id: leave.id, ...fields } : { operation: "addTimeOff", ...fields });
      }}
      footer={<DialogButtons onCancel={requestClose} submit="Save time off" />}>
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
        <textarea className={inputClasses(false, true)} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} rows={2} />
      </label>
    </AvailabilityDialog>
    {confirmation}
    </>
  );
}
