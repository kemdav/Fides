// database checks for admin plan changes.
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

// the activity log points at a real account
const ACTOR = (await user("plan-admin")).id;

async function tenant(plan = "business") {
  const owner = await user("plan-owner");
  const mark = randomUUID().slice(0, 8);
  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-PLAN-${mark}`,
        user_id: owner.id,
        full_name: "Plan Owner",
        email: owner.email,
        plan_code: plan,
        terms_accepted_at: new Date().toISOString(),
        consent_accepted_at: new Date().toISOString(),
      })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Plan Test ${mark}`,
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
      p_actor_name: "Plan Admin",
      p_slug_base: `plan-test-${mark}`,
      p_trial_days: 30,
    })
  );
  created.tenants.push(tenantId);
  return { id: app.id, tenantId, owner };
}

const change = (id, code, client = service) =>
  client.rpc("change_tenant_plan", { p_application_id: id, p_tier_code: code, p_actor_id: ACTOR, p_actor_name: "Plan Admin", p_reason: "agreed with the owner" });

async function state(t) {
  const [subscription] = await must(
    service.from("subscriptions").select("tier_id, scheduled_tier_id, admin_scheduled_tier_id, admin_scheduled_at").eq("tenant_id", t.tenantId)
  );
  const tiers = await must(service.from("subscription_tiers").select("id, code"));
  const code = (id) => tiers.find((tier) => tier.id === id)?.code ?? null;
  const [app] = await must(service.from("account_applications").select("plan_code").eq("id", t.id));
  return {
    plan: code(subscription.tier_id),
    application: app.plan_code,
    scheduled: code(subscription.admin_scheduled_tier_id),
    shown: code(subscription.scheduled_tier_id),
  };
}

const endTrial = (t) =>
  must(
    service
      .from("subscriptions")
      .update({ status: "active", current_period_start: new Date().toISOString(), current_period_end: new Date(Date.now() + 20 * 86_400_000).toISOString() })
      .eq("tenant_id", t.tenantId)
  );

after(async () => {
  await service.from("admin_activity_log").delete().in("application_id", created.applications);
  await service.from("account_applications").delete().in("id", created.applications);
  await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("clients cannot change plans or run the scheduled job", async () => {
  const t = await tenant();
  assert.ok((await change(t.id, "enterprise", anon)).error);
  assert.ok((await anon.rpc("apply_due_plan_changes")).error);
});

test("during the trial both upgrades and downgrades apply at once", async () => {
  const t = await tenant();
  assert.equal(await must(change(t.id, "enterprise")), "applied");
  assert.equal(await must(change(t.id, "basic")), "applied");
  assert.deepEqual(await state(t), { plan: "basic", application: "basic", scheduled: null, shown: null });
  assert.equal((await change(t.id, "basic")).error?.message, "PLAN_UNCHANGED");
  assert.equal((await change(t.id, "nope")).error?.message, "PLAN_UNAVAILABLE");
});

test("on a paid period an upgrade is immediate and a downgrade waits for renewal", async () => {
  const t = await tenant();
  await endTrial(t);
  assert.equal(await must(change(t.id, "enterprise")), "applied");
  assert.equal(await must(change(t.id, "basic")), "scheduled");
  assert.deepEqual(await state(t), { plan: "enterprise", application: "enterprise", scheduled: "basic", shown: "basic" });

  await must(service.rpc("apply_due_plan_changes"));
  assert.equal((await state(t)).plan, "enterprise", "not due yet");

  await must(service.from("subscriptions").update({ admin_scheduled_at: new Date(Date.now() - 1000).toISOString() }).eq("tenant_id", t.tenantId));
  assert.ok((await must(service.rpc("apply_due_plan_changes"))) >= 1);
  assert.deepEqual(await state(t), { plan: "basic", application: "basic", scheduled: null, shown: null });
});

test("choosing the current plan withdraws a scheduled downgrade", async () => {
  const t = await tenant();
  await endTrial(t);
  assert.equal(await must(change(t.id, "basic")), "scheduled");
  assert.equal(await must(change(t.id, "business")), "cancelled");
  assert.deepEqual(await state(t), { plan: "business", application: "business", scheduled: null, shown: null });
});

test("an owner cannot use the scheduled columns to give themselves a plan", async () => {
  const t = await tenant("basic");
  await endTrial(t);
  const owner = createClient(url, publishable, options);
  assert.equal((await owner.auth.signInWithPassword({ email: t.owner.email, password: t.owner.password })).error, null);
  const enterprise = (await must(service.from("subscription_tiers").select("id").eq("code", "enterprise").single())).id;
  const past = new Date(Date.now() - 1000).toISOString();

  assert.ok((await owner.from("subscriptions").update({ admin_scheduled_tier_id: enterprise, admin_scheduled_at: past }).eq("tenant_id", t.tenantId)).error);
  // the owner may still request a change for billing to handle, but the job ignores it
  await owner.from("subscriptions").update({ scheduled_tier_id: enterprise, scheduled_change_effective_at: past }).eq("tenant_id", t.tenantId);
  await must(service.rpc("apply_due_plan_changes"));
  assert.equal((await state(t)).plan, "basic");
});
