// database checks for billing: payments, invoices and the hourly job.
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
const NAME = `Billing ${randomUUID().slice(0, 8)}`;
const DAY = 86_400_000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const ahead = (days) => ago(-days);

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

const ACTOR = (await user("billing-admin")).id;

/** a business on the business plan, with an owner who can sign in */
async function business() {
  const owner = await user("billing-owner");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({ reference_code: `FID-BL-${mark}`, user_id: owner.id, full_name: "Billing Owner", email: owner.email, plan_code: "business", terms_accepted_at: now, consent_accepted_at: now })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `${NAME} ${mark}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", { p_application_id: app.id, p_actor_id: ACTOR, p_actor_name: NAME, p_slug_base: `billing-${mark}`, p_trial_days: 30 })
  );
  created.tenants.push(tenantId);
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);
  return { tenantId, applicationId: app.id, owner, client };
}

const subscriptionOf = async (tenantId) => (await must(service.from("subscriptions").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(1)))[0];
const invoiceOf = async (id) => (await must(service.from("subscription_invoices").select("*").eq("id", id).single()));
const accessOf = async (applicationId) => (await must(service.from("account_applications").select("status").eq("id", applicationId).single())).status;
const setSub = (tenantId, values) => must(service.from("subscriptions").update(values).eq("tenant_id", tenantId));
const issue = (tenantId, kind, start, end, due) =>
  must(service.rpc("issue_invoice", { p_tenant_id: tenantId, p_kind: kind, p_tier_id: null, p_start: start, p_end: end, p_due: due }));
const proof = (tenantId, invoiceId, cents) =>
  service.from("subscription_payment_submissions").insert({ tenant_id: tenantId, invoice_id: invoiceId, bank_transfer_reference: `REF-${randomUUID().slice(0, 6)}`, transfer_date: "2026-12-01", amount_cents: cents }).select("id").single();
const verify = (id, cents = null) => service.rpc("verify_payment", { p_submission_id: id, p_amount_cents: cents, p_actor_id: ACTOR, p_actor_name: NAME });
const job = () => must(service.rpc("run_billing"));

after(async () => {
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("only the server can run billing, and owners can no longer write invoices", async () => {
  const mine = await business();
  for (const client of [anon, mine.client]) {
    for (const [fn, args] of [
      ["run_billing", {}],
      ["issue_invoice", { p_tenant_id: mine.tenantId, p_kind: "renewal", p_tier_id: null, p_start: ago(0), p_end: ahead(30), p_due: ahead(7) }],
      ["verify_payment", { p_submission_id: randomUUID(), p_amount_cents: null, p_actor_id: ACTOR, p_actor_name: "x" }],
      ["request_reactivation", { p_tenant_id: mine.tenantId }],
    ]) {
      assert.ok((await client.rpc(fn, args)).error, `${fn} must be server only`);
    }
    for (const view of ["admin_invoice_list", "admin_payment_queue"]) assert.ok((await client.from(view).select("*").limit(1)).error, `${view} must be server only`);
  }
  const forged = await mine.client.from("subscription_invoices").insert({
    tenant_id: mine.tenantId, invoice_number: `INV-FORGED-${randomUUID().slice(0, 6)}`, invoice_kind: "renewal", tier_name: "Business",
    billing_period_start: ago(0), billing_period_end: ahead(30), due_at: ahead(7), subtotal_cents: 1, vat_cents: 0, total_cents: 1,
    billed_to_name: "x", billed_to_email: "x@example.test",
  });
  assert.ok(forged.error, "an owner must not create invoices");
});

test("only owners and admins read the business's invoices", async () => {
  const mine = await business();
  const invoiceId = await issue(mine.tenantId, "renewal", ago(0), ahead(30), ahead(7));
  const staff = await user("billing-staff");
  await must(service.from("tenant_memberships").insert({ tenant_id: mine.tenantId, profile_id: staff.id, role: "staff" }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: staff.email, password: staff.password })).error, null);

  const read = (who) => must(who.from("subscription_invoices").select("id").eq("tenant_id", mine.tenantId));
  assert.ok((await read(mine.client)).some((row) => row.id === invoiceId));
  assert.deepEqual(await read(client), []);
});

test("a proof must match an open invoice of the same business, and only one waits at a time", async () => {
  const [one, two] = [await business(), await business()];
  const id = await issue(one.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  const invoice = await invoiceOf(id);
  assert.equal(invoice.total_cents, 149900);
  assert.equal(invoice.subtotal_cents + invoice.vat_cents, invoice.total_cents);

  assert.equal((await proof(two.tenantId, id, 1000)).error?.message, "INVOICE_NOT_FOUND", "another business's invoice");
  assert.equal((await proof(one.tenantId, id, invoice.total_cents + 1)).error?.message, "AMOUNT_TOO_HIGH");
  await must(proof(one.tenantId, id, 50000));
  assert.equal((await proof(one.tenantId, id, 1000)).error?.message, "PROOF_PENDING");
});

test("verifying pays in parts, then in full, and starts the new period", async () => {
  const mine = await business();
  const before = await subscriptionOf(mine.tenantId);
  const start = before.current_period_end;
  const end = new Date(Date.parse(start) + 30 * DAY).toISOString();
  const id = await issue(mine.tenantId, "renewal", start, end, start);
  const total = (await invoiceOf(id)).total_cents;

  const first = await must(proof(mine.tenantId, id, 50000));
  assert.deepEqual((await must(verify(first.id))).paid_in_full, false);
  let invoice = await invoiceOf(id);
  assert.deepEqual([invoice.status, invoice.amount_paid_cents], ["unpaid", 50000]);
  assert.equal((await verify(first.id)).error?.message, "NOT_PENDING", "a proof is decided once");

  const second = await must(proof(mine.tenantId, id, total - 50000));
  assert.equal((await must(verify(second.id))).paid_in_full, true);
  invoice = await invoiceOf(id);
  assert.equal(invoice.status, "paid");
  assert.ok(invoice.paid_at);
  const after = await subscriptionOf(mine.tenantId);
  assert.equal(after.status, "active");
  assert.ok(Date.parse(after.current_period_end) > Date.parse(before.current_period_end), "the period moves forward");

  const log = await must(service.from("admin_activity_log").select("action, category").eq("application_id", mine.applicationId).eq("category", "billing").order("created_at"));
  assert.deepEqual(log.map((row) => row.action), ["Partial payment verified", "Payment verified"]);
});

test("the administrator can confirm a different amount, but not more than is owed", async () => {
  const mine = await business();
  const id = await issue(mine.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  const total = (await invoiceOf(id)).total_cents;
  const sent = await must(proof(mine.tenantId, id, total));
  assert.equal((await verify(sent.id, total + 1)).error?.message, "AMOUNT_INVALID");
  assert.equal((await must(verify(sent.id, total - 100))).paid_in_full, false);
  const row = await must(service.from("subscription_payment_submissions").select("amount_cents, verified_amount_cents").eq("id", sent.id).single());
  assert.deepEqual(row, { amount_cents: total, verified_amount_cents: total - 100 });
});

test("a rejected proof leaves the invoice open, with the reason for the owner", async () => {
  const mine = await business();
  const id = await issue(mine.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  const sent = await must(proof(mine.tenantId, id, 10000));
  await must(service.rpc("reject_payment", { p_submission_id: sent.id, p_reason: "The reference does not match.", p_actor_id: ACTOR, p_actor_name: NAME }));
  assert.equal((await invoiceOf(id)).status, "unpaid");
  const [row] = await must(mine.client.from("subscription_payment_submissions").select("status, reviewer_notes").eq("id", sent.id));
  assert.deepEqual(row, { status: "rejected", reviewer_notes: "The reference does not match." });
  await must(proof(mine.tenantId, id, 10000));
});

test("an invoice can be voided or given more time, but not once paid", async () => {
  const mine = await business();
  const late = await issue(mine.tenantId, "renewal", ago(40), ago(10), ago(2));
  await job();
  assert.equal((await invoiceOf(late)).status, "overdue");

  const later = ahead(5);
  await must(service.rpc("extend_invoice_due", { p_invoice_id: late, p_due: later, p_reason: "Agreed with the owner.", p_actor_id: ACTOR, p_actor_name: NAME }));
  assert.equal((await invoiceOf(late)).status, "unpaid");
  assert.equal((await service.rpc("extend_invoice_due", { p_invoice_id: late, p_due: ago(1), p_reason: "x", p_actor_id: ACTOR, p_actor_name: NAME })).error?.message, "DUE_NOT_LATER");

  const sent = await must(proof(mine.tenantId, late, 5000));
  await must(service.rpc("void_invoice", { p_invoice_id: late, p_reason: "Issued by mistake.", p_actor_id: ACTOR, p_actor_name: NAME }));
  assert.equal((await invoiceOf(late)).status, "void");
  assert.equal((await must(service.from("subscription_payment_submissions").select("status").eq("id", sent.id).single())).status, "rejected");
  assert.equal((await verify(sent.id)).error?.message, "NOT_PENDING");

  const partly = await issue(mine.tenantId, "renewal", ahead(60), ahead(90), ahead(60));
  const piece = await must(proof(mine.tenantId, partly, 10000));
  await must(verify(piece.id));
  assert.equal((await service.rpc("void_invoice", { p_invoice_id: partly, p_reason: "x", p_actor_id: ACTOR, p_actor_name: NAME })).error?.message, "HAS_PAYMENTS");
});

test("the job issues each renewal once, a week ahead", async () => {
  const mine = await business();
  await setSub(mine.tenantId, { status: "active", current_period_start: ago(23), current_period_end: ahead(6), trial_ends_at: null });
  await job();
  await job();
  const invoices = await must(service.from("subscription_invoices").select("invoice_kind, status, total_cents, billing_period_start, due_at").eq("tenant_id", mine.tenantId));
  assert.equal(invoices.length, 1, "run twice, issued once");
  assert.equal(invoices[0].invoice_kind, "renewal");
  assert.equal(Date.parse(invoices[0].due_at), Date.parse((await subscriptionOf(mine.tenantId)).current_period_end), "due when the period ends");

  const far = await business();
  await setSub(far.tenantId, { status: "active", current_period_start: ago(5), current_period_end: ahead(25), trial_ends_at: null });
  await job();
  assert.equal((await must(service.from("subscription_invoices").select("id").eq("tenant_id", far.tenantId))).length, 0, "not yet");
});

test("a plan change the owner scheduled starts with the next invoice", async () => {
  const mine = await business();
  const [enterprise] = await must(service.from("subscription_tiers").select("id, price_cents").eq("code", "enterprise"));
  await setSub(mine.tenantId, { status: "active", current_period_start: ago(24), current_period_end: ahead(5), trial_ends_at: null, scheduled_tier_id: enterprise.id });
  await job();
  const [invoice] = await must(service.from("subscription_invoices").select("id, tier_name, total_cents").eq("tenant_id", mine.tenantId));
  assert.equal(invoice.total_cents, enterprise.price_cents);
  const sent = await must(proof(mine.tenantId, invoice.id, invoice.total_cents));
  await must(verify(sent.id));
  const sub = await subscriptionOf(mine.tenantId);
  assert.equal(sub.tier_id, enterprise.id);
  assert.equal(sub.scheduled_tier_id, null);
  assert.equal((await must(service.from("account_applications").select("plan_code").eq("id", mine.applicationId).single())).plan_code, "enterprise");
});

test("trials end by becoming a paid plan or expiring", async () => {
  const stays = await business();
  await setSub(stays.tenantId, { status: "trialing", trial_ends_at: ahead(3), trial_conversion_scheduled: true });
  await job();
  const [activation] = await must(service.from("subscription_invoices").select("invoice_kind, due_at").eq("tenant_id", stays.tenantId));
  assert.equal(activation.invoice_kind, "activation");

  await setSub(stays.tenantId, { trial_ends_at: ago(1) });
  await job();
  assert.equal((await subscriptionOf(stays.tenantId)).status, "past_due", "waiting for the first payment");

  const leaves = await business();
  await setSub(leaves.tenantId, { status: "trialing", trial_ends_at: ago(1), trial_conversion_scheduled: false });
  await job();
  assert.equal((await subscriptionOf(leaves.tenantId)).status, "expired");
  assert.equal(await accessOf(leaves.applicationId), "approved", "a week of grace first");
  await setSub(leaves.tenantId, { trial_ends_at: ago(8) });
  await job();
  assert.equal(await accessOf(leaves.applicationId), "suspended");
});

test("a cancelled plan ends with its period and restricts the business", async () => {
  const mine = await business();
  await setSub(mine.tenantId, { status: "active", current_period_start: ago(31), current_period_end: ago(1), trial_ends_at: null, cancel_at_period_end: true });
  await job();
  const sub = await subscriptionOf(mine.tenantId);
  assert.equal(sub.status, "cancelled");
  assert.ok(sub.billing_restricted_at);
  assert.equal(await accessOf(mine.applicationId), "suspended");
  assert.equal((await must(service.from("subscription_invoices").select("id").eq("tenant_id", mine.tenantId).neq("status", "void"))).length, 0, "no renewal for a cancelled plan");

  const back = await must(service.rpc("request_reactivation", { p_tenant_id: mine.tenantId }));
  assert.equal((await must(service.rpc("request_reactivation", { p_tenant_id: mine.tenantId }))).invoice_id, back.invoice_id, "one open request");
  const sent = await must(proof(mine.tenantId, back.invoice_id, (await invoiceOf(back.invoice_id)).total_cents));
  await must(verify(sent.id));
  assert.equal((await subscriptionOf(mine.tenantId)).status, "active");
  assert.equal(await accessOf(mine.applicationId), "approved", "payment brings access back");
});

test("an invoice unpaid a week past its due date restricts the business, and paying lifts it", async () => {
  const mine = await business();
  await setSub(mine.tenantId, { status: "active", current_period_start: ago(40), current_period_end: ago(10), trial_ends_at: null });
  const id = await issue(mine.tenantId, "renewal", ago(10), ahead(20), ago(6));
  await job();
  assert.equal((await invoiceOf(id)).status, "overdue");
  assert.equal((await subscriptionOf(mine.tenantId)).status, "past_due");
  assert.equal(await accessOf(mine.applicationId), "approved", "inside the week");

  await must(service.from("subscription_invoices").update({ due_at: ago(8) }).eq("id", id));
  await job();
  assert.equal(await accessOf(mine.applicationId), "suspended");

  // reactivating by hand holds the job off for a week
  await must(service.rpc("set_account_access", { p_application_ids: [mine.applicationId], p_suspend: false, p_actor_id: ACTOR, p_actor_name: NAME, p_reason: "Agreed to wait." }));
  await job();
  assert.equal(await accessOf(mine.applicationId), "approved");
  assert.equal((await subscriptionOf(mine.tenantId)).billing_restricted_at, null);

  await must(service.from("subscriptions").update({ restriction_hold_until: null }).eq("tenant_id", mine.tenantId));
  await job();
  assert.equal(await accessOf(mine.applicationId), "suspended");
  const sent = await must(proof(mine.tenantId, id, (await invoiceOf(id)).total_cents));
  await must(verify(sent.id));
  assert.equal(await accessOf(mine.applicationId), "approved");
  assert.equal((await subscriptionOf(mine.tenantId)).status, "active");
});

test("a manual suspension is not lifted by a payment", async () => {
  const mine = await business();
  const id = await issue(mine.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  await must(service.rpc("set_account_access", { p_application_ids: [mine.applicationId], p_suspend: true, p_actor_id: ACTOR, p_actor_name: NAME, p_reason: "Chargeback dispute." }));
  const sent = await must(proof(mine.tenantId, id, (await invoiceOf(id)).total_cents));
  await must(verify(sent.id));
  assert.equal(await accessOf(mine.applicationId), "suspended");
});

const mailOf = async (tenantId) => await must(service.from("mail_outbox").select("kind, recipient, payload, status, attempts").eq("tenant_id", tenantId).order("created_at"));
const kindsOf = async (tenantId) => (await mailOf(tenantId)).map((row) => row.kind);

test("the mail outbox is server only", async () => {
  const mine = await business();
  for (const client of [anon, mine.client]) {
    assert.ok((await client.from("mail_outbox").select("id").limit(1)).error, "the table is not readable");
    assert.ok((await client.rpc("claim_mail", { p_limit: 5 })).error, "claim_mail must be server only");
    assert.ok((await client.rpc("enqueue_mail", { p_tenant_id: mine.tenantId, p_kind: "account_restored", p_key: randomUUID(), p_payload: {} })).error, "enqueue_mail must be server only");
  }
});

test("each decision queues one email for the owner, and a voided proof queues none", async () => {
  const mine = await business();
  const id = await issue(mine.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  assert.deepEqual(await kindsOf(mine.tenantId), ["invoice_issued"]);
  assert.equal((await mailOf(mine.tenantId))[0].recipient, mine.owner.email);

  const part = await must(proof(mine.tenantId, id, 50000));
  await must(verify(part.id));
  const second = await must(proof(mine.tenantId, id, 10000));
  await must(service.rpc("reject_payment", { p_submission_id: second.id, p_reason: "Wrong reference.", p_actor_id: ACTOR, p_actor_name: NAME }));
  const [, verified, rejected] = await mailOf(mine.tenantId);
  assert.equal(verified.kind, "payment_verified");
  assert.deepEqual([verified.payload.paid_in_full, verified.payload.verified_cents], [false, 50000]);
  assert.equal(verified.payload.balance_cents, (await invoiceOf(id)).total_cents - 50000);
  assert.deepEqual([rejected.kind, rejected.payload.reason], ["payment_rejected", "Wrong reference."]);

  const other = await issue(mine.tenantId, "renewal", ahead(60), ahead(90), ahead(60));
  await must(proof(mine.tenantId, other, 10000));
  await must(service.rpc("void_invoice", { p_invoice_id: other, p_reason: "Issued by mistake.", p_actor_id: ACTOR, p_actor_name: NAME }));
  assert.deepEqual(await kindsOf(mine.tenantId), ["invoice_issued", "payment_verified", "payment_rejected", "invoice_issued"]);
});

test("the owner is warned once before a restriction, told when it happens, and told when access returns", async () => {
  const mine = await business();
  await setSub(mine.tenantId, { status: "active", current_period_start: ago(40), current_period_end: ago(10), trial_ends_at: null });
  const id = await issue(mine.tenantId, "renewal", ago(10), ahead(20), ago(2));
  assert.equal((await job()).warned, 0, "too early to warn");

  await must(service.from("subscription_invoices").update({ due_at: ago(5) }).eq("id", id));
  assert.equal((await job()).warned, 1);
  assert.equal((await job()).warned, 0, "once per invoice");

  await must(service.from("subscription_invoices").update({ due_at: ago(8) }).eq("id", id));
  await job();
  assert.equal(await accessOf(mine.applicationId), "suspended");
  const sent = await must(proof(mine.tenantId, id, (await invoiceOf(id)).total_cents));
  await must(verify(sent.id));
  assert.deepEqual(await kindsOf(mine.tenantId), ["invoice_issued", "restriction_warning", "account_restricted", "payment_verified", "account_restored"]);
});

test("a send is claimed once, then waits longer after each failure", async () => {
  const mine = await business();
  await issue(mine.tenantId, "renewal", ahead(30), ahead(60), ahead(30));
  const first = (await must(service.rpc("claim_mail", { p_limit: 50 }))).filter((row) => row.tenant_id === mine.tenantId);
  assert.equal(first.length, 1);
  assert.equal(first[0].attempts, 1);
  const again = (await must(service.rpc("claim_mail", { p_limit: 50 }))).filter((row) => row.tenant_id === mine.tenantId);
  assert.equal(again.length, 0, "not claimed twice while it waits");
  const [row] = await must(service.from("mail_outbox").select("next_attempt_at").eq("id", first[0].id));
  assert.ok(Date.parse(row.next_attempt_at) > Date.now() + 4 * 60_000, "the next try is minutes away");
});

const tier = async (code) => (await must(service.from("subscription_tiers").select("id, price_cents").eq("code", code).single()));
const invoicesOf = (tenantId) =>
  must(service.from("subscription_invoices").select("id, tier_id, invoice_kind, status, total_cents").eq("tenant_id", tenantId).order("issued_at"));
const copiesOf = (tenantId, kind) => must(service.from("mail_outbox").select("recipient, dedupe_key").eq("tenant_id", tenantId).eq("kind", kind));
const paidInPeriod = { status: "active", current_period_start: ago(24), current_period_end: ahead(5), trial_ends_at: null };

test("a downgrade the owner scheduled starts when the period ends, an upgrade only when paid", async () => {
  const [basic, business_, enterprise] = [await tier("basic"), await tier("business"), await tier("enterprise")];

  const down = await business();
  await setSub(down.tenantId, { ...paidInPeriod, scheduled_tier_id: basic.id });
  await must(service.rpc("apply_due_plan_changes"));
  assert.equal((await subscriptionOf(down.tenantId)).tier_id, business_.id, "not before the period ends");
  await setSub(down.tenantId, { current_period_end: ago(1) });
  await must(service.rpc("apply_due_plan_changes"));
  const moved = await subscriptionOf(down.tenantId);
  assert.deepEqual([moved.tier_id, moved.scheduled_tier_id], [basic.id, null]);
  assert.equal((await must(service.from("account_applications").select("plan_code").eq("id", down.applicationId).single())).plan_code, "basic");

  const up = await business();
  await setSub(up.tenantId, { ...paidInPeriod, current_period_end: ago(1), scheduled_tier_id: enterprise.id });
  await must(service.rpc("apply_due_plan_changes"));
  assert.equal((await subscriptionOf(up.tenantId)).tier_id, business_.id);
});

test("paying a downgrade early keeps the bigger plan until the period it was paid for", async () => {
  const [basic, business_] = [await tier("basic"), await tier("business")];
  const mine = await business();
  await setSub(mine.tenantId, { ...paidInPeriod, scheduled_tier_id: basic.id });
  await job();
  const [invoice] = await invoicesOf(mine.tenantId);
  assert.equal(invoice.total_cents, basic.price_cents);
  await must(verify((await must(proof(mine.tenantId, invoice.id, invoice.total_cents))).id));

  const paid = await subscriptionOf(mine.tenantId);
  assert.deepEqual([paid.tier_id, paid.scheduled_tier_id, paid.admin_scheduled_tier_id], [business_.id, basic.id, basic.id]);
  await must(service.rpc("apply_due_plan_changes"));
  assert.equal((await subscriptionOf(mine.tenantId)).tier_id, business_.id);

  await setSub(mine.tenantId, { admin_scheduled_at: ago(1) });
  await must(service.rpc("apply_due_plan_changes"));
  const after = await subscriptionOf(mine.tenantId);
  assert.deepEqual([after.tier_id, after.scheduled_tier_id, after.admin_scheduled_tier_id], [basic.id, null, null]);
});

test("a plan changed after the renewal invoice went out replaces the invoice, unless a proof is waiting", async () => {
  const [basic, enterprise] = [await tier("basic"), await tier("enterprise")];
  const mine = await business();
  await setSub(mine.tenantId, paidInPeriod);
  await job();
  assert.equal((await mine.client.from("subscriptions").update({ scheduled_tier_id: enterprise.id }).eq("tenant_id", mine.tenantId)).error, null);
  const open = (await invoicesOf(mine.tenantId)).filter((row) => row.status !== "void");
  assert.deepEqual(open.map((row) => [row.tier_id, row.total_cents]), [[enterprise.id, enterprise.price_cents]]);
  await job();
  assert.equal((await invoicesOf(mine.tenantId)).filter((row) => row.status !== "void").length, 1, "no second renewal");

  await must(proof(mine.tenantId, open[0].id, open[0].total_cents));
  await setSub(mine.tenantId, { scheduled_tier_id: basic.id });
  assert.deepEqual((await invoicesOf(mine.tenantId)).filter((row) => row.status !== "void").map((row) => row.id), [open[0].id]);
});

test("an owner cannot schedule a plan that is not offered", async () => {
  const mine = await business();
  const archived = await must(
    service.from("subscription_tiers").insert({ code: `old-${randomUUID().slice(0, 6)}`, name: `Old ${NAME}`, price_cents: 100, active: false }).select("id").single()
  );
  const { error } = await mine.client.from("subscriptions").update({ scheduled_tier_id: archived.id }).eq("tenant_id", mine.tenantId);
  assert.equal(error?.message, "PLAN_UNAVAILABLE");
  await must(service.from("subscription_tiers").delete().eq("id", archived.id));
});

test("a trial's first invoice uses the plan the owner picked", async () => {
  const basic = await tier("basic");
  const mine = await business();
  await setSub(mine.tenantId, { status: "trialing", trial_ends_at: ahead(3), trial_conversion_scheduled: true, scheduled_tier_id: basic.id });
  await job();
  assert.deepEqual((await invoicesOf(mine.tenantId)).map((row) => [row.invoice_kind, row.tier_id]), [["activation", basic.id]]);
});

test("renewal reminders go out once per chosen day, to the copy address too, and can be switched off", async () => {
  const mine = await business();
  await setSub(mine.tenantId, paidInPeriod);
  await must(service.from("tenant_billing_profiles").upsert({ tenant_id: mine.tenantId, billing_name: "Reminder Test", billing_email: mine.owner.email, cc_email: "books@example.test" }));
  await job();
  assert.equal((await copiesOf(mine.tenantId, "invoice_issued")).length, 2, "the invoice also reaches the copy address");
  assert.equal((await copiesOf(mine.tenantId, "renewal_reminder")).length, 0, "the invoice email was the first notice");

  const [invoice] = await invoicesOf(mine.tenantId);
  await must(service.from("subscription_invoices").update({ issued_at: ago(5), due_at: ahead(2) }).eq("id", invoice.id));
  await job();
  await job();
  const sent = await copiesOf(mine.tenantId, "renewal_reminder");
  assert.deepEqual(sent.map((row) => row.recipient).sort(), ["books@example.test", mine.owner.email].sort());
  assert.ok(sent.every((row) => row.dedupe_key.includes(":3")));

  const quiet = await business();
  await setSub(quiet.tenantId, { ...paidInPeriod, renewal_reminders_enabled: false });
  await job();
  const [other] = await invoicesOf(quiet.tenantId);
  await must(service.from("subscription_invoices").update({ issued_at: ago(5), due_at: ahead(2) }).eq("id", other.id));
  await job();
  assert.equal((await copiesOf(quiet.tenantId, "renewal_reminder")).length, 0);
});

test("a trial nobody chose to continue is reminded once per day mark, and not when it was chosen or switched off", async () => {
  const ending = { status: "trialing", trial_ends_at: ahead(2), trial_conversion_scheduled: false };
  const mine = await business();
  await setSub(mine.tenantId, ending);
  await job();
  await job();
  const sent = await copiesOf(mine.tenantId, "trial_ending");
  assert.deepEqual(sent.map((row) => row.recipient), [mine.owner.email]);
  assert.ok(sent[0].dedupe_key.endsWith(":3"));

  const staying = await business();
  await setSub(staying.tenantId, { ...ending, trial_conversion_scheduled: true });
  const quiet = await business();
  await setSub(quiet.tenantId, { ...ending, renewal_reminders_enabled: false });
  const early = await business();
  await setSub(early.tenantId, { ...ending, trial_ends_at: ahead(20) });
  await job();
  for (const other of [staying, quiet, early]) assert.equal((await copiesOf(other.tenantId, "trial_ending")).length, 0);
});
