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
  /** set when the closure blocks one resource instead of the whole business */
  resourceId?: string;
  resourceName?: string;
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
  /** blocked times of single resources. they never close the business or its calendar */
  resourceClosures: BusinessClosure[];
  leaves: ApprovedLeave[];
  upcoming: BusinessClosure[];
};
