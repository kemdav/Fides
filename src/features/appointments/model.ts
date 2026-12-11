export const APPOINTMENT_PAGE_SIZE = 20;
/** a week of one business. the calendar never asks for more than this many days */
export const CALENDAR_MAX_DAYS = 9;
export const CALENDAR_LIMIT = 1000;

export const whenOptions = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "all", label: "All dates" },
] as const;

export type AppointmentWhen = (typeof whenOptions)[number]["value"];
export type AppointmentStatusFilter = "All" | "Confirmed" | "Pending approval" | "Check In";

export type AppointmentItem = {
  id: string;
  /** the manila day, because one page spans several */
  date: string;
  time: string;
  customer: string;
  service: string;
  staff: string;
  source: "Online" | "Walk-In" | "Phone";
  status: "Confirmed" | "Check In" | "Pending approval" | "In service" | "Completed" | "Cancelled";
  startsAt?: string;
  staffScheduleMatch?: boolean;
};

export type AppointmentPage = {
  rows: AppointmentItem[];
  total: number;
  page: number;
  pages: number;
};

export type CalendarData = { rows: AppointmentItem[]; /** more exist than the calendar can show */ partial: boolean };

export type AppointmentCounts = { today: number; awaiting: number; checkedIn: number; completedToday: number };
