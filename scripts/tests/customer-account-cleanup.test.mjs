// database checks for the erasure ledger replay and for removing customer sign-in accounts.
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

async function user(prefix, role = "customer") {
  const email = `${prefix}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(error, null);
  created.users.push(data.user.id);
  await must(service.from("profiles").upsert({ id: data.user.id, email, full_name: prefix, role, tenant_id: null }));
  return { id: data.user.id, email, password };
}

const ACTOR = (await user("clean-admin")).id;

async function business() {
  const owner = await user("clean-owner", "owner");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({ reference_code: `FID-CLEAN-${mark}`, user_id: owner.id, full_name: "Clean Owner", email: owner.email, plan_code: "business", terms_accepted_at: now, consent_accepted_at: now })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Cleanup Test ${mark}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", { p_application_id: app.id, p_actor_id: ACTOR, p_actor_name: "Cleanup Admin", p_slug_base: `clean-${mark}`, p_trial_days: 30 })
  );
  created.tenants.push(tenantId);
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);
  return { tenantId, ownerId: owner.id, owner: client };
}

// registration links a customer record and adds a customer membership, so the tests do the same
async function linkCustomer(tenantId, profileId, fields) {
  const customer = await must(service.from("customers").insert({ tenant_id: tenantId, profile_id: profileId, ...fields }).select("id").single());
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: profileId, role: "customer" }));
  return customer;
}

const customerMemberships = async (profileId) => must(service.from("tenant_memberships").select("tenant_id").eq("profile_id", profileId).eq("role", "customer"));

async function upcoming(tenantId, customerId) {
  const staff = await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Cleanup Stylist", active: true }).select("id").single());
  const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  return must(
    service
      .from("appointments")
      .insert({ tenant_id: tenantId, staff_id: staff.id, customer_id: customerId, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 3600000).toISOString(), timezone: "Asia/Manila", status: "confirmed", source: "walk_in" })
      .select("id")
      .single()
  );
}

after(async () => {
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("the ledger bucket is private", async () => {
  const { data: bucket, error } = await service.storage.getBucket("privacy-ledger");
  assert.equal(error, null);
  assert.equal(bucket.public, false);
  const listed = await anon.storage.from("privacy-ledger").list("");
  assert.ok(listed.error || listed.data.length === 0, "visitors must not read the ledger");
});

test("a manager's erasure queues the unlinked account and waits for the ledger", async () => {
  const biz = await business();
  const account = await user("clean-linked");
  const customer = await linkCustomer(biz.tenantId, account.id, { full_name: "Linked Customer", email: account.email });

  const summary = await must(biz.owner.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id }));
  assert.ok(!JSON.stringify(summary).includes(account.id), "the answer to the browser never carries the account id");

  const [log] = await must(service.from("customer_privacy_log").select("id, kind, ledgered_at, summary, unlinked_profile_id").eq("customer_id", customer.id));
  assert.equal(log.kind, "erasure");
  assert.equal(log.ledgered_at, null);
  assert.equal(log.unlinked_profile_id, account.id);
  assert.ok(!JSON.stringify(log.summary).includes(account.id), "the summary must not keep the account id");
  assert.deepEqual(await customerMemberships(account.id), [], "the customer membership at that business goes too");

  // the account has no business left, so the cleanup queue lists it
  assert.equal(await must(service.rpc("customer_account_orphaned", { p_profile: account.id })), true);
  const queue = await must(service.rpc("pending_account_cleanups", { p_limit: 500 }));
  assert.ok(queue.some((row) => row.log_id === log.id && row.profile_id === account.id));
  assert.ok((await anon.rpc("pending_account_cleanups", {})).error, "visitors cannot read the queue");
  assert.ok((await biz.owner.rpc("pending_account_cleanups", {})).error, "managers cannot read the queue");
});

test("replaying the ledger erases again, even with upcoming bookings, and only for trusted callers", async () => {
  const biz = await business();
  const customer = await must(service.from("customers").insert({ tenant_id: biz.tenantId, full_name: "Restored Customer", email: "restored@example.test", phone: "09170001111" }).select("id").single());
  await upcoming(biz.tenantId, customer.id);

  // as if a backup brought the customer back
  const denied = await biz.owner.rpc("replay_customer_erasure", { p_tenant_id: biz.tenantId, p_customer_id: customer.id });
  assert.ok(denied.error, "managers cannot call the replay");
  assert.ok((await anon.rpc("replay_customer_erasure", { p_tenant_id: biz.tenantId, p_customer_id: customer.id })).error);

  const summary = await must(service.rpc("replay_customer_erasure", { p_tenant_id: biz.tenantId, p_customer_id: customer.id }));
  assert.ok(summary, "the customer was erased");
  const record = await must(service.from("customers").select("full_name, email, phone, erased_at").eq("id", customer.id).single());
  assert.deepEqual([record.full_name, record.email, record.phone], ["Erased customer", null, null]);
  assert.ok(record.erased_at);

  // a replay needs no new ledger entry, and running it again does nothing
  const [log] = await must(service.from("customer_privacy_log").select("ledgered_at").eq("customer_id", customer.id));
  assert.ok(log.ledgered_at);
  assert.equal(await must(service.rpc("replay_customer_erasure", { p_tenant_id: biz.tenantId, p_customer_id: customer.id })), null);
  assert.equal(await must(service.rpc("replay_customer_erasure", { p_tenant_id: biz.tenantId, p_customer_id: randomUUID() })), null);
});

test("only plain customer accounts can ever be removed", async () => {
  const biz = await business();
  const lonely = await user("clean-lonely");
  const linked = await user("clean-has-business");
  const staff = await user("clean-staff", "staff");
  const applicant = await user("clean-applicant");
  const seeded = await user("clean-seeded");
  const mixed = await user("clean-mixed");
  await linkCustomer(biz.tenantId, linked.id, { full_name: "Has A Business" });
  // older and seeded customers carry their business on the profile too
  await must(service.from("profiles").update({ tenant_id: biz.tenantId }).eq("id", seeded.id));
  await linkCustomer(biz.tenantId, seeded.id, { full_name: "Seeded Customer" });
  // a customer at one business who works at another is staff there
  await linkCustomer(biz.tenantId, mixed.id, { full_name: "Mixed Account" });
  const elsewhere = await business();
  await must(service.from("tenant_memberships").insert({ tenant_id: elsewhere.tenantId, profile_id: mixed.id, role: "staff" }));
  await must(service.from("tenant_memberships").insert({ tenant_id: biz.tenantId, profile_id: staff.id, role: "receptionist" }));
  const now = new Date().toISOString();
  const app = await must(
    service.from("account_applications").insert({ reference_code: `FID-CLEAN-${randomUUID().slice(0, 8)}`, user_id: applicant.id, full_name: "Applicant", email: applicant.email, plan_code: "business", terms_accepted_at: now, consent_accepted_at: now }).select("id").single()
  );
  created.applications.push(app.id);

  const deletable = async (id) => must(service.rpc("customer_account_deletable", { p_profile: id }));
  const orphaned = async (id) => must(service.rpc("customer_account_orphaned", { p_profile: id }));
  assert.deepEqual([await deletable(lonely.id), await orphaned(lonely.id)], [true, true]);
  // still linked to a business: removable in principle, but not orphaned
  assert.deepEqual([await deletable(linked.id), await orphaned(linked.id)], [true, false]);
  assert.deepEqual([await deletable(seeded.id), await orphaned(seeded.id)], [true, false]);
  // staff, owners, applicants and anyone with a working role somewhere are never removable
  for (const id of [staff.id, applicant.id, biz.ownerId, mixed.id]) assert.deepEqual([await deletable(id), await orphaned(id)], [false, false]);
  assert.ok((await anon.rpc("customer_account_orphaned", { p_profile: lonely.id })).error, "visitors cannot probe accounts");

  // an account nobody erased is never queued, however old it is
  const queue = await must(service.rpc("pending_account_cleanups", { p_limit: 500 }));
  assert.ok(!queue.some((row) => row.profile_id === lonely.id));
});

test("deleting your own account erases you at every business or at none", async () => {
  const first = await business();
  const second = await business();
  const account = await user("clean-self");
  const a = await linkCustomer(first.tenantId, account.id, { full_name: "Self One", email: account.email, phone: "09171110000" });
  const b = await linkCustomer(second.tenantId, account.id, { full_name: "Self Two", email: account.email });
  const booking = await upcoming(second.tenantId, b.id);

  // an upcoming booking at one business stops the whole thing
  const blocked = await service.rpc("erase_own_customer_data", { p_profile: account.id });
  assert.match(blocked.error?.message ?? "", /UPCOMING/);
  assert.deepEqual((await must(service.from("customers").select("full_name").in("id", [a.id, b.id]).order("full_name"))).map((row) => row.full_name), ["Self One", "Self Two"]);

  await must(service.from("appointments").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", booking.id));
  assert.equal(await must(service.rpc("erase_own_customer_data", { p_profile: account.id })), 2);
  const rows = await must(service.from("customers").select("full_name, email, profile_id").in("id", [a.id, b.id]));
  assert.deepEqual(rows.map((row) => [row.full_name, row.email, row.profile_id]), [["Erased customer", null, null], ["Erased customer", null, null]]);
  assert.deepEqual(await customerMemberships(account.id), []);
  assert.equal(await must(service.rpc("customer_account_orphaned", { p_profile: account.id })), true);

  // staff, owners and users who cannot call it are turned away
  assert.match((await service.rpc("erase_own_customer_data", { p_profile: first.ownerId })).error?.message ?? "", /NOT_ELIGIBLE/);
  assert.ok((await first.owner.rpc("erase_own_customer_data", { p_profile: account.id })).error);
  assert.ok((await anon.rpc("erase_own_customer_data", { p_profile: account.id })).error);
});
