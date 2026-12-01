import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const tenantId = "11111111-1111-4111-8111-111111111111";

test("resource saves enforce roles and roll back invalid service links", async (context) => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname));
  const owner = createClient(url, key, options);
  const receptionist = createClient(url, key, options);
  const anonymous = createClient(url, key, options);
  for (const [client, email] of [[owner, "owner@bellavita.com"], [receptionist, "reception@bellavita.example"]]) {
    const { error } = await client.auth.signInWithPassword({ email, password: "Password123!" });
    assert.equal(error, null, error?.message);
  }

  const services = await owner.from("services").select("id").eq("tenant_id", tenantId).limit(1);
  assert.equal(services.error, null, services.error?.message);
  const serviceId = services.data[0]?.id;
  assert.ok(serviceId);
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
  context.after(async () => {
    const { error } = await owner.from("resources").delete().eq("tenant_id", tenantId).eq("id", resourceId);
    assert.equal(error, null, error?.message);
  });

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
