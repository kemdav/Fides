// merchants keep their place in a guide only for themselves and only at a business they work at.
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
const mark = randomUUID().slice(0, 8);
const people = ["owner", "outsider"].map((name) => ({
  email: `tutorial-${name}-${mark}@example.test`,
  password: randomUUID(),
  client: createClient(url, publishable, options),
}));
const [owner, outsider] = people;
let tenantId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

before(async () => {
  tenantId = (await must(service.from("tenants").insert({ name: "Tutorial Test", slug: `tutorial-test-${mark}`, status: "active" }).select("id").single())).id;
  for (const person of people) {
    const user = await service.auth.admin.createUser({ email: person.email, password: person.password, email_confirm: true });
    assert.equal(user.error, null);
    person.userId = user.data.user.id;
    assert.equal((await person.client.auth.signInWithPassword({ email: person.email, password: person.password })).error, null);
  }
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: owner.userId, role: "owner" }));
});

after(async () => {
  await service.from("merchant_tutorial_progress").delete().eq("tenant_id", tenantId);
  await service.from("tenants").delete().eq("id", tenantId);
  for (const person of people) if (person.userId) await service.auth.admin.deleteUser(person.userId);
});

test("a member saves and updates their own place in the branding guide", async () => {
  const row = (status, step) => ({ profile_id: owner.userId, tenant_id: tenantId, tour_key: "branding", status, step });
  await must(owner.client.from("merchant_tutorial_progress").upsert(row("in_progress", 2), { onConflict: "profile_id,tenant_id,tour_key" }));
  await must(owner.client.from("merchant_tutorial_progress").upsert(row("dismissed", 3), { onConflict: "profile_id,tenant_id,tour_key" }));
  const saved = await must(owner.client.from("merchant_tutorial_progress").select("status, step").eq("tenant_id", tenantId));
  assert.deepEqual(saved, [{ status: "dismissed", step: 3 }]);
});

test("someone outside the business cannot save progress there or read the member's", async () => {
  const { error } = await outsider.client.from("merchant_tutorial_progress")
    .insert({ profile_id: outsider.userId, tenant_id: tenantId, tour_key: "branding", status: "in_progress", step: 0 });
  assert.equal(error?.code, "42501");
  assert.deepEqual(await must(outsider.client.from("merchant_tutorial_progress").select("status").eq("tenant_id", tenantId)), []);
});

test("customer memberships cannot read or write merchant progress, even for their own row", async () => {
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: outsider.userId, role: "customer" }));
  const row = { profile_id: outsider.userId, tenant_id: tenantId, tour_key: "branding", status: "in_progress", step: 1 };
  const { error } = await outsider.client.from("merchant_tutorial_progress").insert(row);
  assert.equal(error?.code, "42501");

  await must(service.from("merchant_tutorial_progress").insert(row));
  assert.deepEqual(await must(outsider.client.from("merchant_tutorial_progress").select("step")), []);
  const updated = await must(outsider.client.from("merchant_tutorial_progress").update({ step: 2 })
    .eq("profile_id", row.profile_id).eq("tenant_id", tenantId).select("step"));
  assert.deepEqual(updated, []);
});

test("signed-out visitors cannot touch the table", async () => {
  const { error } = await createClient(url, publishable, options).from("merchant_tutorial_progress").select("status");
  assert.notEqual(error, null);
});
