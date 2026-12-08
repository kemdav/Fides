export type BookingErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "UNAVAILABLE"
  | "INTERNAL_ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: BookingErrorCode;
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };

export type BookingConflictCode =
  | "SLOT_TAKEN"
  | "STAFF_UNAVAILABLE"
  | "LEAD_TIME_VIOLATION"
  | "OUTSIDE_BOOKING_WINDOW"
  | "SERVICE_UNAVAILABLE"
  | "INVALID_TIME";

export type OpeningHoursWindowDto =
  | { opensMinutes: number; closesMinutes: number }
  | "closed"
  | null;

export interface BookingServiceDto {
  imageUrl?: string | null;
  id: string;
  name: string;
  category: string;
  description: string | null;
  durationMinutes: number;
  bufferMinutes: number;
  priceCents: number;
  eligibleStaffIds: string[];
}

export interface BookingAddonDto {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  linkedServiceIds: string[];
}

export interface BookableStaffDto {
  id: string;
  fullName: string;
  title: string | null;
  bio: string | null;
  imageUrl: string | null;
}

export interface BookingRulesDto {
  timezone: string;
  bookingLeadTimeMinutes: number;
  maxAdvanceDays: number;
  slotIntervalMinutes: number;
  defaultBufferMinutes: number;
  cancellationWindowHours?: number;
  rescheduleWindowHours?: number;
  cancellationPolicyNotes?: string | null;
  staffAssignmentMode: "specific_staff" | "any_available";
  autoConfirm: boolean;
}

export interface PublicBookingResultDto {
  appointmentId: string;
  status: "confirmed" | "pending_approval";
  startsAt: string;
  endsAt: string;
  assignedStaffId: string;
  assignedStaffName: string;
  totalDurationMinutes: number;
  bufferMinutes: number;
  totalPriceCents: number;
  timezone: string;
  autoConfirmed: boolean;
  qrPassToken?: string | null;
  qrPassExpiresAt?: string | null;
}

export interface CustomerAppointmentMutationResultDto {
  appointmentId: string;
  status: "cancelled" | "confirmed" | "pending_approval";
  startsAt?: string;
  endsAt?: string;
}

export interface BookingBootstrapDto {
  slug: string;
  tenantName: string;
  preselectedServiceId: string | null;
  services: BookingServiceDto[];
  addons: BookingAddonDto[];
  staff: BookableStaffDto[];
  rules: BookingRulesDto;
  weeklyHours: readonly OpeningHoursWindowDto[];
  todayDateKey: string;
  branchId?: string | null;
}

export interface TimeSlotDto {
  startsAt: string;
  endsAt: string;
  startTimeLabel: string;
  endTimeLabel: string;
  available: boolean;
  availableStaffIds: string[];
}

export interface AvailableDayDto {
  date: string;
  isClosed: boolean;
  isWithinBookingWindow: boolean;
  hasAvailability: boolean;
  slots: TimeSlotDto[];
}

export interface AvailableSlotsResultDto {
  timezone: string;
  totalDurationMinutes: number;
  bufferMinutes: number;
  totalPriceCents: number;
  days: AvailableDayDto[];
}

export interface ConflictPreviewDto {
  hasConflict: boolean;
  reasonCode: BookingConflictCode | null;
  message: string | null;
  assignedStaffId: string | null;
  startsAt: string;
  endsAt: string;
  totalDurationMinutes: number;
  bufferMinutes: number;
  totalPriceCents: number;
}
