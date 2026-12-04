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

test("availability writes enforce roles, validate tenant scope, and save atomically", async (context) => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
  const owner = createClient(url, key, options);
  const receptionist = createClient(url, key, options);
  const anonymous = createClient(url, key, options);
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "", options);
  const suffix = randomUUID().slice(0, 8);
  const { id: tenantId } = await must(admin.from("tenants").insert({
    name: "Availability Test", slug: `availability-test-${suffix}`, status: "active",
  }).select("id").single());
  const users = [];
  context.after(async () => {
    await must(admin.from("tenants").delete().eq("id", tenantId));
    for (const userId of users) await must(admin.auth.admin.deleteUser(userId));
  });

  for (const [client, role] of [[owner, "owner"], [receptionist, "receptionist"]]) {
    const email = `availability-${role}-${suffix}@example.test`;
    const password = randomUUID();
    const { user } = await must(admin.auth.admin.createUser({ email, password, email_confirm: true }));
    users.push(user.id);
    await must(admin.from("profiles").upsert({ id: user.id, email, full_name: "Availability Test", role, tenant_id: tenantId }));
    await must(admin.from("tenant_memberships").upsert({ tenant_id: tenantId, profile_id: user.id, role }));
    await must(client.auth.signInWithPassword({ email, password }));
  }

  const { id: serviceId } = await must(admin.from("services").insert({
    tenant_id: tenantId, name: "Test service", slug: "test-service", duration_minutes: 30, price_cents: 1000,
  }).select("id").single());
  const args = {
    p_tenant_id: tenantId,
    p_name: `Resource test ${randomUUID()}`,
    p_type: "chair",
    p_capacity: 2,
    p_service_ids: [serviceId],
  };

  assert.ok((await anonymous.rpc("save_shared_resource", args)).error);
  assert.equal((await receptionist.rpc("save_shared_resource", args)).error?.code, "42501");
  assert.equal((await owner.rpc("save_shared_resource", { ...args, p_tenant_id: randomUUID() })).error?.code, "42501");

  const created = await owner.rpc("save_shared_resource", args);
  assert.equal(created.error, null, created.error?.message);
  const resourceId = created.data;
  assert.ok(resourceId);

  const failedEdit = await owner.rpc("save_shared_resource", {
    ...args,
    p_resource_id: resourceId,
    p_capacity: 3,
    p_service_ids: [randomUUID()],
  });
  assert.equal(failedEdit.error?.code, "23503");
  const unchanged = await receptionist.from("resources").select("capacity, service_resources(service_id)")
    .eq("tenant_id", tenantId).eq("id", resourceId).single();
  assert.equal(unchanged.error, null, unchanged.error?.message);
  assert.deepEqual(unchanged.data, { capacity: 2, service_resources: [{ service_id: serviceId }] });

  const { id: staffId } = await must(admin.from("staff_members").insert({ tenant_id: tenantId, full_name: "Shift Test" })
    .select("id").single());
  const shift = {
    p_tenant_id: tenantId,
    p_staff_id: staffId,
    p_starts_at: "2027-01-04T01:00:00Z",
    p_ends_at: "2027-01-04T10:00:00Z",
    p_breaks: [{ starts_at: "2027-01-04T04:00:00Z", ends_at: "2027-01-04T05:00:00Z" }],
  };
  assert.ok((await anonymous.rpc("save_staff_shift", shift)).error);
  assert.equal((await receptionist.rpc("save_staff_shift", shift)).error?.code, "42501");
  assert.equal((await owner.rpc("save_staff_shift", { ...shift, p_tenant_id: randomUUID() })).error?.code, "42501");
  const shiftId = await must(owner.rpc("save_staff_shift", shift));
  const rejected = await owner.rpc("save_staff_shift", { ...shift, p_shift_id: shiftId, p_ends_at: "2027-01-04T03:00:00Z" });
  assert.equal(rejected.error?.code, "22023");

  const unchangedShift = await must(owner.from("shifts").select("ends_at, breaks(id)")
    .eq("tenant_id", tenantId).eq("id", shiftId).single());
  assert.equal(Date.parse(unchangedShift.ends_at), Date.parse(shift.p_ends_at));
  assert.equal(unchangedShift.breaks.length, 1);

  const datedShifts = [
    { starts_at: "2027-01-05T01:00:00Z", ends_at: "2027-01-05T10:00:00Z", breaks: [] },
    { starts_at: "2027-01-12T01:00:00Z", ends_at: "2027-01-12T10:00:00Z", breaks: [] },
  ];
  const batch = { p_tenant_id: tenantId, p_staff_id: staffId, p_shifts: datedShifts };
  assert.ok((await anonymous.rpc("save_weekly_staff_shifts", batch)).error);
  assert.equal((await receptionist.rpc("save_weekly_staff_shifts", batch)).error?.code, "42501");
  assert.equal((await owner.rpc("save_weekly_staff_shifts", { ...batch, p_tenant_id: randomUUID() })).error?.code, "42501");
  await must(owner.rpc("save_weekly_staff_shifts", batch));
  await must(owner.rpc("save_weekly_staff_shifts", batch));

  const conflict = await owner.rpc("save_weekly_staff_shifts", {
    ...batch,
    p_shifts: [
      { starts_at: "2027-01-06T01:00:00Z", ends_at: "2027-01-06T10:00:00Z", breaks: [] },
      { starts_at: "2027-01-12T02:00:00Z", ends_at: "2027-01-12T10:00:00Z", breaks: [] },
    ],
  });
  assert.equal(conflict.error?.code, "23P01");
  const afterBatch = await must(owner.from("shifts").select("id").eq("tenant_id", tenantId).eq("staff_id", staffId));
  assert.equal(afterBatch.length, 3);

  const removeTuesday = { ...datedShifts[0], remove: true };
  const rejectedRemoval = await owner.rpc("save_weekly_staff_shifts", {
    ...batch,
    p_shifts: [
      removeTuesday,
      { starts_at: "2027-01-12T02:00:00Z", ends_at: "2027-01-12T10:00:00Z", breaks: [] },
    ],
  });
  assert.equal(rejectedRemoval.error?.code, "23P01");
  assert.equal((await must(owner.from("shifts").select("id").eq("tenant_id", tenantId).eq("staff_id", staffId))).length, 3);

  await must(owner.rpc("save_weekly_staff_shifts", {
    ...batch,
    p_shifts: [
      removeTuesday,
      {
        ...datedShifts[1], original_start: datedShifts[1].starts_at, original_end: datedShifts[1].ends_at,
        ends_at: "2027-01-12T09:00:00Z",
      },
    ],
  }));
  const editedDays = await must(owner.from("shifts").select("starts_at,ends_at")
    .eq("tenant_id", tenantId).eq("staff_id", staffId).order("starts_at"));
  assert.deepEqual(editedDays.map(({ starts_at, ends_at }) => [new Date(starts_at).toISOString(), new Date(ends_at).toISOString()]), [
    ["2027-01-04T01:00:00.000Z", "2027-01-04T10:00:00.000Z"],
    ["2027-01-12T01:00:00.000Z", "2027-01-12T09:00:00.000Z"],
  ]);
});
