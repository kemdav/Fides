import type { StorefrontService, StorefrontStaff } from "@/lib/storefront";
import {
  buildWeeklyHoursArray,
  getDateKeyInTimezone,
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

export { mapBookingRulesDto } from "./policies";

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
