// database checks for the merchant reports and bir books.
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

const ACTOR = (await user("report-admin")).id;

async function business() {
  const owner = await user("report-owner");
  const mark = randomUUID().slice(0, 8);
  const now = new Date().toISOString();
  const app = await must(
    service
      .from("account_applications")
      .insert({
        reference_code: `FID-REP-${mark}`,
        user_id: owner.id,
        full_name: "Report Owner",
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
      business_name: `Report Test ${mark}`,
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
      p_actor_name: "Report Admin",
      p_slug_base: `report-${mark}`,
      p_trial_days: 30,
    })
  );
  created.tenants.push(tenantId);
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: owner.email, password: owner.password })).error, null);
  return { tenantId, client };
}

async function memberClient(tenantId, role) {
  const account = await user(`report-${role}`);
  await must(
    service.from("profiles").upsert({ id: account.id, email: account.email, full_name: `Report ${role}`, tenant_id: tenantId, role }, { onConflict: "id" })
  );
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: account.id, role }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email: account.email, password: account.password })).error, null);
  return { id: account.id, client };
}

after(async () => {
  for (const id of created.tenants) {
    await service.from("payments").delete().eq("tenant_id", id);
    await service.from("appointment_services").delete().eq("tenant_id", id);
    await service.from("appointments").delete().eq("tenant_id", id);
  }
  if (created.applications.length) await service.from("admin_activity_log").delete().in("application_id", created.applications);
  if (created.applications.length) await service.from("account_applications").delete().in("id", created.applications);
  if (created.tenants.length) await service.from("tenants").delete().in("id", created.tenants);
  for (const id of created.users) await service.auth.admin.deleteUser(id);
});

const RANGE = { p_from: "2026-03-01", p_to: "2026-03-31" };

test("visitors cannot read the books", async () => {
  assert.ok((await anon.from("report_ledger").select("*").limit(1)).error);
  assert.ok((await anon.rpc("report_summary", { p_tenant_id: randomUUID(), ...RANGE })).error);
});

test("sales, cash received and commissions come from the business's own records", async () => {
  const mine = await business();
  const other = await business();
  const staff = await must(
    service
      .from("staff_members")
      .insert({ tenant_id: mine.tenantId, full_name: "Report Staff", commission_type: "percentage", commission_value: 10 })
      .select("id")
      .single()
  );
  const svc = await must(
    service.from("services").insert({ tenant_id: mine.tenantId, name: "Report Cut", slug: `cut-${randomUUID().slice(0, 8)}`, duration_minutes: 45, price_cents: 112000 }).select("id").single()
  );
  const book = async (day, status) => {
    const appointment = await must(
      service
        .from("appointments")
        .insert({ tenant_id: mine.tenantId, staff_id: staff.id, status, starts_at: `${day}T10:00:00+08:00`, ends_at: `${day}T10:45:00+08:00`, total_cents: 112000 })
        .select("id")
        .single()
    );
    await must(service.from("appointment_services").insert({ tenant_id: mine.tenantId, appointment_id: appointment.id, service_id: svc.id, staff_id: staff.id, price_cents: 112000, duration_minutes: 45 }));
    return appointment.id;
  };
  const paid = await book("2026-03-10", "completed");
  await book("2026-03-11", "completed");
  await book("2026-03-12", "no_show");
  // paid on the first of april: a march sale, april money
  await must(
    service.from("payments").insert({ tenant_id: mine.tenantId, appointment_id: paid, amount_cents: 112000, net_cents: 100000, vat_cents: 12000, method: "gcash", status: "paid", paid_at: "2026-04-01T09:00:00+08:00" })
  );

  const totals = async (who, bookName, range) =>
    (await must(who.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: bookName, ...range })))[0];
  assert.deepEqual(await totals(mine, "sales", RANGE), { records: 2, gross_cents: 224000, vat_cents: 24000 });
  assert.deepEqual(await totals(mine, "cash", RANGE), { records: 0, gross_cents: 0, vat_cents: 0 });
  assert.deepEqual(await totals(mine, "cash", { p_from: "2026-04-01", p_to: "2026-04-30" }), { records: 1, gross_cents: 112000, vat_cents: 12000 });
  const rows = await must(mine.client.from("report_ledger").select("method").eq("book", "sales").order("occurred_at"));
  assert.deepEqual(rows.map((row) => row.method), ["ewallet", "unpaid"]);

  const summary = await must(mine.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
  assert.deepEqual(summary.staff, [{ staff_id: staff.id, services: 2, revenue: 224000, commission: 22400 }]);
  assert.equal(summary.outcomes.find((row) => row.status === "no_show").count, 1);
  const shared = await must(
    service.rpc("get_staff_commission_totals", { p_tenant_id: mine.tenantId, p_period_start: "2026-03-01T00:00:00+08:00", p_period_end: "2026-04-01T00:00:00+08:00" })
  );
  assert.equal(shared[0].commission_cents, 22400, "reports and staff screens agree");

  // another business gets nothing, even by asking for this one
  assert.deepEqual(await totals(other, "sales", RANGE), { records: 0, gross_cents: 0, vat_cents: 0 });
  const theirs = await must(other.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
  assert.deepEqual(theirs, { daily: [], outcomes: [], staff: [], months: [] });
});

test("only owners and tenant admins can read reports and bir books at the database boundary", async () => {
  const mine = await business();
  const [admin, staffUser, receptionist] = await Promise.all([
    memberClient(mine.tenantId, "admin"),
    memberClient(mine.tenantId, "staff"),
    memberClient(mine.tenantId, "receptionist"),
  ]);
  const staff = await must(
    service
      .from("staff_members")
      .insert({ tenant_id: mine.tenantId, full_name: "Boundary Staff", commission_type: "fixed", commission_value: 200 })
      .select("id")
      .single()
  );
  const svc = await must(
    service
      .from("services")
      .insert({ tenant_id: mine.tenantId, name: "Boundary Facial", slug: `facial-${randomUUID().slice(0, 8)}`, duration_minutes: 60, price_cents: 100000 })
      .select("id")
      .single()
  );
  const apt = await must(
    service
      .from("appointments")
      .insert({ tenant_id: mine.tenantId, staff_id: staff.id, status: "completed", starts_at: "2026-03-15T10:00:00+08:00", ends_at: "2026-03-15T11:00:00+08:00", total_cents: 100000 })
      .select("id")
      .single()
  );
  await must(service.from("appointment_services").insert({ tenant_id: mine.tenantId, appointment_id: apt.id, service_id: svc.id, staff_id: staff.id, price_cents: 100000, duration_minutes: 60 }));
  await must(service.from("payments").insert({ tenant_id: mine.tenantId, appointment_id: apt.id, amount_cents: 100000, net_cents: 89286, vat_cents: 10714, method: "cash", status: "paid", paid_at: "2026-03-15T11:00:00+08:00" }));

  // tenant admin can read both books and report summary
  const adminTotals = (await must(admin.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "sales", ...RANGE })))[0];
  assert.equal(adminTotals.records, 1);
  const adminSummary = await must(admin.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
  assert.equal(adminSummary.staff[0].commission, 20000);

  // staff and receptionist in the SAME business get zero rows and empty summaries directly from db
  for (const restricted of [staffUser, receptionist]) {
    const ledger = await must(restricted.client.from("report_ledger").select("*").eq("tenant_id", mine.tenantId));
    assert.deepEqual(ledger, []);
    const tot = (await must(restricted.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "sales", ...RANGE })))[0];
    assert.deepEqual(tot, { records: 0, gross_cents: 0, vat_cents: 0 });
    const sum = await must(restricted.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
    assert.deepEqual(sum, { daily: [], outcomes: [], staff: [], months: [] });
  }

  // owner can persist default tax_classification, staff cannot
  assert.equal((await mine.client.from("tenant_settings").update({ tax_classification: "vat" }).eq("tenant_id", mine.tenantId)).error, null);
  const stored = await must(mine.client.from("tenant_settings").select("tax_classification").eq("tenant_id", mine.tenantId).single());
  assert.equal(stored.tax_classification, "vat");
  await staffUser.client.from("tenant_settings").update({ tax_classification: "non_vat" }).eq("tenant_id", mine.tenantId);
  const unchanged = await must(mine.client.from("tenant_settings").select("tax_classification").eq("tenant_id", mine.tenantId).single());
  assert.equal(unchanged.tax_classification, "vat");
});

test("bir books keep historical vat, walk-in names, manila quarter cutoffs, sources and literal search parity", async () => {
  const mine = await business();
  const staff = await must(
    service
      .from("staff_members")
      .insert({ tenant_id: mine.tenantId, full_name: "Multi Source Staff", commission_type: "fixed", commission_value: 150 })
      .select("id")
      .single()
  );
  const svc = await must(
    service
      .from("services")
      .insert({ tenant_id: mine.tenantId, name: "Massage", slug: `massage-${randomUUID().slice(0, 8)}`, duration_minutes: 60, price_cents: 112000 })
      .select("id")
      .single()
  );

  // settled walk-in appointment with customer name in notes, paid at 12% VAT (vat_cents = 12000)
  const walkInPaid = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: mine.tenantId,
        staff_id: staff.id,
        source: "walk_in",
        status: "completed",
        starts_at: "2026-03-20T14:00:00+08:00",
        ends_at: "2026-03-20T15:00:00+08:00",
        total_cents: 112000,
        notes: "Customer: Maria Santos; Prefers warm oil",
      })
      .select("id")
      .single()
  );
  await must(service.from("appointment_services").insert({ tenant_id: mine.tenantId, appointment_id: walkInPaid.id, service_id: svc.id, staff_id: staff.id, price_cents: 112000, duration_minutes: 60 }));
  await must(
    service.from("payments").insert({
      tenant_id: mine.tenantId,
      appointment_id: walkInPaid.id,
      amount_cents: 112000,
      net_cents: 100000,
      vat_cents: 12000,
      method: "cash",
      reference_number: "OR_1001",
      status: "paid",
      paid_at: "2026-03-20T15:00:00+08:00",
    })
  );

  // phone appointment completed without payment, plus an anonymous walk-in paid across UTC->Manila Q2 boundary
  const phoneUnpaid = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: mine.tenantId,
        staff_id: staff.id,
        source: "phone",
        status: "completed",
        starts_at: "2026-03-21T10:00:00+08:00",
        ends_at: "2026-03-21T11:00:00+08:00",
        total_cents: 100000,
      })
      .select("id")
      .single()
  );
  await must(service.from("appointment_services").insert({ tenant_id: mine.tenantId, appointment_id: phoneUnpaid.id, service_id: svc.id, staff_id: staff.id, price_cents: 100000, duration_minutes: 60 }));

  // 2026-03-31 16:30 UTC is 2026-04-01 00:30 Asia/Manila (Q2, not Q1!)
  const q2Boundary = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: mine.tenantId,
        staff_id: staff.id,
        source: "online",
        status: "completed",
        starts_at: "2026-03-31T16:30:00Z",
        ends_at: "2026-03-31T17:30:00Z",
        total_cents: 112000,
      })
      .select("id")
      .single()
  );
  await must(service.from("appointment_services").insert({ tenant_id: mine.tenantId, appointment_id: q2Boundary.id, service_id: svc.id, staff_id: staff.id, price_cents: 112000, duration_minutes: 60 }));
  await must(
    service.from("payments").insert({
      tenant_id: mine.tenantId,
      appointment_id: q2Boundary.id,
      amount_cents: 112000,
      net_cents: 100000,
      vat_cents: 12000,
      method: "card",
      reference_number: "ORX1001",
      status: "paid",
      paid_at: "2026-03-31T16:30:00Z",
    })
  );

  // change current tenant VAT rate to 0% AFTER the Q1 settled payment was recorded
  await must(service.from("tenant_settings").update({ vat_rate_percent: 0 }).eq("tenant_id", mine.tenantId));

  const salesQ1 = await must(
    mine.client.from("report_ledger").select("customer, vat_cents, reference").eq("book", "sales").gte("day", "2026-01-01").lte("day", "2026-03-31").order("occurred_at")
  );
  // walkInPaid keeps its recorded 12000 historical VAT; phoneUnpaid uses the new 0% rate and falls back to 'Walk-in Client'
  assert.deepEqual(salesQ1.map((r) => ({ customer: r.customer, vat_cents: r.vat_cents })), [
    { customer: "Maria Santos", vat_cents: 12000 },
    { customer: "Walk-in Client", vat_cents: 0 },
  ]);

  // cash book extracts the same walk-in customer name from appointment notes
  const cashQ1 = await must(
    mine.client.from("report_ledger").select("customer, reference").eq("book", "cash").gte("day", "2026-01-01").lte("day", "2026-03-31")
  );
  assert.deepEqual(cashQ1, [{ customer: "Maria Santos", reference: "OR_1001" }]);

  // 2026-03-31T16:30:00Z lands in Q2 (Asia/Manila), not Q1
  const q2Cash = (await must(mine.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "cash", p_from: "2026-04-01", p_to: "2026-06-30" })))[0];
  assert.deepEqual(q2Cash, { records: 1, gross_cents: 112000, vat_cents: 12000 });

  // literal underscore search matches OR_1001 only and NOT ORX1001
  const literalTot = (
    await must(mine.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "cash", p_from: "2026-01-01", p_to: "2026-12-31", p_search: "OR_1001" }))
  )[0];
  assert.equal(literalTot.records, 1);

  // booking source filtering separates walk_in vs phone in report_summary
  const phoneOnly = await must(mine.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE, p_source: "phone" }));
  assert.equal(phoneOnly.daily.length, 1);
  assert.equal(phoneOnly.daily[0].source, "phone");
  assert.equal(phoneOnly.staff[0].commission, 15000);
});

test("paid active appointments with packages and add-ons appear in reports without double-counting", async () => {
  const mine = await business();
  const staff = await must(
    service
      .from("staff_members")
      .insert({ tenant_id: mine.tenantId, full_name: "WalkIn Staff", commission_type: "percentage", commission_value: 10 })
      .select("id")
      .single()
  );
  const pkg = await must(
    service
      .from("packages")
      .insert({ tenant_id: mine.tenantId, name: "Glow Package", slug: `pkg-${randomUUID().slice(0, 8)}`, price_cents: 350000 })
      .select("id")
      .single()
  );
  const addon = await must(
    service
      .from("service_addons")
      .insert({ tenant_id: mine.tenantId, name: "Scalp Ritual", price_cents: 75000, duration_minutes: 15 })
      .select("id")
      .single()
  );
  const walkin = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: mine.tenantId,
        staff_id: staff.id,
        source: "walk_in",
        status: "confirmed",
        starts_at: "2026-03-15T11:00:00+08:00",
        ends_at: "2026-03-15T12:15:00+08:00",
        total_cents: 425000,
      })
      .select("id")
      .single()
  );
  await must(
    service.from("appointment_services").insert([
      {
        tenant_id: mine.tenantId,
        appointment_id: walkin.id,
        line_type: "package",
        package_id: pkg.id,
        item_name: "Glow Package",
        staff_id: staff.id,
        price_cents: 350000,
        duration_minutes: 60,
      },
      {
        tenant_id: mine.tenantId,
        appointment_id: walkin.id,
        line_type: "addon",
        addon_id: addon.id,
        item_name: "Scalp Ritual",
        staff_id: staff.id,
        price_cents: 75000,
        duration_minutes: 15,
      },
    ])
  );
  await must(
    service.from("payments").insert({
      tenant_id: mine.tenantId,
      appointment_id: walkin.id,
      amount_cents: 425000,
      net_cents: 379464,
      vat_cents: 45536,
      method: "cash",
      status: "paid",
      paid_at: "2026-03-15T12:15:00+08:00",
    })
  );

  const salesTotals = (await must(mine.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "sales", ...RANGE })))[0];
  assert.deepEqual(salesTotals, { records: 1, gross_cents: 425000, vat_cents: 45536 });
  const cashTotals = (await must(mine.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "cash", ...RANGE })))[0];
  assert.deepEqual(cashTotals, { records: 1, gross_cents: 425000, vat_cents: 45536 });

  const summary = await must(mine.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
  assert.deepEqual(summary.daily, [{ day: "2026-03-15", source: "walk_in", count: 1, gross: 425000 }]);
  assert.deepEqual(summary.staff, [{ staff_id: staff.id, services: 2, revenue: 425000, commission: 42500 }]);
  const shared = await must(
    service.rpc("get_staff_commission_totals", { p_tenant_id: mine.tenantId, p_period_start: "2026-03-01T00:00:00+08:00", p_period_end: "2026-04-01T00:00:00+08:00" })
  );
  assert.equal(shared[0].commission_cents, 42500);

  // Payment recorded inside period for an appointment scheduled in a later month (e.g. pending_approval)
  // still appears under the payment date in reports and falls back to appointment_services.staff_id when a.staff_id is null
  const futureBooked = await must(
    service
      .from("appointments")
      .insert({
        tenant_id: mine.tenantId,
        staff_id: null,
        source: "online",
        status: "pending_approval",
        starts_at: "2026-04-05T10:00:00+08:00",
        ends_at: "2026-04-05T11:00:00+08:00",
        total_cents: 350000,
      })
      .select("id")
      .single()
  );
  await must(
    service.from("appointment_services").insert({
      tenant_id: mine.tenantId,
      appointment_id: futureBooked.id,
      line_type: "package",
      package_id: pkg.id,
      item_name: "Glow Package",
      staff_id: staff.id,
      price_cents: 350000,
      duration_minutes: 60,
    })
  );
  await must(
    service.from("payments").insert({
      tenant_id: mine.tenantId,
      appointment_id: futureBooked.id,
      amount_cents: 350000,
      net_cents: 312500,
      vat_cents: 37500,
      method: "cash",
      status: "paid",
      paid_at: "2026-03-20T14:00:00+08:00",
    })
  );

  const afterPrepay = await must(mine.client.rpc("report_summary", { p_tenant_id: mine.tenantId, ...RANGE }));
  assert.deepEqual(afterPrepay.staff, [{ staff_id: staff.id, services: 3, revenue: 775000, commission: 77500 }]);
  const marchSalesAfter = (await must(mine.client.rpc("report_ledger_totals", { p_tenant_id: mine.tenantId, p_book: "sales", ...RANGE })))[0];
  assert.deepEqual(marchSalesAfter, { records: 2, gross_cents: 775000, vat_cents: 83036 });
});
