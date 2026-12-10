import "server-only";

import { loadPublicBranches } from "@/features/branches/service";
import { findCustomerBookingIdentity } from "@/features/customer-booking/queries";
import { canBookOnline } from "@/features/plans/limits";
import {
  addDaysToDateKey,
  getDateKeyInTimezone,
  type AvailabilityContext,
} from "@/lib/booking/availability";
import {
  getBookingAvailabilityContext,
  getBookingConflictContextForTimestamp,
} from "@/lib/booking/queries";
import { canViewStorefront, getStorefrontTenant, type StorefrontTenant } from "@/lib/storefront";
import { createClient } from "@/lib/supabase/server";
import { formatConciergePrice } from "./model";
import type {
  ConciergeBranchView,
  ConciergeBusinessView,
  ConciergeContactPrefillView,
  ConciergeServiceView,
  ConciergeStaffView,
} from "./types";

/** Window of live availability scanned for concierge suggestions. */
export const CONCIERGE_AVAILABILITY_DAYS = 14;

export type LoadedConciergeTenant = {
  tenant: StorefrontTenant;
  business: ConciergeBusinessView;
  canBookOnline: boolean;
  todayDateKey: string;
  availabilityContext: AvailabilityContext;
  services: ConciergeServiceView[];
  staff: ConciergeStaffView[];
  branches: ConciergeBranchView[];
  signedInContact: ConciergeContactPrefillView | null;
};

export type LoadedConciergeConflict = {
  tenant: StorefrontTenant;
  canBookOnline: boolean;
  context: AvailabilityContext;
  branches: ConciergeBranchView[];
  signedInContact: ConciergeContactPrefillView | null;
};

async function loadSignedInCustomerContact(
  tenantId: string
): Promise<ConciergeContactPrefillView | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [identity, profileRes] = await Promise.all([
    findCustomerBookingIdentity(supabase, tenantId, user.id).catch(() => null),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);

  const metadataName = user.user_metadata.full_name;
  const fallbackName =
    profileRes.data?.full_name?.trim() ||
    (typeof metadataName === "string" ? metadataName.trim() : "");

  return {
    name: identity?.full_name.trim() || fallbackName,
    email: identity?.email?.trim() || user.email?.trim() || "",
    phone: identity?.phone?.trim() || "",
  };
}

function mapBusinessView(
  tenant: StorefrontTenant,
  availabilityContext: AvailabilityContext
): ConciergeBusinessView {
  return {
    slug: tenant.slug,
    name: tenant.displayName?.trim() || tenant.name,
    about: tenant.about,
    phone: tenant.phone,
    email: tenant.email,
    address: tenant.address,
    hours: {
      monFri: tenant.hoursMonFri,
      sat: tenant.hoursSat,
      sun: tenant.hoursSun,
    },
    showHours: tenant.showOpeningHours,
    timezone: availabilityContext.timezone,
    contactHref: `/${tenant.slug}/contact`,
    autoConfirm: availabilityContext.rules.autoConfirm,
    cancellationPolicyNotes: availabilityContext.rules.cancellationPolicyNotes ?? null,
  };
}

function mapServiceViews(
  slug: string,
  context: AvailabilityContext
): ConciergeServiceView[] {
  return context.services.map((service) => ({
    id: service.id,
    name: service.name,
    category: service.category,
    description: service.description,
    durationMinutes: service.durationMinutes,
    duration: `${service.durationMinutes} min`,
    priceCents: service.priceCents,
    price: formatConciergePrice(service.priceCents),
    bookHref: `/${slug}/book?service=${encodeURIComponent(service.id)}`,
  }));
}

function mapStaffViews(context: AvailabilityContext): ConciergeStaffView[] {
  return context.staff.map((member) => ({
    id: member.id,
    fullName: member.fullName,
    title: member.title,
  }));
}

export async function loadConciergeTenant(
  slug: string,
  branchId?: string
): Promise<LoadedConciergeTenant | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant) return null;
  if (!(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, true))) {
    return null;
  }

  const todayFallback = getDateKeyInTimezone(new Date(), "Asia/Manila");
  const maxDateFallback = addDaysToDateKey(todayFallback, CONCIERGE_AVAILABILITY_DAYS);

  const [branchesRaw, onlineAllowed, signedInContact, initialContext] = await Promise.all([
    loadPublicBranches(tenant.id),
    canBookOnline(tenant.id),
    loadSignedInCustomerContact(tenant.id),
    getBookingAvailabilityContext({
      slug: tenant.slug,
      fromDate: todayFallback,
      toDate: maxDateFallback,
      allowTeamPreview: true,
      branchId,
    }),
  ]);

  if (!initialContext) return null;

  const todayDateKey = getDateKeyInTimezone(new Date(), initialContext.timezone);
  const availabilityContext =
    todayDateKey === todayFallback
      ? initialContext
      : (await getBookingAvailabilityContext({
          slug: tenant.slug,
          fromDate: todayDateKey,
          toDate: addDaysToDateKey(todayDateKey, CONCIERGE_AVAILABILITY_DAYS),
          allowTeamPreview: true,
          branchId,
        })) ?? initialContext;

  const branches: ConciergeBranchView[] = branchesRaw.map((branch) => ({
    id: branch.id,
    name: branch.name,
  }));

  return {
    tenant,
    business: mapBusinessView(tenant, availabilityContext),
    canBookOnline: onlineAllowed,
    todayDateKey,
    availabilityContext,
    services: mapServiceViews(tenant.slug, availabilityContext),
    staff: mapStaffViews(availabilityContext),
    branches,
    signedInContact,
  };
}

export async function loadConciergeConflictContext(
  slug: string,
  startsAtIso: string,
  branchId?: string
): Promise<LoadedConciergeConflict | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant) return null;
  if (!(await canViewStorefront(tenant.id, tenant.status, tenant.isPublished, true))) {
    return null;
  }

  const [branchesRaw, onlineAllowed, signedInContact, context] = await Promise.all([
    loadPublicBranches(tenant.id),
    canBookOnline(tenant.id),
    loadSignedInCustomerContact(tenant.id),
    getBookingConflictContextForTimestamp({
      slug: tenant.slug,
      startsAtIso,
      allowTeamPreview: true,
      branchId,
    }),
  ]);

  if (!context) return null;

  return {
    tenant,
    canBookOnline: onlineAllowed,
    context,
    branches: branchesRaw.map((branch) => ({ id: branch.id, name: branch.name })),
    signedInContact,
  };
}

export async function loadConciergeAlternativeDays(
  slug: string,
  fromDate: string,
  toDate: string,
  branchId?: string
): Promise<AvailabilityContext | null> {
  return getBookingAvailabilityContext({
    slug,
    fromDate,
    toDate,
    allowTeamPreview: true,
    branchId,
  });
}
