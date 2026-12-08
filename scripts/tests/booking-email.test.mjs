// database checks for email to people who book without an account.
// local stack only: supabase db reset && npm run test:db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("test:db writes test data, so it only runs against a local Supabase stack.");
}

const options = { auth: { autoRefreshToken: false, persistSession: false } };
const service = createClient(url, secret, options);
const anon = createClient(url, publishable, options);
const mark = randomUUID().slice(0, 8);
const address = `guest-${mark}@example.test`;
let tenantId;
let staffId;
let guestId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

/** what is queued for guests of this business */
const queued = async () =>
  must(service.from("notification_outbox").select("type, recipient_id, customer_id").eq("tenant_id", tenantId).order("created_at"));
const clear = () => must(service.from("notification_outbox").delete().eq("tenant_id", tenantId));

async function book(change = {}, hoursAhead = 120) {
  const starts = new Date(Date.now() + hoursAhead * 3600000);
  const row = {
    tenant_id: tenantId, staff_id: staffId, customer_id: guestId, source: "online", status: "pending_approval",
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), ...change,
  };
  return (await must(service.from("appointments").insert(row).select("id").single())).id;
}

before(async () => {
  tenantId = (await must(service.from("tenants").insert({ name: "GuestMail", slug: `guestmail-${mark}`, status: "active" }).select("id").single())).id;
  staffId = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Mail Stylist" }).select("id").single())).id;
  guestId = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "Mail Guest", email: address }).select("id").single())).id;
});

after(async () => {
  await service.from("tenants").delete().eq("id", tenantId);
});

test("a guest is queued an email for each step of a booking", async () => {
  await clear();
  const id = await book();
  await must(service.from("appointments").update({ status: "confirmed" }).eq("id", id));
  const later = new Date(Date.now() + 200 * 3600000);
  await must(service.from("appointments").update({ starts_at: later.toISOString(), ends_at: new Date(later.getTime() + 3600000).toISOString() }).eq("id", id));
  await must(service.from("appointments").update({ status: "cancelled" }).eq("id", id));

  const rows = await queued();
  assert.deepEqual(rows.map((row) => row.type), ["booking_received", "booking_confirmed", "booking_rescheduled", "booking_cancelled"]);
  assert.ok(rows.every((row) => row.recipient_id === null && row.customer_id === guestId));
});

test("a guest with no email address is queued nothing", async () => {
  await clear();
  const silent = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "No Address", phone: "09170000001" }).select("id").single())).id;
  await book({ customer_id: silent }, 130);
  assert.deepEqual(await queued(), []);
});

test("a guest is reminded once, and the sender is given their address", async () => {
  await clear();
  await book({ status: "confirmed" }, 3);
  await clear();
  await must(service.rpc("send_booking_reminders"));
  await must(service.rpc("send_booking_reminders"));
  assert.deepEqual((await queued()).map((row) => row.type), ["booking_reminder"]);

  const claimed = (await must(service.rpc("claim_notification_deliveries", { p_limit: 50 }))).filter((row) => row.tenant_id === tenantId);
  assert.equal(claimed.length, 1);
  assert.equal(claimed[0].guest, true);
  assert.equal(claimed[0].destination, address);
});

test("a booking with another email is not attached to the record that shares the phone number", async () => {
  const serviceId = (await must(service.from("services").insert({ tenant_id: tenantId, name: "Trim", slug: `trim-${mark}`, duration_minutes: 30, price_cents: 100, active: true }).select("id").single())).id;
  await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "First Owner", email: `first-${mark}@example.test`, phone: "09175550101" }));

  const starts = new Date(Date.now() + 72 * 3600000);
  starts.setUTCHours(3, 0, 0, 0);
  const created = await must(service.rpc("create_public_booking", {
    p_tenant_id: tenantId, p_service_id: serviceId, p_starts_at: starts.toISOString(),
    p_customer_name: "Second Person", p_customer_email: `second-${mark}@example.test`, p_customer_phone: "09175550101",
  }));

  const row = await must(service.from("appointments").select("customers(email)").eq("id", created[0].appointment_id).single());
  assert.equal(row.customers.email, `second-${mark}@example.test`);
});

test("visitors cannot read the queue or run the sender", async () => {
  assert.notEqual((await anon.from("notification_outbox").select("id")).error, null);
  assert.notEqual((await anon.rpc("claim_notification_deliveries", { p_limit: 1 })).error, null);
  assert.notEqual((await anon.rpc("emit_guest_email", { p_tenant_id: tenantId, p_customer_id: guestId, p_type: "booking_confirmed", p_payload: {} })).error, null);
});
