// local stack only: npm run test:db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const service = createClient(url, secret, options);

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

test("appointment creation, rescheduling, and cancellation notify the owner and assigned staff", async (context) => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname));

  const suffix = randomUUID().slice(0, 8);
  const users = [];
  let tenantId;
  context.after(async () => {
    if (tenantId) await must(service.from("tenants").delete().eq("id", tenantId));
    for (const userId of users) await must(service.auth.admin.deleteUser(userId));
  });

  const tenant = await must(service.from("tenants").insert({
    name: "Appointment notification test",
    slug: `appointment-notification-${suffix}`,
    status: "active",
  }).select("id").single());
  tenantId = tenant.id;

  const recipients = [];
  for (const [role, localName] of [["owner", "owner"], ["staff", "staff"]]) {
    const email = `appointment-notification-${localName}-${suffix}@example.test`;
    const account = await service.auth.admin.createUser({
      email,
      password: randomUUID(),
      email_confirm: true,
    });
    assert.equal(account.error, null, account.error?.message);
    users.push(account.data.user.id);
    recipients.push({ id: account.data.user.id, email });
    await must(service.from("profiles").upsert({
      id: account.data.user.id,
      email,
      full_name: `Notification ${localName}`,
      role,
      tenant_id: tenantId,
    }));
    await must(service.from("tenant_memberships").insert({
      tenant_id: tenantId,
      profile_id: account.data.user.id,
      role,
    }));
  }

  const staff = await must(service.from("staff_members").insert({
    tenant_id: tenantId,
    profile_id: recipients[1].id,
    full_name: "Notification Staff",
    active: true,
  }).select("id").single());

  const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const appointment = await must(service.from("appointments").insert({
    tenant_id: tenantId,
    staff_id: staff.id,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    timezone: "Asia/Manila",
    status: "confirmed",
    source: "phone",
  }).select("id").single());

  await must(service.from("appointments").update({ notes: "notification test" }).eq("id", appointment.id));
  const rescheduledStart = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  await must(service.from("appointments").update({
    starts_at: rescheduledStart.toISOString(),
    ends_at: new Date(end.getTime() + 24 * 60 * 60 * 1000).toISOString(),
  }).eq("id", appointment.id));
  await must(service.from("appointments").update({
    status: "cancelled",
    cancelled_at: new Date().toISOString(),
  }).eq("id", appointment.id));

  const notifications = await must(service.from("notifications")
    .select("recipient_id, type, payload")
    .eq("tenant_id", tenantId)
    .eq("payload->>appointment_id", appointment.id));
  assert.equal(notifications.length, 6);
  assert.deepEqual(new Set(notifications.map((row) => row.recipient_id)), new Set(recipients.map((row) => row.id)));
  assert.deepEqual(
    notifications.map((row) => row.type).sort(),
    ["appointment_cancelled", "appointment_cancelled", "appointment_created", "appointment_created", "appointment_rescheduled", "appointment_rescheduled"],
  );

  const emails = await must(service.from("mail_outbox")
    .select("recipient, kind, payload")
    .eq("tenant_id", tenantId)
    .eq("kind", "appointment_event")
    .eq("payload->>appointment_id", appointment.id));
  assert.equal(emails.length, 6);
  assert.deepEqual(new Set(emails.map((row) => row.recipient)), new Set(recipients.map((row) => row.email)));
  assert.deepEqual(
    emails.map((row) => row.payload.event).sort(),
    ["cancelled", "cancelled", "created", "created", "rescheduled", "rescheduled"],
  );
});
