export interface AppointmentServiceOption {
  id: string;
  name: string;
  priceCents: number;
  durationMinutes: number;
  bufferMinutes?: number;
  eligibleStaffIds: string[];
}

export interface AppointmentResourceOption {
  id: string;
  name: string;
  /** services this resource can be booked for */
  serviceIds: string[];
}

export interface AppointmentStaffOption {
  id: string;
  fullName: string;
}
