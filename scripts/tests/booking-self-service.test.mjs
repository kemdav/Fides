// database checks for customers cancelling and moving their own bookings.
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
const stranger = createClient(url, publishable, options);
const mark = randomUUID().slice(0, 8);
let tenantId;
let staffId;
let guestId;
let strangerId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function book(hoursAhead, status = "confirmed") {
  const starts = new Date(Date.now() + hoursAhead * 3600000);
  const row = {
    tenant_id: tenantId, staff_id: staffId, customer_id: guestId, source: "online", status,
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(),
  };
  return must(service.from("appointments").insert(row).select("id, starts_at").single());
}

const statusOf = async (id) => (await must(service.from("appointments").select("status").eq("id", id).single())).status;

before(async () => {
  tenantId = (await must(service.from("tenants").insert({ name: "SelfServe", slug: `selfserve-${mark}`, status: "active" }).select("id").single())).id;
  staffId = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Serve Stylist" }).select("id").single())).id;
  guestId = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "Serve Guest", email: `serve-${mark}@example.test` }).select("id").single())).id;

  const email = `stranger-${mark}@example.test`;
  const password = `Pw-${randomUUID()}`;
  strangerId = (await must(service.auth.admin.createUser({ email, password, email_confirm: true }))).user.id;
  await must(stranger.auth.signInWithPassword({ email, password }));
});

after(async () => {
  await service.from("tenants").delete().eq("id", tenantId);
  if (strangerId) await service.auth.admin.deleteUser(strangerId);
});

test("only the server can use the link versions, and read the link secrets", async () => {
  const { id, starts_at: startsAt } = await book(200);
  const args = { p_tenant_id: tenantId, p_appointment_id: id };
  for (const client of [anon, stranger]) {
    assert.notEqual((await client.rpc("cancel_booking_for_customer", args)).error, null);
    assert.notEqual((await client.rpc("reschedule_booking_for_customer", { ...args, p_starts_at: startsAt, p_expected_start: startsAt })).error, null);
    assert.notEqual((await client.rpc("appointment_manage_link", { p_appointment_id: id })).error, null);
    assert.notEqual((await client.from("appointment_manage_links").select("token")).error, null);
  }
  assert.equal(await statusOf(id), "confirmed");
});

test("a booking keeps one link", async () => {
  const { id } = await book(210);
  const first = await must(service.rpc("appointment_manage_link", { p_appointment_id: id }));
  assert.equal(await must(service.rpc("appointment_manage_link", { p_appointment_id: id })), first);
});

test("a signed-in person cannot cancel someone else's booking", async () => {
  const { id } = await book(220);
  const { error } = await stranger.rpc("cancel_customer_appointment", { p_tenant_id: tenantId, p_appointment_id: id });
  assert.match(error?.message ?? "", /NOT_FOUND/);
  assert.equal(await statusOf(id), "confirmed");
});

test("the time limit still applies to a link", async () => {
  const { id } = await book(2);
  const { error } = await service.rpc("cancel_booking_for_customer", { p_tenant_id: tenantId, p_appointment_id: id });
  assert.match(error?.message ?? "", /WINDOW_EXPIRED/);
  assert.equal(await statusOf(id), "confirmed");
});

test("moving and cancelling from a link emails the guest", async () => {
  const { id, starts_at: startsAt } = await book(230);
  await must(service.from("notification_outbox").delete().eq("tenant_id", tenantId));
  const later = new Date(Date.parse(startsAt) + 24 * 3600000).toISOString();
  await must(service.rpc("reschedule_booking_for_customer", { p_tenant_id: tenantId, p_appointment_id: id, p_starts_at: later, p_expected_start: startsAt }));
  await must(service.rpc("cancel_booking_for_customer", { p_tenant_id: tenantId, p_appointment_id: id }));

  assert.equal(await statusOf(id), "cancelled");
  const rows = await must(service.from("notification_outbox").select("type").eq("tenant_id", tenantId).eq("customer_id", guestId).order("created_at"));
  assert.deepEqual(rows.map((row) => row.type), ["booking_rescheduled", "booking_cancelled"]);
});
