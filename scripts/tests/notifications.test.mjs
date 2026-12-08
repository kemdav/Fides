// database checks for in-app notifications: who gets them and who can read them.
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
const people = {};
const tenants = [];
let tenantId;
let assignedStaffId;
let customerId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function person(name, role, tenant) {
  const email = `notify-${name}-${mark}@example.test`;
  const password = randomUUID();
  const user = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(user.error, null);
  const id = user.data.user.id;
  await must(service.from("profiles").upsert({ id, email, full_name: name, role, tenant_id: tenant }));
  if (role !== "customer") await must(service.from("tenant_memberships").insert({ tenant_id: tenant, profile_id: id, role }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email, password })).error, null);
  people[name] = { id, client };
}

const business = async (name) => {
  const id = (await must(service.from("tenants").insert({ name, slug: `${name}-${mark}`.toLowerCase(), status: "active" }).select("id").single())).id;
  tenants.push(id);
  return id;
};

/** the types a person can read, newest last */
const inbox = async (name) => (await must(people[name].client.from("notifications").select("type").order("created_at"))).map((row) => row.type);
const clear = () => must(service.from("notifications").delete().in("tenant_id", tenants));

async function book(change = {}, daysAhead = 5) {
  const starts = new Date(Date.now() + daysAhead * 86400000);
  const row = {
    tenant_id: tenantId, staff_id: assignedStaffId, customer_id: customerId, source: "online", status: "pending_approval",
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), ...change,
  };
  return (await must(service.from("appointments").insert(row).select("id").single())).id;
}

before(async () => {
  tenantId = await business("Notify");
  const otherId = await business("Elsewhere");
  await person("owner", "owner", tenantId);
  await person("desk", "receptionist", tenantId);
  await person("stylist", "staff", tenantId);
  await person("idle", "staff", tenantId);
  await person("outsider", "owner", otherId);
  await person("client", "customer", tenantId);
  const staff = (name) => must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: name, profile_id: people[name].id }).select("id").single());
  assignedStaffId = (await staff("stylist")).id;
  await staff("idle");
  customerId = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "Notify Client", profile_id: people.client.id }).select("id").single())).id;
});

after(async () => {
  for (const id of tenants) {
    await service.from("payments").delete().eq("tenant_id", id);
    await service.from("tenants").delete().eq("id", id);
  }
  for (const { id } of Object.values(people)) await service.auth.admin.deleteUser(id);
});

test("an online booking reaches the desk, the assigned staff member and the customer", async () => {
  await clear();
  await book();
  for (const name of ["owner", "desk", "stylist"]) assert.deepEqual(await inbox(name), ["booking_pending"], name);
  assert.deepEqual(await inbox("client"), ["booking_received"]);
  for (const name of ["idle", "outsider"]) assert.deepEqual(await inbox(name), [], name);
});

test("people hear about what others did, not what they did themselves", async () => {
  const appointmentId = await book();
  await clear();
  await must(people.owner.client.from("appointments").update({ status: "confirmed" }).eq("id", appointmentId));
  assert.deepEqual(await inbox("owner"), []);
  assert.deepEqual(await inbox("client"), ["booking_confirmed"]);

  await clear();
  const cancelled = await people.client.client.rpc("cancel_customer_appointment", { p_tenant_id: tenantId, p_appointment_id: appointmentId });
  assert.equal(cancelled.error, null, cancelled.error?.message);
  for (const name of ["owner", "desk", "stylist"]) assert.deepEqual(await inbox(name), ["booking_cancelled_by_customer"], name);
  assert.deepEqual(await inbox("client"), []);
});

test("check-in, waiting list, inquiry and payment events are sent", async () => {
  const appointmentId = await book({ source: "phone", status: "confirmed" });
  await clear();
  await must(people.desk.client.from("appointments").update({ status: "checked_in" }).eq("id", appointmentId));
  assert.deepEqual(await inbox("owner"), ["checked_in"]);
  assert.deepEqual(await inbox("desk"), []);

  await clear();
  const entry = await must(service.from("waitlist_entries").insert({ tenant_id: tenantId, customer_id: customerId }).select("id").single());
  await must(service.from("waitlist_entries").update({ status: "notified" }).eq("id", entry.id));
  assert.deepEqual(await inbox("client"), ["waitlist_slot"]);
  await must(service.from("waitlist_entries").update({ status: "converted", converted_appointment_id: appointmentId }).eq("id", entry.id));
  assert.deepEqual(await inbox("owner"), ["waitlist_converted"]);

  await clear();
  await must(service.from("inquiries").insert({ tenant_id: tenantId, name: "Visitor", email: "visitor@example.test", topic: "Hours", message: "Hello" }));
  assert.deepEqual(await inbox("desk"), ["inquiry_new"]);
  assert.deepEqual(await inbox("stylist"), []);

  await clear();
  await must(service.from("payments").insert({ tenant_id: tenantId, appointment_id: appointmentId, amount_cents: 500, status: "paid" }));
  assert.deepEqual(await inbox("client"), ["payment_received"]);
});

test("a notification is private to its recipient and only its read time can change", async () => {
  await clear();
  await book();
  const theirs = (await must(service.from("notifications").select("id").eq("recipient_id", people.desk.id).single())).id;
  const readAt = () => must(service.from("notifications").select("read_at").eq("id", theirs).single());
  const now = new Date().toISOString();

  // not even the owner of the business reads or marks a colleague's
  assert.deepEqual(await must(people.owner.client.from("notifications").select("id").eq("id", theirs)), []);
  assert.deepEqual(await must(people.owner.client.from("notifications").update({ read_at: now }).eq("id", theirs).select("id")), []);
  assert.equal((await readAt()).read_at, null);

  await must(people.desk.client.from("notifications").update({ read_at: now }).eq("id", theirs));
  assert.notEqual((await readAt()).read_at, null);
  assert.equal((await people.desk.client.from("notifications").update({ type: "forged" }).eq("id", theirs)).error?.code, "42501");
  assert.equal((await people.desk.client.from("notifications").delete().eq("id", theirs)).error?.code, "42501");
  const forged = { tenant_id: tenantId, recipient_id: people.owner.id, type: "booking_new" };
  assert.equal((await people.desk.client.from("notifications").insert(forged)).error?.code, "42501");
  assert.equal((await anon.from("notifications").select("id")).error?.code, "42501");
  assert.ok((await people.desk.client.rpc("emit_notification", { p_tenant_id: tenantId, p_audience: "team", p_type: "x", p_payload: {}, p_recipients: [people.owner.id] })).error);
});

test("customers are reminded once, the day before a confirmed appointment", async () => {
  const appointmentId = await book({ status: "confirmed" }, 0.5);
  await clear();
  const remind = async () => assert.equal((await service.rpc("send_booking_reminders")).error, null);
  await remind();
  await remind();
  assert.deepEqual(await inbox("client"), ["booking_reminder"]);
  assert.ok((await people.owner.client.rpc("send_booking_reminders")).error, "only the server may send them");
  await must(service.from("appointments").delete().eq("id", appointmentId));
});

const queued = async (name) =>
  (await must(service.from("notification_outbox").select("type").eq("recipient_id", people[name].id).order("created_at")))
    .map((row) => row.type);
const emptyOutbox = () => must(service.from("notification_outbox").delete().in("tenant_id", tenants));
const choose = (name, audience, topic, change) =>
  people[name].client.from("notification_preferences").upsert(
    { tenant_id: tenantId, profile_id: people[name].id, audience, topic, in_app: true, email: false, ...change },
    { onConflict: "tenant_id,profile_id,audience,topic" },
  );

test("each person's choices decide the bell and email", async () => {
  await clear();
  await emptyOutbox();
  await book();
  // untouched settings: customers get email, the team does not
  assert.deepEqual(await queued("client"), ["booking_received"]);
  assert.deepEqual(await queued("owner"), []);

  await must(choose("client", "customer", "bookings", { in_app: false, email: true }));
  await must(choose("owner", "team", "bookings", { email: true }));
  await clear();
  await emptyOutbox();
  await book();
  assert.deepEqual(await inbox("client"), []);
  assert.deepEqual(await queued("client"), ["booking_received"]);
  assert.deepEqual(await inbox("owner"), ["booking_pending"]);
  assert.deepEqual(await queued("owner"), ["booking_pending"]);

  await must(choose("client", "customer", "bookings", { email: false }));
  await emptyOutbox();
  await book();
  assert.deepEqual(await queued("client"), []);
  await must(service.from("notification_preferences").delete().eq("tenant_id", tenantId));
});

test("settings are private, and only for a business the person belongs to", async () => {
  await must(choose("owner", "team", "bookings", { email: true }));
  assert.deepEqual(await must(people.desk.client.from("notification_preferences").select("topic")), []);
  assert.equal((await choose("outsider", "team", "bookings", {})).error?.code, "42501");
  assert.equal((await choose("client", "team", "bookings", {})).error?.code, "42501");
  const forged = { tenant_id: tenantId, profile_id: people.desk.id, audience: "team", topic: "bookings", in_app: false, email: false };
  assert.equal((await people.owner.client.from("notification_preferences").insert(forged)).error?.code, "42501");
  assert.equal((await choose("owner", "team", "payments", {})).error?.code, "23514");
  assert.equal((await people.owner.client.from("notification_outbox").select("id")).error?.code, "42501");
  assert.ok((await people.owner.client.rpc("claim_notification_deliveries", { p_limit: 5 })).error);
  assert.ok((await people.owner.client.rpc("purge_notifications")).error);
  await must(service.from("notification_preferences").delete().eq("tenant_id", tenantId));
});

test("queued mail is claimed once with its address, and stale reminders are dropped", async () => {
  await clear();
  await emptyOutbox();
  const appointmentId = await book({ status: "confirmed" }, 0.5);
  await must(service.rpc("send_booking_reminders"));
  await must(service.from("appointments").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", appointmentId));

  const claim = async () => (await must(service.rpc("claim_notification_deliveries", { p_limit: 50 })))
    .filter((row) => row.tenant_id === tenantId);
  const first = await claim();
  assert.deepEqual(first.map((row) => row.type).sort(), ["booking_cancelled", "booking_confirmed"]);
  assert.match(first[0].destination, /^notify-client-/);
  assert.equal(first[0].business_name, "Notify");
  assert.deepEqual(await claim(), []);
  const reminder = await must(service.from("notification_outbox").select("status").eq("tenant_id", tenantId).eq("type", "booking_reminder").single());
  assert.equal(reminder.status, "failed");
  await must(service.from("appointments").delete().eq("id", appointmentId));
});

test("a muted or cleared reminder is not sent again", async () => {
  await clear();
  await emptyOutbox();
  const appointmentId = await book({ status: "confirmed" }, 0.5);
  await must(service.rpc("send_booking_reminders"));
  await clear();
  await emptyOutbox();
  await must(service.rpc("send_booking_reminders"));
  assert.deepEqual(await inbox("client"), []);
  assert.deepEqual(await queued("client"), []);
  await must(service.from("appointments").delete().eq("id", appointmentId));
});

test("the link in an email switches off only that topic's email, without signing in", async () => {
  await clear();
  await emptyOutbox();
  await must(service.from("notification_preferences").delete().eq("tenant_id", tenantId));
  await book();
  const queuedRow = await must(service.from("notification_outbox").select("id").eq("recipient_id", people.client.id).single());
  const [link] = await must(service.rpc("notification_unsubscribe_link", { p_delivery_id: queuedRow.id }));
  assert.equal(link.topic, "bookings");
  const [again] = await must(service.rpc("notification_unsubscribe_link", { p_delivery_id: queuedRow.id }));
  assert.equal(again.token, link.token);

  const stop = (token, topic) => service.rpc("unsubscribe_notification_email", { p_token: token, p_topic: topic });
  assert.equal(await must(stop(randomUUID(), "bookings")), false);
  assert.equal(await must(stop(link.token, "inquiries")), false);
  assert.ok((await anon.rpc("unsubscribe_notification_email", { p_token: link.token, p_topic: "bookings" })).error);
  assert.equal((await people.client.client.from("notification_unsubscribe_links").select("token")).error?.code, "42501");

  assert.equal(await must(stop(link.token, "bookings")), true);
  assert.deepEqual(await queued("client"), []);
  await clear();
  await book();
  assert.deepEqual(await queued("client"), []);
  assert.deepEqual(await inbox("client"), ["booking_received"]);
  await must(service.from("notification_preferences").delete().eq("tenant_id", tenantId));
});

test("email that is given up on shows once in the admin activity log, without the address", async () => {
  const application = await must(service.from("account_applications")
    .insert({ reference_code: `FID-NT-${mark}`, user_id: people.owner.id, tenant_id: tenantId, email: `apply-${mark}@example.test`, full_name: `Notify ${mark}`, status: "approved",
      plan_code: "business", terms_accepted_at: new Date().toISOString(), consent_accepted_at: new Date().toISOString() }).select("id").single());
  const lines = () => must(service.from("admin_activity_log").select("action, category, reason, before_value, after_value, business_name").eq("application_id", application.id));
  await emptyOutbox();
  await book();
  await book();
  const rows = await must(service.from("notification_outbox").select("id").eq("tenant_id", tenantId));

  await must(service.from("notification_outbox").update({ status: "failed", last_error: "expired" }).eq("id", rows[0].id));
  assert.deepEqual(await lines(), []);
  await must(service.from("notification_outbox").update({ status: "pending", last_error: null }).eq("id", rows[0].id));
  for (const { id } of rows) await must(service.from("notification_outbox").update({ status: "failed", last_error: "send failed" }).eq("id", id));

  const written = await lines();
  assert.equal(written.length, 1);
  assert.equal(written[0].action, "Email not delivered");
  assert.doesNotMatch(JSON.stringify(written), /@/);
  await must(service.from("admin_activity_log").delete().eq("application_id", application.id));
  await must(service.from("account_applications").delete().eq("id", application.id));
});

test("old notifications are cleared away, recent ones stay", async () => {
  await clear();
  const aged = (days, read) => ({
    tenant_id: tenantId, recipient_id: people.owner.id, type: `aged_${days}_${read ? "read" : "unread"}`,
    created_at: new Date(Date.now() - days * 86400000).toISOString(), read_at: read ? new Date().toISOString() : null,
  });
  await must(service.from("notifications").insert([aged(100, true), aged(100, false), aged(200, false), aged(10, true)]));
  await must(service.rpc("purge_notifications"));
  assert.deepEqual(await inbox("owner"), ["aged_100_unread", "aged_10_read"]);
});

test("notifications leave with their booking or with the team member", async () => {
  await clear();
  const appointmentId = await book();
  await must(service.from("appointments").delete().eq("id", appointmentId));
  assert.deepEqual(await inbox("owner"), []);

  await book();
  await must(service.from("tenant_memberships").delete().eq("tenant_id", tenantId).eq("profile_id", people.desk.id));
  assert.deepEqual(await must(service.from("notifications").select("id").eq("recipient_id", people.desk.id)), []);
});
