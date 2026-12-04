export type ScheduleCellView = {
  status: "closed" | "leave" | "off" | "scheduled";
  shifts: { id: string; hours: string; breaks: string[] }[];
  partialClosure: boolean;
};

export type ShiftRange = { start: string; end: string };
export type EditableShift = ShiftRange & { id: string; breaks: ShiftRange[] };

export type ScheduleView = {
  staff: { id: string; name: string; cells: ScheduleCellView[]; shifts: EditableShift[] }[];
};
