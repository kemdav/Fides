// database checks for the views behind the paged merchant lists.
// local stack only: supabase db reset && npm run test:db
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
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
const created = { users: [], applications: [], tenants: [] };
const VIEWS = ["customer_registry", "appointment_list"];

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function user(prefix) {
  const email = `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(error, null);
  created.users.push(data.user.id);
  return { id: data.user.id, email, password };
}

const ACTOR = (await user("mlist-admin")).id;

/** an approved business with one customer, and its owner signed in */
async function business() {
  const owner = await user("mlist-owner");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-MLIST-${mark}`,
        user_id: owner.id,
        full_name: "List Owner",
        email: owner.email,
        plan_code: "business",
        terms_accepted_at: now,
        consent_accepted_at: now,
      })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Merchant List ${mark}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", {
      p_application_id: app.id,
      p_actor_id: ACTOR,
      p_actor_name: "List Admin",
      p_slug_base: `mlist-${mark}`,
      p_trial_days: 30,
    })
  );
  created.tenants.push(tenantId);
  const customer = await must(service.from("customers").insert({ tenant_id: tenantId, full_name: `Customer ${mark}` }).select("id").single());
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);
  return { tenantId, customerId: customer.id, client };
}

after(async () => {
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("visitors cannot read the merchant list views", async () => {
  for (const view of VIEWS) assert.ok((await anon.from(view).select("*").limit(1)).error, `${view} must need a session`);
});

test("a business only sees its own customers", async () => {
  const first = await business();
  const second = await business();

  const mine = await must(first.client.from("customer_registry").select("id, tenant_id, total_visits, invite_status, notes_count"));
  assert.deepEqual(mine, [{ id: first.customerId, tenant_id: first.tenantId, total_visits: 0, invite_status: "invite_not_sent", notes_count: 0 }]);
  // asking for the other business by id returns nothing
  assert.deepEqual(await must(first.client.from("customer_registry").select("id").eq("tenant_id", second.tenantId)), []);
  assert.deepEqual(await must(first.client.from("appointment_list").select("id").eq("tenant_id", second.tenantId)), []);
});
