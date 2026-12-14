import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname), "use the local Supabase stack");
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const admin = createClient(url, secret, options);
let tenantId;
let tenantSlug;

before(async () => {
  const mark = randomUUID().slice(0, 8);
  tenantSlug = `reg-test-${mark}`;
  const tenant = await admin.from("tenants").insert({ name: "Registration Test", slug: tenantSlug, status: "active" }).select("id").single();
  assert.equal(tenant.error, null, tenant.error?.message);
  tenantId = tenant.data.id;
  const settings = await admin.from("tenant_settings").insert({ tenant_id: tenantId, display_name: "Registration Test", is_published: true });
  assert.equal(settings.error, null, settings.error?.message);
});

after(async () => {
  if (tenantId) await admin.from("tenants").delete().eq("id", tenantId);
});

test("verified signup links the same guest record and leaves phone-only records unlinked", async (t) => {
  const email = `registration-${randomUUID()}@example.com`;
  const password = `Test!${randomUUID()}`;
  const phone = "+639171230456";
  const guestId = randomUUID();
  const sameEmailId = randomUUID();
  const phoneOnlyId = randomUUID();

  assert.equal((await admin.from("customers").insert([
    { id: guestId, tenant_id: tenantId, full_name: "Returning Guest", email: email.toUpperCase(), phone: "0917 123 0456" },
    { id: sameEmailId, tenant_id: tenantId, full_name: "Shared Email", email, phone: "+639171230457" },
    { id: phoneOnlyId, tenant_id: tenantId, full_name: "Different Guest", phone },
  ])).error, null);
  t.after(async () => {
    assert.equal((await admin.from("customers").delete().in("id", [guestId, sameEmailId, phoneOnlyId])).error, null);
  });

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "customer", customer_signup_slug: tenantSlug },
    user_metadata: { full_name: "Returning Guest", phone },
  });
  assert.equal(error, null);
  t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(data.user.id)).error, null); });

  const customer = createClient(url, publishable, options);
  assert.equal((await customer.auth.signInWithPassword({ email, password })).error, null);
  const own = await customer.from("customers").select("id").eq("tenant_id", tenantId);
  assert.equal(own.error, null);
  assert.deepEqual(own.data, [{ id: guestId }]);
  const untouched = await admin.from("customers").select("profile_id").eq("id", phoneOnlyId).single();
  assert.equal(untouched.error, null);
  assert.equal(untouched.data.profile_id, null);

  const duplicate = await admin.auth.admin.createUser({
    email,
    password: `Changed!${randomUUID()}`,
    email_confirm: true,
    app_metadata: { role: "customer", customer_signup_slug: tenantSlug },
  });
  assert.ok(["email_exists", "user_already_exists"].includes(duplicate.error?.code));
  assert.equal((await customer.auth.signInWithPassword({ email, password })).error, null);
});

test("public signup metadata cannot claim a guest record", async (t) => {
  const email = `registration-${randomUUID()}@example.com`;
  const guestId = randomUUID();
  assert.equal((await admin.from("customers").insert({
    id: guestId, tenant_id: tenantId, full_name: "Unlinked Guest", email,
  })).error, null);
  t.after(async () => { assert.equal((await admin.from("customers").delete().eq("id", guestId)).error, null); });

  const client = createClient(url, publishable, options);
  const { data, error } = await client.auth.signUp({
    email,
    password: `Test!${randomUUID()}`,
    options: { data: { role: "customer", customer_signup_slug: tenantSlug } },
  });
  assert.equal(error, null);
  t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(data.user.id)).error, null); });

  const guest = await admin.from("customers").select("profile_id").eq("id", guestId).single();
  assert.equal(guest.error, null);
  assert.equal(guest.data.profile_id, null);
});

test("an offline or missing storefront cannot leave a customer account behind", async (t) => {
  const email = `registration-${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: `Test!${randomUUID()}`,
    email_confirm: true,
    app_metadata: { role: "customer", customer_signup_slug: "missing-storefront" },
    user_metadata: { full_name: "New Guest" },
  });
  if (data?.user) t.after(async () => { await admin.auth.admin.deleteUser(data.user.id); });
  assert.ok(error);
  const profiles = await admin.from("profiles").select("id").eq("email", email);
  assert.equal(profiles.error, null);
  assert.deepEqual(profiles.data, []);
});
