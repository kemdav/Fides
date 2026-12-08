import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  canViewStorefront,
  getStorefrontServices,
  getStorefrontStaff,
  getStorefrontTenant,
} from "@/lib/storefront";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  parseBookingServiceQueryParam,
  tenantBookingSettingsRowSchema,
  type TenantBookingSettingsRecord,
} from "@/lib/validations/booking";
import type { Database } from "@/types/database.types";
import {
  addDaysToDateKey,
  getDateKeyInTimezone,
  normalizeTimezone,
  zonedDateTimeToUtc,
  type AvailabilityBusinessHour,
  type AvailabilityContext,
  type AvailabilityShift,
  type WeeklyOpeningHoursFallback,
} from "./availability";
import type {
  BookableStaffDto,
  BookingAddonDto,
  BookingBootstrapDto,
  BookingRulesDto,
  BookingServiceDto,
} from "./dtos";
import {
  mapBookingAddonDto,
  mapBookingBootstrapDto,
  mapBookingRulesDto,
  mapStorefrontServiceToBookingDto,
  mapStorefrontStaffToBookingDto,
  type RawServiceExtraRow,
} from "./mappers";

type BookingDbClient = SupabaseClient<Database>;
type AvailabilityContextScope = {
  branchId?: string;
  excludeAppointmentId?: string;
};

const ACTIVE_APPOINTMENT_STATUSES: readonly Database["public"]["Enums"]["appointment_status"][] =
  ["pending_approval", "confirmed", "checked_in", "in_service"];

// Pad interval queries by 4 hours (max booking buffer) so appointments right
// before/after a day boundary still block overlapping buffered slots.
const WINDOW_BUFFER_PADDING_MS = 4 * 60 * 60_000;

async function getReadableClient(): Promise<{
  db: BookingDbClient;
  hasPrivilegedAccess: boolean;
}> {
  // service-role: required to read anon-restricted availability tables
  // (staff_service_skills, business_hours, shifts, breaks, leaves, closures)
  // and minimal non-PII appointment intervals without weakening RLS.
  const admin = getAdminClient();
  if (admin) {
    return { db: admin, hasPrivilegedAccess: true };
  }
  return { db: await createClient(), hasPrivilegedAccess: false };
}

function isPermissionDeniedError(error: { code?: string } | null): boolean {
  return error?.code === "42501";
}

export function parseTenantSettings(raw: unknown): TenantBookingSettingsRecord {
  const parsed = tenantBookingSettingsRowSchema.safeParse(raw ?? {});
  if (parsed.success) return parsed.data;
  return tenantBookingSettingsRowSchema.parse({});
}

/**
 * Shared loader for normalized `BookingRulesDto` (defaults safely if settings row is absent).
 */
export async function getTenantBookingRules(
  db: BookingDbClient,
  tenantId: string
): Promise<BookingRulesDto> {
  const [tenantRes, settingsRes] = await Promise.all([
    db.from("tenants").select("timezone").eq("id", tenantId).maybeSingle(),
    db
      .from("tenant_settings")
      .select(
        "auto_confirm, booking_lead_time_minutes, max_advance_days, slot_interval_minutes, default_buffer_minutes, cancellation_window_hours, reschedule_window_hours, cancellation_policy_notes, staff_assignment_mode, time_zone, hours_mon_fri, hours_sat, hours_sun"
      )
      .eq("tenant_id", tenantId)
      .maybeSingle(),
  ]);

  if (tenantRes.error) {
    throw new Error(`Failed to load business timezone: ${tenantRes.error.message}`);
  }
  if (settingsRes.error) {
    throw new Error(`Failed to load booking rules: ${settingsRes.error.message}`);
  }

  return mapBookingRulesDto(
    tenantRes.data?.timezone,
    parseTenantSettings(settingsRes.data)
  );
}

interface ResolvedTenantBookingMeta {
  tenantId: string;
  slug: string;
  tenantName: string;
  isPublished: boolean | null;
  timezone: string;
  rules: BookingRulesDto;
  weeklyOpeningHoursFallback: WeeklyOpeningHoursFallback;
  db: BookingDbClient;
  hasPrivilegedAccess: boolean;
}

async function resolveActiveTenantMetaByFilter(
  field: "slug" | "id",
  value: string
): Promise<ResolvedTenantBookingMeta | null> {
  const cleanValue = field === "slug" ? value.trim().toLowerCase() : value.trim();
  if (!cleanValue) return null;

  const { db, hasPrivilegedAccess } = await getReadableClient();

  const { data: tenant, error: tenantError } = await db
    .from("tenants")
    .select("id, name, slug, status, timezone")
    .eq(field, cleanValue)
    .maybeSingle();

  if (tenantError) {
    throw new Error(`Failed to resolve tenant: ${tenantError.message}`);
  }

  if (!tenant || tenant.status !== "active") {
    return null;
  }

  const { data: settingsRow, error: settingsError } = await db
    .from("tenant_settings")
    .select("*")
    .eq("tenant_id", tenant.id)
    .maybeSingle();

  if (settingsError) {
    throw new Error(`Failed to load booking rules: ${settingsError.message}`);
  }

  const settings = parseTenantSettings(settingsRow);
  const rules = mapBookingRulesDto(tenant.timezone, settings);

  return {
    tenantId: tenant.id,
    slug: tenant.slug,
    tenantName: tenant.name,
    isPublished: settingsRow?.is_published ?? null,
    timezone: rules.timezone,
    rules,
    weeklyOpeningHoursFallback: {
      monFri: settings.hours_mon_fri ?? null,
      sat: settings.hours_sat ?? null,
      sun: settings.hours_sun ?? null,
    },
    db,
    hasPrivilegedAccess,
  };
}

async function resolveActiveTenantMeta(
  slug: string
): Promise<ResolvedTenantBookingMeta | null> {
  return resolveActiveTenantMetaByFilter("slug", slug);
}

/**
 * Loads initial booking portal DTOs for `/[slug]/book`, reusing the existing
 * storefront tenant/service/staff queries and safely validating `?service=`.
 */
export async function getBookingBootstrapData(
  slug: string,
  rawServiceParam?: string | string[],
  allowTeamPreview = false,
  branchId?: string | null
): Promise<BookingBootstrapDto | null> {
  const tenant = await getStorefrontTenant(slug);
  if (
    !tenant ||
    !(await canViewStorefront(
      tenant.id,
      tenant.status,
      tenant.isPublished,
      allowTeamPreview
    ))
  ) {
    return null;
  }

  const candidateServiceId = parseBookingServiceQueryParam(rawServiceParam);
  const { db, hasPrivilegedAccess } = await getReadableClient();

  const [
    storefrontServices,
    storefrontStaff,
    tenantTzRes,
    settingsRes,
    serviceMetaRes,
    addonsRes,
    businessHoursRes,
    branchStaffRes,
  ] = await Promise.all([
    getStorefrontServices(tenant.id),
    getStorefrontStaff(tenant.id),
    db
      .from("tenants")
      .select("timezone")
      .eq("id", tenant.id)
      .maybeSingle(),
    db
      .from("tenant_settings")
      .select("*")
      .eq("tenant_id", tenant.id)
      .maybeSingle(),
    db
      .from("services")
      .select("id, buffer_minutes, staff_service_skills(staff_id)")
      .eq("tenant_id", tenant.id)
      .eq("active", true)
      .eq("is_archived", false),
    db
      .from("service_addons")
      .select(
        "id, name, description, duration_minutes, price_cents, service_addon_links(service_id)"
      )
      .eq("tenant_id", tenant.id)
      .eq("active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    db
      .from("business_hours")
      .select("day_of_week, opens_at, closes_at, is_closed")
      .eq("tenant_id", tenant.id)
      .match(branchId ? { branch_id: branchId } : {}),
    branchId
      ? db.from("staff_members").select("id").eq("tenant_id", tenant.id).eq("branch_id", branchId)
      : Promise.resolve(null),
  ]);
  const branchStaffIds = branchStaffRes ? new Set((branchStaffRes.data ?? []).map((row) => row.id)) : null;

  if (tenantTzRes.error) {
    throw new Error(`Failed to read tenant timezone: ${tenantTzRes.error.message}`);
  }
  if (settingsRes.error) {
    throw new Error(`Failed to read tenant settings: ${settingsRes.error.message}`);
  }
  if (addonsRes.error) {
    throw new Error(`Failed to read service add-ons: ${addonsRes.error.message}`);
  }

  // When running without service-role credentials in local dev, anon cannot query
  // `staff_service_skills` or `business_hours`; degrade gracefully on SSR bootstrap.
  let serviceMetaRows = serviceMetaRes.data ?? [];
  if (serviceMetaRes.error) {
    if (!hasPrivilegedAccess && isPermissionDeniedError(serviceMetaRes.error)) {
      const fallbackRes = await db
        .from("services")
        .select("id, buffer_minutes")
        .eq("tenant_id", tenant.id)
        .eq("active", true)
        .eq("is_archived", false);
      if (fallbackRes.error) {
        throw new Error(`Failed to read services: ${fallbackRes.error.message}`);
      }
      serviceMetaRows = (fallbackRes.data ?? []).map((row) => ({
        ...row,
        staff_service_skills: [],
      }));
    } else {
      throw new Error(`Failed to read service metadata: ${serviceMetaRes.error.message}`);
    }
  }

  let businessHoursRows = businessHoursRes.data ?? [];
  if (businessHoursRes.error) {
    if (!hasPrivilegedAccess && isPermissionDeniedError(businessHoursRes.error)) {
      businessHoursRows = [];
    } else {
      throw new Error(`Failed to read business hours: ${businessHoursRes.error.message}`);
    }
  }

  const extrasByServiceId = new Map<string, RawServiceExtraRow>();
  for (const row of serviceMetaRows) {
    extrasByServiceId.set(row.id, {
      id: row.id,
      bufferMinutes: row.buffer_minutes ?? 0,
      eligibleStaffIds: (row.staff_service_skills ?? [])
        .map((skill) => skill.staff_id)
        .filter((id) => !branchStaffIds || branchStaffIds.has(id)),
    });
  }

  const services: BookingServiceDto[] = storefrontServices.map((service) =>
    mapStorefrontServiceToBookingDto(service, extrasByServiceId)
  );

  const addons: BookingAddonDto[] = (addonsRes.data ?? []).map((row) =>
    mapBookingAddonDto({
      id: row.id,
      name: row.name,
      description: row.description,
      durationMinutes: row.duration_minutes,
      priceCents: row.price_cents,
      linkedServiceIds: (row.service_addon_links ?? []).map(
        (link) => link.service_id
      ),
    })
  );

  const staff: BookableStaffDto[] = storefrontStaff
    .filter((member) => !branchStaffIds || branchStaffIds.has(member.id))
    .map(mapStorefrontStaffToBookingDto);

  const parsedSettings = parseTenantSettings(settingsRes.data);
  const rules = mapBookingRulesDto(
    tenantTzRes.data?.timezone,
    parsedSettings
  );

  const businessHours: AvailabilityBusinessHour[] = businessHoursRows.map(
    (row) => ({
      dayOfWeek: row.day_of_week,
      opensAt: row.opens_at,
      closesAt: row.closes_at,
      isClosed: row.is_closed,
    })
  );

  const bootstrap = mapBookingBootstrapDto({
    slug: tenant.slug,
    tenantName: tenant.displayName?.trim() || tenant.name,
    candidateServiceId,
    services,
    addons,
    staff,
    rules,
    businessHours,
    weeklyOpeningHoursFallback: {
      monFri: tenant.hoursMonFri,
      sat: tenant.hoursSat,
      sun: tenant.hoursSun,
    },
  });
  return { ...bootstrap, branchId: branchId ?? null };
}

/**
 * Fetches all data required for a date window `[fromDate, toDate]` in a single
 * batched `Promise.all` (zero N+1 queries) with minimal non-PII columns.
 */
export async function getBookingAvailabilityContext(params: {
  slug: string;
  fromDate: string;
  toDate: string;
  allowTeamPreview?: boolean;
  branchId?: string;
  /** a booking being moved must not block its own new time */
  excludeAppointmentId?: string;
  /** only for moving a booking the caller has proved is theirs: that stays possible while the website is offline */
  existingBooking?: boolean;
}): Promise<AvailabilityContext | null> {
  const meta = await resolveActiveTenantMeta(params.slug);
  if (!meta) return null;
  if (
    !params.existingBooking &&
    !(await canViewStorefront(
      meta.tenantId,
      "active",
      meta.isPublished,
      Boolean(params.allowTeamPreview)
    ))
  ) {
    return null;
  }
  return loadAvailabilityContextForMeta(meta, params.fromDate, params.toDate, {
    branchId: params.branchId,
    excludeAppointmentId: params.excludeAppointmentId,
  });
}

async function loadAvailabilityContextForMeta(
  meta: ResolvedTenantBookingMeta,
  fromDate: string,
  toDate: string,
  scope: AvailabilityContextScope = {}
): Promise<AvailabilityContext> {
  const { db, tenantId, timezone, rules, weeklyOpeningHoursFallback } = meta;
  const { branchId, excludeAppointmentId } = scope;
  const branchScope = branchId ? { branch_id: branchId } : {};

  const windowStartDate = zonedDateTimeToUtc(fromDate, 0, timezone);
  const windowEndDate = zonedDateTimeToUtc(
    addDaysToDateKey(toDate, 1),
    0,
    timezone
  );

  const paddedStartIso = new Date(
    windowStartDate.getTime() - WINDOW_BUFFER_PADDING_MS
  ).toISOString();
  const paddedEndIso = new Date(
    windowEndDate.getTime() + WINDOW_BUFFER_PADDING_MS
  ).toISOString();

  const [
    servicesRes,
    addonsRes,
    staffRes,
    businessHoursRes,
    closuresRes,
    shiftsRes,
    leavesRes,
    appointmentsRes,
  ] = await Promise.all([
    db
      .from("services")
      .select(
        "id, name, description, duration_minutes, buffer_minutes, price_cents, service_categories(name), staff_service_skills(staff_id)"
      )
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    db
      .from("service_addons")
      .select(
        "id, name, description, duration_minutes, price_cents, service_addon_links(service_id)"
      )
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    db
      .from("staff_members")
      .select("id, full_name, title, bio, image_url")
      .eq("tenant_id", tenantId)
      .match(branchScope)
      .eq("active", true)
      .order("sort_order", { ascending: true }),
    db
      .from("business_hours")
      .select("day_of_week, opens_at, closes_at, is_closed")
      .eq("tenant_id", tenantId)
      .match(branchScope),
    db
      .from("business_closures")
      .select("starts_at, ends_at")
      .eq("tenant_id", tenantId)
      .gt("ends_at", paddedStartIso)
      .lt("starts_at", paddedEndIso),
    db
      .from("shifts")
      .select("id, staff_id, starts_at, ends_at, breaks(starts_at, ends_at)")
      .eq("tenant_id", tenantId)
      .gt("ends_at", paddedStartIso)
      .lt("starts_at", paddedEndIso),
    db
      .from("leaves")
      .select("staff_id, starts_on, ends_on")
      .eq("tenant_id", tenantId)
      .eq("approved", true)
      .gte("ends_on", fromDate)
      .lte("starts_on", toDate),
    // Minimal interval-only projection: zero customer PII or notes selected.
    db
      .from("appointments")
      .select("id, staff_id, starts_at, ends_at, appointment_services(staff_id)")
      .eq("tenant_id", tenantId)
      .in("status", [...ACTIVE_APPOINTMENT_STATUSES])
      .gt("ends_at", paddedStartIso)
      .lt("starts_at", paddedEndIso),
  ]);

  const firstError = [
    servicesRes.error,
    addonsRes.error,
    staffRes.error,
    businessHoursRes.error,
    closuresRes.error,
    shiftsRes.error,
    leavesRes.error,
    appointmentsRes.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Failed to load booking availability: ${firstError.message}`);
  }

  const services: BookingServiceDto[] = (servicesRes.data ?? []).map((row) => {
    const category = Array.isArray(row.service_categories)
      ? row.service_categories[0]
      : row.service_categories;
    return {
      id: row.id,
      name: row.name,
      category: category?.name ?? "Service",
      description: row.description,
      durationMinutes: row.duration_minutes,
      bufferMinutes: row.buffer_minutes ?? 0,
      priceCents: row.price_cents,
      eligibleStaffIds: (row.staff_service_skills ?? []).map(
        (skill) => skill.staff_id
      ),
    };
  });

  const addons: BookingAddonDto[] = (addonsRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    durationMinutes: row.duration_minutes,
    priceCents: row.price_cents,
    linkedServiceIds: (row.service_addon_links ?? []).map(
      (link) => link.service_id
    ),
  }));

  const staff: BookableStaffDto[] = (staffRes.data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    title: row.title,
    bio: row.bio,
    imageUrl: row.image_url,
  }));

  const businessHours: AvailabilityBusinessHour[] = (
    businessHoursRes.data ?? []
  ).map((row) => ({
    dayOfWeek: row.day_of_week,
    opensAt: row.opens_at,
    closesAt: row.closes_at,
    isClosed: row.is_closed,
  }));

  const shifts: AvailabilityShift[] = (shiftsRes.data ?? []).map((row) => ({
    id: row.id,
    staffId: row.staff_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    breaks: (row.breaks ?? []).map((pause) => ({
      startsAt: pause.starts_at,
      endsAt: pause.ends_at,
    })),
  }));

  const leaves = (leavesRes.data ?? []).map((row) => ({
    staffId: row.staff_id,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
  }));

  const businessClosures = (closuresRes.data ?? []).map((row) => ({
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  }));

  const busyIntervals = (appointmentsRes.data ?? [])
    .filter((row) => !excludeAppointmentId || row.id !== excludeAppointmentId)
    .map((row) => ({
      staffId: row.staff_id,
      assignedStaffIds: (row.appointment_services ?? [])
        .map((line) => line.staff_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
      startsAt: row.starts_at,
      endsAt: row.ends_at,
    }));

  return {
    timezone,
    rules,
    services,
    addons,
    staff,
    businessHours,
    weeklyOpeningHoursFallback,
    businessClosures,
    shifts,
    leaves,
    busyIntervals,
  };
}

/**
 * Convenience loader for conflict preview around a single `startsAt` timestamp.
 * Queries a 3-day UTC-padded window in the tenant's timezone so overnight shifts
 * and buffer boundaries are always included in one batched fetch.
 */
export async function getBookingConflictContextForTimestamp(params: {
  slug: string;
  startsAtIso: string;
  allowTeamPreview?: boolean;
  branchId?: string;
}): Promise<AvailabilityContext | null> {
  const withMeta = await getBookingConflictContextWithMeta(params);
  return withMeta?.context ?? null;
}

export async function getBookingConflictContextWithMeta(params: {
  slug: string;
  startsAtIso: string;
  allowTeamPreview?: boolean;
  branchId?: string;
}): Promise<{
  tenantId: string;
  slug: string;
  isPublished: boolean | null;
  context: AvailabilityContext;
} | null> {
  const meta = await resolveActiveTenantMeta(params.slug);
  if (!meta) return null;
  if (
    !(await canViewStorefront(
      meta.tenantId,
      "active",
      meta.isPublished,
      Boolean(params.allowTeamPreview)
    ))
  ) {
    return null;
  }
  const context = await loadContextAroundTimestamp(meta, params.startsAtIso, {
    branchId: params.branchId,
  });
  if (!context) return null;
  return {
    tenantId: meta.tenantId,
    slug: meta.slug,
    isPublished: meta.isPublished,
    context,
  };
}

export async function getBookingConflictContextByTenantId(params: {
  tenantId: string;
  startsAtIso: string;
  branchId?: string;
  excludeAppointmentId?: string;
}): Promise<{
  tenantId: string;
  slug: string;
  context: AvailabilityContext;
} | null> {
  const meta = await resolveActiveTenantMetaByFilter("id", params.tenantId);
  if (!meta) return null;
  const context = await loadContextAroundTimestamp(
    meta,
    params.startsAtIso,
    {
      branchId: params.branchId,
      excludeAppointmentId: params.excludeAppointmentId,
    }
  );
  if (!context) return null;
  return { tenantId: meta.tenantId, slug: meta.slug, context };
}

async function loadContextAroundTimestamp(
  meta: ResolvedTenantBookingMeta,
  startsAtIso: string,
  scope: AvailabilityContextScope = {}
): Promise<AvailabilityContext | null> {
  const targetDate = new Date(startsAtIso);
  if (Number.isNaN(targetDate.getTime())) return null;

  const targetDateKey = getDateKeyInTimezone(
    targetDate,
    normalizeTimezone(meta.timezone)
  );
  const fromDate = addDaysToDateKey(targetDateKey, -1);
  const toDate = addDaysToDateKey(targetDateKey, 1);

  return loadAvailabilityContextForMeta(meta, fromDate, toDate, scope);
}
