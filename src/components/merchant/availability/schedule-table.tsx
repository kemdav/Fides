import { StatusPill } from "@/components/admin/primitives";
import { EmptyState } from "@/components/ui/empty-state";
import type { ScheduleCellView, ScheduleView } from "@/features/availability";
import type { ManilaWeekDay } from "@/lib/date-utils";
import { RowActions, tableHeaderClass, tableRowClass } from "./availability-ui";

const headSpace = "px-3 py-3 @min-[66rem]:px-5";
const cellSpace = "px-3 py-3.5 @min-[66rem]:px-5";

type StaffRow = ScheduleView["staff"][number];
type StaffAction = "dated-shift" | "staff-leave";

export function ScheduleTable({ week, staff, filtered, onStaffAction }: {
  week: ManilaWeekDay[];
  staff: ScheduleView["staff"];
  filtered: boolean;
  onStaffAction?: (type: StaffAction, member: StaffRow) => void;
}): React.JSX.Element {
  if (!staff.length) return (
    <EmptyState title={filtered ? "Staff Member Unavailable" : "No Active Staff"}
      description={filtered ? "Use Show all staff to return to the full schedule." : "Active staff will appear in the weekly schedule."}
      className="px-4" compact />
  );

  function actions(member: StaffRow): React.JSX.Element | null {
    if (!onStaffAction) return null;
    return <RowActions label={`Actions for ${member.name}`} actions={[
      { label: "Edit shift and break", onSelect: () => onStaffAction("dated-shift", member) },
      { label: "Add time off", onSelect: () => onStaffAction("staff-leave", member) },
    ]} />;
  }

  return (
    <>
      <table className="hidden w-full text-left text-sm @min-[58rem]:table">
        <caption className="sr-only">Recurring staff shifts for the selected week</caption>
        <thead>
          <tr className={tableHeaderClass}>
            <th scope="col" className={headSpace}>Staff</th>
            {week.map(({ day }) => <th scope="col" className={headSpace} key={day}>{day}</th>)}
            {onStaffAction && <th scope="col" className={`${headSpace} text-center`}>Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {staff.map((member) => (
            <tr key={member.id} className={tableRowClass}>
              <th scope="row" className={`${cellSpace} min-w-25 font-semibold text-ink`}>{member.name}</th>
              {week.map((day, index) => <td key={day.day} className={cellSpace}><ShiftCell cell={member.cells[index]} /></td>)}
              {onStaffAction && <td className="px-2 text-center">{actions(member)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <ul aria-label="Recurring staff shifts" className="divide-y divide-hairline @min-[58rem]:hidden">
        {staff.map((member) => (
          <li key={member.id} className="px-4 py-3 sm:px-6">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">{member.name}</h3>
              {actions(member)}
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {week.map((day, index) => (
                <div key={day.day} className="flex min-w-0 flex-wrap items-baseline gap-x-2 rounded-lg border border-hairline px-2 py-1.5">
                  <dt className="w-7 shrink-0 text-xs font-semibold text-muted">{day.day}</dt>
                  <dd className="min-w-0 text-xs"><ShiftCell cell={member.cells[index]} /></dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function ShiftCell({ cell }: { cell?: ScheduleCellView }): React.JSX.Element {
  if (cell?.status !== "scheduled") {
    const label = cell?.status === "closed" ? "Closed" : cell?.status === "leave" ? "On leave" : "Rest Day";
    return <StatusPill tone={cell?.status === "leave" ? "warning" : "neutral"}>{label}</StatusPill>;
  }
  return (
    <>
      {cell.shifts.map((shift) => (
        <div key={shift.id} className="not-first:mt-2">
          <span className="font-medium tabular-nums text-body">{shift.hours}</span>
          {shift.breaks.length > 0 && (
            <span className="mt-0.5 block text-xs text-muted">
              {shift.breaks.length === 1 ? "Break" : "Breaks"} {shift.breaks.join(", ")}
            </span>
          )}
        </div>
      ))}
      {cell.partialClosure && <span className="mt-0.5 block text-xs text-muted">Partial closure</span>}
    </>
  );
}
