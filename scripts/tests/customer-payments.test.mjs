// customers read their payments only through customer_payments, never the table.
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
const people = ["own", "other"].map((name) => ({
  email: `payments-${name}-${mark}@example.test`,
  password: randomUUID(),
  client: createClient(url, publishable, options),
}));
let tenantId;
let paymentId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

before(async () => {
  tenantId = (await must(service.from("tenants").insert({ name: "Payments Test", slug: `payments-test-${mark}`, status: "active" }).select("id").single())).id;
  const staffId = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Payments Staff" }).select("id").single())).id;
  for (const person of people) {
    const user = await service.auth.admin.createUser({ email: person.email, password: person.password, email_confirm: true });
    assert.equal(user.error, null);
    person.userId = user.data.user.id;
    person.customerId = (await must(service.from("customers")
      .insert({ tenant_id: tenantId, profile_id: person.userId, full_name: "Payments Customer", email: person.email }).select("id").single())).id;
    assert.equal((await person.client.auth.signInWithPassword({ email: person.email, password: person.password })).error, null);
  }
  const starts = new Date(Date.now() - 86400000);
  const appointmentId = (await must(service.from("appointments").insert({
    tenant_id: tenantId, staff_id: staffId, customer_id: people[0].customerId,
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 3600000).toISOString(), total_cents: 1000,
  }).select("id").single())).id;
  paymentId = (await must(service.from("payments").insert({
    tenant_id: tenantId, appointment_id: appointmentId, customer_id: people[0].customerId,
    amount_cents: 1000, status: "paid", notes: "merchant only", paid_at: new Date().toISOString(),
  }).select("id").single())).id;
});

after(async () => {
  await service.from("payments").delete().eq("tenant_id", tenantId);
  await service.from("appointments").delete().eq("tenant_id", tenantId);
  await service.from("tenants").delete().eq("id", tenantId);
  for (const person of people) if (person.userId) await service.auth.admin.deleteUser(person.userId);
});

test("a customer cannot select payments directly, so merchant notes and reasons stay hidden", async () => {
  const rows = await must(people[0].client.from("payments").select("id, notes").eq("tenant_id", tenantId));
  assert.deepEqual(rows, []);
});

test("customer_payments returns the caller's own payments without merchant columns", async () => {
  const rows = await must(people[0].client.rpc("customer_payments", { p_tenant_id: tenantId }));
  assert.deepEqual(rows.map((row) => row.id), [paymentId]);
  for (const column of ["notes", "refund_reason", "void_reason", "recorded_by", "created_by"]) assert.equal(column in rows[0], false);
});

test("customer_payments returns nothing for another customer and refuses signed-out callers", async () => {
  assert.deepEqual(await must(people[1].client.rpc("customer_payments", { p_tenant_id: tenantId })), []);
  assert.notEqual((await anon.rpc("customer_payments", { p_tenant_id: tenantId })).error, null);
});
