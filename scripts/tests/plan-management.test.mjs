// database checks for plan management and plan limits.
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
const created = { users: [], applications: [], tenants: [], codes: [] };
const mark = randomUUID().slice(0, 8);
const ACTOR_NAME = `Plan Mgmt ${mark}`;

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

const ACTOR = (await user("planmgmt-admin")).id;

const save = (over, client = service) =>
  client.rpc("save_plan", {
    p_code: null,
    p_new_code: `qa-${mark}`,
    p_name: `QA Plan ${mark}`,
    p_price_cents: 10000,
    p_eyebrow: "QA",
    p_description: "Test plan",
    p_features: ["One"],
    p_staff_limit: 1,
    p_branch_limit: 1,
    p_appointment_limit: 2,
    p_custom_domain: false,
    p_commissions: false,
    p_inventory: false,
    p_actor_id: ACTOR,
    p_actor_name: ACTOR_NAME,
    ...over,
  });

async function business(planCode) {
  const owner = await user("planmgmt-owner");
  const tag = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({ reference_code: `FID-PM-${tag}`, user_id: owner.id, full_name: "Pm Owner", email: owner.email, plan_code: planCode, terms_accepted_at: now, consent_accepted_at: now })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Plan Mgmt ${tag}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", { p_application_id: app.id, p_actor_id: ACTOR, p_actor_name: ACTOR_NAME, p_slug_base: `planmgmt-${tag}`, p_trial_days: 30 })
  );
  created.tenants.push(tenantId);
  return tenantId;
}

after(async () => {
  for (const id of created.tenants) {
    await service.from("appointments").delete().eq("tenant_id", id);
    await service.from("staff_members").delete().eq("tenant_id", id);
  }
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  if (created.codes.length) await service.from("subscription_tiers").delete().in("code", created.codes);
  await service.from("admin_activity_log").delete().eq("actor", ACTOR_NAME);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("only the server can change plans or ask about a business's limits", async () => {
  const someone = await user("planmgmt-visitor");
  const signedIn = createClient(url, publishable, options);
  assert.equal((await signedIn.auth.signInWithPassword({ email: someone.email, password: someone.password })).error, null);
  for (const client of [anon, signedIn]) {
    assert.ok((await save({}, client)).error);
    assert.ok((await client.rpc("set_plan_active", { p_code: "basic", p_active: false, p_actor_id: ACTOR, p_actor_name: ACTOR_NAME })).error);
    assert.ok((await client.rpc("tenant_can_book_online", { p_tenant_id: randomUUID() })).error);
    assert.ok((await client.rpc("tenant_has_feature", { p_tenant_id: randomUUID(), p_feature: "reports_commissions" })).error);
  }
});

test("a plan is saved with its limits and logged, and names stay unique", async () => {
  const saved = await must(save({}));
  created.codes.push(saved.code);
  assert.deepEqual(saved, { code: `qa-${mark}`, old_price_cents: null });

  const [tier] = await must(service.from("subscription_tiers").select("id, price_cents, active").eq("code", saved.code));
  assert.equal(tier.active, true);
  const limits = await must(service.from("tier_features").select("feature_key, enabled, limit_value").eq("tier_id", tier.id));
  const of = (key) => limits.find((row) => row.feature_key === key);
  assert.equal(of("appointments_per_month").limit_value, 2);
  assert.equal(of("reports_commissions").enabled, false);
  assert.equal(of("inventory").enabled, false);

  assert.equal((await save({ p_new_code: `qa-other-${mark}` })).error?.message, "NAME_TAKEN");
  const edited = await must(save({ p_code: saved.code, p_new_code: null, p_price_cents: 12000, p_appointment_limit: 2 }));
  assert.equal(edited.old_price_cents, 10000);
  const log = await must(service.from("admin_activity_log").select("action, category").eq("actor", ACTOR_NAME).order("created_at"));
  assert.deepEqual(log.map((row) => row.action), ["Tier created", "Tier updated"]);
  assert.ok(log.every((row) => row.category === "pricing"));
});

test("a business gets its plan's limits and features", async () => {
  const code = `qa-${mark}`;
  const tenantId = await business(code);
  assert.equal(await must(service.rpc("tenant_has_feature", { p_tenant_id: tenantId, p_feature: "reports_commissions" })), false);
  assert.equal(await must(service.rpc("tenant_has_feature", { p_tenant_id: tenantId, p_feature: "inventory" })), false);

  // one staff seat
  const staff = await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "First" }).select("id").single());
  const second = await service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Second" });
  assert.equal(second.error?.message, "No staff seats are available.");
  const inactive = await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Resting", active: false }).select("id").single());
  assert.equal((await service.from("staff_members").update({ active: true }).eq("id", inactive.id)).error?.message, "No staff seats are available.");

  // two bookings a month: online stops there, staff-entered ones do not
  let hour = 8;
  const book = (source) => {
    hour += 1;
    const at = `2026-03-10T${String(hour).padStart(2, "0")}`;
    return service.from("appointments").insert({ tenant_id: tenantId, staff_id: staff.id, source, status: "confirmed", starts_at: `${at}:00:00+08:00`, ends_at: `${at}:30:00+08:00`, total_cents: 100 });
  };
  await must(book("online"));
  await must(book("walk_in"));
  assert.equal((await book("online")).error?.message, "ONLINE_BOOKING_LIMIT");
  await must(book("phone"));
  await must(book("walk_in"));
  assert.equal(await must(service.rpc("tenant_appointments_in_month", { p_tenant_id: tenantId, p_at: "2026-03-20T00:00:00+08:00" })), 4);
  assert.equal(await must(service.rpc("tenant_can_book_online", { p_tenant_id: tenantId, p_at: "2026-04-02T00:00:00+08:00" })), true);

  // unlimited once the plan says so
  await must(save({ p_code: code, p_new_code: null, p_price_cents: 12000, p_appointment_limit: null, p_staff_limit: null }));
  await must(book("online"));
  await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Third" }));
});

// the "last plan" refusal is not tested here: it would archive the shared plans other test files are using
test("an archived plan is hidden from the public until restored", async () => {
  const set = (active) => service.rpc("set_plan_active", { p_code: `qa-${mark}`, p_active: active, p_actor_id: ACTOR, p_actor_name: ACTOR_NAME });
  const offered = async () => (await must(anon.from("subscription_tiers").select("code"))).some((tier) => tier.code === `qa-${mark}`);
  await must(set(false));
  assert.equal(await offered(), false);
  await must(set(true));
  assert.equal(await offered(), true);
});
