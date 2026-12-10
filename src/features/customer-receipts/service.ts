import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { logError } from "@/lib/log";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { getTenantBySlug } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import { buildReceipts, summarizeReceipts } from "./model";
import type { CustomerReceipt, ReceiptSummary } from "./model";
import { findAppointments, findCustomer, findPayment, findPayments, findSummaryRows } from "./queries";

export type ReceiptTenant = { id: string; slug: string; name: string; address: string; phone: string; brandColor: string | null; accentColor: string | null; secondaryColor: string | null };
export type CustomerAccess = { supabase: SupabaseClient<Database>; tenant: ReceiptTenant; userId: string; customerId: string; customerName: string };

/** the signed-in customer of this active business. every receipt read starts here, so a payment of another business never resolves */
export async function requireCustomerAccess(slug: string): Promise<ActionResult<CustomerAccess>> {
  const tenant = await getTenantBySlug(slug);
  if (!tenant || tenant.status !== "active") return fail("NOT_FOUND", "This business could not be found.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("UNAUTHENTICATED", "Sign in to see your receipts.");
  try {
    const customer = await findCustomer(supabase, tenant.id, user.id);
    if (!customer) return fail("FORBIDDEN", "This account is not a customer of this business.");
    return ok({
      supabase, userId: user.id, customerId: customer.id, customerName: customer.name,
      tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name, address: tenant.address ?? "", phone: tenant.phone ?? "", brandColor: tenant.brand_color, accentColor: tenant.accent_color, secondaryColor: tenant.secondary_color },
    });
  } catch (error) {
    logError("customer-receipts.access", error);
    return fail("INTERNAL", "Your receipts are unavailable right now.");
  }
}

export type ReceiptsPage = { customerName: string; receipts: CustomerReceipt[]; summary: ReceiptSummary };

export async function loadReceiptsPage(access: CustomerAccess): Promise<ActionResult<ReceiptsPage>> {
  try {
    const { supabase, tenant, customerId } = access;
    const [payments, summaryRows] = await Promise.all([
      findPayments(supabase, tenant.id, customerId),
      findSummaryRows(supabase, tenant.id, customerId),
    ]);
    const appointments = await findAppointments(supabase, tenant.id, customerId, [...new Set(payments.map((payment) => payment.appointmentId))], tenant);
    return ok({ customerName: access.customerName, receipts: buildReceipts(payments, appointments), summary: summarizeReceipts(summaryRows) });
  } catch (error) {
    logError("customer-receipts.page", error);
    return fail("INTERNAL", "Your receipts are unavailable right now. Please refresh to try again.");
  }
}

export type ReceiptDocument = { receipt: CustomerReceipt; customerName: string; business: ReceiptTenant };

/** one receipt for the PDF. NOT_FOUND for a payment that is not this customer's at this business */
export async function loadReceiptDocument(access: CustomerAccess, paymentId: string): Promise<ActionResult<ReceiptDocument>> {
  try {
    const { supabase, tenant, customerId } = access;
    const payment = await findPayment(supabase, tenant.id, customerId, paymentId);
    if (!payment) return fail("NOT_FOUND", "Receipt not found.");
    // earlier payments of the booking decide its balance, so the whole booking is read
    const siblings = (await findPayments(supabase, tenant.id, customerId)).filter((row) => row.appointmentId === payment.appointmentId);
    const appointments = await findAppointments(supabase, tenant.id, customerId, [payment.appointmentId], tenant);
    const receipt = buildReceipts(siblings.some((row) => row.id === payment.id) ? siblings : [...siblings, payment], appointments)
      .find((row) => row.id === paymentId);
    return receipt ? ok({ receipt, customerName: access.customerName, business: tenant }) : fail("NOT_FOUND", "Receipt not found.");
  } catch (error) {
    logError("customer-receipts.document", error);
    return fail("INTERNAL", "The receipt could not be prepared.");
  }
}
