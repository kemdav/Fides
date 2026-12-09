// reading bookings and open times, once the caller knows who is asking
import "server-only";
import { addDaysToDateKey, computeAvailableSlots, getDateKeyInTimezone } from "@/lib/booking/availability";
import { getBookingAvailabilityContext, getTenantBookingRules } from "@/lib/booking/queries";
import { logError } from "@/lib/log";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { bookedMinutes, bookingGroupOf, bookingReference, selfServiceFor, summarizeReceipts, withBookedDuration } from "./model";
import type { CustomerBooking, ReceiptSummary } from "./model";
import { readBookingRows, readBookingTenant, readCustomerRecord, readLetterhead, readManageLink, readOwnedPayment, readReceiptSummaryRows } from "./queries";
import type { BookingTenant } from "./queries";
import type { BookingTarget } from "./schema";
import { receiptHistory } from "./receipts";
import type { CustomerReceipt } from "./receipts";
import { readOwnedAppointment } from "./service";
import type { BookingOwner } from "./service";

const LINK_GONE = "This booking link is no longer valid. Please contact the business.";
const SLOT_DAYS = 60;

export type ResolvedTarget = { tenant: BookingTenant; appointmentId: string; owner: BookingOwner };

/** turns what the browser sent into a tenant, a booking and proof of who is asking */
export async function resolveBookingTarget(target: BookingTarget): Promise<ActionResult<ResolvedTarget>> {
  const admin = createAdminClient();
  const tenant = await readBookingTenant(admin, target.slug);
  if (!tenant) return fail("NOT_FOUND", LINK_GONE);

  if ("token" in target) {
    const appointmentId = await readManageLink(admin, tenant.id, target.token);
    return appointmentId ? ok({ tenant, appointmentId, owner: { kind: "link" } }) : fail("NOT_FOUND", LINK_GONE);
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHENTICATED", "Sign in to manage your bookings.");
  // whether the booking is theirs is checked wherever it is read or changed
  return ok({ tenant, appointmentId: target.appointmentId, owner: { kind: "account", userId: user.id, supabase } });
}

async function toBookings(tenant: BookingTenant, scope: { appointmentId: string } | { profileId: string }): Promise<CustomerBooking[]> {
  const admin = createAdminClient();
  const [rows, rules] = await Promise.all([readBookingRows(admin, tenant.id, scope), getTenantBookingRules(admin, tenant.id)]);
  const now = new Date();
  return rows.map((row) => ({
    ...row,
    reference: bookingReference(row.id),
    group: bookingGroupOf(row.status, row.endsAt, now),
    ...selfServiceFor({
      status: row.status,
      startsAt: row.startsAt,
      open: tenant.open,
      cancellationWindowHours: rules.cancellationWindowHours,
      rescheduleWindowHours: rules.rescheduleWindowHours,
      cancellationPolicyNotes: rules.cancellationPolicyNotes,
      now,
    }),
  }));
}

/** the one booking an email link opens. null when the link points nowhere */
export async function readLinkedBooking(slug: string, token: string): Promise<CustomerBooking | null> {
  const admin = createAdminClient();
  const tenant = await readBookingTenant(admin, slug);
  if (!tenant) return null;
  const appointmentId = await readManageLink(admin, tenant.id, token);
  if (!appointmentId) return null;
  const [booking] = await toBookings(tenant, { appointmentId });
  return booking ?? null;
}

export type CustomerPortal = { name: string; phone: string; bookings: CustomerBooking[] };

/** null when this account is not a customer of the business */
export async function readCustomerPortal(slug: string, userId: string): Promise<CustomerPortal | null> {
  const admin = createAdminClient();
  const tenant = await readBookingTenant(admin, slug);
  if (!tenant) return null;
  const customer = await readCustomerRecord(admin, tenant.id, userId);
  if (!customer) return null;
  return { ...customer, bookings: await toBookings(tenant, { profileId: userId }) };
}

/** the receipts page cards, worked out from the customer's own bookings and payments */
export async function readReceiptSummary(slug: string, userId: string): Promise<ReceiptSummary> {
  const admin = createAdminClient();
  const tenant = await readBookingTenant(admin, slug);
  if (!tenant) return { visits: 0, spent: 0, pending: 0 };
  return summarizeReceipts(await readReceiptSummaryRows(admin, tenant.id, userId));
}

export type ReceiptDocument = {
  receipt: CustomerReceipt;
  customerName: string;
  business: { name: string; address: string; phone: string };
};

/** one receipt as the customer's own PDF needs it. null when it is not theirs or does not exist */
export async function readReceiptDocument(userId: string, paymentId: string): Promise<ReceiptDocument | null> {
  const admin = createAdminClient();
  const owned = await readOwnedPayment(admin, userId, paymentId);
  if (!owned) return null;
  const [customer, letterhead] = await Promise.all([
    readCustomerRecord(admin, owned.tenantId, userId),
    readLetterhead(admin, owned.tenantId),
  ]);
  if (!customer || !letterhead) return null;
  const [booking] = await toBookings(letterhead.tenant, { appointmentId: owned.appointmentId });
  const receipt = booking ? receiptHistory([booking]).find(({ payment }) => payment.id === paymentId) : undefined;
  const { name, address, phone } = letterhead;
  return receipt ? { receipt, customerName: customer.name, business: { name, address, phone } } : null;
}

export type OpenTimes = { today: string; timezone: string; days: { date: string; times: { startsAt: string; label: string }[] }[] };

/** the times a booking could move to, with the same person and the same length */
export async function readOpenTimes({ tenant, appointmentId, owner }: ResolvedTarget): Promise<ActionResult<OpenTimes>> {
  try {
    const owned = await readOwnedAppointment(owner, tenant.id, appointmentId);
    const serviceId = owned?.serviceIds[0];
    if (!owned || !serviceId) return fail("NOT_FOUND", "We could not find this appointment.");

    const rules = await getTenantBookingRules(createAdminClient(), tenant.id);
    // a day either side covers every timezone the business could be in
    const fromDate = addDaysToDateKey(getDateKeyInTimezone(new Date(), "UTC"), -1);
    const toDate = addDaysToDateKey(fromDate, Math.min(rules.maxAdvanceDays, SLOT_DAYS) + 2);
    const context = await getBookingAvailabilityContext({
      slug: tenant.slug,
      fromDate,
      toDate,
      branchId: owned.branchId,
      excludeAppointmentId: appointmentId,
      existingBooking: true,
    });
    if (!context) return fail("INVALID_STATE", "This business is not taking changes online right now.");

    const result = computeAvailableSlots(withBookedDuration(context, serviceId, bookedMinutes(owned.startsAt, owned.endsAt)), {
      serviceId,
      extraServiceIds: [],
      addonIds: [],
      staffId: owned.staffId,
      fromDate,
      toDate,
    });
    if (!result) return fail("INVALID_STATE", "This service is no longer offered online. Please contact the business.");

    const current = Date.parse(owned.startsAt);
    return ok({
      today: getDateKeyInTimezone(new Date(), result.timezone),
      timezone: result.timezone,
      days: result.days
        .map((day) => ({
          date: day.date,
          times: day.slots
            .filter((slot) => slot.available && Date.parse(slot.startsAt) !== current)
            .map((slot) => ({ startsAt: slot.startsAt, label: slot.startTimeLabel })),
        }))
        .filter((day) => day.times.length > 0),
    });
  } catch (error) {
    logError("booking.open-times", error);
    return fail("INTERNAL", "Unable to load open times right now. Please try again.");
  }
}
