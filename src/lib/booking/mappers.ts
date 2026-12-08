import type { StorefrontService, StorefrontStaff } from "@/lib/storefront";
import {
  buildWeeklyHoursArray,
  getDateKeyInTimezone,
  resolvePreselectedPackageId,
  resolvePreselectedServiceId,
  type AvailabilityBusinessHour,
  type WeeklyOpeningHoursFallback,
} from "./availability";
import type {
  BookablePackageBundledServiceDto,
  BookablePackageDto,
  BookableStaffDto,
  BookingAddonDto,
  BookingBootstrapDto,
  BookingRulesDto,
  BookingServiceDto,
} from "./dtos";
import {
  computePackageBufferMinutes,
  computePackageDurationMinutes,
  computePackageEligibleStaffIds,
} from "./pricing";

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

export interface RawBookablePackageRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number | null;
  bundledServices: BookablePackageBundledServiceDto[];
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

export function mapBookablePackageDto(
  row: RawBookablePackageRow
): BookablePackageDto {
  const durationMinutes = computePackageDurationMinutes(
    row.durationMinutes,
    row.bundledServices
  );
  const bufferMinutes = computePackageBufferMinutes(row.bundledServices);
  const bundledServiceIds = Array.from(
    new Set(row.bundledServices.map((item) => item.id))
  );
  const eligibleStaffIds = computePackageEligibleStaffIds(row.bundledServices);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceCents: Math.max(0, row.priceCents),
    durationMinutes,
    bufferMinutes,
    bundledServices: row.bundledServices,
    bundledServiceIds,
    eligibleStaffIds,
  };
}

export function mapBookingAddonDto(row: RawBookingAddonRow): BookingAddonDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: Math.max(0, row.durationMinutes),
    priceCents: Math.max(0, row.priceCents),
    linkedServiceIds: Array.from(new Set(row.linkedServiceIds)),
  };
}

export function mapBookingBootstrapDto(params: {
  slug: string;
  tenantName: string;
  candidateServiceId: string | null;
  candidatePackageId?: string | null;
  services: BookingServiceDto[];
  packages?: BookablePackageDto[];
  addons: BookingAddonDto[];
  staff: BookableStaffDto[];
  rules: BookingRulesDto;
  businessHours: readonly AvailabilityBusinessHour[];
  weeklyOpeningHoursFallback: WeeklyOpeningHoursFallback;
  now?: Date;
}): BookingBootstrapDto {
  const now = params.now ?? new Date();
  const packages = params.packages ?? [];
  return {
    slug: params.slug,
    tenantName: params.tenantName,
    preselectedServiceId: resolvePreselectedServiceId(
      params.candidateServiceId,
      params.services
    ),
    preselectedPackageId: resolvePreselectedPackageId(
      params.candidatePackageId ?? null,
      packages
    ),
    services: params.services,
    packages,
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
