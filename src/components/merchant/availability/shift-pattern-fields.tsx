import { SelectField } from "@/components/ui/select-field";
import { labelClass } from "./availability-ui";

type Option<T extends string> = { value: T; label: string };

export function ShiftPatternFields<T extends string>({ staff, staffId, onStaffChange, patterns, patternId, onPatternChange, days, selectedDays, onDayChange, occupiedDays }: {
  staff: Option<string>[];
  staffId: string;
  onStaffChange: (value: string) => void;
  patterns: Option<string>[];
  patternId: string;
  onPatternChange: (value: string) => void;
  days: Option<T>[];
  selectedDays: T[];
  onDayChange: (day: T, selected: boolean) => void;
  occupiedDays: readonly T[];
}): React.JSX.Element {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-shift-staff">Staff</label>
          <SelectField id="availability-shift-staff" value={staffId} options={staff} onChange={onStaffChange} />
        </div>
        <div className="min-w-0">
          <label className={labelClass} htmlFor="availability-shift-pattern">Weekly shift</label>
          <SelectField id="availability-shift-pattern" value={patternId} options={patterns} onChange={onPatternChange} />
        </div>
      </div>
      <fieldset className="min-w-0">
        <legend className={labelClass}>Working days</legend>
        <div className="flex flex-wrap gap-2">
          {days.map(({ value, label }) => (
            <label key={value} className="flex min-h-10 min-w-12 items-center justify-center rounded-md border border-line px-2 text-sm has-checked:border-burnt has-checked:bg-brand-tint has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-focus has-disabled:cursor-default has-disabled:opacity-50">
              <input type="checkbox" className="sr-only" aria-label={label} checked={selectedDays.includes(value)}
                disabled={occupiedDays.includes(value)} onChange={(event) => onDayChange(value, event.target.checked)} />
              {label.slice(0, 3)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
