import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const options = { auth: { autoRefreshToken: false, persistSession: false } };

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

test("a resource is reserved per booking, stops at capacity and follows a moved booking", async (context) => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
  const owner = createClient(url, key, options);
  const receptionist = createClient(url, key, options);
  const anonymous = createClient(url, key, options);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "", options);
  const suffix = randomUUID().slice(0, 8);
  const { id: tenantId } = await must(admin.from("tenants").insert({
    name: "Resource Booking Test", slug: `resource-booking-${suffix}`, status: "active",
  }).select("id").single());
  const users = [];
  context.after(async () => {
    await must(admin.from("tenants").delete().eq("id", tenantId));
    for (const userId of users) await must(admin.auth.admin.deleteUser(userId));
  });

  for (const [client, role] of [[owner, "owner"], [receptionist, "receptionist"]]) {
    const email = `resource-${role}-${suffix}@example.test`;
    const password = randomUUID();
    const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
    users.push(user.id);
    await must(admin.from("profiles").upsert({ id: user.id, email, full_name: "Resource Test", role, tenant_id: tenantId }));
    await must(admin.from("tenant_memberships").upsert({ tenant_id: tenantId, profile_id: user.id, role }));
    await must(client.auth.signInWithPassword({ email, password }));
  }

  const { id: serviceId } = await must(admin.from("services").insert({
    tenant_id: tenantId, name: "Test service", slug: "test-service", duration_minutes: 60, price_cents: 1000,
  }).select("id").single());
  const resourceId = await must(owner.rpc("save_shared_resource", {
    p_tenant_id: tenantId, p_name: "Chair A", p_type: "chair", p_capacity: 1, p_service_ids: [serviceId],
  }));
  const { id: customerId } = await must(admin.from("customers").insert({
    tenant_id: tenantId, full_name: "Resource Customer",
  }).select("id").single());
  const { id: staffId } = await must(admin.from("staff_members").insert({
    tenant_id: tenantId, full_name: "Resource Staff",
  }).select("id").single());

  const book = async (hoursAhead) => {
    const starts = new Date(Date.now() + hoursAhead * 3600000);
    return (await must(admin.from("appointments").insert({
      tenant_id: tenantId, customer_id: customerId, staff_id: staffId, status: "confirmed",
      starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), total_cents: 1000,
    }).select("id").single())).id;
  };
  const allocate = (client, appointmentId) => client.rpc("allocate_appointment_resource", {
    p_tenant_id: tenantId, p_appointment_id: appointmentId, p_resource_id: resourceId,
  });

  const first = await book(48);
  assert.ok((await allocate(anonymous, first)).error);
  assert.equal((await allocate(owner, first)).error, null);

  // same hour, capacity of one: the second booking cannot take the chair
  const overlapping = await book(48);
  const full = await allocate(receptionist, overlapping);
  assert.equal(full.error?.code, "P0001");
  assert.match(full.error?.message ?? "", /^RESOURCE_FULL:/);

  // a different resource id from another tenant is refused
  const foreign = await owner.rpc("allocate_appointment_resource", {
    p_tenant_id: tenantId, p_appointment_id: overlapping, p_resource_id: randomUUID(),
  });
  assert.match(foreign.error?.message ?? "", /^RESOURCE_UNAVAILABLE:/);

  // a later slot is free
  const later = await book(72);
  assert.equal((await allocate(owner, later)).error, null);

  // cancelling frees the chair for the overlapping booking
  await must(admin.from("appointments").update({ status: "cancelled" }).eq("id", first));
  assert.equal((await allocate(owner, overlapping)).error, null);

  // moving a booking moves its reserved window with it
  const moved = new Date(Date.now() + 120 * 3600000);
  await must(admin.from("appointments").update({
    starts_at: moved.toISOString(), ends_at: new Date(moved.getTime() + 3600000).toISOString(),
  }).eq("id", later));
  const window = await must(admin.from("resource_allocations").select("starts_at").eq("appointment_id", later).single());
  assert.equal(Date.parse(window.starts_at), moved.getTime());

  // only owners and admins can block a resource
  const closure = { tenant_id: tenantId, resource_id: resourceId, starts_at: new Date(Date.now() + 9 * 86400000).toISOString(), ends_at: new Date(Date.now() + 9.5 * 86400000).toISOString() };
  assert.ok((await anonymous.from("resource_closures").insert(closure)).error);
  assert.ok((await receptionist.from("resource_closures").insert(closure)).error);
  await must(owner.from("resource_closures").insert(closure));

  // a booking that is moved onto a full resource is refused and stays where it was
  const clash = moved;
  const moveInto = await admin.from("appointments").update({
    starts_at: clash.toISOString(), ends_at: new Date(clash.getTime() + 3600000).toISOString(),
  }).eq("id", overlapping);
  assert.match(moveInto.error?.message ?? "", /^RESOURCE_FULL:/);
});

test("online booking and walk-in lines reserve a resource on their own", async (context) => {
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "", options);
  const owner = createClient(url, key, options);
  const suffix = randomUUID().slice(0, 8);
  const { id: tenantId } = await must(admin.from("tenants").insert({
    name: "Auto Resource Test", slug: `auto-resource-${suffix}`, status: "active",
  }).select("id").single());
  const email = `auto-resource-${suffix}@example.test`;
  const password = randomUUID();
  const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  context.after(async () => {
    await must(admin.from("tenants").delete().eq("id", tenantId));
    await must(admin.auth.admin.deleteUser(user.id));
  });
  await must(admin.from("profiles").upsert({ id: user.id, email, full_name: "Auto Test", role: "owner", tenant_id: tenantId }));
  await must(admin.from("tenant_memberships").upsert({ tenant_id: tenantId, profile_id: user.id, role: "owner" }));
  await must(owner.auth.signInWithPassword({ email, password }));

  const { id: serviceId } = await must(admin.from("services").insert({
    tenant_id: tenantId, name: "Auto service", slug: "auto-service", duration_minutes: 60, price_cents: 1000,
  }).select("id").single());
  const { id: plainServiceId } = await must(admin.from("services").insert({
    tenant_id: tenantId, name: "No resource", slug: "no-resource", duration_minutes: 60, price_cents: 1000,
  }).select("id").single());
  await must(owner.rpc("save_shared_resource", {
    p_tenant_id: tenantId, p_name: "Room 1", p_type: "room", p_capacity: 1, p_service_ids: [serviceId],
  }));
  const { id: customerId } = await must(admin.from("customers").insert({
    tenant_id: tenantId, full_name: "Auto Customer",
  }).select("id").single());
  const { id: staffId } = await must(admin.from("staff_members").insert({
    tenant_id: tenantId, full_name: "Auto Staff",
  }).select("id").single());

  const starts = new Date(Date.now() + 48 * 3600000);
  const booking = async (serviceIds) => {
    const appointment = await must(admin.from("appointments").insert({
      tenant_id: tenantId, customer_id: customerId, staff_id: staffId, status: "confirmed",
      starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), total_cents: 1000,
    }).select("id").single());
    const lines = await admin.from("appointment_services").insert(serviceIds.map((id) => ({
      tenant_id: tenantId, appointment_id: appointment.id, service_id: id, price_cents: 1000, duration_minutes: 60,
    })));
    return { id: appointment.id, error: lines.error };
  };

  const first = await booking([serviceId]);
  assert.equal(first.error, null, first.error?.message);
  const held = await must(admin.from("resource_allocations").select("id").eq("appointment_id", first.id));
  assert.equal(held.length, 1);

  // the only room is taken for that hour, so the second booking is refused as a whole
  const second = await booking([serviceId]);
  assert.match(second.error?.message ?? "", /^RESOURCE_FULL:/);
  await admin.from("appointments").delete().eq("id", second.id);

  // a service without a linked resource never needs one
  const plain = await booking([plainServiceId]);
  assert.equal(plain.error, null, plain.error?.message);
  assert.equal((await must(admin.from("resource_allocations").select("id").eq("appointment_id", plain.id))).length, 0);

  // a blocked resource is skipped, and with no other one the booking is refused
  const blockStart = new Date(starts.getTime() + 24 * 3600000);
  await must(owner.from("resource_closures").insert({
    tenant_id: tenantId, resource_id: (await must(admin.from("resources").select("id").eq("tenant_id", tenantId).single())).id,
    starts_at: blockStart.toISOString(), ends_at: new Date(blockStart.getTime() + 7200000).toISOString(), reason: "repairs",
  }));
  const blocked = new Date(blockStart.getTime() + 1800000);
  const appointment = await must(admin.from("appointments").insert({
    tenant_id: tenantId, customer_id: customerId, staff_id: staffId, status: "confirmed",
    starts_at: blocked.toISOString(), ends_at: new Date(blocked.getTime() + 3600000).toISOString(), total_cents: 1000,
  }).select("id").single());
  const lines = await admin.from("appointment_services").insert({
    tenant_id: tenantId, appointment_id: appointment.id, service_id: serviceId, price_cents: 1000, duration_minutes: 60,
  });
  assert.match(lines.error?.message ?? "", /^RESOURCE_FULL:/);
  await admin.from("appointments").delete().eq("id", appointment.id);
});
