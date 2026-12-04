import type { Enums } from "@/types/database.types";

export type SharedResource = {
  id: string;
  name: string;
  type: Enums<"resource_type">;
  capacity: number;
  serviceIds: string[];
  archived: boolean;
};

export type BusinessClosure = {
  id: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  reason: string;
};

export type ApprovedLeave = {
  id: string;
  staffId: string;
  staffName: string;
  startDate: string;
  endDate: string;
  reason: string;
};

export type AvailabilityManagementView = {
  resources: SharedResource[];
  services: { id: string; name: string }[];
  closures: BusinessClosure[];
  leaves: ApprovedLeave[];
  upcoming: BusinessClosure[];
};
