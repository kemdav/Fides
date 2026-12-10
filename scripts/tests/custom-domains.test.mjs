// database checks for custom domain routing.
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

const ACTOR = (await user("domain-admin")).id;

async function tenant(plan = "business") {
  const owner = await user("domain-owner");
  const mark = randomUUID().slice(0, 8);
  const app = await must(service.from("account_applications").insert({
    reference_code: `FID-DOM-${mark}`,
    user_id: owner.id,
    full_name: "Domain Owner",
    email: owner.email,
    plan_code: plan,
    terms_accepted_at: new Date().toISOString(),
    consent_accepted_at: new Date().toISOString(),
  }).select("id").single());
  created.applications.push(app.id);
  await must(service.from("application_businesses").insert({
    application_id: app.id,
    business_name: `Domain Test ${mark}`,
    business_type: "Salon",
    established_year: 2020,
    street_address: "1 Test Street",
    city: "Cebu City",
    province: "Cebu",
    zip_code: "6000",
  }));
  const tenantId = await must(service.rpc("approve_application", {
    p_application_id: app.id, p_actor_id: ACTOR, p_actor_name: "Domain Admin", p_slug_base: `domain-test-${mark}`, p_trial_days: 30,
  }));
  created.tenants.push(tenantId);
  const [row] = await must(service.from("tenants").select("slug").eq("id", tenantId));
  return { tenantId, slug: row.slug };
}

const domain = () => `www.shop-${randomUUID().slice(0, 8)}.example.com`;
const connect = (t, name, status = "active") =>
  service.from("tenant_settings").upsert({ tenant_id: t.tenantId, custom_domain: name, custom_domain_status: status }, { onConflict: "tenant_id" });
const lookup = (host, client = service) => client.rpc("tenant_slug_for_domain", { p_host: host });
const settings = async (t) => (await must(service.from("tenant_settings").select("custom_domain, custom_domain_status").eq("tenant_id", t.tenantId)))[0];

after(async () => {
  await service.from("admin_activity_log").delete().in("application_id", created.applications);
  await service.from("account_applications").delete().in("id", created.applications);
  await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("only a verified domain resolves, in any letter case", async () => {
  const t = await tenant();
  const name = domain();
  await must(connect(t, name.toUpperCase(), "pending_dns"));
  assert.equal(await must(lookup(name)), null, "not verified yet");
  await must(service.from("tenant_settings").update({ custom_domain_status: "active" }).eq("tenant_id", t.tenantId));
  assert.equal((await settings(t)).custom_domain, name, "stored lower case");
  assert.equal(await must(lookup(name.toUpperCase())), t.slug);
});

test("browsers cannot call the lookup", async () => {
  assert.ok((await lookup("www.example.com", anon)).error);
});

test("changing the domain needs a new dns check", async () => {
  const t = await tenant();
  const first = domain();
  await must(connect(t, first));
  assert.equal(await must(lookup(first)), t.slug);

  const second = domain();
  await must(service.from("tenant_settings").update({ custom_domain: second }).eq("tenant_id", t.tenantId));
  assert.deepEqual(await settings(t), { custom_domain: second, custom_domain_status: "pending_verification" });
  assert.equal(await must(lookup(second)), null);
  assert.equal(await must(lookup(first)), null);

  // the dns check sets the domain and its status together, so that is kept
  await must(connect(t, second, "active"));
  assert.equal(await must(lookup(second)), t.slug);
});

test("two businesses cannot both be verified for one domain", async () => {
  const [a, b] = [await tenant(), await tenant()];
  const name = domain();
  await must(connect(a, name));
  await must(connect(b, name, "pending_dns"));
  const { error } = await connect(b, name, "active");
  assert.equal(error?.code, "23505");
  assert.equal(await must(lookup(name)), a.slug);
});

test("a plan without custom domains or an inactive business does not resolve", async () => {
  const basic = await tenant("basic");
  const name = domain();
  await must(connect(basic, name));
  assert.equal(await must(lookup(name)), null, "basic plan");

  const t = await tenant();
  const other = domain();
  await must(connect(t, other));
  await must(service.from("tenants").update({ status: "archived" }).eq("id", t.tenantId));
  assert.equal(await must(lookup(other)), null, "archived business");
});
