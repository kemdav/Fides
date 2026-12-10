// database checks that one business can never read or change another business's data.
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

// the seeded business, see supabase/seed.sql. it is only ever read here
const SEEDED = "11111111-1111-4111-8111-111111111111";

const options = { auth: { autoRefreshToken: false, persistSession: false } };
const service = createClient(url, secret, options);
const anon = createClient(url, publishable, options);

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

// a business with an owner who is signed in through the public key, like the browser
async function business(label) {
  const mark = randomUUID().slice(0, 8);
  const email = `isolation-${label}-${mark}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const user = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(user.error, null);
  const userId = user.data.user.id;
  const tenantId = (await must(service.from("tenants").insert({ name: `Isolation ${label}`, slug: `isolation-${label}-${mark}`, status: "active" }).select("id").single())).id;
  await must(service.from("profiles").upsert({ id: userId, email, full_name: `Isolation ${label}`, role: "owner", tenant_id: tenantId }));
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: userId, role: "owner" }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email, password })).error, null);
  return { tenantId, userId, client };
}

let attacker;
let victim;
const rows = {};
let tables = [];

before(async () => {
  attacker = await business("a");
  victim = await business("b");
  const t = victim.tenantId;
  rows.staff = (await must(service.from("staff_members").insert({ tenant_id: t, full_name: "Victim Staff" }).select("id").single())).id;
  rows.service = (await must(service.from("services").insert({ tenant_id: t, name: "Victim Cut", slug: `victim-cut-${randomUUID().slice(0, 8)}`, duration_minutes: 30, price_cents: 1000 }).select("id").single())).id;
  rows.customer = (await must(service.from("customers").insert({ tenant_id: t, full_name: "Victim Customer", email: `victim-${randomUUID().slice(0, 8)}@example.test` }).select("id").single())).id;
  const starts = new Date(Date.now() + 2 * 86400000);
  rows.appointment = (
    await must(
      service
        .from("appointments")
        .insert({ tenant_id: t, customer_id: rows.customer, staff_id: rows.staff, status: "confirmed", starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 1800000).toISOString(), total_cents: 1000 })
        .select("id")
        .single()
    )
  ).id;
  rows.payment = (await must(service.from("payments").insert({ tenant_id: t, appointment_id: rows.appointment, customer_id: rows.customer, amount_cents: 500, method: "cash", status: "paid", paid_at: new Date().toISOString() }).select("id").single())).id;
  rows.note = (await must(service.from("customer_notes").insert({ tenant_id: t, customer_id: rows.customer, author_id: victim.userId, body: "private victim note" }).select("id").single())).id;

  // every table and view with a tenant_id, so a new table is covered without editing this file
  const spec = await (await fetch(`${url}/rest/v1/`, { headers: { apikey: secret, Authorization: `Bearer ${secret}` } })).json();
  tables = Object.entries(spec.definitions)
    .filter(([, definition]) => definition.properties?.tenant_id)
    .map(([name]) => name)
    .sort();
  assert.ok(tables.length > 20, `only ${tables.length} tenant tables found`);
});

after(async () => {
  for (const owner of [attacker, victim]) {
    if (!owner) continue;
    await service.from("payments").delete().eq("tenant_id", owner.tenantId);
    await service.from("tenants").delete().eq("id", owner.tenantId);
    await service.auth.admin.deleteUser(owner.userId);
  }
});

const count = async (client, table, tenantId) => {
  const { count: total, error } = await client.from(table).select("*", { count: "exact", head: true }).eq("tenant_id", tenantId);
  return error ? 0 : (total ?? 0);
};

test("an owner sees no more of another business than a signed-out visitor does", async () => {
  const leaks = [];
  for (const tenantId of [SEEDED, victim.tenantId]) {
    for (const table of tables) {
      const seen = await count(attacker.client, table, tenantId);
      const published = await count(anon, table, tenantId);
      if (seen > published) leaks.push(`${table}: ${seen} rows (public ${published})`);
    }
  }
  assert.deepEqual(leaks, []);
});

test("private records of another business stay hidden, while its own owner sees them", async () => {
  const privateTables = ["customers", "appointments", "payments", "customer_notes"];
  for (const table of privateTables) {
    assert.equal(await count(attacker.client, table, victim.tenantId), 0, `${table} leaked`);
    assert.equal(await count(attacker.client, table, SEEDED), 0, `${table} leaked from the seeded business`);
    assert.ok((await count(victim.client, table, victim.tenantId)) > 0, `${table} hidden from its own owner`);
  }
});

test("an owner cannot add rows to another business", async () => {
  const t = victim.tenantId;
  // complete rows, so only the tenant check can turn them away
  const complete = {
    customers: { tenant_id: t, full_name: "Planted" },
    staff_members: { tenant_id: t, full_name: "Planted" },
    services: { tenant_id: t, name: "Planted", slug: `planted-${randomUUID().slice(0, 8)}`, duration_minutes: 30 },
    payments: { tenant_id: t, appointment_id: rows.appointment, amount_cents: 1, method: "cash", status: "paid" },
    customer_notes: { tenant_id: t, customer_id: rows.customer, author_id: attacker.userId, body: "planted" },
  };
  for (const [table, row] of Object.entries(complete)) {
    const { error } = await attacker.client.from(table).insert(row);
    assert.equal(error?.code, "42501", `${table}: ${error?.code} ${error?.message}`);
  }
  // and every other table refuses a bare row for the other business
  const accepted = [];
  for (const table of tables) {
    const { error } = await attacker.client.from(table).insert({ tenant_id: t });
    if (!error) accepted.push(table);
  }
  assert.deepEqual(accepted, []);
});

test("an owner cannot change or delete another business's rows", async () => {
  const t = victim.tenantId;
  const changed = [];
  for (const table of tables) {
    const update = await attacker.client.from(table).update({ tenant_id: attacker.tenantId }).eq("tenant_id", t).select();
    if (!update.error && update.data.length) changed.push(`update ${table}`);
    const removal = await attacker.client.from(table).delete().eq("tenant_id", t).select();
    if (!removal.error && removal.data.length) changed.push(`delete ${table}`);
  }
  assert.deepEqual(changed, []);

  const kept = await Promise.all([
    must(service.from("customers").select("tenant_id, full_name").eq("id", rows.customer).single()),
    must(service.from("appointments").select("tenant_id, status").eq("id", rows.appointment).single()),
    must(service.from("payments").select("tenant_id, amount_cents").eq("id", rows.payment).single()),
    must(service.from("customer_notes").select("tenant_id, body").eq("id", rows.note).single()),
    must(service.from("services").select("tenant_id, name").eq("id", rows.service).single()),
  ]);
  for (const row of kept) assert.equal(row.tenant_id, t);
  assert.equal(kept[0].full_name, "Victim Customer");
  assert.equal(kept[1].status, "confirmed");
  assert.equal(kept[2].amount_cents, 500);
  assert.equal(kept[3].body, "private victim note");
});

test("an owner cannot move their own row into another business", async () => {
  const own = (await must(service.from("customers").insert({ tenant_id: attacker.tenantId, full_name: "Own Customer" }).select("id").single())).id;
  const { error } = await attacker.client.from("customers").update({ tenant_id: victim.tenantId }).eq("id", own);
  assert.ok(error, "row moved to another business");
  const row = await must(service.from("customers").select("tenant_id").eq("id", own).single());
  assert.equal(row.tenant_id, attacker.tenantId);
});

test("business functions refuse another business's id", async () => {
  const t = victim.tenantId;
  const later = new Date(Date.now() + 3 * 86400000);
  const calls = {
    export_customer_data: { p_tenant_id: t, p_customer_id: rows.customer },
    erase_customer_data: { p_tenant_id: t, p_customer_id: rows.customer },
    customer_payments: { p_tenant_id: t },
    reschedule_appointment: { p_tenant_id: t, p_appointment_id: rows.appointment, p_date: later.toISOString().slice(0, 10), p_time: "10:00", p_expected_start: null },
    create_walkin_appointment_safe: {
      p_tenant_id: t, p_customer_id: rows.customer, p_staff_id: rows.staff, p_service_id: rows.service,
      p_starts_at: later.toISOString(), p_ends_at: new Date(later.getTime() + 1800000).toISOString(),
      p_total_cents: 1000, p_duration_minutes: 30, p_notes: null, p_timezone: "Asia/Manila",
      p_extra_service_ids: [], p_package_ids: [], p_addon_ids: [],
    },
  };
  for (const [name, args] of Object.entries(calls)) {
    for (const client of [attacker.client, anon]) {
      const { data, error } = await client.rpc(name, args);
      // refused outright, or answered with nothing about the other business
      const empty = data === null || (Array.isArray(data) && data.length === 0);
      assert.ok(error || empty, `${name} answered: ${JSON.stringify(data).slice(0, 120)}`);
    }
  }
  // an erase would overwrite the name, so an unchanged name shows nothing was erased
  const customer = await must(service.from("customers").select("full_name").eq("id", rows.customer).single());
  assert.equal(customer.full_name, "Victim Customer");
  const appointment = await must(service.from("appointments").select("starts_at").eq("tenant_id", t));
  assert.equal(appointment.length, 1, "a walk-in was booked into the other business");
});
