import type { StorefrontService, StorefrontStaff } from "@/lib/storefront";
import type { TenantBookingSettingsRecord } from "@/lib/validations/booking";
import {
  buildWeeklyHoursArray,
  getDateKeyInTimezone,
  normalizeTimezone,
  resolvePreselectedServiceId,
  type AvailabilityBusinessHour,
  type WeeklyOpeningHoursFallback,
} from "./availability";
import type {
  BookableStaffDto,
  BookingAddonDto,
  BookingBootstrapDto,
  BookingRulesDto,
  BookingServiceDto,
} from "./dtos";

export interface RawServiceExtraRow {
  id: string;
  bufferMinutes: number;
  eligibleStaffIds: string[];
}

export interface RawBookingAddonRow {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  linkedServiceIds: string[];
}

export function mapBookingRulesDto(
  tenantTimezone: string | null | undefined,
  settings: TenantBookingSettingsRecord
): BookingRulesDto {
  return {
    timezone: normalizeTimezone(tenantTimezone, settings.time_zone),
    bookingLeadTimeMinutes: settings.booking_lead_time_minutes,
    maxAdvanceDays: settings.max_advance_days,
    slotIntervalMinutes: settings.slot_interval_minutes,
    defaultBufferMinutes: settings.default_buffer_minutes,
    staffAssignmentMode: settings.staff_assignment_mode,
    autoConfirm: settings.auto_confirm,
  };
}

export function mapStorefrontServiceToBookingDto(
  service: StorefrontService,
  extrasByServiceId: ReadonlyMap<string, RawServiceExtraRow>
): BookingServiceDto {
  const extra = extrasByServiceId.get(service.id);
  return {
    id: service.id,
    name: service.name,
    imageUrl: service.imageUrl,
    category: service.categoryName ?? "Service",
    description: service.description,
    durationMinutes: service.durationMinutes,
    bufferMinutes: extra?.bufferMinutes ?? 0,
    priceCents: service.priceCents,
    eligibleStaffIds: extra?.eligibleStaffIds ?? [],
  };
}

export function mapStorefrontStaffToBookingDto(
  staff: StorefrontStaff
): BookableStaffDto {
  return {
    id: staff.id,
    fullName: staff.fullName,
    title: staff.title,
    bio: staff.bio,
    imageUrl: staff.imageUrl,
  };
}

export function mapBookingAddonDto(row: RawBookingAddonRow): BookingAddonDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: row.durationMinutes,
    priceCents: row.priceCents,
    linkedServiceIds: row.linkedServiceIds,
  };
}

export function mapBookingBootstrapDto(params: {
  slug: string;
  tenantName: string;
  candidateServiceId: string | null;
  services: BookingServiceDto[];
  addons: BookingAddonDto[];
  staff: BookableStaffDto[];
  rules: BookingRulesDto;
  businessHours: readonly AvailabilityBusinessHour[];
  weeklyOpeningHoursFallback: WeeklyOpeningHoursFallback;
  now?: Date;
}): BookingBootstrapDto {
  const now = params.now ?? new Date();
  return {
    slug: params.slug,
    tenantName: params.tenantName,
    preselectedServiceId: resolvePreselectedServiceId(
      params.candidateServiceId,
      params.services
    ),
    services: params.services,
    addons: params.addons,
    staff: params.staff,
    rules: params.rules,
    weeklyHours: buildWeeklyHoursArray(
      params.businessHours,
      params.weeklyOpeningHoursFallback
    ),
    todayDateKey: getDateKeyInTimezone(now, params.rules.timezone),
  };
}
