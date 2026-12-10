// database checks for customer notes and the data privacy export and erasure.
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

async function signedIn(account) {
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error, null);
  return client;
}

const ACTOR = (await user("priv-admin")).id;

/** an approved business with its owner and a front desk staff member signed in */
async function business() {
  const owner = await user("priv-owner");
  const staff = await user("priv-staff");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({ reference_code: `FID-PRIV-${mark}`, user_id: owner.id, full_name: "Privacy Owner", email: owner.email, plan_code: "business", terms_accepted_at: now, consent_accepted_at: now })
      .select("id")
      .single()
  );
  created.applications.push(app.id);
  await must(
    service.from("application_businesses").insert({
      application_id: app.id,
      business_name: `Privacy Test ${mark}`,
      business_type: "Salon",
      established_year: 2020,
      street_address: "1 Test Street",
      city: "Cebu City",
      province: "Cebu",
      zip_code: "6000",
    })
  );
  const tenantId = await must(
    service.rpc("approve_application", { p_application_id: app.id, p_actor_id: ACTOR, p_actor_name: "Privacy Admin", p_slug_base: `priv-${mark}`, p_trial_days: 30 })
  );
  created.tenants.push(tenantId);
  await must(service.from("profiles").upsert({ id: staff.id, email: staff.email, full_name: "Front Desk" }));
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: staff.id, role: "receptionist" }));
  return { tenantId, owner: await signedIn(owner), ownerId: owner.id, staff: await signedIn(staff), staffId: staff.id };
}

after(async () => {
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

test("notes: only the author edits, the author or a manager deletes", async () => {
  const biz = await business();
  const customer = await must(service.from("customers").insert({ tenant_id: biz.tenantId, full_name: "Note Customer" }).select("id").single());

  const ownerNote = await must(biz.owner.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.ownerId, body: "owner note" }).select("id").single());
  const staffNote = await must(biz.staff.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.staffId, body: "desk note" }).select("id").single());

  // nobody can post a note under someone else's name
  const forged = await biz.staff.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.ownerId, body: "forged" });
  assert.ok(forged.error, "a note cannot be posted as someone else");

  // staff cannot change or remove the owner's note
  assert.deepEqual(await must(biz.staff.from("customer_notes").update({ body: "tampered" }).eq("id", ownerNote.id).select("id")), []);
  assert.deepEqual(await must(biz.staff.from("customer_notes").delete().eq("id", ownerNote.id).select("id")), []);
  // even a manager cannot rewrite another person's words
  assert.deepEqual(await must(biz.owner.from("customer_notes").update({ body: "rewritten" }).eq("id", staffNote.id).select("id")), []);

  // the author edits and the edit is marked
  const edited = await must(biz.staff.from("customer_notes").update({ body: "desk note v2" }).eq("id", staffNote.id).select("body, edited_at").single());
  assert.equal(edited.body, "desk note v2");
  assert.ok(edited.edited_at, "an edit sets edited_at");
  const untouched = await must(service.from("customer_notes").select("edited_at").eq("id", ownerNote.id).single());
  assert.equal(untouched.edited_at, null);

  // other columns stay locked
  assert.ok((await biz.staff.from("customer_notes").update({ author_id: biz.ownerId }).eq("id", staffNote.id)).error);

  // a manager can delete the staff note, the author can delete their own
  assert.equal((await must(biz.owner.from("customer_notes").delete().eq("id", staffNote.id).select("id"))).length, 1);
  assert.equal((await must(biz.owner.from("customer_notes").delete().eq("id", ownerNote.id).select("id"))).length, 1);
});

test("export is for owners and admins and leaves a record", async () => {
  const biz = await business();
  const other = await business();
  const customer = await must(
    service.from("customers").insert({ tenant_id: biz.tenantId, full_name: "Export Customer", email: "export@example.test", phone: "09171234567", birthday: "1990-05-01", address: "12 Export St, Pasig" }).select("id").single()
  );
  await must(service.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.ownerId, body: "likes tea" }));

  const denied = await biz.staff.rpc("export_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id });
  assert.match(denied.error?.message ?? "", /FORBIDDEN/);
  const outsider = await other.owner.rpc("export_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id });
  assert.match(outsider.error?.message ?? "", /FORBIDDEN/);
  const wrongTenant = await other.owner.rpc("export_customer_data", { p_tenant_id: other.tenantId, p_customer_id: customer.id });
  assert.match(wrongTenant.error?.message ?? "", /NOT_FOUND/);

  const data = await must(biz.owner.rpc("export_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id }));
  assert.equal(data.customer.email, "export@example.test");
  assert.equal(data.customer.birthday, "1990-05-01");
  assert.equal(data.customer.address, "12 Export St, Pasig");
  assert.deepEqual(data.notes.map((note) => note.body), ["likes tea"]);
  for (const section of ["appointments", "payments", "reviews", "waitlist", "invitations"]) assert.deepEqual(data[section], []);

  const log = await must(service.from("customer_privacy_log").select("kind, performed_by, summary").eq("customer_id", customer.id));
  assert.deepEqual(log.map((row) => [row.kind, row.performed_by]), [["export", biz.ownerId]]);
  assert.equal(log[0].summary.notes, 1);
  // the log holds counts only
  assert.ok(!JSON.stringify(log).includes("export@example.test"));

  // managers can read the history, front desk staff cannot
  assert.equal((await must(biz.owner.from("customer_privacy_log").select("id").eq("customer_id", customer.id))).length, 1);
  assert.deepEqual(await must(biz.staff.from("customer_privacy_log").select("id").eq("customer_id", customer.id)), []);
});

test("erasure removes personal data and keeps the money trail", async () => {
  const biz = await business();
  const email = `erase-${randomUUID().slice(0, 8)}@example.test`;
  const customer = await must(
    service.from("customers").insert({ tenant_id: biz.tenantId, full_name: "Erase Me", email, phone: "09170000000", birthday: "1991-02-03", address: "99 Privacy St, Makati", marketing_opt_in: true }).select("id").single()
  );
  const staffRow = await must(service.from("staff_members").insert({ tenant_id: biz.tenantId, full_name: "Erase Stylist", active: true }).select("id").single());
  const start = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const appointment = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: biz.tenantId,
        staff_id: staffRow.id,
        customer_id: customer.id,
        starts_at: start.toISOString(),
        ends_at: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
        timezone: "Asia/Manila",
        status: "completed",
        source: "walk_in",
        notes: "allergic to dye",
        total_cents: 50000,
      })
      .select("id")
      .single()
  );
  const payment = await must(
    service
      .from("payments")
      .insert({ tenant_id: biz.tenantId, appointment_id: appointment.id, customer_id: customer.id, amount_cents: 50000, method: "cash", status: "paid", paid_at: new Date().toISOString(), reference_number: "OR-0001", notes: "paid by Erase Me" })
      .select("id")
      .single()
  );
  await must(service.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.ownerId, body: "private" }));
  await must(service.from("mail_outbox").insert({ tenant_id: biz.tenantId, kind: "appointment_event", dedupe_key: `erase-${randomUUID()}`, recipient: email, recipient_name: "Erase Me", business_name: "x", payload: { name: "Erase Me" }, status: "sent" }));

  const denied = await biz.staff.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id });
  assert.match(denied.error?.message ?? "", /FORBIDDEN/);

  const summary = await must(biz.owner.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id }));
  assert.equal(summary.notes_deleted, 1);
  assert.equal(summary.appointments_scrubbed, 1);
  assert.equal(summary.payments_scrubbed, 1);
  assert.equal(summary.emails_scrubbed, 1);

  const record = await must(service.from("customers").select("full_name, email, phone, birthday, address, marketing_opt_in, profile_id, archived_at, erased_at").eq("id", customer.id).single());
  assert.equal(record.full_name, "Erased customer");
  assert.deepEqual([record.email, record.phone, record.birthday, record.address, record.marketing_opt_in, record.profile_id], [null, null, null, null, false, null]);
  assert.ok(record.erased_at && record.archived_at);

  // appointments and payments survive with their amounts, minus free text
  const kept = await must(service.from("appointments").select("customer_id, total_cents, status, notes").eq("id", appointment.id).single());
  assert.deepEqual([kept.customer_id, kept.total_cents, kept.status, kept.notes], [customer.id, 50000, "completed", null]);
  const money = await must(service.from("payments").select("customer_id, amount_cents, status, reference_number, notes").eq("id", payment.id).single());
  assert.deepEqual([money.customer_id, money.amount_cents, money.status, money.reference_number, money.notes], [customer.id, 50000, "paid", "OR-0001", null]);
  assert.deepEqual(await must(service.from("customer_notes").select("id").eq("customer_id", customer.id)), []);
  const mail = await must(service.from("mail_outbox").select("recipient, recipient_name, payload").eq("tenant_id", biz.tenantId));
  assert.deepEqual(mail, [{ recipient: "erased@invalid", recipient_name: null, payload: {} }]);

  // erasing is final: no more edits, no new notes, no second erasure, no export
  assert.ok((await service.from("customers").update({ full_name: "Back again" }).eq("id", customer.id)).error);
  assert.ok((await service.from("customer_notes").insert({ tenant_id: biz.tenantId, customer_id: customer.id, author_id: biz.ownerId, body: "late" })).error);
  assert.match((await biz.owner.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id })).error?.message ?? "", /ERASED/);
  assert.match((await biz.owner.rpc("export_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id })).error?.message ?? "", /ERASED/);

  const log = await must(service.from("customer_privacy_log").select("kind").eq("customer_id", customer.id));
  assert.deepEqual(log.map((row) => row.kind), ["erasure"]);
});

test("a customer with upcoming appointments cannot be erased yet", async () => {
  const biz = await business();
  const customer = await must(service.from("customers").insert({ tenant_id: biz.tenantId, full_name: "Upcoming Customer", email: "upcoming@example.test" }).select("id").single());
  const staffRow = await must(service.from("staff_members").insert({ tenant_id: biz.tenantId, full_name: "Upcoming Stylist", active: true }).select("id").single());
  const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const appointment = await must(
    service
      .from("appointments")
      .insert({ tenant_id: biz.tenantId, staff_id: staffRow.id, customer_id: customer.id, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 3600000).toISOString(), timezone: "Asia/Manila", status: "confirmed", source: "walk_in" })
      .select("id")
      .single()
  );

  const blocked = await biz.owner.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id });
  assert.match(blocked.error?.message ?? "", /UPCOMING/);
  assert.equal((await must(service.from("customers").select("email").eq("id", customer.id).single())).email, "upcoming@example.test");

  await must(service.from("appointments").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", appointment.id));
  await must(biz.owner.rpc("erase_customer_data", { p_tenant_id: biz.tenantId, p_customer_id: customer.id }));
});
