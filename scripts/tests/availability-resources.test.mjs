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

test("resource saves enforce roles and roll back invalid service links", async (context) => {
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
});
