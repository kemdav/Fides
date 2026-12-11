// database checks for location-based access: a member limited to some branches cannot read or change the others.
// local stack only: npm run test:db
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

async function must(query) {
  const { data, error } = await query;
  assert.equal(error, null, error?.message);
  return data;
}

const users = [];
async function person(tenantId, role) {
  const email = `branch-${role}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `Aa1!${randomUUID()}`;
  const user = await service.auth.admin.createUser({ email, password, email_confirm: true });
  assert.equal(user.error, null);
  const userId = user.data.user.id;
  users.push(userId);
  await must(service.from("profiles").upsert({ id: userId, email, full_name: `Branch ${role}`, role, tenant_id: tenantId }));
  await must(service.from("tenant_memberships").insert({ tenant_id: tenantId, profile_id: userId, role }));
  const client = createClient(url, publishable, options);
  assert.equal((await client.auth.signInWithPassword({ email, password })).error, null);
  return { userId, client };
}

let tenantId;
let main;
let second;
let owner;
let admin;
let desk;
const rows = {};

before(async () => {
  const mark = randomUUID().slice(0, 8);
  // no plan on record means nothing is locked, so a second branch is allowed
  tenantId = (await must(service.from("tenants").insert({ name: `Branch ${mark}`, slug: `branch-${mark}`, status: "active" }).select("id").single())).id;
  main = (await must(service.from("branches").select("id").eq("tenant_id", tenantId).eq("is_default", true).single())).id;
  second = (await must(service.from("branches").insert({ tenant_id: tenantId, name: "Second" }).select("id").single())).id;
  owner = await person(tenantId, "owner");
  admin = await person(tenantId, "admin");
  desk = await person(tenantId, "receptionist");

  rows.mainStaff = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Main Staff", branch_id: main }).select("id").single())).id;
  rows.secondStaff = (await must(service.from("staff_members").insert({ tenant_id: tenantId, full_name: "Second Staff", branch_id: second }).select("id").single())).id;
  rows.customer = (await must(service.from("customers").insert({ tenant_id: tenantId, full_name: "Branch Customer", email: `branch-customer-${mark}@example.test` }).select("id").single())).id;
  rows.service = (await must(service.from("services").insert({ tenant_id: tenantId, name: "Cut", slug: `cut-${mark}`, duration_minutes: 30, price_cents: 1000 }).select("id").single())).id;
  const appointment = async (staffId, hours) => {
    const starts = new Date(Date.now() + hours * 3600000);
    return (await must(service.from("appointments").insert({
      tenant_id: tenantId, customer_id: rows.customer, staff_id: staffId, status: "confirmed",
      starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 1800000).toISOString(), total_cents: 1000,
    }).select("id").single())).id;
  };
  rows.mainAppointment = await appointment(rows.mainStaff, 48);
  rows.secondAppointment = await appointment(rows.secondStaff, 50);
  rows.mainPayment = (await must(service.from("payments").insert({ tenant_id: tenantId, appointment_id: rows.mainAppointment, customer_id: rows.customer, amount_cents: 500, method: "cash", status: "paid", paid_at: new Date().toISOString() }).select("id").single())).id;

  await must(owner.client.rpc("set_member_branches", { p_tenant_id: tenantId, p_profile_id: desk.userId, p_branch_ids: [second] }));
});

after(async () => {
  if (tenantId) {
    await service.from("payments").delete().eq("tenant_id", tenantId);
    await service.from("tenants").delete().eq("id", tenantId);
  }
  for (const id of users) await service.auth.admin.deleteUser(id);
});

const ids = async (client, table) => (await must(client.from(table).select("id").eq("tenant_id", tenantId))).map((row) => row.id).sort();

test("a member limited to one branch only reads that branch, while the owner reads both", async () => {
  assert.deepEqual(await ids(desk.client, "appointments"), [rows.secondAppointment]);
  assert.deepEqual(await ids(desk.client, "staff_members"), [rows.secondStaff]);
  assert.deepEqual(await ids(desk.client, "payments"), []);
  assert.deepEqual(await ids(owner.client, "appointments"), [rows.mainAppointment, rows.secondAppointment].sort());
  assert.deepEqual(await ids(admin.client, "payments"), [rows.mainPayment]);
});

test("a limited member cannot change, add to or move rows into another branch", async () => {
  const touched = await must(desk.client.from("appointments").update({ notes: "changed" }).eq("id", rows.mainAppointment).select("id"));
  assert.equal(touched.length, 0);
  const moved = await desk.client.from("appointments").update({ branch_id: main }).eq("id", rows.secondAppointment).select("id");
  assert.ok(moved.error || moved.data.length === 0, "moved an appointment into a branch they cannot see");
  const starts = new Date(Date.now() + 72 * 3600000);
  const added = await desk.client.from("appointments").insert({
    tenant_id: tenantId, customer_id: rows.customer, staff_id: rows.mainStaff, branch_id: main, status: "confirmed",
    starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 1800000).toISOString(), total_cents: 1000,
  });
  assert.ok(added.error, "added an appointment at another branch");
  const still = await must(service.from("appointments").select("notes, branch_id").eq("id", rows.mainAppointment).single());
  assert.notEqual(still.notes, "changed");
});

test("database functions that skip row security still stop at the branch", async () => {
  const starts = new Date(Date.now() + 96 * 3600000);
  const { error } = await desk.client.rpc("create_walkin_appointment_safe", {
    p_tenant_id: tenantId, p_customer_id: rows.customer, p_staff_id: rows.mainStaff, p_service_id: rows.service,
    p_starts_at: starts.toISOString(), p_ends_at: new Date(starts.getTime() + 1800000).toISOString(), p_total_cents: 1000,
    p_duration_minutes: 30, p_notes: null, p_timezone: "Asia/Manila", p_extra_service_ids: [], p_package_ids: [], p_addon_ids: [],
  });
  assert.ok(error, "a walk-in was booked with staff from another branch");
  assert.match(error.message, /branch_access_denied/);
});

test("only an owner or an unlimited admin sets branches, never for the owner or themselves", async () => {
  const set = (client, profile, branches) => client.rpc("set_member_branches", { p_tenant_id: tenantId, p_profile_id: profile, p_branch_ids: branches });
  assert.match((await set(desk.client, admin.userId, [second])).error?.message ?? "", /FORBIDDEN/);
  assert.match((await set(admin.client, owner.userId, [second])).error?.message ?? "", /branch_scope_not_allowed/);
  assert.match((await set(owner.client, owner.userId, [second])).error?.message ?? "", /branch_scope_self/);
  assert.match((await set(owner.client, desk.userId, [randomUUID()])).error?.message ?? "", /branch_not_found/);

  await must(set(owner.client, admin.userId, [main]));
  assert.match((await set(admin.client, desk.userId, [])).error?.message ?? "", /branch_scope_manager_limited/);
  await must(set(owner.client, admin.userId, []));

  // an empty list gives every branch back
  await must(set(admin.client, desk.userId, []));
  assert.equal((await ids(desk.client, "appointments")).length, 2);
  await must(set(admin.client, desk.userId, [second]));
});

test("people only see branch assignments of their own business", async () => {
  const outsider = createClient(url, publishable, options);
  const seen = await outsider.from("membership_branches").select("profile_id").eq("tenant_id", tenantId);
  assert.deepEqual(seen.data ?? [], []);
  assert.equal((await must(owner.client.from("membership_branches").select("branch_id").eq("profile_id", desk.userId))).length, 1);
});

test("overview figures follow the chosen branch and add up to the whole business", async () => {
  const from = new Date(Date.now() - 86400000).toISOString();
  const to = new Date(Date.now() + 5 * 86400000).toISOString();
  const metrics = async (branch) => (await must(owner.client.rpc("get_merchant_overview_metrics", {
    p_tenant_id: tenantId, p_current_start: from, p_current_end: to,
    p_previous_start: new Date(Date.now() - 7 * 86400000).toISOString(), p_previous_end: from,
    ...(branch && { p_branch_id: branch }),
  })))[0];
  const [all, atMain, atSecond] = await Promise.all([metrics(null), metrics(main), metrics(second)]);
  assert.equal(Number(all.revenue_cents), 500);
  assert.equal(Number(atMain.revenue_cents), 500);
  assert.equal(Number(atSecond.revenue_cents), 0);
  assert.equal(Number(atMain.booking_count) + Number(atSecond.booking_count), Number(all.booking_count));
});

test("the waitlist belongs to a branch and a limited desk only queues at its own", async () => {
  const queued = await must(service.from("waitlist_entries").insert([
    { tenant_id: tenantId, guest_name: "Main guest", staff_id: rows.mainStaff },
    { tenant_id: tenantId, guest_name: "Second guest", staff_id: rows.secondStaff },
  ]).select("guest_name, branch_id").order("guest_name"));
  assert.deepEqual(queued.map((row) => row.branch_id), [main, second]);
  const seen = await must(desk.client.from("waitlist_entries").select("guest_name").eq("tenant_id", tenantId));
  assert.deepEqual(seen.map((row) => row.guest_name), ["Second guest"]);
  const added = await desk.client.from("waitlist_entries").insert({ tenant_id: tenantId, guest_name: "Elsewhere", branch_id: main });
  assert.ok(added.error, "queued a customer at another branch");
});

test("the bir books carry each row's branch and consolidate by branch", async () => {
  // the books use manila dates, which run ahead of utc, so the range spans the day either side
  const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const [from, to] = [day(-1), day(1)];
  const lines = await must(admin.client.rpc("report_ledger_branch_totals", { p_tenant_id: tenantId, p_book: "cash", p_from: from, p_to: to }));
  assert.deepEqual(lines.map((line) => [line.branch_id, Number(line.gross_cents)]), [[main, 500]]);
  const [atSecond] = await must(admin.client.rpc("report_ledger_totals", { p_tenant_id: tenantId, p_book: "cash", p_from: from, p_to: to, p_branch_id: second }));
  assert.equal(Number(atSecond.records), 0);
});

test("a shared resource is created in the chosen branch and its name is unique per branch", async () => {
  const save = (branch) => owner.client.rpc("save_shared_resource", {
    p_tenant_id: tenantId, p_name: "Room 1", p_type: "room", p_capacity: 1, p_service_ids: [rows.service], p_branch_id: branch,
  });
  const atSecond = await must(save(second));
  const atMain = await must(save(main));
  const placed = await must(service.from("resources").select("id, branch_id").in("id", [atSecond, atMain]));
  assert.deepEqual(placed.map((row) => row.branch_id).sort(), [main, second].sort());
  assert.match((await save(second)).error?.message ?? "", /duplicate|unique/i);
});
