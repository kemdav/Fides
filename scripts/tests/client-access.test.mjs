// database checks for what the public key and signed-in users must never be able to do.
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

let tenantId;
let ownerAccount;
let staffAccount;
let applicationId;
let subscriptionId;

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

async function signIn(email, password) {
  const client = createClient(url, publishable, options);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  assert.equal(error, null, `sign in ${email}`);
  return { client, id: data.user.id };
}

before(async () => {
  const mark = randomUUID().slice(0, 8);
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 86400000);

  const ownerEmail = `client-access-owner-${mark}@example.test`;
  const ownerPassword = `Aa1!${randomUUID()}`;
  const ownerUser = await service.auth.admin.createUser({ email: ownerEmail, password: ownerPassword, email_confirm: true });
  assert.equal(ownerUser.error, null);

  const staffEmail = `client-access-staff-${mark}@example.test`;
  const staffPassword = `Aa1!${randomUUID()}`;
  const staffUser = await service.auth.admin.createUser({ email: staffEmail, password: staffPassword, email_confirm: true });
  assert.equal(staffUser.error, null);

  const tenant = await must(service.from("tenants").insert({ name: `Client Access ${mark}`, slug: `client-access-${mark}`, status: "active" }).select("id").single());
  tenantId = tenant.id;

  await must(service.from("profiles").upsert([
    { id: ownerUser.data.user.id, email: ownerEmail, full_name: "Client Access Owner", role: "owner", tenant_id: tenantId },
    { id: staffUser.data.user.id, email: staffEmail, full_name: "Client Access Staff", role: "staff", tenant_id: tenantId },
  ]));
  await must(service.from("tenant_memberships").insert([
    { tenant_id: tenantId, profile_id: ownerUser.data.user.id, role: "owner" },
    { tenant_id: tenantId, profile_id: staffUser.data.user.id, role: "staff" },
  ]));

  const tier = await must(service.from("subscription_tiers").select("id").eq("code", "business").single());
  const sub = await must(
    service
      .from("subscriptions")
      .insert({
        tenant_id: tenantId,
        tier_id: tier.id,
        status: "active",
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
      })
      .select("id")
      .single()
  );
  subscriptionId = sub.id;

  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-CLI-${mark}`,
        user_id: ownerUser.data.user.id,
        full_name: "Client Access Owner",
        email: ownerEmail,
        status: "approved",
        plan_code: "business",
        terms_accepted_at: now.toISOString(),
        consent_accepted_at: now.toISOString(),
        tenant_id: tenantId,
      })
      .select("id")
      .single()
  );
  applicationId = app.id;

  ownerAccount = { id: ownerUser.data.user.id, email: ownerEmail, password: ownerPassword };
  staffAccount = { id: staffUser.data.user.id, email: staffEmail, password: staffPassword };
});

after(async () => {
  if (applicationId) await service.from("account_applications").delete().eq("id", applicationId);
  if (subscriptionId) await service.from("subscriptions").delete().eq("id", subscriptionId);
  if (tenantId) await service.from("tenants").delete().eq("id", tenantId);
  if (ownerAccount) await service.auth.admin.deleteUser(ownerAccount.id);
  if (staffAccount) await service.auth.admin.deleteUser(staffAccount.id);
});

const SERVER_ONLY = ["account_applications", "application_identities", "application_businesses", "admin_activity_log", "subscription_plans"];

test("the public key cannot read or write server-only tables", async () => {
  const owner = await signIn(ownerAccount.email, ownerAccount.password);
  for (const client of [anon, owner.client]) {
    for (const table of SERVER_ONLY) {
      assert.ok((await client.from(table).select("*").limit(1)).error, `read ${table}`);
    }
    assert.ok((await client.from("admin_activity_log").insert({ business_name: "x", action: "x", category: "account" })).error);
    assert.ok((await client.from("account_applications").update({ status: "approved" }).eq("tenant_id", tenantId)).error);
  }
  // the server still can
  assert.equal((await service.from("account_applications").select("id").limit(1)).error, null);
});

test("users cannot change their own role or tenant, but can still edit their name", async () => {
  const { client, id } = await signIn(ownerAccount.email, ownerAccount.password);
  assert.ok((await client.from("profiles").update({ role: "admin" }).eq("id", id)).error);
  assert.ok((await client.from("profiles").update({ tenant_id: tenantId }).eq("id", id)).error);
  const { data } = await service.from("profiles").select("full_name").eq("id", id).single();
  assert.equal((await client.from("profiles").update({ full_name: data.full_name }).eq("id", id)).error, null);
});

test("staff cannot add themselves as an owner", async () => {
  const { client, id } = await signIn(staffAccount.email, staffAccount.password);
  const insert = await client.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: id, role: "owner" });
  assert.ok(insert.error);
});

test("an owner cannot change their business status or give themselves a plan", async () => {
  const { client } = await signIn(ownerAccount.email, ownerAccount.password);
  assert.ok((await client.from("tenants").update({ status: "suspended" }).eq("id", tenantId)).error);
  assert.ok((await client.from("subscriptions").update({ status: "active" }).eq("tenant_id", tenantId)).error);
  assert.ok((await client.from("subscriptions").update({ current_period_end: "2099-01-01" }).eq("tenant_id", tenantId)).error);
  // the preferences the billing screen saves still work
  assert.equal((await client.from("subscriptions").update({ renewal_reminders_enabled: true }).eq("tenant_id", tenantId)).error, null);
});

test("server-only functions cannot be called by clients", async () => {
  const owner = await signIn(ownerAccount.email, ownerAccount.password);
  for (const client of [anon, owner.client]) {
    const call = await client.rpc("reserve_staff_email_change", { p_profile_id: owner.id });
    assert.equal(call.error?.code, "42501");
  }
});

test("signed-in users can still list their storage folders", async () => {
  const { client } = await signIn(ownerAccount.email, ownerAccount.password);
  for (const bucket of ["tenant-assets", "subscription-receipts", "application-documents"]) {
    assert.equal((await client.storage.from(bucket).list(tenantId)).error, null, bucket);
  }
});

test("applicants can look up only their own application id", async () => {
  const { client } = await signIn(ownerAccount.email, ownerAccount.password);
  const own = await client.from("account_applications").select("id, user_id");
  assert.equal(own.error, null);
  assert.ok(own.data.length <= 1);
  assert.ok((await client.from("account_applications").select("email")).error);
});
