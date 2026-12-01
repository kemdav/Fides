export type ScheduleCellView = {
  status: "closed" | "leave" | "off" | "scheduled";
  shifts: { id: string; hours: string; breaks: string[] }[];
  partialClosure: boolean;
};

export type ScheduleView = {
  staff: { id: string; name: string; cells: ScheduleCellView[] }[];
};
